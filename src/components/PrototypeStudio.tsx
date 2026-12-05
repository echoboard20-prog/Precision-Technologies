import React, { useState, useMemo, useEffect, useRef } from 'react';
import { PartSpec, MaterialType, PartJobStatus } from '../types/cad';
import { runDeterministicGuardrails, SAFETY_BOUNDS } from '../engine/guardrails';
import { generateGCode } from '../engine/gcode';
import { INDUSTRIAL_PRESETS } from '../engine/presets';
import {
  deterministicMockParser,
  parseUploadedSpecFile,
  MAX_UPLOAD_BYTES,
  SUPPORTED_SPEC_EXTENSIONS,
} from '../engine/cadNormalizer';
import { GuidedStepsBanner, GuidedStepIndex, GuidedWorkflowState } from './GuidedStepsBanner';
import { BlueprintCanvas } from './BlueprintCanvas';
import { PartViewer3D } from './PartViewer3D';
import { GCodeConsole } from './GCodeConsole';
import { GuardrailReport } from './GuardrailReport';
import {
  Play,
  Sliders,
  Box,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Upload,
  FileText,
  X,
  Cpu,
  Compass,
} from 'lucide-react';

interface PrototypeStudioProps {
  selectedPresetTrigger?: { id: string; seq: number } | null;
  onGuardrailsChange?: (isValid: boolean) => void;
  guidedStepsEnabled: boolean;
  onToggleGuidedSteps: () => void;
}

export const PrototypeStudio: React.FC<PrototypeStudioProps> = ({
  selectedPresetTrigger,
  onGuardrailsChange,
  guidedStepsEnabled,
  onToggleGuidedSteps,
}) => {
  // Pure in-memory active specification state (cleanly replaced on every run/upload)
  const [spec, setSpec] = useState<PartSpec>(INDUSTRIAL_PRESETS[0].spec);
  const [promptInput, setPromptInput] = useState<string>(
    'Aluminum 6061 plate 150mm by 100mm, 12mm thick, with 4 corner M10 holes'
  );
  const [isParsing, setIsParsing] = useState(false);
  const [parserEngine, setParserEngine] = useState<'local' | 'ai'>('local');
  const [parseSource, setParseSource] = useState<'ai' | 'deterministic' | 'preset' | 'file'>('preset');
  const [parseWarning, setParseWarning] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [uploadedFileNote, setUploadedFileNote] = useState<{
    filename: string;
    summary: string;
  } | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [activeVisualizer, setActiveVisualizer] = useState<'wide' | '2d' | '3d' | 'dual'>('wide');
  const [showManualTuning, setShowManualTuning] = useState(false);

  // Real-state workflow progress for Guided Steps
  const [isSpecParsed, setIsSpecParsed] = useState<boolean>(true);
  const [hasReviewedOutput, setHasReviewedOutput] = useState<boolean>(false);
  const [hasExportedGcode, setHasExportedGcode] = useState<boolean>(false);

  // Guided Steps section refs
  const promptRef = useRef<HTMLDivElement | null>(null);
  const guardrailRef = useRef<HTMLDivElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const gcodeRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!selectedPresetTrigger) return;
    const found = INDUSTRIAL_PRESETS.find((p) => p.id === selectedPresetTrigger.id);
    if (found) {
      setSpec(JSON.parse(JSON.stringify(found.spec)));
      setPromptInput(found.rawPrompt);
      setParseSource('preset');
      setParseWarning(null);
      setParseError(null);
      setUploadedFileNote(null);
      setIsSpecParsed(true);
      setHasReviewedOutput(false);
      setHasExportedGcode(false);
    }
  }, [selectedPresetTrigger]);

  // Run deterministic safety guardrails AFTER parsing and BEFORE G-code generation
  const guardrails = useMemo(() => {
    return runDeterministicGuardrails(spec);
  }, [spec]);

  useEffect(() => {
    onGuardrailsChange?.(guardrails.isValid);
  }, [guardrails.isValid, onGuardrailsChange]);

  const jobStatus: PartJobStatus = guardrails.isValid ? 'GCODE_READY' : 'REJECTED';

  const { output: gcodeData, toolpathSegments } = useMemo(() => {
    if (!guardrails.isValid) {
      return { output: null, toolpathSegments: [] };
    }
    return generateGCode(spec);
  }, [spec, guardrails.isValid]);

  const hasSpecInput = Boolean(promptInput.trim() || uploadedFileNote);

  const guidedWorkflow: GuidedWorkflowState = useMemo(
    () => ({
      hasSpecInput,
      isSpecParsed,
      guardrailsValid: guardrails.isValid,
      guardrailErrors: guardrails.errors,
      hasReviewedOutput,
      hasExportedGcode,
    }),
    [hasSpecInput, isSpecParsed, guardrails.isValid, guardrails.errors, hasReviewedOutput, hasExportedGcode]
  );

  const activeGuidedStep: GuidedStepIndex = !hasSpecInput
    ? 1
    : !isSpecParsed
    ? 2
    : !guardrails.isValid
    ? 3
    : !hasReviewedOutput && !hasExportedGcode
    ? 4
    : 5;

  const applyParsedSpec = (
    nextSpec: PartSpec,
    source: 'ai' | 'deterministic' | 'preset' | 'file'
  ) => {
    setSpec(nextSpec);
    setParseSource(source);
    setIsSpecParsed(true);
    setHasReviewedOutput(false);
    setHasExportedGcode(false);
  };

  const executePromptParse = async (rawPrompt: string, sourceOverride?: 'file') => {
    if (!rawPrompt.trim()) {
      setParseError('Specification prompt is empty. Enter a part description or upload a spec file.');
      return;
    }

    setIsParsing(true);
    setParseError(null);
    setParseWarning(null);

    try {
      if (parserEngine === 'local') {
        const nextSpec = deterministicMockParser(rawPrompt);
        applyParsedSpec(nextSpec, sourceOverride || 'deterministic');
        return;
      }

      try {
        const res = await fetch('/api/cad/parse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: rawPrompt,
            useHighThinking: true,
            forceOfflineMock: false,
          }),
        });

        const data = await res.json();
        if (!res.ok || !data.success || !data.spec) {
          throw new Error(data.error || `Server responded with HTTP ${res.status}`);
        }

        if (data.warning) {
          setParseWarning(data.warning);
        }
        applyParsedSpec(
          data.spec,
          sourceOverride || (data.source === 'gemini-ai' ? 'ai' : 'deterministic')
        );
      } catch (fetchErr: any) {
        const fallbackSpec = deterministicMockParser(rawPrompt);
        setParseWarning(
          `AI parser unavailable (${fetchErr?.message || 'offline'}); parsed locally via deterministic engine.`
        );
        applyParsedSpec(fallbackSpec, sourceOverride || 'deterministic');
      }
    } catch (err: any) {
      setParseError(err?.message || 'Unexpected error during CAD/CAM specification parsing.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleRunPipeline = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setUploadedFileNote(null);
    await executePromptParse(promptInput);
  };

  // Real client file upload handler (.json, .csv, .txt, .md, .step, .stp, .dxf)
  const handleSpecFile = async (file: File | undefined | null) => {
    if (!file) return;
    setParseError(null);
    setParseWarning(null);

    if (file.size === 0) {
      setParseError(`Uploaded file "${file.name}" is empty (0 bytes).`);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setParseError(
        `Uploaded file "${file.name}" (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds the 2 MB spec limit.`
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    try {
      const content = await file.text();
      const parsed = parseUploadedSpecFile(file.name, content);

      setUploadedFileNote({
        filename: parsed.filename,
        summary: parsed.summary,
      });

      if (parsed.prompt) {
        setPromptInput(parsed.prompt);
      }

      if (parsed.mode === 'direct_spec' && parsed.spec) {
        applyParsedSpec(parsed.spec, 'file');
      } else if (parsed.mode === 'prompt_text' && parsed.prompt) {
        await executePromptParse(parsed.prompt, 'file');
      }
    } catch (err: any) {
      setUploadedFileNote(null);
      setParseError(err?.message || `Failed to parse uploaded file "${file.name}".`);
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleLoadPreset = (presetId: string) => {
    const found = INDUSTRIAL_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setSpec(JSON.parse(JSON.stringify(found.spec)));
      setPromptInput(found.rawPrompt);
      setParseSource('preset');
      setParseWarning(null);
      setParseError(null);
      setUploadedFileNote(null);
      setIsSpecParsed(true);
      setHasReviewedOutput(false);
      setHasExportedGcode(false);
    }
  };

  const handleAutoFix = () => {
    const fixed = JSON.parse(JSON.stringify(spec)) as PartSpec;

    if (!SAFETY_BOUNDS.allowed_materials.includes(fixed.material)) {
      fixed.material = 'Aluminum_6061';
    }

    fixed.length_mm = Math.max(
      SAFETY_BOUNDS.min_length,
      Math.min(SAFETY_BOUNDS.max_length, Number.isFinite(fixed.length_mm) ? fixed.length_mm : 150)
    );
    fixed.width_mm = Math.max(
      SAFETY_BOUNDS.min_width,
      Math.min(SAFETY_BOUNDS.max_width, Number.isFinite(fixed.width_mm) ? fixed.width_mm : 100)
    );
    fixed.thickness_mm = Math.max(
      SAFETY_BOUNDS.min_thickness,
      Math.min(SAFETY_BOUNDS.max_thickness, Number.isFinite(fixed.thickness_mm) ? fixed.thickness_mm : 12)
    );

    fixed.holes.forEach((h) => {
      if (!Number.isFinite(h.diameter) || h.diameter <= 0) h.diameter = 10;
      const radius = h.diameter / 2;
      const minX = radius + SAFETY_BOUNDS.min_edge_margin;
      const maxX = Math.max(minX, fixed.length_mm - radius - SAFETY_BOUNDS.min_edge_margin);
      const minY = radius + SAFETY_BOUNDS.min_edge_margin;
      const maxY = Math.max(minY, fixed.width_mm - radius - SAFETY_BOUNDS.min_edge_margin);

      h.x = Math.max(minX, Math.min(maxX, Number.isFinite(h.x) ? h.x : minX));
      h.y = Math.max(minY, Math.min(maxY, Number.isFinite(h.y) ? h.y : minY));
      if (!Number.isFinite(h.depth) || h.depth <= 0 || h.depth > fixed.thickness_mm) {
        h.depth = fixed.thickness_mm;
      }
    });

    const maxFeed = SAFETY_BOUNDS.material_max_feeds[fixed.material] || SAFETY_BOUNDS.max_feed_rate;
    if (
      !Number.isFinite(fixed.machining_strategy.feed_rate_mm_min) ||
      fixed.machining_strategy.feed_rate_mm_min > maxFeed
    ) {
      fixed.machining_strategy.feed_rate_mm_min = maxFeed;
    } else if (fixed.machining_strategy.feed_rate_mm_min < SAFETY_BOUNDS.min_feed_rate) {
      fixed.machining_strategy.feed_rate_mm_min = SAFETY_BOUNDS.min_feed_rate;
    }

    if (
      !Number.isFinite(fixed.machining_strategy.spindle_speed_rpm) ||
      fixed.machining_strategy.spindle_speed_rpm > SAFETY_BOUNDS.max_spindle_speed
    ) {
      fixed.machining_strategy.spindle_speed_rpm = SAFETY_BOUNDS.max_spindle_speed;
    } else if (fixed.machining_strategy.spindle_speed_rpm < SAFETY_BOUNDS.min_spindle_speed) {
      fixed.machining_strategy.spindle_speed_rpm = SAFETY_BOUNDS.min_spindle_speed;
    }

    setSpec(fixed);
    setIsSpecParsed(true);
    setHasExportedGcode(false);
  };

  const handleSelectGuidedStep = (step: GuidedStepIndex) => {
    if (step === 4 || step === 5) {
      if (guardrails.isValid && gcodeData) {
        setHasReviewedOutput(true);
      }
    }
    const targetRef =
      step === 1 || step === 2
        ? promptRef
        : step === 3
        ? guardrailRef
        : step === 4
        ? previewRef
        : gcodeRef;
    targetRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Toggleable Real-State 5-Step Guided Walkthrough */}
      {guidedStepsEnabled && (
        <GuidedStepsBanner
          workflow={guidedWorkflow}
          onSelectStep={handleSelectGuidedStep}
          onTurnOff={onToggleGuidedSteps}
        />
      )}

      {/* Steps 1 & 2: Spec Input / File Upload + Parse & Validate */}
      <section
        ref={promptRef}
        className={`bg-[#141417] border rounded-xl p-5 transition ${
          guidedStepsEnabled && (activeGuidedStep === 1 || activeGuidedStep === 2)
            ? 'border-[#dc2626]'
            : 'border-[#27272a]'
        }`}
      >
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 mb-4">
          <div>
            <p className="text-xs font-mono text-[#a1a1aa] flex items-center gap-2">
              <Cpu className="w-3.5 h-3.5 text-[#dc2626]" />
              <span>
                Local In-Memory Studio · Zero Backend / Zero Login · Source:{' '}
                {parseSource === 'ai'
                  ? 'AI Parser'
                  : parseSource === 'file'
                  ? 'Client File Spec'
                  : parseSource === 'preset'
                  ? 'Preset Template'
                  : 'Local Deterministic Parser'}
              </span>
            </p>
            <h1 className="text-xl sm:text-2xl font-sans font-extrabold text-white mt-0.5">
              Part Specification & G-Code Validator
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {!guidedStepsEnabled && (
              <button
                type="button"
                onClick={onToggleGuidedSteps}
                className="px-2.5 py-1.5 rounded-lg text-xs font-mono bg-[#09090b] text-[#a1a1aa] hover:text-white border border-[#27272a] hover:border-[#dc2626] transition flex items-center gap-1.5 mr-1 whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5 text-[#dc2626]" />
                <span>Guided Steps: OFF</span>
              </button>
            )}
            <span className="text-xs font-mono text-[#a1a1aa] mr-1">Presets:</span>
            {INDUSTRIAL_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleLoadPreset(preset.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-mono transition border whitespace-nowrap ${
                  spec.part_name === preset.spec.part_name
                    ? 'bg-[#dc2626] text-white border-[#dc2626] font-bold'
                    : 'bg-[#09090b] text-[#a1a1aa] hover:text-white border-[#27272a]'
                }`}
              >
                {preset.name.split(':')[0]}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleRunPipeline}>
          <div className="relative flex flex-col sm:flex-row gap-3">
            <textarea
              value={promptInput}
              onChange={(e) => {
                setPromptInput(e.target.value);
                setIsSpecParsed(false);
                setHasReviewedOutput(false);
                setHasExportedGcode(false);
              }}
              placeholder="e.g., Aluminum 6061 plate 150mm by 100mm, 12mm thick, with 4 corner M10 holes"
              rows={2}
              className="flex-1 bg-[#09090b] border border-[#27272a] rounded-xl p-3.5 font-mono text-sm text-white placeholder:text-[#71717a] focus:outline-none focus:border-[#dc2626] transition resize-none"
            />
            <button
              type="submit"
              disabled={isParsing}
              className={`px-6 py-3 rounded-xl bg-[#dc2626] hover:bg-[#ef4444] disabled:opacity-50 text-white font-mono text-xs font-bold transition flex items-center justify-center gap-2 whitespace-nowrap shrink-0 ${
                guidedStepsEnabled && activeGuidedStep === 2 ? 'ring-2 ring-white/80' : ''
              }`}
            >
              {isParsing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Parsing...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>Parse &amp; Validate</span>
                </>
              )}
            </button>
          </div>

          {/* Client File Upload Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFile(false);
              handleSpecFile(e.dataTransfer.files?.[0]);
            }}
            className={`mt-3 rounded-xl border border-dashed px-4 py-3 flex flex-wrap items-center justify-between gap-3 transition ${
              isDraggingFile
                ? 'border-[#dc2626] bg-[#dc2626]/10'
                : 'border-[#27272a] bg-[#09090b]'
            }`}
          >
            <div className="flex items-center gap-2.5 text-xs font-mono">
              <Upload className="w-4 h-4 text-[#dc2626] shrink-0" />
              <span className="text-white font-semibold">Upload Client Spec File</span>
              <span className="text-[#71717a]">
                ({SUPPORTED_SPEC_EXTENSIONS.join(', ')} · drag & drop or browse)
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept={SUPPORTED_SPEC_EXTENSIONS.join(',')}
                onChange={(e) => handleSpecFile(e.target.files?.[0])}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isParsing}
                className="px-3 py-1.5 rounded-lg bg-[#141417] hover:bg-[#1c1c21] border border-[#27272a] hover:border-[#dc2626] text-xs font-mono text-white transition flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5 text-[#dc2626]" />
                <span>Choose File</span>
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-[#a1a1aa]">
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setShowManualTuning(!showManualTuning)}
                className="flex items-center gap-1.5 text-white hover:text-[#ef4444] transition"
              >
                <Sliders className="w-3.5 h-3.5 text-[#dc2626]" />
                <span>
                  {showManualTuning ? 'Hide Manual Geometry Controls' : 'Manual Geometry Controls'}
                </span>
              </button>

              <div className="flex items-center gap-1 p-0.5 bg-[#09090b] border border-[#27272a] rounded-lg">
                <button
                  type="button"
                  onClick={() => setParserEngine('local')}
                  className={`px-2 py-0.5 rounded text-[11px] transition whitespace-nowrap ${
                    parserEngine === 'local'
                      ? 'bg-[#dc2626] text-white font-bold'
                      : 'text-[#a1a1aa] hover:text-white'
                  }`}
                >
                  Local Parser
                </button>
                <button
                  type="button"
                  onClick={() => setParserEngine('ai')}
                  className={`px-2 py-0.5 rounded text-[11px] transition whitespace-nowrap ${
                    parserEngine === 'ai'
                      ? 'bg-[#dc2626] text-white font-bold'
                      : 'text-[#a1a1aa] hover:text-white'
                  }`}
                >
                  AI Proxy
                </button>
              </div>
            </div>

            <span className="tabular-nums">
              Active Stock: {spec.length_mm} × {spec.width_mm} × {spec.thickness_mm} mm · {spec.material}
            </span>
          </div>
        </form>

        {uploadedFileNote && (
          <div className="mt-3 p-2.5 bg-[#22c55e]/10 border border-[#22c55e]/40 rounded-lg text-xs font-mono text-[#22c55e] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                <span className="font-bold">{uploadedFileNote.filename}:</span> {uploadedFileNote.summary}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setUploadedFileNote(null)}
              aria-label="Clear file note"
              className="text-[#a1a1aa] hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {parseError && (
          <div className="mt-3 p-3 bg-[#dc2626]/10 border border-[#ef4444]/40 rounded-lg text-xs font-mono text-[#ef4444] flex items-center gap-2">
            <XCircle className="w-4 h-4 shrink-0" />
            <span>{parseError}</span>
          </div>
        )}
        {parseWarning && (
          <div className="mt-3 p-2.5 bg-amber-950/30 border border-amber-500/40 rounded-lg text-xs font-mono text-amber-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{parseWarning}</span>
          </div>
        )}
      </section>

      {/* Collapsible Manual Parameter Tuning */}
      {showManualTuning && (
        <section className="bg-[#141417] border border-[#27272a] rounded-xl p-5">
          <h3 className="text-sm font-mono font-bold text-white mb-3">
            Manual Parametric Controls
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div>
              <label className="text-[11px] font-mono text-[#a1a1aa] block mb-1">Part Name</label>
              <input
                type="text"
                value={spec.part_name}
                onChange={(e) => {
                  setSpec({ ...spec, part_name: e.target.value });
                  setIsSpecParsed(true);
                  setHasExportedGcode(false);
                }}
                className="w-full bg-[#09090b] border border-[#27272a] rounded px-2.5 py-1.5 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="text-[11px] font-mono text-[#a1a1aa] block mb-1">Material</label>
              <select
                value={
                  SAFETY_BOUNDS.allowed_materials.includes(spec.material)
                    ? spec.material
                    : '__uncertified__'
                }
                onChange={(e) => {
                  if (e.target.value !== '__uncertified__') {
                    setSpec({ ...spec, material: e.target.value as MaterialType });
                    setIsSpecParsed(true);
                    setHasExportedGcode(false);
                  }
                }}
                className="w-full bg-[#09090b] border border-[#27272a] rounded px-2.5 py-1.5 text-xs font-mono text-white"
              >
                {!SAFETY_BOUNDS.allowed_materials.includes(spec.material) && (
                  <option value="__uncertified__">{spec.material} (Uncertified)</option>
                )}
                {SAFETY_BOUNDS.allowed_materials.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-mono text-[#a1a1aa] block mb-1">Length X (mm)</label>
              <input
                type="number"
                value={spec.length_mm}
                onChange={(e) => {
                  setSpec({ ...spec, length_mm: parseFloat(e.target.value) || 0 });
                  setIsSpecParsed(true);
                  setHasExportedGcode(false);
                }}
                className="w-full bg-[#09090b] border border-[#27272a] rounded px-2.5 py-1.5 text-xs font-mono text-white tabular-nums"
              />
            </div>
            <div>
              <label className="text-[11px] font-mono text-[#a1a1aa] block mb-1">Width Y (mm)</label>
              <input
                type="number"
                value={spec.width_mm}
                onChange={(e) => {
                  setSpec({ ...spec, width_mm: parseFloat(e.target.value) || 0 });
                  setIsSpecParsed(true);
                  setHasExportedGcode(false);
                }}
                className="w-full bg-[#09090b] border border-[#27272a] rounded px-2.5 py-1.5 text-xs font-mono text-white tabular-nums"
              />
            </div>
            <div>
              <label className="text-[11px] font-mono text-[#a1a1aa] block mb-1">Thickness Z (mm)</label>
              <input
                type="number"
                value={spec.thickness_mm}
                onChange={(e) => {
                  setSpec({ ...spec, thickness_mm: parseFloat(e.target.value) || 0 });
                  setIsSpecParsed(true);
                  setHasExportedGcode(false);
                }}
                className="w-full bg-[#09090b] border border-[#27272a] rounded px-2.5 py-1.5 text-xs font-mono text-white tabular-nums"
              />
            </div>
            <div>
              <label className="text-[11px] font-mono text-[#a1a1aa] block mb-1">Feed (mm/min)</label>
              <input
                type="number"
                value={spec.machining_strategy.feed_rate_mm_min}
                onChange={(e) => {
                  setSpec({
                    ...spec,
                    machining_strategy: {
                      ...spec.machining_strategy,
                      feed_rate_mm_min: parseFloat(e.target.value) || 0,
                    },
                  });
                  setIsSpecParsed(true);
                  setHasExportedGcode(false);
                }}
                className="w-full bg-[#09090b] border border-[#27272a] rounded px-2.5 py-1.5 text-xs font-mono text-white tabular-nums"
              />
            </div>
          </div>
        </section>
      )}

      {/* Step 3: Deterministic Safety Guardrails */}
      <div
        ref={guardrailRef}
        className={`rounded-xl ${
          guidedStepsEnabled && activeGuidedStep === 3 ? 'ring-1 ring-[#dc2626] p-1 -m-1' : ''
        }`}
      >
        <GuardrailReport guardrails={guardrails} onAutoFix={handleAutoFix} />
      </div>

      {/* Step 4: 2D Blueprint & 3D CNC Part Visualizers */}
      <section
        ref={previewRef}
        onClick={() => {
          if (isSpecParsed && guardrails.isValid) {
            setHasReviewedOutput(true);
          }
        }}
        className={`space-y-3 rounded-xl ${
          guidedStepsEnabled && activeGuidedStep === 4 ? 'ring-1 ring-[#dc2626] p-2 -m-2' : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Box className="w-5 h-5 text-[#dc2626]" />
            <h2 className="text-base font-sans font-bold text-white">
              2D Blueprint & 3D CNC Part Visualizers
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-[#141417] border border-[#27272a] p-1 rounded-lg text-xs font-mono">
            <button
              type="button"
              onClick={() => setActiveVisualizer('wide')}
              className={`px-3 py-1 rounded transition whitespace-nowrap ${
                activeVisualizer === 'wide' ? 'bg-[#dc2626] text-white font-bold' : 'text-[#a1a1aa] hover:text-white'
              }`}
            >
              Wide Stacked
            </button>
            <button
              type="button"
              onClick={() => setActiveVisualizer('2d')}
              className={`px-3 py-1 rounded transition whitespace-nowrap ${
                activeVisualizer === '2d' ? 'bg-[#dc2626] text-white font-bold' : 'text-[#a1a1aa] hover:text-white'
              }`}
            >
              2D Blueprint
            </button>
            <button
              type="button"
              onClick={() => setActiveVisualizer('3d')}
              className={`px-3 py-1 rounded transition whitespace-nowrap ${
                activeVisualizer === '3d' ? 'bg-[#dc2626] text-white font-bold' : 'text-[#a1a1aa] hover:text-white'
              }`}
            >
              3D Viewer
            </button>
            <button
              type="button"
              onClick={() => setActiveVisualizer('dual')}
              className={`px-3 py-1 rounded transition whitespace-nowrap ${
                activeVisualizer === 'dual' ? 'bg-[#dc2626] text-white font-bold' : 'text-[#a1a1aa] hover:text-white'
              }`}
            >
              Side-by-Side
            </button>
          </div>
        </div>

        <div
          className={`grid gap-5 ${
            activeVisualizer === 'dual' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {(activeVisualizer === 'wide' || activeVisualizer === 'dual' || activeVisualizer === '2d') && (
            <BlueprintCanvas spec={spec} guardrails={guardrails} />
          )}
          {(activeVisualizer === 'wide' || activeVisualizer === 'dual' || activeVisualizer === '3d') && (
            <PartViewer3D
              spec={spec}
              guardrails={guardrails}
              toolpathSegments={toolpathSegments}
            />
          )}
        </div>
      </section>

      {/* Step 5: CNC G-Code Console (Copy & Download .gcode highlighted when ready) */}
      <div
        ref={gcodeRef}
        onClick={() => {
          if (isSpecParsed && guardrails.isValid) {
            setHasReviewedOutput(true);
          }
        }}
        className={`rounded-xl ${
          guidedStepsEnabled && activeGuidedStep === 5 ? 'ring-1 ring-[#22c55e] p-1 -m-1' : ''
        }`}
      >
        <GCodeConsole
          spec={spec}
          guardrails={guardrails}
          gcodeData={gcodeData}
          jobStatus={jobStatus}
          guidedHighlight={guidedStepsEnabled && isSpecParsed && guardrails.isValid && Boolean(gcodeData)}
          onCopyGCode={() => {
            setHasReviewedOutput(true);
            setHasExportedGcode(true);
          }}
          onDownloadGCode={() => {
            setHasReviewedOutput(true);
            setHasExportedGcode(true);
          }}
        />
      </div>
    </div>
  );
};
