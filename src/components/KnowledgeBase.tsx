import React, { useState, useMemo } from 'react';
import { INDUSTRIAL_PRESETS } from '../engine/presets';
import {
  Search,
  ArrowRight,
  Calculator,
  ShieldCheck,
  Gauge,
  Ruler,
} from 'lucide-react';

interface KnowledgeBaseProps {
  onLoadPreset: (presetId: string) => void;
}

type CategoryFilter = 'all' | 'guardrails' | 'safety' | 'materials';

export const KnowledgeBase: React.FC<KnowledgeBaseProps> = ({ onLoadPreset }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  // Interactive Speeds & Feeds Calculator State
  const [calcMaterial, setCalcMaterial] = useState<'aluminum' | 'steel' | 'brass' | 'd2'>('aluminum');
  const [toolDia, setToolDia] = useState<number>(10.0);
  const [flutes, setFlutes] = useState<number>(3);

  const materialParams = {
    aluminum: { sfm: 800, chipload: 0.0035, label: 'Aluminum_6061' },
    steel: { sfm: 220, chipload: 0.0020, label: 'Steel_1018' },
    brass: { sfm: 650, chipload: 0.0030, label: 'Brass_C360' },
    d2: { sfm: 140, chipload: 0.0015, label: 'Tool_Steel_D2' },
  };

  const currentParams = materialParams[calcMaterial];
  const toolDiaInches = toolDia / 25.4;
  const calculatedRpm = Math.min(12000, Math.round((currentParams.sfm * 3.82) / Math.max(0.01, toolDiaInches)));
  const calculatedFeedMmMin = Math.min(1800, Math.round(calculatedRpm * flutes * currentParams.chipload * 25.4));

  const referenceCards = [
    {
      id: 'guardrails-card',
      category: 'guardrails' as const,
      title: 'Deterministic Guardrails vs. AI Hallucination Prevention',
      meta: 'Validation Architecture · Pre-Compilation Gate',
      icon: <ShieldCheck className="w-4 h-4 text-[#22c55e]" />,
      summary:
        'Virtual Bridge Connect executes deterministic mathematical checks in JavaScript after JSON/file parsing and strictly before G-code emission.',
      bullets: [
        'Bounds check: 10 <= length_mm <= 1000, 10 <= width_mm <= 800, 1 <= thickness_mm <= 200.',
        'Whitelist check: Aluminum_6061, Steel_1018, Brass_C360, Delrin, Tool_Steel_D2.',
        'Any single rule failure blocks G-code export and marks the part status REJECTED.',
      ],
    },
    {
      id: 'edge-clearance-card',
      category: 'safety' as const,
      title: 'Edge Clearance & Vise Clamping Safety Rules',
      meta: 'Physical Geometry · Minimum 5.0mm Wall Margin',
      icon: <Ruler className="w-4 h-4 text-[#dc2626]" />,
      summary:
        'Drilling too close to stock perimeters causes side-wall blowout, burrs, and vise jaw collisions. Every bore circumference (center ± radius) is verified mathematically against all four perimeter edges.',
      bullets: [
        'Minimum edge margin: h.x - r >= 5.0mm and length_mm - (h.x + r) >= 5.0mm (same on Y).',
        'Minimum clamping thickness: thickness_mm >= 1.0mm (3.5mm+ recommended for hydraulic vises).',
        'Inter-hole wall web check warns when adjacent hole edges sit closer than 6.0mm.',
      ],
    },
    {
      id: 'feeds-speeds-card',
      category: 'materials' as const,
      title: 'Material Feeds & Speeds Reference',
      meta: 'CNC Milling Parameters · ISO Metric',
      icon: <Gauge className="w-4 h-4 text-[#a1a1aa]" />,
      summary:
        'Safe conservative surface footage and feed ceilings enforced automatically per alloy class to protect carbide endmills and spindle bearings during prototype runs.',
      bullets: [
        'Aluminum_6061: Max feed 1800 mm/min · Typical 6500–8000 RPM · Flood coolant.',
        'Steel_1018: Max feed 850 mm/min · Typical 3200–4000 RPM · Carbide recommended.',
        'Brass_C360: Max feed 1600 mm/min · Free-machining short chips · High RPM.',
        'Tool_Steel_D2: Max feed 600 mm/min · Low SFM (120–160) · Mandatory coolant.',
      ],
    },
  ];

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return referenceCards.filter((c) => {
      const matchesCat = categoryFilter === 'all' || c.category === categoryFilter;
      const matchesSearch =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        c.bullets.some((b) => b.toLowerCase().includes(q));
      return matchesCat && matchesSearch;
    });
  }, [searchQuery, categoryFilter]);

  return (
    <div className="space-y-8 pb-12">
      {/* Header & Search/Filter Controls */}
      <section className="bg-[#141417] border border-[#27272a] rounded-xl p-6 sm:p-8 space-y-5">
        <div>
          <p className="text-xs font-mono text-[#a1a1aa]">
            Virtual Bridge Connect · Technical Reference Library
          </p>
          <h1 className="text-2xl sm:text-3xl font-sans font-extrabold text-white mt-1">
            CAD/CAM Knowledge Base & Machining Reference
          </h1>
          <p className="text-sm text-[#a1a1aa] mt-1.5 max-w-3xl">
            Search deterministic safety rules, alloy feeds and speeds, or load verified preset jobs directly into the Quick-Test Studio.
          </p>
        </div>

        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#71717a] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search guardrails, Aluminum_6061, 5.0mm, feeds..."
              className="w-full bg-[#09090b] border border-[#27272a] rounded-lg pl-9 pr-3 py-2 text-xs font-mono text-white placeholder:text-[#71717a] focus:outline-none focus:border-[#dc2626]"
            />
          </div>

          {/* Filter Buttons */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#09090b] border border-[#27272a] rounded-lg">
            {[
              { id: 'all', label: 'All Topics' },
              { id: 'guardrails', label: 'Guardrails' },
              { id: 'safety', label: 'Edge & Clamping' },
              { id: 'materials', label: 'Materials & Feeds' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id as CategoryFilter)}
                className={`px-3 py-1.5 rounded-md text-xs font-mono transition whitespace-nowrap shrink-0 ${
                  categoryFilter === tab.id
                    ? 'bg-[#dc2626] text-white font-bold'
                    : 'text-[#a1a1aa] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Searchable Technical Reference Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {filteredCards.map((card) => (
          <article
            key={card.id}
            className="bg-[#141417] border border-[#27272a] rounded-xl p-5 flex flex-col justify-between space-y-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-[#a1a1aa]">{card.meta}</span>
                {card.icon}
              </div>
              <h2 className="text-base font-sans font-bold text-white leading-snug">
                {card.title}
              </h2>
              <p className="text-xs text-[#a1a1aa] leading-relaxed">{card.summary}</p>
            </div>

            <ul className="space-y-2 pt-3 border-t border-[#27272a] text-xs font-mono text-[#e4e4e7]">
              {card.bullets.map((b, i) => (
                <li key={i} className="leading-relaxed">
                  · {b}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      {/* Interactive Speeds & Feeds Quick Calculator */}
      {(categoryFilter === 'all' || categoryFilter === 'materials') && (
        <section className="bg-[#141417] border border-[#27272a] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[#dc2626]" />
            <h2 className="text-sm font-mono font-bold text-white">
              Interactive Speeds & Feeds Calculator
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-mono text-[#a1a1aa] block mb-1">Material</label>
              <select
                value={calcMaterial}
                onChange={(e) => setCalcMaterial(e.target.value as any)}
                className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-2 text-xs font-mono text-white"
              >
                <option value="aluminum">Aluminum_6061 (800 SFM)</option>
                <option value="steel">Steel_1018 (220 SFM)</option>
                <option value="brass">Brass_C360 (650 SFM)</option>
                <option value="d2">Tool_Steel_D2 (140 SFM)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-mono text-[#a1a1aa] block mb-1">Cutter Diameter (mm)</label>
              <input
                type="number"
                step="0.5"
                min="1"
                value={toolDia}
                onChange={(e) => setToolDia(parseFloat(e.target.value) || 1)}
                className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-2 text-xs font-mono text-white tabular-nums"
              />
            </div>
            <div>
              <label className="text-xs font-mono text-[#a1a1aa] block mb-1">Flute Count</label>
              <input
                type="number"
                min="1"
                max="6"
                value={flutes}
                onChange={(e) => setFlutes(parseInt(e.target.value) || 1)}
                className="w-full bg-[#09090b] border border-[#27272a] rounded-lg px-3 py-2 text-xs font-mono text-white tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="bg-[#09090b] border border-[#27272a] rounded-lg p-4">
              <div className="text-xs font-mono text-[#a1a1aa]">Recommended Spindle Speed</div>
              <div className="text-2xl font-mono font-bold text-white tabular-nums mt-1">
                {calculatedRpm.toLocaleString()} RPM
              </div>
            </div>
            <div className="bg-[#09090b] border border-[#27272a] rounded-lg p-4">
              <div className="text-xs font-mono text-[#a1a1aa]">Recommended Feed Rate (Guardrail Capped)</div>
              <div className="text-2xl font-mono font-bold text-[#22c55e] tabular-nums mt-1">
                {calculatedFeedMmMin.toLocaleString()} mm/min
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 1-Click Industrial Preset Templates */}
      <section className="space-y-4">
        <h2 className="text-lg font-sans font-bold text-white">
          1-Click Industrial Preset Templates
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {INDUSTRIAL_PRESETS.slice(0, 3).map((preset) => (
            <div
              key={preset.id}
              className="bg-[#141417] border border-[#27272a] rounded-xl p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="text-xs font-mono text-[#a1a1aa]">{preset.category}</div>
                <h3 className="text-sm font-mono font-bold text-white">{preset.name}</h3>
                <p className="text-xs text-[#a1a1aa] leading-relaxed">{preset.description}</p>
                <div className="pt-2 text-xs font-mono text-[#e4e4e7] tabular-nums">
                  {preset.spec.length_mm} × {preset.spec.width_mm} × {preset.spec.thickness_mm} mm · {preset.spec.material}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onLoadPreset(preset.id)}
                className="w-full py-2.5 px-4 rounded-lg bg-[#dc2626] hover:bg-[#ef4444] text-white font-mono text-xs font-bold transition flex items-center justify-center gap-2"
              >
                <span>Load into Quick-Test Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
