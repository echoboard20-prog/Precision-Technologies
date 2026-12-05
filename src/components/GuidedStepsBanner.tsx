import React from 'react';
import { Check, Compass, X, AlertTriangle, ArrowRight, Download } from 'lucide-react';

export type GuidedStepIndex = 1 | 2 | 3 | 4 | 5;

export interface GuidedWorkflowState {
  hasSpecInput: boolean;
  isSpecParsed: boolean;
  guardrailsValid: boolean;
  guardrailErrors: string[];
  hasReviewedOutput: boolean;
  hasExportedGcode: boolean;
}

interface GuidedStepsBannerProps {
  workflow: GuidedWorkflowState;
  onSelectStep: (step: GuidedStepIndex) => void;
  onTurnOff: () => void;
}

export const GuidedStepsBanner: React.FC<GuidedStepsBannerProps> = ({
  workflow,
  onSelectStep,
  onTurnOff,
}) => {
  const {
    hasSpecInput,
    isSpecParsed,
    guardrailsValid,
    guardrailErrors,
    hasReviewedOutput,
    hasExportedGcode,
  } = workflow;

  // Determine real active step from live workflow state
  const activeStep: GuidedStepIndex = !hasSpecInput
    ? 1
    : !isSpecParsed
    ? 2
    : !guardrailsValid
    ? 3
    : !hasReviewedOutput && !hasExportedGcode
    ? 4
    : 5;

  // Single clear Next Action cue for the active state
  const nextActionCue: string = !hasSpecInput
    ? 'Next: Upload a client file (.txt, .json, .csv) or enter part dimensions, then click Parse.'
    : !isSpecParsed
    ? 'Next: Click Parse & Validate to extract structured JSON parameters.'
    : !guardrailsValid
    ? `Next: Fix guardrail error — ${guardrailErrors[0] || 'Adjust dimensions or hole edge margins'} (or click Auto-Clamp).`
    : !hasReviewedOutput && !hasExportedGcode
    ? 'Next: Inspect the 2D part layout and generated G-code lines below, then download .gcode.'
    : !hasExportedGcode
    ? 'Next: Click Download .gcode (or Copy G-Code) below to save your validated CNC program.'
    : 'Done: .gcode file exported — transfer to your CNC controller, verify offsets, and dry-run before cutting.';

  const steps: {
    step: GuidedStepIndex;
    title: string;
    subtitle: string;
    completed: boolean;
    failed?: boolean;
  }[] = [
    {
      step: 1,
      title: '1. Add Spec / Upload File',
      subtitle: hasSpecInput ? 'Spec input loaded' : 'Enter prompt or drop file',
      completed: hasSpecInput,
    },
    {
      step: 2,
      title: '2. Parse Spec',
      subtitle: isSpecParsed ? 'Structured JSON ready' : 'Click Parse & Validate',
      completed: hasSpecInput && isSpecParsed,
    },
    {
      step: 3,
      title: '3. Check Safety Guardrails',
      subtitle:
        hasSpecInput && isSpecParsed
          ? guardrailsValid
            ? 'All bounds & 5mm edges pass'
            : `${guardrailErrors.length} violation(s) blocking export`
          : 'Waiting for parsed JSON',
      completed: hasSpecInput && isSpecParsed && guardrailsValid,
      failed: hasSpecInput && isSpecParsed && !guardrailsValid,
    },
    {
      step: 4,
      title: '4. Review 2D & G-Code',
      subtitle:
        hasSpecInput && isSpecParsed && guardrailsValid
          ? hasReviewedOutput || hasExportedGcode
            ? 'Layout & G-code reviewed'
            : 'Inspect 2D blueprint & lines'
          : 'Locked until guardrails pass',
      completed: hasSpecInput && isSpecParsed && guardrailsValid && (hasReviewedOutput || hasExportedGcode),
    },
    {
      step: 5,
      title: '5. Download & Use G-Code',
      subtitle:
        hasSpecInput && isSpecParsed && guardrailsValid
          ? hasExportedGcode
            ? 'Exported — ready for CNC'
            : 'Download .gcode or Copy'
          : 'Blocked until guardrails pass',
      completed: hasSpecInput && isSpecParsed && guardrailsValid && hasExportedGcode,
    },
  ];

  const showGcodeUsageGuide = hasSpecInput && isSpecParsed && guardrailsValid;

  return (
    <section
      aria-label="Guided Steps Walkthrough"
      className="bg-[#141417] border border-[#27272a] rounded-xl p-4 sm:p-5 mb-6 space-y-3.5"
    >
      {/* Top Bar: Title + Hide Control */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-[#dc2626] shrink-0" />
          <span className="text-xs font-mono font-bold text-white tracking-wide">
            Guided Steps Walkthrough
          </span>
          <span className="text-xs font-mono text-[#71717a]">
            · Step {activeStep} of 5
          </span>
        </div>

        <button
          type="button"
          onClick={onTurnOff}
          className="text-xs font-mono text-[#a1a1aa] hover:text-white flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#09090b] border border-[#27272a] hover:border-[#3f3f46] transition whitespace-nowrap shrink-0"
        >
          <X className="w-3.5 h-3.5" />
          <span>Turn OFF</span>
        </button>
      </div>

      {/* Single Clear "Next Action" Cue */}
      <div
        className={`px-3.5 py-2.5 rounded-lg border text-xs font-mono flex items-center gap-2.5 ${
          activeStep === 3 && !guardrailsValid
            ? 'bg-[#dc2626]/10 border-[#ef4444]/50 text-[#ef4444]'
            : hasExportedGcode && showGcodeUsageGuide
            ? 'bg-[#22c55e]/10 border-[#22c55e]/40 text-[#22c55e]'
            : 'bg-[#09090b] border-[#27272a] text-white'
        }`}
      >
        {activeStep === 3 && !guardrailsValid ? (
          <AlertTriangle className="w-4 h-4 shrink-0" />
        ) : (
          <ArrowRight className="w-4 h-4 text-[#dc2626] shrink-0" />
        )}
        <span className="font-semibold leading-snug">{nextActionCue}</span>
      </div>

      {/* 5-Step Interactive Progress Track */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
        {steps.map((item) => {
          const isActive = item.step === activeStep;
          return (
            <button
              key={item.step}
              type="button"
              onClick={() => onSelectStep(item.step)}
              className={`text-left px-3 py-2.5 rounded-lg border transition flex flex-col justify-between gap-1 ${
                item.failed
                  ? 'bg-[#dc2626]/10 border-[#ef4444] text-white'
                  : isActive
                  ? 'bg-[#1c1c21] border-[#dc2626] text-white'
                  : item.completed
                  ? 'bg-[#09090b] border-[#22c55e]/50 text-[#e4e4e7]'
                  : 'bg-[#09090b] border-[#27272a] text-[#a1a1aa] hover:text-white hover:border-[#3f3f46]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 w-full">
                <span className="text-xs font-mono font-semibold truncate">{item.title}</span>
                {item.completed ? (
                  <Check className="w-3.5 h-3.5 text-[#22c55e] shrink-0" />
                ) : item.failed ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-[#ef4444] shrink-0" />
                ) : (
                  <span
                    className={`text-[11px] font-mono tabular-nums shrink-0 ${
                      isActive ? 'text-[#ef4444] font-bold' : 'text-[#71717a]'
                    }`}
                  >
                    {item.step}/5
                  </span>
                )}
              </div>
              <span className="text-[11px] font-mono text-[#71717a] truncate w-full">
                {item.subtitle}
              </span>
            </button>
          );
        })}
      </div>

      {/* Step 5 Ready-to-Use G-Code Instructions (or Guardrail Blocked Notice) */}
      {showGcodeUsageGuide ? (
        <div className="bg-[#09090b] border border-[#22c55e]/40 rounded-lg px-3.5 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs font-mono">
          <div className="space-y-1 text-[#e4e4e7]">
            <div className="text-[#22c55e] font-bold flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5" />
              <span>Step 5 — How to Download &amp; Use Your G-Code:</span>
            </div>
            <div className="text-[11px] text-[#a1a1aa] leading-relaxed">
              1. Click <span className="text-white font-semibold">Download .gcode</span> to save the file. ·{' '}
              2. Transfer the <span className="text-white">.gcode</span> file to your CNC controller / CAM simulator. ·{' '}
              3. Verify machine zero/offsets and dry-run before cutting.
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectStep(5)}
            className="px-3 py-1.5 rounded-lg bg-[#dc2626] hover:bg-[#ef4444] text-white font-bold text-xs whitespace-nowrap shrink-0 transition"
          >
            Jump to Download .gcode
          </button>
        </div>
      ) : (
        hasSpecInput &&
        isSpecParsed &&
        !guardrailsValid && (
          <div className="bg-[#dc2626]/10 border border-[#ef4444]/40 rounded-lg px-3.5 py-2.5 text-xs font-mono text-[#ef4444]">
            <span className="font-bold">Step 5 Locked:</span> Download .gcode is disabled until all safety guardrail errors in Step 3 are resolved.
          </div>
        )
      )}
    </section>
  );
};
