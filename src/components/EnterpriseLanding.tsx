import React from 'react';
import { RoiCalculatorSection, OperationsValueCards } from './RoiCalculatorSection';

interface EnterpriseLandingProps {
  onOpenStudio: () => void;
}

export const EnterpriseLanding: React.FC<EnterpriseLandingProps> = ({ onOpenStudio }) => {
  return (
    <div className="space-y-8 pb-12">
      <RoiCalculatorSection onJumpToDemo={onOpenStudio} />
      <OperationsValueCards />

      {/* Comparison Matrix */}
      <section className="bg-[#141417] border border-[#27272a] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#27272a]">
          <h2 className="text-lg font-sans font-bold text-white">
            Traditional Manual Workflow vs. Virtual Bridge Connect
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#27272a] bg-[#09090b] text-[#a1a1aa]">
                <th className="py-3 px-4">Workflow Stage</th>
                <th className="py-3 px-4">Manual Quoting &amp; Prep</th>
                <th className="py-3 px-4 text-white">Virtual Bridge Connect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#27272a] text-[#e4e4e7]">
              <tr>
                <td className="py-3 px-4 font-semibold">Spec to G-Code Turnaround</td>
                <td className="py-3 px-4 text-[#a1a1aa]">30–90 minutes manual prep</td>
                <td className="py-3 px-4 text-[#22c55e] font-bold">Under 5 minutes end-to-end</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold">Edge Clearance Safety</td>
                <td className="py-3 px-4 text-[#a1a1aa]">Manual visual check</td>
                <td className="py-3 px-4 text-[#22c55e] font-bold">Deterministic 5.0mm edge guard</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold">Validation &amp; CAM Output</td>
                <td className="py-3 px-4 text-[#a1a1aa]">Manual spreadsheets &amp; delays</td>
                <td className="py-3 px-4 text-white font-bold">Instant JSON audit &amp; .gcode export</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold">Invalid Geometry Handling</td>
                <td className="py-3 px-4 text-[#ef4444]">Discovered on shop floor / scrap</td>
                <td className="py-3 px-4 text-[#dc2626] font-bold">Blocked immediately (REJECTED)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
