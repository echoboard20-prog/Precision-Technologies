import React, { useState } from 'react';
import { LionEmblem } from './LionEmblem';
import {
  ChevronDown,
  ChevronUp,
  HelpCircle,
  BookOpen,
  ShieldCheck,
  Compass,
  CheckSquare,
  Square,
  ArrowRight,
} from 'lucide-react';

interface InstructionsSupportProps {
  guidedStepsEnabled: boolean;
  onToggleGuidedSteps: () => void;
  onGoToStudio: () => void;
}

export const InstructionsSupport: React.FC<InstructionsSupportProps> = ({
  guidedStepsEnabled,
  onToggleGuidedSteps,
  onGoToStudio,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [checklist, setChecklist] = useState({
    clamping: true,
    offsets: true,
    estop: true,
    dryrun: false,
  });

  const faqs = [
    {
      q: 'What client file formats are supported for upload?',
      a: 'The Studio supports UTF-8 .json, .csv, .txt, .md, .step, .stp, and .dxf specification files up to 2 MB. Structured .json and .csv files map directly into geometric parameters; empty, binary, or malformed files are rejected cleanly without affecting the current preview.',
    },
    {
      q: 'Why was my part marked REJECTED with G-code generation blocked?',
      a: 'Virtual Bridge Connect runs deterministic JavaScript physical guardrails before compiling G-code. Check that length is 10–1000mm, width is 10–800mm, thickness is 1–200mm, material is certified (Aluminum_6061, Steel_1018, Brass_C360, Delrin, Tool_Steel_D2), and every hole edge (center ± radius) is at least 5.0mm inside the part boundary. Use "Auto-Clamp To Safe Margins" to repair edge breaches instantly.',
    },
    {
      q: 'Does this demo send or store part specs in an external database?',
      a: 'No. This local-only demo runs all parsing, guardrail validation, 2D/3D rendering, and G-code compilation directly in browser memory. Loading a new prompt, preset, or file cleanly replaces the active part without persistent job history.',
    },
    {
      q: 'How do I test immediately without any API keys or setup?',
      a: 'No login, database, or API keys are required. Type a part prompt, select a preset, or drop a .json / .csv / .txt spec file in Quick-Test Studio and click Parse & Validate.',
    },
  ];

  const manualSteps = [
    {
      num: '01',
      title: 'Enter, Upload, or Load a Part Specification',
      body: 'Describe your part in plain English, click a 1-click preset, or drag-and-drop a client .json, .csv, .txt, .step, or .dxf spec file. Each run cleanly replaces the active part in memory.',
    },
    {
      num: '02',
      title: 'Audit Deterministic Safety Guardrails',
      body: 'Every parsed specification is validated against physical CNC bounds (≤1000×800×200mm), certified materials, feed/spindle limits, and the ≥5.0mm edge clearance rule before G-code is generated.',
    },
    {
      num: '03',
      title: 'Inspect 2D CAD Blueprint & 3D CNC Viewer',
      body: 'Verify X/Y hole coordinates, pockets, and edge danger zones on the ISO 2D blueprint or inspect toolpath playback in the interactive 3D WebGL viewer. Click Auto-Clamp if any violation appears.',
    },
    {
      num: '04',
      title: 'Copy or Download Validated .gcode',
      body: 'Once status reaches GCODE_READY, copy or download the millimeter CNC program (G21, G90, G17, spindle RPM, drilling & pocket cycles, M30). Unsafe specs keep export locked until repaired.',
    },
  ];

  return (
    <div className="space-y-8 pb-12">
      {/* Header Card with Lion Emblem & Guided Steps Control */}
      <section className="bg-[#141417] border border-[#27272a] rounded-xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <LionEmblem className="w-12 h-12 shrink-0" />
          <div>
            <p className="text-xs font-mono text-[#a1a1aa]">
              Virtual Bridge Connect · Documentation & Operator Support
            </p>
            <h1 className="text-2xl sm:text-3xl font-sans font-extrabold text-white mt-1">
              Full Instructions & Support Center
            </h1>
            <p className="text-sm text-[#a1a1aa] mt-1.5 max-w-2xl">
              Step-by-step quick-testing guide, troubleshooting answers for file uploads and guardrail rejections, and shop-floor safety protocols.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleGuidedSteps}
            className="px-4 py-2.5 rounded-lg bg-[#09090b] border border-[#27272a] hover:border-[#dc2626] text-xs font-mono text-white transition flex items-center gap-2 whitespace-nowrap"
          >
            <Compass className="w-4 h-4 text-[#dc2626]" />
            <span>Guided Steps:</span>
            <span className={guidedStepsEnabled ? 'text-[#22c55e] font-bold' : 'text-[#a1a1aa] font-bold'}>
              {guidedStepsEnabled ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={onGoToStudio}
            className="px-4 py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#ef4444] text-white font-mono text-xs font-bold transition flex items-center gap-2 whitespace-nowrap"
          >
            <span>Open Quick-Test Studio</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Step-by-Step User Manual */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#dc2626]" />
          <h2 className="text-lg font-sans font-bold text-white">
            Quick-Testing User Manual
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {manualSteps.map((step) => (
            <div
              key={step.num}
              className="bg-[#141417] border border-[#27272a] rounded-xl p-5 space-y-2"
            >
              <div className="text-xs font-mono font-bold text-[#dc2626] tabular-nums">
                {step.num}. {step.title}
              </div>
              <p className="text-sm text-[#a1a1aa] leading-relaxed">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Troubleshooting FAQ */}
      <section className="bg-[#141417] border border-[#27272a] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#27272a] flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-[#dc2626]" />
          <h2 className="text-lg font-sans font-bold text-white">
            Troubleshooting FAQ
          </h2>
        </div>

        <div className="divide-y divide-[#27272a]">
          {faqs.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={idx} className="px-6 py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left"
                >
                  <span className="text-sm font-mono font-semibold text-white">
                    {item.q}
                  </span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#dc2626] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#a1a1aa] shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <p className="mt-3 text-sm text-[#a1a1aa] leading-relaxed">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Shop-Floor Compliance & Pre-Run Safety Checklist */}
      <section className="bg-[#141417] border border-[#27272a] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#22c55e]" />
          <h2 className="text-lg font-sans font-bold text-white">
            Data Privacy & Shop-Floor Operator Responsibility
          </h2>
        </div>
        <p className="text-sm text-[#a1a1aa] leading-relaxed">
          Proprietary part dimensions and generated G-code belong exclusively to your engineering team. While deterministic guardrails enforce safe physical bounds and edge margins, physical vise clamping, G54 work-offset touch-off, and Z-height verification remain the CNC operator's responsibility prior to cycle start.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs font-mono">
          {[
            { key: 'clamping', label: 'Vise clamping pressure & parallels seated' },
            { key: 'offsets', label: 'G54 X/Y datum & tool length offsets verified' },
            { key: 'estop', label: 'E-Stop tested & enclosure doors secured' },
            { key: 'dryrun', label: 'Single-block Z+50mm air-cut dry run completed' },
          ].map((item) => {
            const checked = checklist[item.key as keyof typeof checklist];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  setChecklist((prev) => ({
                    ...prev,
                    [item.key]: !prev[item.key as keyof typeof checklist],
                  }))
                }
                className="flex items-center gap-2.5 p-3 rounded-lg bg-[#09090b] border border-[#27272a] text-left hover:border-[#3f3f46] transition"
              >
                {checked ? (
                  <CheckSquare className="w-4 h-4 text-[#22c55e] shrink-0" />
                ) : (
                  <Square className="w-4 h-4 text-[#71717a] shrink-0" />
                )}
                <span className={checked ? 'text-white' : 'text-[#a1a1aa]'}>{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
