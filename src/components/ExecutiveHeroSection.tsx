import React from 'react';
import { LionEmblem } from './LionEmblem';
import {
  ArrowDown,
  Calculator,
  Play,
  Layers,
  AlertTriangle,
  DollarSign,
  TrendingUp,
} from 'lucide-react';

interface ExecutiveHeroSectionProps {
  onJumpToDemo: () => void;
  onJumpToRoi: () => void;
}

export const ExecutiveHeroSection: React.FC<ExecutiveHeroSectionProps> = ({
  onJumpToDemo,
  onJumpToRoi,
}) => {
  return (
    <section className="bg-[#141417] border border-[#27272a] rounded-xl p-6 sm:p-8 lg:p-10 space-y-8">
      {/* Top Lead: What This Web App Is + Direct Flow CTAs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-[#27272a]">
        <div className="max-w-3xl space-y-3.5">
          <div className="flex items-center gap-3">
            <LionEmblem className="w-10 h-10 shrink-0" />
            <div>
              <p className="text-[11px] font-mono font-bold text-[#dc2626] uppercase tracking-wider">
                1. What This Web App Is
              </p>
              <p className="text-xs font-mono text-[#a1a1aa]">
                Virtual Bridge Connect · AI-Assisted CAD/CAM Spec-to-G-Code Platform
              </p>
            </div>
          </div>

          <h1 className="text-2xl sm:text-4xl font-sans font-extrabold text-white tracking-tight leading-tight text-balance">
            Turn Part Specs &amp; Client Files Into Safety-Checked CNC{' '}
            <span className="text-[#dc2626]">.gcode</span> in Minutes
          </h1>

          <p className="text-sm sm:text-base text-[#e4e4e7] leading-relaxed">
            <span className="font-semibold text-white">Virtual Bridge Connect</span> is an AI-assisted CAD/CAM specification-to-G-code testing and validation web app for machining and engineering teams—turning part descriptions and uploaded files into structured JSON specs, deterministic safety checks, 2D blueprints, and downloadable CNC G-code in minutes without manual bottlenecks or login barriers.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0 lg:w-72">
          <button
            type="button"
            onClick={onJumpToDemo}
            className="w-full px-5 py-3.5 rounded-xl bg-[#dc2626] hover:bg-[#ef4444] text-white font-mono text-xs font-bold transition flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Play className="w-4 h-4" />
            <span>Test in Quick-Test Studio</span>
            <ArrowDown className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onJumpToRoi}
            className="w-full px-5 py-3 rounded-xl bg-[#09090b] hover:bg-[#1c1c21] text-white border border-[#27272a] hover:border-[#dc2626] font-mono text-xs font-semibold transition flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Calculator className="w-4 h-4 text-[#dc2626]" />
            <span>Calculate Yearly Savings</span>
          </button>
        </div>
      </div>

      {/* Clear 4-Part Breakdown Grid: What It Does, Why You Need This, How You Save Money, Per-Year / Per-Job Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Part 2: What It Does */}
        <article className="bg-[#09090b] border border-[#27272a] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-mono font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#dc2626]" />
              <span>2. What It Does</span>
            </h2>
            <span className="text-[11px] font-mono text-[#71717a]">4-Step Automated Pipeline</span>
          </div>
          <ul className="space-y-2.5 text-xs text-[#e4e4e7] leading-relaxed">
            <li className="flex items-start gap-2">
              <span className="font-mono font-bold text-[#dc2626] shrink-0">01.</span>
              <span>
                Reads part specifications from text prompts or uploaded client files and structures them into clean part JSON (<span className="font-mono text-white">part_name</span>, <span className="font-mono text-white">material</span>, dimensions, holes, pocket).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-mono font-bold text-[#dc2626] shrink-0">02.</span>
              <span>
                Runs deterministic safety guardrails (dimension limits, certified material rules, minimum 5.0mm hole edge clearance) before generating machine code.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-mono font-bold text-[#dc2626] shrink-0">03.</span>
              <span>
                Renders a 2D visual layout and generates downloadable CNC G-code (<span className="font-mono text-white">G21</span>, <span className="font-mono text-white">G90</span>, hole/pocket moves, <span className="font-mono text-white">M30</span>).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-mono font-bold text-[#dc2626] shrink-0">04.</span>
              <span>
                Guides users step by step with a toggleable <span className="font-mono text-white">Guided Steps (ON/OFF)</span> helper so anyone can test and export <span className="font-mono text-white">.gcode</span> smoothly.
              </span>
            </li>
          </ul>
        </article>

        {/* Part 3: Why You Need This */}
        <article className="bg-[#09090b] border border-[#27272a] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-mono font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#ef4444]" />
              <span>3. Why You Need This</span>
            </h2>
            <span className="text-[11px] font-mono text-[#71717a]">The Business Problem</span>
          </div>
          <ul className="space-y-2.5 text-xs text-[#e4e4e7] leading-relaxed">
            <li className="flex items-start gap-2">
              <span className="font-mono font-bold text-[#ef4444] shrink-0">·</span>
              <span>
                <span className="font-semibold text-white">Eliminates Prep Bottlenecks:</span> Manual quoting, spec translation, and G-code setup take too long and tie up skilled engineers and operators on repetitive prep work.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-mono font-bold text-[#ef4444] shrink-0">·</span>
              <span>
                <span className="font-semibold text-white">Prevents Expensive Shop-Floor Losses:</span> A single calculation or edge-clearance mistake can ruin raw material, waste machine hours, delay deliveries, and hurt client trust.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-mono font-bold text-[#22c55e] shrink-0">·</span>
              <span>
                <span className="font-semibold text-white">Instant Visual Proof for Clients:</span> Giving clients and stakeholders a fast, visual, guardrail-checked workflow proves speed and reliability immediately.
              </span>
            </li>
          </ul>
        </article>

        {/* Part 4A: How You Save Money (3 Concrete Ways) */}
        <article className="bg-[#09090b] border border-[#27272a] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-mono font-bold text-white flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-[#22c55e]" />
              <span>4. How You Save Money</span>
            </h2>
            <span className="text-[11px] font-mono text-[#22c55e]">3 Direct Cost Drivers</span>
          </div>
          <ol className="space-y-2.5 text-xs text-[#e4e4e7] leading-relaxed">
            <li className="flex items-start gap-2">
              <span className="font-mono font-bold text-[#22c55e] shrink-0">1.</span>
              <span>
                <span className="font-semibold text-white">Less Engineer / Programmer Hours Spent on Prep:</span> Cuts repetitive spec-to-setup time per part so staff spend hours instead of full days on routine jobs.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-mono font-bold text-[#22c55e] shrink-0">2.</span>
              <span>
                <span className="font-semibold text-white">Fewer Scrap, Rework &amp; Machine-Crash Losses:</span> Deterministic safety guardrails catch bad dimensions or unsafe hole spacing <em>before</em> G-code is generated and run on expensive material or equipment.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-mono font-bold text-[#22c55e] shrink-0">3.</span>
              <span>
                <span className="font-semibold text-white">Faster Job Turnaround &amp; Higher Capacity:</span> Completing jobs faster lets your shop or engineering team take on more billable orders without immediately adding headcount.
              </span>
            </li>
          </ol>
        </article>

        {/* Part 4B: Typical Savings Per Year & Per Job Snapshot */}
        <article className="bg-[#09090b] border border-[#22c55e]/40 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-mono font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#22c55e]" />
              <span>Typical Savings Snapshot</span>
            </h2>
            <span className="text-[11px] font-mono text-[#a1a1aa]">120 jobs/mo · 45m → 5m</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="bg-[#141417] border border-[#27272a] rounded-lg p-3">
              <div className="text-[11px] font-mono text-[#a1a1aa]">Saved / Year</div>
              <div className="text-xl sm:text-2xl font-mono font-extrabold text-[#22c55e] tabular-nums mt-0.5">
                $55,200
              </div>
            </div>
            <div className="bg-[#141417] border border-[#27272a] rounded-lg p-3">
              <div className="text-[11px] font-mono text-[#a1a1aa]">Saved / Job</div>
              <div className="text-xl sm:text-2xl font-mono font-extrabold text-white tabular-nums mt-0.5">
                $38.33
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1 bg-[#141417] border border-[#27272a] rounded-lg p-3">
              <div className="text-[11px] font-mono text-[#a1a1aa]">Hours / Year</div>
              <div className="text-xl sm:text-2xl font-mono font-extrabold text-[#dc2626] tabular-nums mt-0.5">
                960 hrs
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs font-mono">
            <span className="text-[#a1a1aa]">Adjust with your own shop numbers below:</span>
            <button
              type="button"
              onClick={onJumpToRoi}
              className="text-[#dc2626] hover:text-[#ef4444] font-bold transition whitespace-nowrap"
            >
              Open Interactive Calculator ↓
            </button>
          </div>
        </article>
      </div>
    </section>
  );
};
