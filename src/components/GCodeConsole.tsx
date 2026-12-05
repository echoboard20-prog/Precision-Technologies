import React, { useState } from 'react';
import { PartSpec, GuardrailResult, GCodeOutput, PartJobStatus } from '../types/cad';
import { generateSolidWorksMacro, generatePythonCadScript } from '../engine/solidworks';
import {
  Copy,
  Check,
  Download,
  FileCode,
  ShieldAlert,
  ShieldCheck,
  Clock,
  Layers,
  Sliders,
  Wrench,
  Ban,
} from 'lucide-react';

interface GCodeConsoleProps {
  spec: PartSpec;
  guardrails: GuardrailResult;
  gcodeData: GCodeOutput | null;
  jobStatus: PartJobStatus;
  guidedHighlight?: boolean;
  onCopyGCode?: () => void;
  onDownloadGCode?: () => void;
}

export const GCodeConsole: React.FC<GCodeConsoleProps> = ({
  spec,
  guardrails,
  gcodeData,
  jobStatus,
  guidedHighlight = false,
  onCopyGCode,
  onDownloadGCode,
}) => {
  const [activeTab, setActiveTab] = useState<'gcode' | 'solidworks' | 'python' | 'setup'>('gcode');
  const [copied, setCopied] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const solidworksCode = generateSolidWorksMacro(spec);
  const pythonCode = generatePythonCadScript(spec);

  const getCurrentContent = (): string => {
    if (!guardrails.isValid || !gcodeData) {
      return [
        '; ==============================================================================',
        '; G-CODE GENERATION BLOCKED BY DETERMINISTIC GUARDRAILS',
        `; PART STATUS: ${jobStatus}`,
        '; ==============================================================================',
        ...guardrails.errors.map((err, i) => `; [ERR-${i + 1}] ${err}`),
        ';',
        '; Fix the geometry bounds above or click "Auto-Clamp To Safe Margins".',
      ].join('\n');
    }

    switch (activeTab) {
      case 'gcode':
        return gcodeData.code;
      case 'solidworks':
        return solidworksCode;
      case 'python':
        return pythonCode;
      case 'setup':
        return `======================================================
VIRTUAL BRIDGE CONNECT - CNC OPERATOR SETUP SHEET
======================================================
PART NAME:         ${spec.part_name}
JOB STATUS:        ${jobStatus}
MATERIAL:          ${spec.material}
STOCK BILLET:      ${spec.length_mm} x ${spec.width_mm} x ${spec.thickness_mm} mm
WORK OFFSET:       G54 (X0 Y0 at Lower-Left, Z0 at Top of Stock)
ESTIMATED RUNTIME: ${Math.floor(gcodeData.estimatedTimeSec / 60)} min ${gcodeData.estimatedTimeSec % 60} sec
TOTAL G-CODE LINES:${gcodeData.lineCount}

TOOLING LIST:
${gcodeData.toolList.map((t) => `  * ${t}`).join('\n')}

SPEEDS & FEEDS SUMMARY:
  * Cutting Feed:   ${spec.machining_strategy.feed_rate_mm_min} mm/min
  * Plunge Feed:    ${spec.machining_strategy.plunge_rate_mm_min} mm/min
  * Spindle Speed:  ${spec.machining_strategy.spindle_speed_rpm} RPM
  * Flood Coolant:  ${spec.machining_strategy.coolant ? 'ENABLED (M08)' : 'OFF'}
======================================================`;
    }
  };

  const handleCopy = async () => {
    if (!guardrails.isValid || !gcodeData) {
      setExportNotice('Copy blocked: Guardrails must pass before copying machine code.');
      setTimeout(() => setExportNotice(null), 3000);
      return;
    }
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(getCurrentContent());
      setCopied(true);
      onCopyGCode?.();
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setExportNotice('Clipboard blocked by browser permissions — use Download .gcode instead.');
      setTimeout(() => setExportNotice(null), 3500);
    }
  };

  const handleDownload = () => {
    if (!guardrails.isValid || !gcodeData) {
      setExportNotice('Download blocked: Fix the guardrail safety errors first.');
      setTimeout(() => setExportNotice(null), 3000);
      return;
    }

    const content = getCurrentContent();
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    let filename = `${spec.part_name}`;
    if (activeTab === 'gcode') filename += '.gcode';
    else if (activeTab === 'solidworks') filename += '.swp';
    else if (activeTab === 'python') filename += '.py';
    else filename += '_Setup_Sheet.txt';

    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    onDownloadGCode?.();
  };

  const renderHighlightedGCode = (code: string) => {
    return code.split('\n').map((line, idx) => {
      if (line.startsWith(';')) {
        return (
          <div key={idx} className="text-[#ef4444] font-mono text-[13px] leading-5">
            <span className="w-9 inline-block text-[#52525b] select-none text-right pr-3 tabular-nums">
              {idx + 1}
            </span>
            <span>{line}</span>
          </div>
        );
      }
      if (line.startsWith('(') || line.startsWith('%') || line.startsWith("'") || line.startsWith('#')) {
        return (
          <div key={idx} className="text-[#71717a] font-mono text-[13px] leading-5">
            <span className="w-9 inline-block text-[#52525b] select-none text-right pr-3 tabular-nums">
              {idx + 1}
            </span>
            <span className="italic">{line}</span>
          </div>
        );
      }

      const parts = line.split(/(\s+)/);
      return (
        <div key={idx} className="font-mono text-[13px] leading-5 text-[#e4e4e7] hover:bg-[#141417] px-1 rounded">
          <span className="w-9 inline-block text-[#52525b] select-none text-right pr-3 tabular-nums">
            {idx + 1}
          </span>
          {parts.map((part, pIdx) => {
            if (/^G\d+/i.test(part)) {
              return <span key={pIdx} className="text-white font-semibold">{part}</span>;
            }
            if (/^M\d+/i.test(part)) {
              return <span key={pIdx} className="text-[#ef4444] font-semibold">{part}</span>;
            }
            if (/^[XYZ]-?\d+(\.\d+)?/i.test(part)) {
              return <span key={pIdx} className="text-[#22c55e]">{part}</span>;
            }
            if (/^[FS]-?\d+(\.\d+)?/i.test(part)) {
              return <span key={pIdx} className="text-amber-400 font-medium">{part}</span>;
            }
            if (/^[TIHQDR]-?\d+(\.\d+)?/i.test(part)) {
              return <span key={pIdx} className="text-[#a1a1aa]">{part}</span>;
            }
            return <span key={pIdx}>{part}</span>;
          })}
        </div>
      );
    });
  };

  return (
    <div className="w-full bg-[#141417] border border-[#27272a] rounded-xl overflow-hidden flex flex-col">
      {/* Safety Gate Banner */}
      {!guardrails.isValid || !gcodeData ? (
        <div className="bg-[#dc2626]/10 border-b border-[#dc2626]/40 px-4 py-3 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-[#ef4444] shrink-0 mt-0.5" />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-[#ef4444] font-mono">
                G-Code Output Blocked · Status: {jobStatus}
              </span>
            </div>
            <ul className="mt-1.5 space-y-1">
              {guardrails.errors.map((err, i) => (
                <li key={i} className="text-xs font-mono text-white">
                  · {err}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="bg-[#22c55e]/10 border-b border-[#22c55e]/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#22c55e] shrink-0" />
            <span className="text-xs font-mono font-bold text-[#22c55e]">
              Guardrails Passed · Status: {jobStatus}
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono text-[#a1a1aa] tabular-nums">
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-white" />
              Est. Time: {Math.floor(gcodeData.estimatedTimeSec / 60)}m {gcodeData.estimatedTimeSec % 60}s
            </span>
            <span className="flex items-center gap-1">
              <FileCode className="w-3.5 h-3.5 text-white" />
              {gcodeData.lineCount} Lines
            </span>
          </div>
        </div>
      )}

      {exportNotice && (
        <div className="bg-[#dc2626]/15 border-b border-[#dc2626]/30 px-4 py-2 text-xs font-mono text-[#ef4444] flex items-center gap-2">
          <Ban className="w-4 h-4 shrink-0" />
          <span>{exportNotice}</span>
        </div>
      )}

      {/* Tabs & Actions */}
      <div className="bg-[#09090b] border-b border-[#27272a] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 bg-[#141417] rounded-lg p-1 border border-[#27272a]">
          <button
            type="button"
            onClick={() => setActiveTab('gcode')}
            className={`px-3 py-1 rounded text-xs font-mono transition flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'gcode'
                ? 'bg-[#dc2626] text-white font-bold'
                : 'text-[#a1a1aa] hover:text-white'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            <span>CNC G-Code (.gcode)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('solidworks')}
            className={`px-3 py-1 rounded text-xs font-mono transition flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'solidworks'
                ? 'bg-[#dc2626] text-white font-bold'
                : 'text-[#a1a1aa] hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>SolidWorks (.swp)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('python')}
            className={`px-3 py-1 rounded text-xs font-mono transition flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'python'
                ? 'bg-[#dc2626] text-white font-bold'
                : 'text-[#a1a1aa] hover:text-white'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>CadQuery (.py)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('setup')}
            className={`px-3 py-1 rounded text-xs font-mono transition flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'setup'
                ? 'bg-[#dc2626] text-white font-bold'
                : 'text-[#a1a1aa] hover:text-white'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>Setup Sheet</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!guardrails.isValid || !gcodeData}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition border whitespace-nowrap ${
              guardrails.isValid && gcodeData
                ? 'bg-[#141417] hover:bg-[#1c1c21] text-white border-[#27272a]'
                : 'bg-[#09090b] text-[#52525b] border-[#27272a] cursor-not-allowed'
            }`}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#22c55e]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            disabled={!guardrails.isValid || !gcodeData}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold transition whitespace-nowrap ${
              guardrails.isValid && gcodeData
                ? 'bg-[#dc2626] hover:bg-[#ef4444] text-white'
                : 'bg-[#141417] text-[#52525b] cursor-not-allowed border border-[#27272a]'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              Download {activeTab === 'gcode' ? '.gcode' : activeTab === 'solidworks' ? '.swp' : activeTab === 'python' ? '.py' : '.txt'}
            </span>
          </button>
        </div>
      </div>

      {/* Code Area */}
      <div className="relative bg-[#09090b] p-4 max-h-[400px] overflow-y-auto">
        {activeTab === 'gcode' || !guardrails.isValid || !gcodeData ? (
          <div>{renderHighlightedGCode(getCurrentContent())}</div>
        ) : (
          <pre className="font-mono text-xs text-[#e4e4e7] leading-relaxed overflow-x-auto whitespace-pre">
            {getCurrentContent()}
          </pre>
        )}
      </div>

      {/* Footer Info */}
      <div className="bg-[#141417] border-t border-[#27272a] px-4 py-2 flex flex-wrap items-center justify-between text-xs font-mono text-[#a1a1aa] tabular-nums">
        <div className="flex items-center gap-4">
          <span>Active Tools: {gcodeData ? gcodeData.toolList.length : 0}</span>
          <span>Feed: {spec.machining_strategy.feed_rate_mm_min} mm/min</span>
          <span>Spindle: {spec.machining_strategy.spindle_speed_rpm} RPM</span>
        </div>
        <div className="text-[#71717a]">Metric G21 · Absolute G90 · Fanuc / Haas Compatible</div>
      </div>
    </div>
  );
};
