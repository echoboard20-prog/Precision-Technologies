import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PartSpec, GuardrailResult } from '../types/cad';
import { ToolpathSegment } from '../engine/gcode';
import { SAFETY_BOUNDS } from '../engine/guardrails';
import {
  Play,
  Pause,
  RotateCcw,
  Maximize2,
  Box,
  Compass,
  Route,
  AlertTriangle,
} from 'lucide-react';

interface PartViewer3DProps {
  spec: PartSpec;
  guardrails: GuardrailResult;
  toolpathSegments: ToolpathSegment[];
}

type CameraPreset = 'iso' | 'top' | 'front' | 'side';
type DisplayMode = 'solid' | 'wireframe' | 'transparent';

function disposeObject3D(root: THREE.Object3D) {
  root.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.Line || child instanceof THREE.LineSegments) {
      child.geometry?.dispose();
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose());
      } else {
        child.material?.dispose();
      }
    }
  });
}

export const PartViewer3D: React.FC<PartViewer3DProps> = ({
  spec,
  guardrails,
  toolpathSegments,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Interactive 3D tool states
  const [activeMaterial, setActiveMaterial] = useState<string>(spec.material);
  const [viewMode, setViewMode] = useState<DisplayMode>('solid');
  const [activePreset, setActivePreset] = useState<CameraPreset>('iso');
  const [showAxes, setShowAxes] = useState<boolean>(true);
  const [showBounds, setShowBounds] = useState<boolean>(false);
  const [showToolpath, setShowToolpath] = useState<boolean>(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Toolpath playback state
  const [isPlayingSim, setIsPlayingSim] = useState(false);
  const [simSpeed, setSimSpeed] = useState<number>(1);
  const [simProgress, setSimProgress] = useState<number>(0);
  const [currentCoord, setCurrentCoord] = useState<{ x: number; y: number; z: number; feed: number }>({
    x: 0,
    y: 0,
    z: 20,
    feed: 0,
  });

  // Internal Three.js refs (WebGL context is initialized once and reused across updates)
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const partGroupRef = useRef<THREE.Group | null>(null);
  const axesGroupRef = useRef<THREE.Group | null>(null);
  const boundsHelperRef = useRef<THREE.Box3Helper | null>(null);
  const toolGroupRef = useRef<THREE.Group | null>(null);
  const toolpathLinesRef = useRef<THREE.LineSegments | null>(null);
  const shadowPlaneRef = useRef<THREE.Mesh | null>(null);

  // Smooth camera transition ref
  const cameraAnimRef = useRef<{
    active: boolean;
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
  }>({
    active: false,
    targetPos: new THREE.Vector3(160, 140, 200),
    targetLook: new THREE.Vector3(0, -6, 0),
  });

  // Live state refs read inside requestAnimationFrame
  const specRef = useRef<PartSpec>(spec);
  const toolpathRef = useRef<ToolpathSegment[]>(toolpathSegments);
  const isPlayingRef = useRef(false);
  const simProgressRef = useRef(0);
  const simSpeedRef = useRef(1);
  const lastHudSyncRef = useRef(0);

  specRef.current = spec;
  toolpathRef.current = toolpathSegments;
  isPlayingRef.current = isPlayingSim;
  simSpeedRef.current = simSpeed;

  // Sync material & stop simulation if guardrails block toolpaths
  useEffect(() => {
    setActiveMaterial(spec.material);
  }, [spec.material]);

  useEffect(() => {
    if (!guardrails.isValid || toolpathSegments.length === 0) {
      setIsPlayingSim(false);
      simProgressRef.current = 0;
      setSimProgress(0);
    }
  }, [guardrails.isValid, toolpathSegments.length]);

  const safeDims = useCallback((s: PartSpec) => {
    const L = Number.isFinite(s.length_mm) && s.length_mm > 0 ? s.length_mm : 100;
    const W = Number.isFinite(s.width_mm) && s.width_mm > 0 ? s.width_mm : 100;
    const T = Number.isFinite(s.thickness_mm) && s.thickness_mm > 0 ? s.thickness_mm : 12;
    return { L, W, T };
  }, []);

  // Compute camera position & look target for preset using actual part bounding box
  const applyCameraPreset = useCallback(
    (preset: CameraPreset, immediate = false) => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;

      const { L, W, T } = safeDims(specRef.current);
      const maxSpan = Math.max(L + 30, W + 40, T * 2.2, 60);
      const dist = maxSpan * 1.45;
      const centerY = -T / 2;

      const targetLook = new THREE.Vector3(0, centerY, 0);
      const targetPos = new THREE.Vector3();

      if (preset === 'iso') {
        targetPos.set(dist * 0.78, dist * 0.68, dist * 0.82);
      } else if (preset === 'top') {
        // Small Z epsilon prevents OrbitControls gimbal lock at vertical pole
        targetPos.set(0, dist * 1.32, 0.05);
      } else if (preset === 'front') {
        targetPos.set(0, centerY + dist * 0.08, dist * 1.25);
      } else if (preset === 'side') {
        targetPos.set(dist * 1.25, centerY + dist * 0.08, 0);
      }

      setActivePreset(preset);

      if (immediate) {
        cameraAnimRef.current.active = false;
        camera.position.copy(targetPos);
        controls.target.copy(targetLook);
        controls.update();
      } else {
        cameraAnimRef.current = {
          active: true,
          targetPos,
          targetLook,
        };
      }
    },
    [safeDims]
  );

  // Mount-only WebGL initialization + ResizeObserver + Animation loop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect WebGL support cleanly without throwing uncaught console errors
    const testCanvas = document.createElement('canvas');
    let glContext: WebGLRenderingContext | WebGL2RenderingContext | null = null;
    try {
      glContext =
        testCanvas.getContext('webgl2') ||
        testCanvas.getContext('webgl') ||
        (testCanvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    } catch {
      glContext = null;
    }

    if (!glContext) {
      setWebglError(
        '3D WebGL preview is unavailable in this browser or device context. All 2D Blueprint tools and G-Code generation remain active.'
      );
      return;
    }

    const isSoftwareGl = (() => {
      try {
        const ext = glContext.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : glContext.RENDERER;
        const gpu = String(glContext.getParameter(param) || '');
        glContext.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(
        'Unable to initialize the 3D WebGL renderer. Use the 2D Blueprint visualizer above to inspect geometry.'
      );
      return;
    }

    setWebglError(null);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0x09090b);
    scene.fog = new THREE.FogExp2(0x09090b, 0.0014);

    const rect = container.getBoundingClientRect();
    const initW = Math.max(300, Math.round(rect.width) || 900);
    const initH = Math.max(300, Math.round(rect.height) || 460);

    const camera = new THREE.PerspectiveCamera(42, initW / initH, 1, 3000);
    cameraRef.current = camera;

    renderer.setSize(initW, initH);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(renderer.domElement);

    // Studio PBR environment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // 3-Point Studio Lighting Rig
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
    keyLight.position.set(160, 260, 180);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.HemisphereLight(0xd4d4d8, 0x18181b, 1.15);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xdc2626, 0.9);
    rimLight.position.set(-180, 110, -160);
    scene.add(rimLight);

    // Subtle ground contact shadow
    const shadowGeo = new THREE.PlaneGeometry(420, 420);
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, 'rgba(0,0,0,0.72)');
      grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 128, 128);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = -38;
    shadowPlaneRef.current = shadowMesh;
    scene.add(shadowMesh);

    // OrbitControls (drag orbit, scroll zoom, right-drag pan)
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.minDistance = 30;
    controls.maxDistance = 1200;
    controls.maxPolarAngle = Math.PI / 2 - 0.015;
    controlsRef.current = controls;

    // Cancel automatic preset glide as soon as user interacts manually
    const onUserControlStart = () => {
      cameraAnimRef.current.active = false;
    };
    controls.addEventListener('start', onUserControlStart);

    // CNC Spindle Tool Assembly (reused cleanly across part rebuilds)
    const toolGroup = new THREE.Group();
    toolGroupRef.current = toolGroup;

    const holderGeo = new THREE.CylinderGeometry(14, 22, 32, 20);
    const holderMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      metalness: 0.92,
      roughness: 0.16,
    });
    const holderMesh = new THREE.Mesh(holderGeo, holderMat);
    holderMesh.position.y = 32 / 2 + 24;
    toolGroup.add(holderMesh);

    const cutterGeo = new THREE.CylinderGeometry(4, 4, 24, 16);
    const cutterMat = new THREE.MeshStandardMaterial({
      color: 0xe4e4e7,
      metalness: 0.96,
      roughness: 0.14,
    });
    const cutterMesh = new THREE.Mesh(cutterGeo, cutterMat);
    cutterMesh.name = 'cutterMesh';
    cutterMesh.position.y = 24 / 2;
    toolGroup.add(cutterMesh);

    const sparkRingGeo = new THREE.RingGeometry(4.2, 5.4, 20);
    sparkRingGeo.rotateX(-Math.PI / 2);
    const sparkRingMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    });
    const sparkRingMesh = new THREE.Mesh(sparkRingGeo, sparkRingMat);
    toolGroup.add(sparkRingMesh);

    toolGroup.position.set(0, 26, 0);
    scene.add(toolGroup);

    // Initial isometric camera framing
    applyCameraPreset('iso', true);

    // ResizeObserver + window resize so canvas fills 100% width and never collapses
    const handleResize = () => {
      const el = mountRef.current;
      if (!el || !rendererRef.current || !cameraRef.current) return;
      const r = el.getBoundingClientRect();
      if (r.width < 10 || r.height < 10) return;
      const w = Math.round(r.width);
      const h = Math.round(r.height);
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };

    const ro = new ResizeObserver(() => handleResize());
    ro.observe(container);
    window.addEventListener('resize', handleResize);

    // Animation render loop
    let animId = 0;
    const animate = (now: number) => {
      animId = requestAnimationFrame(animate);

      // Smooth preset glide
      if (cameraAnimRef.current.active) {
        camera.position.lerp(cameraAnimRef.current.targetPos, 0.16);
        controls.target.lerp(cameraAnimRef.current.targetLook, 0.16);
        if (
          camera.position.distanceTo(cameraAnimRef.current.targetPos) < 0.4 &&
          controls.target.distanceTo(cameraAnimRef.current.targetLook) < 0.2
        ) {
          camera.position.copy(cameraAnimRef.current.targetPos);
          controls.target.copy(cameraAnimRef.current.targetLook);
          cameraAnimRef.current.active = false;
        }
      }

      controls.update();

      // Toolpath simulation playback
      const segments = toolpathRef.current;
      const activeSpec = specRef.current;
      if (isPlayingRef.current && segments.length > 0 && toolGroupRef.current) {
        simProgressRef.current += 0.003 * simSpeedRef.current;
        if (simProgressRef.current > 1) {
          simProgressRef.current = 0;
        }

        const totalSegments = segments.length;
        const currentIdx = Math.min(
          totalSegments - 1,
          Math.floor(simProgressRef.current * totalSegments)
        );
        const seg = segments[currentIdx];

        if (seg) {
          const { L, W } = safeDims(activeSpec);
          const segFraction = simProgressRef.current * totalSegments - currentIdx;
          const currX = seg.startX + (seg.endX - seg.startX) * segFraction;
          const currY = seg.startY + (seg.endY - seg.startY) * segFraction;
          const currZ = seg.startZ + (seg.endZ - seg.startZ) * segFraction;

          toolGroupRef.current.position.set(currX - L / 2, currZ, -(currY - W / 2));
          toolGroupRef.current.rotation.y += 0.35;

          if (now - lastHudSyncRef.current > 85) {
            lastHudSyncRef.current = now;
            setCurrentCoord({
              x: Number(currX.toFixed(2)),
              y: Number(currY.toFixed(2)),
              z: Number(currZ.toFixed(2)),
              feed: seg.feed,
            });
            setSimProgress(Math.round(simProgressRef.current * 100));
          }
        }
      }

      renderer.render(scene, camera);
    };

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onUserControlStart);
      controls.dispose();
      envTarget.dispose();
      shadowTex.dispose();
      if (partGroupRef.current) disposeObject3D(partGroupRef.current);
      if (axesGroupRef.current) disposeObject3D(axesGroupRef.current);
      if (toolGroupRef.current) disposeObject3D(toolGroupRef.current);
      if (toolpathLinesRef.current) disposeObject3D(toolpathLinesRef.current);
      if (boundsHelperRef.current) boundsHelperRef.current.dispose();
      if (renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
      controlsRef.current = null;
    };
  }, [applyCameraPreset, safeDims]);

  // Reframe camera cleanly whenever overall stock dimensions change
  useEffect(() => {
    applyCameraPreset(activePreset, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec.length_mm, spec.width_mm, spec.thickness_mm]);

  // Build / Update Part Geometry, Guardrail Highlights, Axes, Bounds Box, and Toolpath
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    // Cleanly dispose previous geometry layers
    if (partGroupRef.current) {
      scene.remove(partGroupRef.current);
      disposeObject3D(partGroupRef.current);
      partGroupRef.current = null;
    }
    if (axesGroupRef.current) {
      scene.remove(axesGroupRef.current);
      disposeObject3D(axesGroupRef.current);
      axesGroupRef.current = null;
    }
    if (boundsHelperRef.current) {
      scene.remove(boundsHelperRef.current);
      boundsHelperRef.current.dispose();
      boundsHelperRef.current = null;
    }
    if (toolpathLinesRef.current) {
      scene.remove(toolpathLinesRef.current);
      disposeObject3D(toolpathLinesRef.current);
      toolpathLinesRef.current = null;
    }

    const { L, W, T } = safeDims(spec);
    const group = new THREE.Group();
    partGroupRef.current = group;

    // Update shadow plane & spindle cutter size
    if (shadowPlaneRef.current) {
      shadowPlaneRef.current.position.y = -T - 26;
    }
    if (toolGroupRef.current) {
      const toolRad = Math.max(1.5, Math.min(16, (spec.machining_strategy?.tool_diameter || 8) / 2));
      const cutterObj = toolGroupRef.current.getObjectByName('cutterMesh');
      if (cutterObj instanceof THREE.Mesh) {
        cutterObj.geometry.dispose();
        cutterObj.geometry = new THREE.CylinderGeometry(toolRad, toolRad, 24, 16);
      }
      if (!isPlayingRef.current) {
        toolGroupRef.current.position.set(-L / 2, 26, W / 2);
      }
    }

    // Material PBR properties
    let baseColor = 0xd4d8de; // Aluminum 6061
    let metalness = 0.9;
    let roughness = 0.24;

    if (activeMaterial === 'Steel_1018') {
      baseColor = 0xa8b2bf;
      metalness = 0.94;
      roughness = 0.2;
    } else if (activeMaterial === 'Brass_C360') {
      baseColor = 0xe5b85a;
      metalness = 0.92;
      roughness = 0.22;
    } else if (activeMaterial === 'Delrin') {
      baseColor = 0x26262c;
      metalness = 0.08;
      roughness = 0.42;
    } else if (activeMaterial === 'Tool_Steel_D2') {
      baseColor = 0x6b7280;
      metalness = 0.88;
      roughness = 0.28;
    }

    const isWireframe = viewMode === 'wireframe';
    const isXray = viewMode === 'transparent';

    const mainMaterial = new THREE.MeshStandardMaterial({
      color: baseColor,
      metalness,
      roughness,
      wireframe: isWireframe,
      transparent: isXray,
      opacity: isXray ? 0.36 : 1.0,
      depthWrite: !isXray,
    });

    // 1. Stock Block with optional corner fillets & chamfers
    const boxShape = new THREE.Shape();
    const r = Math.max(0, Math.min(spec.corner_fillet_mm || 0, Math.min(L, W) / 4));

    boxShape.moveTo(-L / 2 + r, -W / 2);
    boxShape.lineTo(L / 2 - r, -W / 2);
    if (r > 0) boxShape.quadraticCurveTo(L / 2, -W / 2, L / 2, -W / 2 + r);
    boxShape.lineTo(L / 2, W / 2 - r);
    if (r > 0) boxShape.quadraticCurveTo(L / 2, W / 2, L / 2 - r, W / 2);
    boxShape.lineTo(-L / 2 + r, W / 2);
    if (r > 0) boxShape.quadraticCurveTo(-L / 2, W / 2, -L / 2, W / 2 - r);
    boxShape.lineTo(-L / 2, -W / 2 + r);
    if (r > 0) boxShape.quadraticCurveTo(-L / 2, -W / 2, -L / 2 + r, -W / 2);

    const chamfer = Math.max(0, Math.min(spec.chamfer_mm || 0, 1.5, T / 4));
    const stockGeo = new THREE.ExtrudeGeometry(boxShape, {
      depth: T,
      bevelEnabled: chamfer > 0,
      bevelSegments: 2,
      steps: 1,
      bevelSize: chamfer,
      bevelThickness: chamfer,
    });
    stockGeo.rotateX(-Math.PI / 2);
    stockGeo.translate(0, -T, 0);

    const stockMesh = new THREE.Mesh(stockGeo, mainMaterial);
    stockMesh.castShadow = !isXray;
    stockMesh.receiveShadow = true;
    group.add(stockMesh);

    // Crisp edge outline for X-Ray, Wireframe, or Guardrail Failure state
    if (isXray || isWireframe || !guardrails.isValid) {
      const edgeGeo = new THREE.EdgesGeometry(stockGeo, 25);
      const edgeMat = new THREE.LineBasicMaterial({
        color: !guardrails.isValid ? 0xef4444 : 0xa1a1aa,
        transparent: true,
        opacity: !guardrails.isValid ? 0.9 : 0.65,
      });
      group.add(new THREE.LineSegments(edgeGeo, edgeMat));
    }

    // 2. Precision Holes (Thru vs. Blind vs. Counterbore + Guardrail edge highlighting)
    const validHoleMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.55,
      metalness: 0.4,
      wireframe: isWireframe,
    });
    const badHoleMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      roughness: 0.45,
      metalness: 0.25,
      wireframe: isWireframe,
    });

    (spec.holes || []).forEach((h) => {
      const dia = Number.isFinite(h.diameter) && h.diameter > 0 ? h.diameter : 6;
      const rad = dia / 2;
      const hx = Number.isFinite(h.x) ? h.x : L / 2;
      const hy = Number.isFinite(h.y) ? h.y : W / 2;

      const localX = hx - L / 2;
      const localZ = -(hy - W / 2);

      const isEdgeViolation =
        hx - rad < SAFETY_BOUNDS.min_edge_margin ||
        hx + rad > L - SAFETY_BOUNDS.min_edge_margin ||
        hy - rad < SAFETY_BOUNDS.min_edge_margin ||
        hy + rad > W - SAFETY_BOUNDS.min_edge_margin;
      const isDepthViolation = !Number.isFinite(h.depth) || h.depth <= 0 || h.depth > T;
      const isHoleInvalid = isEdgeViolation || isDepthViolation || !Number.isFinite(h.diameter) || h.diameter <= 0;

      const isThru = h.type === 'thru';
      const cutDepth = isThru ? T + 0.4 : Math.max(0.8, Math.min(h.depth || T * 0.6, T));
      const holeY = isThru ? -T / 2 : -cutDepth / 2 + 0.05;

      const holeGeo = new THREE.CylinderGeometry(rad, rad, cutDepth, 24);
      const holeMesh = new THREE.Mesh(holeGeo, isHoleInvalid ? badHoleMat : validHoleMat);
      holeMesh.position.set(localX, holeY, localZ);
      group.add(holeMesh);

      // Counterbore step if applicable
      if (h.type === 'counterbore' && h.counterbore_dia && h.counterbore_dia > dia) {
        const cbDepth = Math.min(h.counterbore_depth || 3, cutDepth * 0.6);
        const cbGeo = new THREE.CylinderGeometry(h.counterbore_dia / 2, h.counterbore_dia / 2, cbDepth, 24);
        const cbMesh = new THREE.Mesh(cbGeo, isHoleInvalid ? badHoleMat : validHoleMat);
        cbMesh.position.set(localX, -cbDepth / 2 + 0.06, localZ);
        group.add(cbMesh);
      }

      // Top highlight ring (crimson if guardrail violation, emerald if valid)
      const ringGeo = new THREE.RingGeometry(rad, rad + (isHoleInvalid ? 1.4 : 0.7), 24);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: isHoleInvalid ? 0xef4444 : 0x22c55e,
        side: THREE.DoubleSide,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.set(localX, 0.08, localZ);
      group.add(ringMesh);
    });

    // 3. CNC Pockets (support both spec.pockets array & singleton spec.pocket)
    const pocketsList =
      spec.pockets && spec.pockets.length > 0
        ? spec.pockets
        : spec.pocket
        ? [spec.pocket]
        : [];

    const pocketInnerMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.38,
      metalness: 0.65,
      wireframe: isWireframe,
    });

    pocketsList.forEach((pkt) => {
      const localX = (Number.isFinite(pkt.x) ? pkt.x : L / 2) - L / 2;
      const localZ = -((Number.isFinite(pkt.y) ? pkt.y : W / 2) - W / 2);
      const pDepth = Math.max(0.5, Math.min(pkt.depth || 4, T));
      const pLen = Math.max(2, pkt.length || 20);
      const pWid = Math.max(2, pkt.width || 20);

      const pktGeo =
        pkt.type === 'circular'
          ? new THREE.CylinderGeometry(pLen / 2, pLen / 2, pDepth, 32)
          : new THREE.BoxGeometry(pLen, pDepth, pWid);

      const pktMesh = new THREE.Mesh(pktGeo, pocketInnerMat);
      pktMesh.position.set(localX, -pDepth / 2 + 0.04, localZ);
      group.add(pktMesh);

      const pEdgeGeo = new THREE.EdgesGeometry(pktGeo);
      const pEdgeMat = new THREE.LineBasicMaterial({
        color: guardrails.isValid ? 0xdc2626 : 0xef4444,
      });
      const pLines = new THREE.LineSegments(pEdgeGeo, pEdgeMat);
      pLines.position.set(localX, -pDepth / 2 + 0.04, localZ);
      group.add(pLines);
    });

    // 4. Grounding Vise Jaws & Machine Parallels
    const viseMat = new THREE.MeshStandardMaterial({
      color: 0x1c1c21,
      roughness: 0.45,
      metalness: 0.82,
      wireframe: isWireframe,
      transparent: isXray,
      opacity: isXray ? 0.45 : 1.0,
    });
    const jawGeo = new THREE.BoxGeometry(L + 28, 22, 18);
    const leftJaw = new THREE.Mesh(jawGeo, viseMat);
    leftJaw.position.set(0, -T - 11, W / 2 + 9);
    leftJaw.receiveShadow = true;
    group.add(leftJaw);

    const rightJaw = new THREE.Mesh(jawGeo, viseMat);
    rightJaw.position.set(0, -T - 11, -W / 2 - 9);
    rightJaw.receiveShadow = true;
    group.add(rightJaw);

    const parGeo = new THREE.BoxGeometry(L + 8, 7, 10);
    const parMat = new THREE.MeshStandardMaterial({
      color: 0x52525b,
      metalness: 0.9,
      roughness: 0.2,
      wireframe: isWireframe,
    });
    const parallelFront = new THREE.Mesh(parGeo, parMat);
    parallelFront.position.set(0, -T - 3.5, W / 2 - 7);
    const parallelBack = new THREE.Mesh(parGeo, parMat);
    parallelBack.position.set(0, -T - 3.5, -W / 2 + 7);
    group.add(parallelFront, parallelBack);

    scene.add(group);

    // 5. Toggleable CNC G54 Datum Axes (X=Red, Y=Green into plate width, Z=White/Cyan up)
    if (showAxes) {
      const axisLen = Math.max(28, Math.min(L, W) * 0.35);
      const axesGroup = new THREE.Group();
      axesGroup.position.set(-L / 2, 0.4, W / 2);

      const addAxis = (to: THREE.Vector3, color: number) => {
        const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), to]);
        const mat = new THREE.LineBasicMaterial({ color });
        axesGroup.add(new THREE.Line(geo, mat));
      };

      addAxis(new THREE.Vector3(axisLen, 0, 0), 0xef4444); // CNC +X
      addAxis(new THREE.Vector3(0, 0, -axisLen), 0x22c55e); // CNC +Y
      addAxis(new THREE.Vector3(0, axisLen * 0.75, 0), 0x38bdf8); // CNC +Z

      axesGroupRef.current = axesGroup;
      scene.add(axesGroup);
    }

    // 6. Toggleable Bounding Box Helper around Stock Envelope
    if (showBounds) {
      const stockBox = new THREE.Box3(
        new THREE.Vector3(-L / 2, -T, -W / 2),
        new THREE.Vector3(L / 2, 0, W / 2)
      );
      const helper = new THREE.Box3Helper(stockBox, guardrails.isValid ? 0xdc2626 : 0xef4444);
      boundsHelperRef.current = helper;
      scene.add(helper);
    }

    // 7. Toggleable Toolpath Trajectory Lines
    if (showToolpath && toolpathSegments.length > 0) {
      const positions: number[] = [];
      const colors: number[] = [];
      const cRapid = new THREE.Color(0xfacc15); // Rapid G0
      const cCut = new THREE.Color(0xef4444); // Cut G1/G2/G3
      const cPlunge = new THREE.Color(0x22c55e); // Plunge

      toolpathSegments.forEach((seg) => {
        const sX = seg.startX - L / 2;
        const sY = seg.startZ;
        const sZ = -(seg.startY - W / 2);

        const eX = seg.endX - L / 2;
        const eY = seg.endZ;
        const eZ = -(seg.endY - W / 2);

        positions.push(sX, sY, sZ, eX, eY, eZ);

        const col = seg.type === 'rapid' ? cRapid : seg.type === 'plunge' ? cPlunge : cCut;
        colors.push(col.r, col.g, col.b, col.r, col.g, col.b);
      });

      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      lineGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

      const lineMat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
      });

      const tpLines = new THREE.LineSegments(lineGeo, lineMat);
      toolpathLinesRef.current = tpLines;
      scene.add(tpLines);
    }
  }, [
    spec,
    guardrails.isValid,
    activeMaterial,
    viewMode,
    toolpathSegments,
    showAxes,
    showBounds,
    showToolpath,
    safeDims,
  ]);

  const canSimulate = guardrails.isValid && toolpathSegments.length > 0;

  return (
    <div className="w-full bg-[#141417] rounded-xl overflow-hidden border border-[#27272a] flex flex-col">
      {/* Top Virtual Bridge Connect 3D Toolbar */}
      <div className="bg-[#09090b] border-b border-[#27272a] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 text-xs font-mono">
          <span
            className={`w-2 h-2 rounded-full ${
              guardrails.isValid ? 'bg-[#22c55e]' : 'bg-[#ef4444]'
            }`}
          />
          <span className="font-bold text-white">3D CNC PART VIEWER</span>
          <span className="text-[#71717a]">|</span>
          <span className="text-[#a1a1aa] uppercase">{activeMaterial.replace(/_/g, ' ')}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
          {/* Camera View Presets */}
          <div className="flex items-center bg-[#141417] rounded-lg p-0.5 border border-[#27272a]">
            {(
              [
                { id: 'iso', label: 'Isometric' },
                { id: 'top', label: 'Top (XY)' },
                { id: 'front', label: 'Front (XZ)' },
                { id: 'side', label: 'Side (YZ)' },
              ] as { id: CameraPreset; label: string }[]
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyCameraPreset(preset.id, false)}
                className={`px-2 py-1 rounded transition whitespace-nowrap ${
                  activePreset === preset.id
                    ? 'bg-[#dc2626] text-white font-bold'
                    : 'text-[#a1a1aa] hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => applyCameraPreset('iso', false)}
            title="Reset Camera to Fit Part"
            className="px-2.5 py-1.5 rounded-lg bg-[#141417] hover:bg-[#1c1c21] border border-[#27272a] text-white transition flex items-center gap-1"
          >
            <Maximize2 className="w-3.5 h-3.5 text-[#dc2626]" />
            <span>Reset Camera</span>
          </button>

          <div className="w-px h-4 bg-[#27272a] mx-0.5" />

          {/* Display Mode Toggle */}
          <div className="flex items-center bg-[#141417] rounded-lg p-0.5 border border-[#27272a]">
            {(
              [
                { id: 'solid', label: 'Solid' },
                { id: 'wireframe', label: 'Wireframe' },
                { id: 'transparent', label: 'X-Ray' },
              ] as { id: DisplayMode; label: string }[]
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setViewMode(mode.id)}
                className={`px-2 py-1 rounded transition whitespace-nowrap ${
                  viewMode === mode.id
                    ? 'bg-[#27272a] text-white font-bold'
                    : 'text-[#a1a1aa] hover:text-white'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <div className="w-px h-4 bg-[#27272a] mx-0.5" />

          {/* Toggleable Overlays */}
          <button
            type="button"
            onClick={() => setShowAxes((v) => !v)}
            className={`px-2 py-1.5 rounded-lg border transition flex items-center gap-1 ${
              showAxes
                ? 'bg-[#1c1c21] border-[#dc2626] text-white font-semibold'
                : 'bg-[#141417] border-[#27272a] text-[#a1a1aa] hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Axes</span>
          </button>

          <button
            type="button"
            onClick={() => setShowBounds((v) => !v)}
            className={`px-2 py-1.5 rounded-lg border transition flex items-center gap-1 ${
              showBounds
                ? 'bg-[#1c1c21] border-[#dc2626] text-white font-semibold'
                : 'bg-[#141417] border-[#27272a] text-[#a1a1aa] hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>Bounds</span>
          </button>

          <button
            type="button"
            onClick={() => setShowToolpath((v) => !v)}
            className={`px-2 py-1.5 rounded-lg border transition flex items-center gap-1 ${
              showToolpath
                ? 'bg-[#1c1c21] border-[#dc2626] text-white font-semibold'
                : 'bg-[#141417] border-[#27272a] text-[#a1a1aa] hover:text-white'
            }`}
          >
            <Route className="w-3.5 h-3.5" />
            <span>Toolpath</span>
          </button>
        </div>
      </div>

      {/* Wide WebGL Viewport */}
      <div className="relative w-full h-[460px] min-h-[420px] bg-[#09090b]">
        {webglError ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
            <AlertTriangle className="w-10 h-10 text-[#dc2626] mb-3" />
            <p className="text-sm font-sans font-bold text-white mb-1">
              3D WebGL Renderer Unavailable
            </p>
            <p className="text-xs font-mono text-[#a1a1aa] max-w-md">{webglError}</p>
          </div>
        ) : (
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
        )}

        {/* Top-Left Guardrail & Bounds HUD */}
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2 pointer-events-none">
          <div
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold backdrop-blur-sm ${
              guardrails.isValid
                ? 'bg-[#09090b]/90 border-[#22c55e]/50 text-[#22c55e]'
                : 'bg-[#450a0a]/90 border-[#ef4444]/70 text-[#ef4444]'
            }`}
          >
            {guardrails.isValid
              ? '3D ENVELOPE: PASS'
              : `GUARDRAIL BLOCK (${guardrails.errors.length} ERROR${guardrails.errors.length === 1 ? '' : 'S'})`}
          </div>

          {showBounds && (
            <div className="px-2.5 py-1 rounded-lg bg-[#09090b]/90 border border-[#dc2626]/60 text-[11px] font-mono text-white backdrop-blur-sm tabular-nums">
              Bounds: {spec.length_mm} × {spec.width_mm} × {spec.thickness_mm} mm
            </div>
          )}

          {showAxes && (
            <div className="px-2.5 py-1 rounded-lg bg-[#09090b]/85 border border-[#27272a] text-[10px] font-mono text-[#a1a1aa] backdrop-blur-sm">
              G54 Datum: <span className="text-[#ef4444] font-bold">X+</span>{' '}
              <span className="text-[#22c55e] font-bold">Y+</span>{' '}
              <span className="text-[#38bdf8] font-bold">Z+</span>
            </div>
          )}
        </div>

        {/* Top-Right Real-Time Spindle Telemetry HUD */}
        <div className="absolute top-3 right-3 flex items-center gap-3 bg-[#09090b]/90 border border-[#27272a] px-3 py-1.5 rounded-lg font-mono text-xs backdrop-blur-sm pointer-events-none tabular-nums">
          <span className="text-[#a1a1aa]">
            <strong className="text-[#ef4444]">X</strong> {currentCoord.x}
          </span>
          <span className="text-[#a1a1aa]">
            <strong className="text-[#22c55e]">Y</strong> {currentCoord.y}
          </span>
          <span className="text-[#a1a1aa]">
            <strong className="text-[#38bdf8]">Z</strong> {currentCoord.z}
          </span>
          <span className="w-px h-3.5 bg-[#27272a]" />
          <span className="text-white font-semibold">F {currentCoord.feed}</span>
        </div>
      </div>

      {/* Bottom Playback & Alloy Control Strip */}
      <div className="bg-[#09090b] border-t border-[#27272a] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        {/* Toolpath Playback */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!canSimulate}
            onClick={() => setIsPlayingSim((p) => !p)}
            title={canSimulate ? 'Simulate CNC Spindle Path' : 'Resolve guardrail errors to simulate toolpath'}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition ${
              !canSimulate
                ? 'bg-[#141417] border border-[#27272a] text-[#71717a] cursor-not-allowed'
                : isPlayingSim
                ? 'bg-amber-600 hover:bg-amber-500 text-white'
                : 'bg-[#dc2626] hover:bg-[#ef4444] text-white'
            }`}
          >
            {isPlayingSim ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{!canSimulate ? 'SIM BLOCKED' : isPlayingSim ? 'PAUSE' : 'SIMULATE'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlayingSim(false);
              simProgressRef.current = 0;
              setSimProgress(0);
              setCurrentCoord({ x: 0, y: 0, z: 20, feed: 0 });
              if (toolGroupRef.current) {
                const { L, W } = safeDims(specRef.current);
                toolGroupRef.current.position.set(-L / 2, 26, W / 2);
              }
            }}
            title="Reset Spindle Position"
            className="p-1.5 rounded-lg bg-[#141417] hover:bg-[#1c1c21] border border-[#27272a] text-[#a1a1aa] hover:text-white transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center bg-[#141417] rounded-lg p-0.5 border border-[#27272a]">
            {[1, 2, 5].map((speed) => (
              <button
                key={speed}
                type="button"
                onClick={() => setSimSpeed(speed)}
                className={`px-2 py-0.5 rounded transition ${
                  simSpeed === speed ? 'bg-[#dc2626] text-white font-bold' : 'text-[#a1a1aa] hover:text-white'
                }`}
              >
                {speed}x
              </button>
            ))}
          </div>

          <div className="w-24 flex items-center gap-1.5 text-[11px] text-[#a1a1aa] tabular-nums">
            <span className="w-8 text-right">{simProgress}%</span>
            <div className="flex-1 h-1.5 bg-[#141417] border border-[#27272a] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#dc2626] transition-all duration-75"
                style={{ width: `${simProgress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Alloy Finish Swatches */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-[#71717a] mr-1">Finish:</span>
          {[
            { id: 'Aluminum_6061', label: '6061', color: '#d4d8de' },
            { id: 'Steel_1018', label: '1018', color: '#a8b2bf' },
            { id: 'Brass_C360', label: 'C360', color: '#e5b85a' },
            { id: 'Delrin', label: 'POM', color: '#26262c' },
            { id: 'Tool_Steel_D2', label: 'D2', color: '#6b7280' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveMaterial(m.id)}
              title={m.id.replace(/_/g, ' ')}
              className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] border transition ${
                activeMaterial === m.id
                  ? 'border-[#dc2626] bg-[#1c1c21] text-white font-bold'
                  : 'border-[#27272a] bg-[#141417] text-[#a1a1aa] hover:text-white'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full border border-white/20" style={{ backgroundColor: m.color }} />
              <span>{m.label}</span>
            </button>
          ))}
        </div>

        <span className="text-[11px] text-[#71717a] hidden xl:inline">
          Left-drag Orbit · Scroll Zoom · Right-drag Pan
        </span>
      </div>
    </div>
  );
};
