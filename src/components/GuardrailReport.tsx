import React from 'react';
import { GuardrailResult } from '../types/cad';
import { ShieldCheck, ShieldAlert, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';

interface GuardrailReportProps {
  guardrails: GuardrailResult;
  onAutoFix?: () => void;
}

export const GuardrailReport: React.FC<GuardrailReportProps> = ({ guardrails, onAutoFix }) => {
  return (
    <div className="bg-[#141417] border border-[#27272a] rounded-xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#27272a]">
        <div className="flex items-center gap-3">
          {guardrails.isValid ? (
            <ShieldCheck className="w-5 h-5 text-[#22c55e] shrink-0" />
          ) : (
            <ShieldAlert className="w-5 h-5 text-[#ef4444] shrink-0" />
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-mono font-bold text-white">
                Deterministic Zero-Error Safety Guardrails
              </h3>
              <span
                className={`text-xs font-mono font-bold ${
                  guardrails.isValid ? 'text-[#22c55e]' : 'text-[#ef4444]'
                }`}
              >
                · {guardrails.isValid ? 'PASSED (0 Breaches)' : `${guardrails.errors.length} Violation(s)`}
              </span>
            </div>
            <p className="text-xs text-[#a1a1aa] mt-0.5">
              Hard physical bounds verified before G-code compilation or GCODE_READY assignment.
            </p>
          </div>
        </div>

        {!guardrails.isValid && onAutoFix && (
          <button
            type="button"
            onClick={onAutoFix}
            className="px-3.5 py-2 bg-[#dc2626] hover:bg-[#ef4444] text-white rounded-lg text-xs font-mono font-bold transition whitespace-nowrap"
          >
            Auto-Clamp To Safe Margins
          </button>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {guardrails.checks.map((check) => {
          const isWarn = check.status === 'WARN';
          const isFail = check.status === 'FAIL';

          return (
            <div
              key={check.id}
              className={`p-3.5 rounded-lg border text-xs font-mono flex flex-col justify-between ${
                isFail
                  ? 'bg-[#dc2626]/10 border-[#ef4444]/50 text-white'
                  : isWarn
                  ? 'bg-amber-950/20 border-amber-500/40 text-amber-100'
                  : 'bg-[#09090b] border-[#27272a] text-[#e4e4e7]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-bold text-white">{check.title}</span>
                {isFail ? (
                  <XCircle className="w-4 h-4 text-[#ef4444] shrink-0" />
                ) : isWarn ? (
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[#22c55e] shrink-0" />
                )}
              </div>

              <div className="text-[11px] text-[#a1a1aa] mt-1.5 leading-snug">{check.detail}</div>

              <div className="mt-2.5 pt-2 border-t border-[#27272a] flex items-center justify-between text-[11px] tabular-nums">
                <span className="text-[#71717a]">
                  Measured: <span className="text-[#e4e4e7] font-semibold">{check.measured}</span>
                </span>
                <span className="text-[#71717a]">
                  Limit: <span className="text-[#a1a1aa]">{check.threshold}</span>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
