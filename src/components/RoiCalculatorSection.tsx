import React, { useState } from 'react';
import {
  Calculator,
  DollarSign,
  Clock,
  Zap,
  ArrowDown,
  ShieldCheck,
  Users,
  CheckCircle2,
} from 'lucide-react';

interface RoiCalculatorSectionProps {
  onJumpToDemo: () => void;
}

const ROI_PRESETS = [
  {
    id: 'small',
    label: 'Small Job Shop (60/mo)',
    monthlyJobs: 60,
    manualMins: 40,
    autoMins: 5,
    hourlyCost: 30,
    reworkRate: 8,
    reworkCost: 120,
  },
  {
    id: 'standard',
    label: 'Standard Ops (120/mo)',
    monthlyJobs: 120,
    manualMins: 45,
    autoMins: 5,
    hourlyCost: 35,
    reworkRate: 10,
    reworkCost: 150,
  },
  {
    id: 'enterprise',
    label: 'High-Volume OEM (350/mo)',
    monthlyJobs: 350,
    manualMins: 60,
    autoMins: 5,
    hourlyCost: 45,
    reworkRate: 12,
    reworkCost: 240,
  },
];

export const RoiCalculatorSection: React.FC<RoiCalculatorSectionProps> = ({ onJumpToDemo }) => {
  const [monthlyJobs, setMonthlyJobs] = useState<number>(120);
  const [manualMins, setManualMins] = useState<number>(45);
  const [autoMins, setAutoMins] = useState<number>(5);
  const [hourlyCost, setHourlyCost] = useState<number>(35);
  const [reworkRate, setReworkRate] = useState<number>(10);
  const [reworkCost, setReworkCost] = useState<number>(150);

  const applyPreset = (p: (typeof ROI_PRESETS)[number]) => {
    setMonthlyJobs(p.monthlyJobs);
    setManualMins(p.manualMins);
    setAutoMins(p.autoMins);
    setHourlyCost(p.hourlyCost);
    setReworkRate(p.reworkRate);
    setReworkCost(p.reworkCost);
  };

  // Calculations
  const annualJobs = Math.max(0, monthlyJobs) * 12;
  const safeManualMins = Math.max(1, manualMins);
  const safeAutoMins = Math.max(1, Math.min(safeManualMins, autoMins));
  const minsSavedPerJob = Math.max(0, safeManualMins - autoMins);

  const hoursSavedPerYear = (annualJobs * minsSavedPerJob) / 60;
  const workdaysSavedPerYear = hoursSavedPerYear / 8;
  const workweeksSavedPerYear = hoursSavedPerYear / 40;

  const laborSavedPerYear = hoursSavedPerYear * Math.max(0, hourlyCost);
  const reworkAvoidedPerYear = annualJobs * (Math.max(0, reworkRate) / 100) * Math.max(0, reworkCost);
  const totalMoneySavedPerYear = laborSavedPerYear + reworkAvoidedPerYear;
  const monthlyMoneySaved = totalMoneySavedPerYear / 12;
  const perJobMoneySaved = annualJobs > 0 ? totalMoneySavedPerYear / annualJobs : 0;

  const speedupRatio = safeManualMins / Math.max(1, autoMins);
  const speedupFormatted = Number.isInteger(speedupRatio)
    ? `${speedupRatio}x faster`
    : `${speedupRatio.toFixed(1)}x faster`;

  const clampNum = (val: string, min: number, max: number, fallback: number) => {
    const parsed = parseFloat(val);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.max(min, Math.min(max, parsed));
  };

  return (
    <section
      id="roi-calculator"
      className="scroll-mt-20 bg-[#141417] border border-[#27272a] rounded-xl p-6 sm:p-8 space-y-6"
    >
      {/* Header + Presets */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Calculator className="w-5 h-5 text-[#dc2626] shrink-0 mt-1" />
          <div>
            <p className="text-xs font-mono text-[#a1a1aa]">
              Interactive Business Case · Annual &amp; Per-Job Financial Impact
            </p>
            <h2 className="text-xl sm:text-2xl font-sans font-extrabold text-white mt-0.5">
              Estimated Money Saved &amp; Time Saved Calculator
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-mono text-[#a1a1aa] mr-1">Presets:</span>
          {ROI_PRESETS.map((p) => {
            const isSelected =
              monthlyJobs === p.monthlyJobs &&
              manualMins === p.manualMins &&
              autoMins === p.autoMins &&
              hourlyCost === p.hourlyCost &&
              reworkRate === p.reworkRate &&
              reworkCost === p.reworkCost;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border transition whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#dc2626] border-[#dc2626] text-white font-bold'
                    : 'bg-[#09090b] border-[#27272a] text-[#a1a1aa] hover:text-white'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Adjustable Inputs (Left) & Prominent Output Cards (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Input Controls with Sliders + Numeric Boxes */}
        <div className="lg:col-span-7 bg-[#09090b] border border-[#27272a] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
          {/* 1. Monthly Jobs */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-mono">
              <label htmlFor="roi-monthly-jobs" className="text-[#e4e4e7]">
                Monthly jobs / parts
              </label>
              <input
                id="roi-monthly-jobs"
                type="number"
                min={1}
                max={2000}
                value={monthlyJobs}
                onChange={(e) => setMonthlyJobs(clampNum(e.target.value, 1, 2000, 1))}
                className="w-20 bg-[#141417] border border-[#27272a] rounded px-2 py-1 text-right text-xs font-mono font-bold text-white tabular-nums focus:outline-none focus:border-[#dc2626]"
              />
            </div>
            <input
              type="range"
              min={10}
              max={600}
              step={5}
              value={Math.min(600, monthlyJobs)}
              onChange={(e) => setMonthlyJobs(parseInt(e.target.value, 10))}
              className="w-full accent-[#dc2626] cursor-pointer h-1.5 bg-[#27272a] rounded-lg"
            />
          </div>

          {/* 2. Manual Prep Time (mins) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-mono">
              <label htmlFor="roi-manual-mins" className="text-[#e4e4e7]">
                Manual prep / job (mins)
              </label>
              <input
                id="roi-manual-mins"
                type="number"
                min={1}
                max={480}
                value={manualMins}
                onChange={(e) => setManualMins(clampNum(e.target.value, 1, 480, 5))}
                className="w-20 bg-[#141417] border border-[#27272a] rounded px-2 py-1 text-right text-xs font-mono font-bold text-white tabular-nums focus:outline-none focus:border-[#dc2626]"
              />
            </div>
            <input
              type="range"
              min={5}
              max={180}
              step={5}
              value={Math.min(180, manualMins)}
              onChange={(e) => setManualMins(parseInt(e.target.value, 10))}
              className="w-full accent-[#dc2626] cursor-pointer h-1.5 bg-[#27272a] rounded-lg"
            />
          </div>

          {/* 3. Automated Time (mins) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-mono">
              <label htmlFor="roi-auto-mins" className="text-[#e4e4e7]">
                Automated VBC time (mins)
              </label>
              <input
                id="roi-auto-mins"
                type="number"
                min={1}
                max={120}
                value={autoMins}
                onChange={(e) => setAutoMins(clampNum(e.target.value, 1, 120, 1))}
                className="w-20 bg-[#141417] border border-[#27272a] rounded px-2 py-1 text-right text-xs font-mono font-bold text-[#22c55e] tabular-nums focus:outline-none focus:border-[#dc2626]"
              />
            </div>
            <input
              type="range"
              min={1}
              max={30}
              step={1}
              value={Math.min(30, autoMins)}
              onChange={(e) => setAutoMins(parseInt(e.target.value, 10))}
              className="w-full accent-[#22c55e] cursor-pointer h-1.5 bg-[#27272a] rounded-lg"
            />
          </div>

          {/* 4. Hourly Staff Cost */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-mono">
              <label htmlFor="roi-hourly-cost" className="text-[#e4e4e7]">
                Staff hourly cost ($/hr)
              </label>
              <input
                id="roi-hourly-cost"
                type="number"
                min={5}
                max={300}
                value={hourlyCost}
                onChange={(e) => setHourlyCost(clampNum(e.target.value, 5, 300, 15))}
                className="w-20 bg-[#141417] border border-[#27272a] rounded px-2 py-1 text-right text-xs font-mono font-bold text-white tabular-nums focus:outline-none focus:border-[#dc2626]"
              />
            </div>
            <input
              type="range"
              min={15}
              max={150}
              step={5}
              value={Math.min(150, hourlyCost)}
              onChange={(e) => setHourlyCost(parseInt(e.target.value, 10))}
              className="w-full accent-[#dc2626] cursor-pointer h-1.5 bg-[#27272a] rounded-lg"
            />
          </div>

          {/* 5. Rework / Error Rate (%) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-mono">
              <label htmlFor="roi-rework-rate" className="text-[#e4e4e7]">
                Current rework / error rate (%)
              </label>
              <input
                id="roi-rework-rate"
                type="number"
                min={0}
                max={60}
                value={reworkRate}
                onChange={(e) => setReworkRate(clampNum(e.target.value, 0, 60, 0))}
                className="w-20 bg-[#141417] border border-[#27272a] rounded px-2 py-1 text-right text-xs font-mono font-bold text-[#ef4444] tabular-nums focus:outline-none focus:border-[#dc2626]"
              />
            </div>
            <input
              type="range"
              min={0}
              max={40}
              step={1}
              value={Math.min(40, reworkRate)}
              onChange={(e) => setReworkRate(parseInt(e.target.value, 10))}
              className="w-full accent-[#dc2626] cursor-pointer h-1.5 bg-[#27272a] rounded-lg"
            />
          </div>

          {/* 6. Avg Cost Per Rework ($) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-mono">
              <label htmlFor="roi-rework-cost" className="text-[#e4e4e7]">
                Avg cost per rework ($)
              </label>
              <input
                id="roi-rework-cost"
                type="number"
                min={0}
                max={5000}
                value={reworkCost}
                onChange={(e) => setReworkCost(clampNum(e.target.value, 0, 5000, 0))}
                className="w-20 bg-[#141417] border border-[#27272a] rounded px-2 py-1 text-right text-xs font-mono font-bold text-white tabular-nums focus:outline-none focus:border-[#dc2626]"
              />
            </div>
            <input
              type="range"
              min={25}
              max={1000}
              step={25}
              value={Math.min(1000, reworkCost)}
              onChange={(e) => setReworkCost(parseInt(e.target.value, 10))}
              className="w-full accent-[#dc2626] cursor-pointer h-1.5 bg-[#27272a] rounded-lg"
            />
          </div>

          <div className="sm:col-span-2 pt-2 border-t border-[#27272a] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#71717a] tabular-nums">
            <span>Annual Volume: {annualJobs.toLocaleString()} jobs / year</span>
            <span>Time Saved Per Job: {minsSavedPerJob} mins</span>
            <span>Automated Rate: {safeAutoMins}m vs {safeManualMins}m manual</span>
          </div>
        </div>

        {/* Live Output Cards */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-3">
          {/* Card 1: Estimated Money Saved Per Year & Per Job */}
          <div className="bg-[#09090b] border border-[#22c55e]/40 rounded-xl p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono text-[#a1a1aa]">
              <span>Estimated Money Saved Per Year</span>
              <DollarSign className="w-4 h-4 text-[#22c55e]" />
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="text-3xl sm:text-4xl font-mono font-extrabold text-[#22c55e] tabular-nums">
                ${Math.round(totalMoneySavedPerYear).toLocaleString()}
              </div>
              <div className="text-xs font-mono font-bold text-white tabular-nums">
                ${perJobMoneySaved.toFixed(2)} saved / job
              </div>
            </div>
            <div className="text-[11px] font-mono text-[#e4e4e7] tabular-nums">
              Labor saved: ${Math.round(laborSavedPerYear).toLocaleString()} · Rework avoided: $
              {Math.round(reworkAvoidedPerYear).toLocaleString()} (${Math.round(monthlyMoneySaved).toLocaleString()}/mo)
            </div>
          </div>

          {/* Card 2 & 3 Split: Time Saved + Speedup */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-[#09090b] border border-[#27272a] rounded-xl p-4 space-y-1">
              <div className="flex items-center justify-between text-xs font-mono text-[#a1a1aa]">
                <span>Hours Saved Per Year</span>
                <Clock className="w-4 h-4 text-white" />
              </div>
              <div className="text-2xl font-mono font-extrabold text-white tabular-nums">
                {Math.round(hoursSavedPerYear).toLocaleString()} hrs
              </div>
              <div className="text-[11px] font-mono text-[#a1a1aa] tabular-nums">
                {Math.round(workdaysSavedPerYear).toLocaleString()} workdays ({workweeksSavedPerYear.toFixed(1)} wks)
              </div>
            </div>

            <div className="bg-[#09090b] border border-[#27272a] rounded-xl p-4 space-y-1">
              <div className="flex items-center justify-between text-xs font-mono text-[#a1a1aa]">
                <span>Turnaround Speedup</span>
                <Zap className="w-4 h-4 text-[#dc2626]" />
              </div>
              <div className="text-2xl font-mono font-extrabold text-[#dc2626] tabular-nums">
                {speedupFormatted}
              </div>
              <div className="text-[11px] font-mono text-[#a1a1aa] tabular-nums">
                {manualMins} mins → {autoMins} mins / job
              </div>
            </div>
          </div>

          {/* CTA to Live Demo */}
          <button
            type="button"
            onClick={onJumpToDemo}
            className="w-full py-3 px-4 rounded-xl bg-[#dc2626] hover:bg-[#ef4444] text-white font-mono text-xs font-bold transition flex items-center justify-center gap-2"
          >
            <span>Test Live Demo With Your Real Part Now</span>
            <ArrowDown className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
};

export const OperationsValueCards: React.FC = () => {
  const cards = [
    {
      icon: <Zap className="w-4 h-4 text-[#dc2626]" />,
      title: 'Faster Turnaround',
      detail: 'Go from incoming spec/request to validated output in minutes instead of hours.',
    },
    {
      icon: <ShieldCheck className="w-4 h-4 text-[#22c55e]" />,
      title: 'Fewer Costly Mistakes',
      detail: 'Automated checks/guardrails catch bad parameters before expensive execution or scrap.',
    },
    {
      icon: <Users className="w-4 h-4 text-white" />,
      title: 'Less Bottleneck on Key Staff',
      detail: 'Frees skilled operators/specialists from repetitive setup work so they can handle higher-value jobs.',
    },
    {
      icon: <CheckCircle2 className="w-4 h-4 text-[#22c55e]" />,
      title: 'Instant Proof for Clients',
      detail: 'Lets prospects test and see concrete output immediately without long onboarding.',
    },
  ];

  return (
    <section aria-label="How It Helps in Real Operations" className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-mono text-[#a1a1aa]">Shop-Floor &amp; Operational Impact</p>
          <h2 className="text-lg sm:text-xl font-sans font-extrabold text-white mt-0.5">
            How It Helps in Real Operations
          </h2>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <article
            key={c.title}
            className="bg-[#141417] border border-[#27272a] rounded-xl p-5 space-y-2.5"
          >
            <div className="flex items-center gap-2">
              {c.icon}
              <h3 className="text-sm font-sans font-bold text-white">{c.title}</h3>
            </div>
            <p className="text-xs text-[#a1a1aa] leading-relaxed">{c.detail}</p>
          </article>
        ))}
      </div>
    </section>
  );
};
