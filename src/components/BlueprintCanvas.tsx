import React, { useRef, useEffect, useState, useCallback } from 'react';
import { PartSpec, GuardrailResult } from '../types/cad';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download,
  Layers,
  Grid,
  Ruler,
  Crosshair,
} from 'lucide-react';
import { SAFETY_BOUNDS } from '../engine/guardrails';

interface BlueprintCanvasProps {
  spec: PartSpec;
  guardrails: GuardrailResult;
}

export const BlueprintCanvas: React.FC<BlueprintCanvasProps> = ({
  spec,
  guardrails,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [canvasSize, setCanvasSize] = useState<{ width: number; height: number }>({
    width: 900,
    height: 460,
  });
  const [scale, setScale] = useState<number>(2.4);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 120, y: 90 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [cursorMm, setCursorMm] = useState<{ x: number; y: number } | null>(null);

  // Active Toolbar Toggles
  const [showDimensions, setShowDimensions] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showMargins, setShowMargins] = useState(true);
  const [theme, setTheme] = useState<'obsidian' | 'blueprint'>('obsidian');

  // Compute optimal scale & centered offset to fit entire length_mm x width_mm inside viewport
  const computeFitView = useCallback(
    (viewW: number, viewH: number) => {
      const safeLen = Number.isFinite(spec.length_mm) && spec.length_mm > 0 ? spec.length_mm : 100;
      const safeWid = Number.isFinite(spec.width_mm) && spec.width_mm > 0 ? spec.width_mm : 100;
      const padX = 160;
      const padY = 140;
      const availW = Math.max(120, viewW - padX);
      const availH = Math.max(120, viewH - padY);
      const nextScale = Math.min(8.0, Math.max(0.35, Math.min(availW / safeLen, availH / safeWid)));
      const partScreenW = safeLen * nextScale;
      const partScreenH = safeWid * nextScale;

      return {
        scale: nextScale,
        offset: {
          x: Math.round((viewW - partScreenW) / 2),
          y: Math.round((viewH - partScreenH) / 2),
        },
      };
    },
    [spec.length_mm, spec.width_mm]
  );

  const resetFit = useCallback(() => {
    const fitted = computeFitView(canvasSize.width, canvasSize.height);
    setScale(fitted.scale);
    setOffset(fitted.offset);
  }, [computeFitView, canvasSize.width, canvasSize.height]);

  // Auto-fit when part dimensions or container size change meaningfully
  useEffect(() => {
    const fitted = computeFitView(canvasSize.width, canvasSize.height);
    setScale(fitted.scale);
    setOffset(fitted.offset);
  }, [spec.length_mm, spec.width_mm, canvasSize.width, canvasSize.height, computeFitView]);

  // ResizeObserver + window resize listener so canvas never collapses to 0px or clips
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        setCanvasSize({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    };

    updateSize();
    const ro = new ResizeObserver(() => updateSize());
    ro.observe(container);
    window.addEventListener('resize', updateSize);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  const drawBlueprint = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvasSize.width;
    const height = canvasSize.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Virtual Bridge Connect palette vs classic blueprint
    const isObsidian = theme === 'obsidian';
    const bg = isObsidian ? '#09090b' : '#0a1f44';
    const gridMajor = isObsidian ? 'rgba(63, 63, 70, 0.45)' : 'rgba(56, 189, 248, 0.25)';
    const gridMinor = isObsidian ? 'rgba(39, 39, 42, 0.45)' : 'rgba(56, 189, 248, 0.10)';
    const validStroke = guardrails.isValid ? '#22c55e' : '#ef4444';
    const partBorder = isObsidian ? (guardrails.isValid ? '#ffffff' : '#ef4444') : '#e0f2fe';
    const partFill = isObsidian
      ? guardrails.isValid
        ? 'rgba(255, 255, 255, 0.04)'
        : 'rgba(220, 38, 38, 0.07)'
      : 'rgba(224, 242, 254, 0.07)';
    const dimColor = isObsidian ? '#a1a1aa' : '#93c5fd';
    const featureColor = isObsidian ? (guardrails.isValid ? '#22c55e' : '#e4e4e7') : '#38bdf8';
    const dangerColor = '#ef4444';
    const safeZoneFill = 'rgba(220, 38, 38, 0.08)';

    // Background
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    ctx.save();

    // Adaptive Grid spacing in mm (10mm / 50mm depending on zoom)
    const stepMm = scale < 1.0 ? 50 : scale < 2.5 ? 20 : 10;
    const gridPx = stepMm * scale;

    if (showGrid && gridPx >= 6) {
      ctx.lineWidth = 1;

      // Minor grid (half step)
      const minorPx = gridPx / 2;
      if (minorPx >= 5) {
        ctx.strokeStyle = gridMinor;
        ctx.beginPath();
        for (let x = ((offset.x % minorPx) + minorPx) % minorPx; x < width; x += minorPx) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
        }
        for (let y = (((height - offset.y) % minorPx) + minorPx) % minorPx; y < height; y += minorPx) {
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
        }
        ctx.stroke();
      }

      // Major grid
      ctx.strokeStyle = gridMajor;
      ctx.beginPath();
      for (let x = ((offset.x % gridPx) + gridPx) % gridPx; x < width; x += gridPx) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = (((height - offset.y) % gridPx) + gridPx) % gridPx; y < height; y += gridPx) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
    }

    // CAD G54 Origin at bottom-left of stock: +X right, +Y up
    const originX = offset.x;
    const originY = height - offset.y;
    const toScreenX = (x: number) => originX + x * scale;
    const toScreenY = (y: number) => originY - y * scale;

    // Origin G54 Datum Indicator
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(originX + 40, originY);
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.fillText('+X (G54)', originX + 44, originY + 3);

    ctx.strokeStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(originX, originY - 40);
    ctx.stroke();
    ctx.fillStyle = '#22c55e';
    ctx.fillText('+Y', originX - 8, originY - 46);

    // Stock Geometry (safe positive render clamping while preserving true labels)
    const safeLen = Number.isFinite(spec.length_mm) && spec.length_mm > 0 ? spec.length_mm : 10;
    const safeWid = Number.isFinite(spec.width_mm) && spec.width_mm > 0 ? spec.width_mm : 10;
    const pX = toScreenX(0);
    const pY = toScreenY(safeWid);
    const pW = safeLen * scale;
    const pH = safeWid * scale;
    const r = Math.max(0, Math.min((spec.corner_fillet_mm || 0) * scale, Math.min(pW, pH) / 4));

    ctx.fillStyle = partFill;
    ctx.beginPath();
    ctx.roundRect(pX, pY, pW, pH, r);
    ctx.fill();

    ctx.strokeStyle = partBorder;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Check dimension envelope validity
    const dimFailed =
      !Number.isFinite(spec.length_mm) ||
      spec.length_mm > SAFETY_BOUNDS.max_length ||
      spec.length_mm < SAFETY_BOUNDS.min_length ||
      !Number.isFinite(spec.width_mm) ||
      spec.width_mm > SAFETY_BOUNDS.max_width ||
      spec.width_mm < SAFETY_BOUNDS.min_width;

    if (dimFailed) {
      ctx.save();
      ctx.fillStyle = dangerColor;
      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      ctx.fillText('⚠ ENVELOPE BOUNDS EXCEEDED', pX + 8, pY + 18);
      ctx.restore();
    }

    // 5mm Edge Safety Clearance Overlay
    if (showMargins) {
      const marginPx = SAFETY_BOUNDS.min_edge_margin * scale;
      ctx.save();
      ctx.strokeStyle = dangerColor;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.2;
      ctx.fillStyle = safeZoneFill;
      const innerW = Math.max(0, pW - 2 * marginPx);
      const innerH = Math.max(0, pH - 2 * marginPx);
      // Shade perimeter danger ring visually
      ctx.beginPath();
      ctx.rect(pX, pY, pW, pH);
      if (innerW > 0 && innerH > 0) {
        ctx.rect(pX + marginPx + innerW, pY + marginPx, -innerW, innerH);
      }
      ctx.fill('evenodd');
      if (innerW > 0 && innerH > 0) {
        ctx.strokeRect(pX + marginPx, pY + marginPx, innerW, innerH);
      }
      ctx.restore();
    }

    // Cooling Channels
    (spec.cooling_channels || []).forEach((c, idx) => {
      const cy = toScreenY(c.y_offset);
      const dia = c.diameter * scale;
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.setLineDash([6, 3]);
      ctx.lineWidth = 1.4;
      ctx.strokeRect(toScreenX(c.inlet_x), cy - dia / 2, (c.outlet_x - c.inlet_x) * scale, dia);
      if (showDimensions) {
        ctx.fillStyle = '#38bdf8';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillText(`COOLING #${idx + 1} ⌀${c.diameter}mm`, toScreenX(10), cy - dia / 2 - 4);
      }
      ctx.restore();
    });

    // Pockets (rectangular & circular — supports pockets[] or singleton pocket)
    const pocketsList =
      spec.pockets && spec.pockets.length > 0
        ? spec.pockets
        : spec.pocket
        ? [spec.pocket]
        : [];

    pocketsList.forEach((p, idx) => {
      const pLen = Number.isFinite(p.length) && p.length > 0 ? p.length : 10;
      const pWid = Number.isFinite(p.width) && p.width > 0 ? p.width : 10;
      const pLeft = toScreenX(p.x - pLen / 2);
      const pTop = toScreenY(p.y + pWid / 2);
      const pWidth = pLen * scale;
      const pHeight = pWid * scale;
      const pRadius = Math.max(0, (p.corner_radius || 4) * scale);

      const pktBreached =
        p.x - pLen / 2 < SAFETY_BOUNDS.min_edge_margin ||
        spec.length_mm - (p.x + pLen / 2) < SAFETY_BOUNDS.min_edge_margin ||
        p.y - pWid / 2 < SAFETY_BOUNDS.min_edge_margin ||
        spec.width_mm - (p.y + pWid / 2) < SAFETY_BOUNDS.min_edge_margin ||
        p.depth >= spec.thickness_mm;

      ctx.save();
      ctx.fillStyle = pktBreached ? 'rgba(239, 68, 68, 0.16)' : 'rgba(255, 255, 255, 0.06)';
      ctx.strokeStyle = pktBreached ? dangerColor : featureColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      if (p.type === 'circular') {
        ctx.ellipse(pLeft + pWidth / 2, pTop + pHeight / 2, pWidth / 2, pHeight / 2, 0, 0, Math.PI * 2);
      } else {
        ctx.roundRect(pLeft, pTop, pWidth, pHeight, pRadius);
      }
      ctx.fill();
      ctx.stroke();

      // Hatch lines
      ctx.clip();
      ctx.strokeStyle = pktBreached ? 'rgba(239, 68, 68, 0.25)' : 'rgba(161, 161, 170, 0.18)';
      ctx.lineWidth = 1;
      for (let hx = pLeft - pHeight; hx < pLeft + pWidth + pHeight; hx += 12) {
        ctx.beginPath();
        ctx.moveTo(hx, pTop + pHeight);
        ctx.lineTo(hx + pHeight, pTop);
        ctx.stroke();
      }
      ctx.restore();

      if (showDimensions) {
        ctx.fillStyle = pktBreached ? dangerColor : '#e4e4e7';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillText(`PKT #${idx + 1}: ${p.length}×${p.width} Z-${p.depth}mm`, pLeft + 6, pTop + 14);
      }
    });

    // Holes with Centerlines, Clearance Ring & Edge Breach Highlights
    (spec.holes || []).forEach((h, idx) => {
      const safeDia = Number.isFinite(h.diameter) && h.diameter > 0 ? h.diameter : 2;
      const hX = toScreenX(Number.isFinite(h.x) ? h.x : 0);
      const hY = toScreenY(Number.isFinite(h.y) ? h.y : 0);
      const hRadius = (safeDia / 2) * scale;

      const edgeX1 = h.x - h.diameter / 2;
      const edgeX2 = spec.length_mm - (h.x + h.diameter / 2);
      const edgeY1 = h.y - h.diameter / 2;
      const edgeY2 = spec.width_mm - (h.y + h.diameter / 2);
      const isBreached =
        !Number.isFinite(h.diameter) ||
        h.diameter <= 0 ||
        !Number.isFinite(h.x) ||
        !Number.isFinite(h.y) ||
        edgeX1 < SAFETY_BOUNDS.min_edge_margin ||
        edgeX2 < SAFETY_BOUNDS.min_edge_margin ||
        edgeY1 < SAFETY_BOUNDS.min_edge_margin ||
        edgeY2 < SAFETY_BOUNDS.min_edge_margin;

      // Optional 5mm clearance halo around each hole when Margin Guard is ON
      if (showMargins) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(hX, hY, hRadius + SAFETY_BOUNDS.min_edge_margin * scale, 0, Math.PI * 2);
        ctx.strokeStyle = isBreached ? 'rgba(239, 68, 68, 0.7)' : 'rgba(34, 197, 94, 0.25)';
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }

      // Hole bore circle
      ctx.beginPath();
      ctx.arc(hX, hY, hRadius, 0, Math.PI * 2);
      ctx.fillStyle = isBreached ? 'rgba(239, 68, 68, 0.35)' : '#141417';
      ctx.fill();
      ctx.strokeStyle = isBreached ? dangerColor : validStroke;
      ctx.lineWidth = isBreached ? 2.4 : 1.7;
      ctx.stroke();

      // Centerline crosshairs
      ctx.save();
      ctx.strokeStyle = isBreached ? dangerColor : '#71717a';
      ctx.lineWidth = 1;
      const arm = hRadius + 10;
      ctx.beginPath();
      ctx.moveTo(hX - arm, hY);
      ctx.lineTo(hX + arm, hY);
      ctx.moveTo(hX, hY - arm);
      ctx.lineTo(hX, hY + arm);
      ctx.stroke();
      ctx.restore();

      if (showDimensions) {
        ctx.fillStyle = isBreached ? dangerColor : '#e4e4e7';
        ctx.font = '10px "JetBrains Mono", monospace';
        const xStr = Number.isFinite(h.x) ? h.x.toFixed(1) : 'ERR';
        const yStr = Number.isFinite(h.y) ? h.y.toFixed(1) : 'ERR';
        const label = `H${idx + 1} ${h.thread || `⌀${h.diameter}`} (${xStr}, ${yStr})`;
        ctx.fillText(label, hX + hRadius + 6, hY - Math.max(4, hRadius * 0.4));

        if (isBreached) {
          ctx.fillStyle = dangerColor;
          ctx.font = 'bold 10px "JetBrains Mono", monospace';
          ctx.fillText('⚠ EDGE < 5mm', hX + hRadius + 6, hY + 11);
        }
      }
    });

    // Overall Dimension Callouts (Length, Width, Thickness)
    if (showDimensions) {
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = dimColor;
      ctx.fillStyle = dimColor;
      ctx.font = '11px "JetBrains Mono", monospace';

      // Overall Length (bottom)
      const dimY = originY + 28;
      ctx.beginPath();
      ctx.moveTo(pX, originY + 4);
      ctx.lineTo(pX, dimY + 6);
      ctx.moveTo(pX + pW, originY + 4);
      ctx.lineTo(pX + pW, dimY + 6);
      ctx.moveTo(pX, dimY);
      ctx.lineTo(pX + pW, dimY);
      ctx.stroke();
      drawArrow(ctx, pX + 8, dimY, pX, dimY);
      drawArrow(ctx, pX + pW - 8, dimY, pX + pW, dimY);
      ctx.textAlign = 'center';
      ctx.fillText(`${Number.isFinite(spec.length_mm) ? spec.length_mm.toFixed(1) : '0.0'} mm`, pX + pW / 2, dimY - 5);

      // Overall Width (left)
      const dimX = originX - 34;
      ctx.beginPath();
      ctx.moveTo(originX - 4, originY);
      ctx.lineTo(dimX - 6, originY);
      ctx.moveTo(originX - 4, originY - pH);
      ctx.lineTo(dimX - 6, originY - pH);
      ctx.moveTo(dimX, originY);
      ctx.lineTo(dimX, originY - pH);
      ctx.stroke();
      drawArrow(ctx, dimX, originY - 8, dimX, originY);
      drawArrow(ctx, dimX, originY - pH + 8, dimX, originY - pH);

      ctx.save();
      ctx.translate(dimX - 7, originY - pH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillText(`${Number.isFinite(spec.width_mm) ? spec.width_mm.toFixed(1) : '0.0'} mm`, 0, 0);
      ctx.restore();

      // Thickness callout (top-left of stock)
      ctx.textAlign = 'left';
      ctx.fillStyle = validStroke;
      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      ctx.fillText(`Z THICKNESS: ${Number.isFinite(spec.thickness_mm) ? spec.thickness_mm.toFixed(1) : '0.0'} mm`, pX, pY - 10);
    }

    // ISO Title Block (Bottom-Right in logical CSS coordinates)
    drawIsoTitleBlock(ctx, width, height, spec, guardrails, isObsidian);

    ctx.restore();
  }, [spec, guardrails, scale, offset, theme, showMargins, showGrid, showDimensions, canvasSize]);

  useEffect(() => {
    drawBlueprint();
  }, [drawBlueprint]);

  function drawArrow(ctx: CanvasRenderingContext2D, fromX: number, fromY: number, toX: number, toY: number) {
    const headlen = 6;
    const angle = Math.atan2(toY - fromY, toX - fromX);
    ctx.beginPath();
    ctx.moveTo(toX, toY);
    ctx.lineTo(toX - headlen * Math.cos(angle - Math.PI / 6), toY - headlen * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(toX - headlen * Math.cos(angle + Math.PI / 6), toY - headlen * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
  }

  function drawIsoTitleBlock(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    partSpec: PartSpec,
    gr: GuardrailResult,
    isObsidian: boolean
  ) {
    const blockW = Math.min(265, Math.max(210, w * 0.28));
    const blockH = 74;
    const bx = w - blockW - 14;
    const by = h - blockH - 14;

    ctx.save();
    ctx.fillStyle = isObsidian ? 'rgba(20, 20, 23, 0.94)' : 'rgba(10, 31, 68, 0.94)';
    ctx.fillRect(bx, by, blockW, blockH);
    ctx.strokeStyle = isObsidian ? '#27272a' : '#1e40af';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(bx, by, blockW, blockH);

    ctx.beginPath();
    ctx.moveTo(bx, by + 22);
    ctx.lineTo(bx + blockW, by + 22);
    ctx.moveTo(bx, by + 48);
    ctx.lineTo(bx + blockW, by + 48);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 9px "JetBrains Mono", monospace';
    ctx.fillText('VIRTUAL BRIDGE CONNECT · ISO 2768-m', bx + 8, by + 14);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.fillText(partSpec.part_name.substring(0, 28), bx + 8, by + 39);

    ctx.fillStyle = '#a1a1aa';
    ctx.font = '9px "JetBrains Mono", monospace';
    ctx.fillText(`MAT: ${partSpec.material}`, bx + 8, by + 64);

    ctx.textAlign = 'right';
    ctx.fillStyle = gr.isValid ? '#22c55e' : '#ef4444';
    ctx.font = 'bold 9px "JetBrains Mono", monospace';
    ctx.fillText(gr.isValid ? 'GUARDRAIL: PASS' : 'GUARDRAIL: FAIL', bx + blockW - 8, by + 64);

    ctx.restore();
  }

  // Zoom around center helper
  const zoomBy = (factor: number, pivotX?: number, pivotY?: number) => {
    const px = pivotX ?? canvasSize.width / 2;
    const py = pivotY ?? canvasSize.height / 2;
    const nextScale = Math.min(10.0, Math.max(0.25, scale * factor));
    const ratio = nextScale / scale;
    const originX = offset.x;
    const originY = canvasSize.height - offset.y;

    const newOriginX = px - (px - originX) * ratio;
    const newOriginY = py - (py - originY) * ratio;

    setScale(nextScale);
    setOffset({
      x: newOriginX,
      y: canvasSize.height - newOriginY,
    });
  };

  // Mouse pan, cursor readout & zoom handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (rect) {
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const mmX = (mx - offset.x) / scale;
      const mmY = (canvasSize.height - offset.y - my) / scale;
      setCursorMm({ x: mmX, y: mmY });
    }

    if (!isDragging) return;
    setOffset({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleMouseLeave = () => {
    setIsDragging(false);
    setCursorMm(null);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = canvasRef.current?.getBoundingClientRect();
    const px = rect ? e.clientX - rect.left : canvasSize.width / 2;
    const py = rect ? e.clientY - rect.top : canvasSize.height / 2;
    const zoomFactor = e.deltaY < 0 ? 1.14 : 0.88;
    zoomBy(zoomFactor, px, py);
  };

  const exportCanvasAsPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `${spec.part_name}_2D_Blueprint.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="w-full bg-[#141417] rounded-xl overflow-hidden border border-[#27272a] flex flex-col">
      {/* Top Toolbar */}
      <div className="bg-[#09090b] border-b border-[#27272a] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 text-xs font-mono">
          <span
            className={`w-2 h-2 rounded-full ${
              guardrails.isValid ? 'bg-[#22c55e]' : 'bg-[#ef4444]'
            }`}
          />
          <span className="font-bold text-white">2D CAD BLUEPRINT</span>
          <span className="text-[#71717a]">|</span>
          <span className="text-[#a1a1aa] tabular-nums">
            {spec.length_mm} × {spec.width_mm} × {spec.thickness_mm} mm · {spec.holes.length} hole(s)
          </span>
        </div>

        {/* Interactive 2D Tools */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
          <button
            type="button"
            onClick={() => zoomBy(1.2)}
            title="Zoom In"
            className="px-2 py-1.5 rounded-lg bg-[#141417] hover:bg-[#1c1c21] border border-[#27272a] text-[#e4e4e7] hover:text-white transition flex items-center gap-1"
          >
            <ZoomIn className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Zoom +</span>
          </button>
          <button
            type="button"
            onClick={() => zoomBy(0.82)}
            title="Zoom Out"
            className="px-2 py-1.5 rounded-lg bg-[#141417] hover:bg-[#1c1c21] border border-[#27272a] text-[#e4e4e7] hover:text-white transition flex items-center gap-1"
          >
            <ZoomOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Zoom -</span>
          </button>
          <button
            type="button"
            onClick={resetFit}
            title="Reset Fit to Full Part Bounds"
            className="px-2.5 py-1.5 rounded-lg bg-[#141417] hover:bg-[#1c1c21] border border-[#27272a] text-white transition flex items-center gap-1"
          >
            <Maximize2 className="w-3.5 h-3.5 text-[#dc2626]" />
            <span>Reset Fit</span>
          </button>

          <div className="w-px h-4 bg-[#27272a] mx-0.5" />

          <button
            type="button"
            onClick={() => setShowDimensions((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border transition flex items-center gap-1.5 ${
              showDimensions
                ? 'bg-[#1c1c21] border-[#dc2626] text-white font-semibold'
                : 'bg-[#141417] border-[#27272a] text-[#a1a1aa] hover:text-white'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" />
            <span>Dimensions</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border transition flex items-center gap-1.5 ${
              showGrid
                ? 'bg-[#1c1c21] border-[#dc2626] text-white font-semibold'
                : 'bg-[#141417] border-[#27272a] text-[#a1a1aa] hover:text-white'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span>Grid</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMargins((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border transition flex items-center gap-1.5 ${
              showMargins
                ? 'bg-[#dc2626]/15 border-[#ef4444]/60 text-[#ef4444] font-semibold'
                : 'bg-[#141417] border-[#27272a] text-[#a1a1aa] hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>5mm Clearance</span>
          </button>

          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'obsidian' ? 'blueprint' : 'obsidian'))}
            className="px-2.5 py-1.5 rounded-lg bg-[#141417] hover:bg-[#1c1c21] border border-[#27272a] text-[#a1a1aa] hover:text-white transition"
          >
            {theme === 'obsidian' ? 'Drafting Blue' : 'Obsidian'}
          </button>

          <button
            type="button"
            onClick={exportCanvasAsPng}
            title="Download Blueprint PNG"
            className="px-2.5 py-1.5 rounded-lg bg-[#dc2626] hover:bg-[#ef4444] text-white font-bold transition flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PNG</span>
          </button>
        </div>
      </div>

      {/* Responsive Wide Canvas Container */}
      <div ref={containerRef} className="relative w-full h-[460px] min-h-[420px] bg-[#09090b]">
        <canvas
          ref={canvasRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseLeave}
          onWheel={handleWheel}
          style={{ width: '100%', height: '100%', display: 'block' }}
          className="cursor-grab active:cursor-grabbing"
        />
      </div>

      {/* Live Cursor Coordinate Readout & Legend Footer */}
      <div className="bg-[#09090b] border-t border-[#27272a] px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-[#a1a1aa] tabular-nums">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5 text-white font-semibold">
            <Crosshair className="w-3.5 h-3.5 text-[#dc2626]" />
            <span>
              Cursor (G54):{' '}
              {cursorMm
                ? `X ${cursorMm.x.toFixed(1)} mm · Y ${cursorMm.y.toFixed(1)} mm`
                : 'Move cursor over part'}
            </span>
          </span>
          <span>Zoom: {(scale * 100).toFixed(0)}%</span>
          <span className="text-[#71717a]">Drag to pan · Scroll to zoom</span>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-[#ef4444]" /> Edge Danger Zone (&lt;5mm)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-[#22c55e]" /> Valid Geometry
          </span>
        </div>
      </div>
    </div>
  );
};
