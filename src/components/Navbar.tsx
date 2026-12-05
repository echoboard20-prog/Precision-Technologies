import React from 'react';
import { LionEmblem } from './LionEmblem';

export type TabType = 'studio' | 'knowledge' | 'support' | 'roi';

interface NavbarProps {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  onRunQuickTest?: () => void;
  guidedStepsEnabled: boolean;
  onToggleGuidedSteps: () => void;
  guardrailsValid: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  onRunQuickTest,
  guidedStepsEnabled,
  onToggleGuidedSteps,
}) => {
  const navItems: { id: TabType; label: string }[] = [
    { id: 'studio', label: 'Quick-Test Studio' },
    { id: 'knowledge', label: 'Knowledge Base' },
    { id: 'support', label: 'Full Instructions & Support' },
    { id: 'roi', label: 'ROI & Cost Savings' },
  ];

  return (
    <header className="sticky top-0 z-50 bg-[#09090b]/95 border-b border-[#27272a]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-6 h-16">
          {/* Zone 1: Brand Emblem & Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('studio')}
            className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 focus:outline-none"
          >
            <LionEmblem className="w-9 h-9 shrink-0" />
            <span className="font-sans font-extrabold text-sm sm:text-base tracking-wide text-white uppercase whitespace-nowrap shrink-0">
              Virtual Bridge <span className="text-[#dc2626]">Connect</span>
            </span>
          </button>

          {/* Zone 2: 4 Clean Single-Line Navigation Tabs */}
          <nav className="hidden lg:flex items-center gap-6">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-2 text-xs font-mono transition whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'text-white font-bold border-[#dc2626]'
                      : 'text-[#a1a1aa] hover:text-white border-transparent'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Guided Steps Switch & Studio CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleGuidedSteps}
              role="switch"
              aria-checked={guidedStepsEnabled}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#141417] border border-[#27272a] hover:border-[#dc2626] text-xs font-mono transition whitespace-nowrap shrink-0"
            >
              <span className="text-[#a1a1aa]">Guided Steps:</span>
              <span
                className={`text-[11px] font-bold ${
                  guidedStepsEnabled ? 'text-[#22c55e]' : 'text-[#ef4444]'
                }`}
              >
                {guidedStepsEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => (onRunQuickTest ? onRunQuickTest() : setActiveTab('studio'))}
              className="hidden sm:inline-flex px-4 py-2 rounded-lg bg-[#dc2626] hover:bg-[#ef4444] text-white font-mono text-xs font-bold transition whitespace-nowrap shrink-0"
            >
              Run Quick Test
            </button>
          </div>
        </div>

        {/* Mobile Tab Bar */}
        <div className="lg:hidden flex items-center gap-4 overflow-x-auto py-2 border-t border-[#27272a]">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 text-xs font-mono whitespace-nowrap shrink-0 border-b-2 transition ${
                  isActive
                    ? 'text-white font-bold border-[#dc2626]'
                    : 'text-[#a1a1aa] hover:text-white border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
