import React, { useState, useCallback, useEffect } from 'react';
import { Navbar, TabType } from './components/Navbar';
import { PrototypeStudio } from './components/PrototypeStudio';
import { KnowledgeBase } from './components/KnowledgeBase';
import { InstructionsSupport } from './components/InstructionsSupport';
import { EnterpriseLanding } from './components/EnterpriseLanding';
import { ExecutiveHeroSection } from './components/ExecutiveHeroSection';
import { RoiCalculatorSection, OperationsValueCards } from './components/RoiCalculatorSection';
import { LionEmblem } from './components/LionEmblem';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabType>('studio');
  const [guardrailsValid, setGuardrailsValid] = useState<boolean>(true);
  const [guidedStepsEnabled, setGuidedStepsEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem('vbc_guided_steps');
    return saved === null ? true : saved === 'true';
  });

  const [selectedPresetTrigger, setSelectedPresetTrigger] = useState<{
    id: string;
    seq: number;
  } | null>(null);

  useEffect(() => {
    localStorage.setItem('vbc_guided_steps', String(guidedStepsEnabled));
  }, [guidedStepsEnabled]);

  const handleToggleGuidedSteps = useCallback(() => {
    setGuidedStepsEnabled((prev) => !prev);
  }, []);

  const scrollToSection = useCallback((sectionId: string) => {
    setActiveTab('studio');
    window.setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 60);
  }, []);

  const handleJumpToStudio = useCallback(() => {
    scrollToSection('quick-test-studio');
  }, [scrollToSection]);

  const handleJumpToRoi = useCallback(() => {
    scrollToSection('roi-calculator');
  }, [scrollToSection]);

  const handleLoadPresetFromDocs = useCallback(
    (presetId: string) => {
      setSelectedPresetTrigger((prev) => ({
        id: presetId,
        seq: (prev?.seq ?? 0) + 1,
      }));
      handleJumpToStudio();
    },
    [handleJumpToStudio]
  );

  return (
    <div className="min-h-screen text-white flex flex-col selection:bg-[#dc2626] selection:text-white font-sans">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onRunQuickTest={handleJumpToStudio}
        guidedStepsEnabled={guidedStepsEnabled}
        onToggleGuidedSteps={handleToggleGuidedSteps}
        guardrailsValid={guardrailsValid}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'studio' && (
          <div className="space-y-8">
            <ExecutiveHeroSection
              onJumpToDemo={handleJumpToStudio}
              onJumpToRoi={handleJumpToRoi}
            />

            <RoiCalculatorSection onJumpToDemo={handleJumpToStudio} />

            <OperationsValueCards />

            <div id="quick-test-studio" className="scroll-mt-20 pt-2">
              <PrototypeStudio
                selectedPresetTrigger={selectedPresetTrigger}
                onGuardrailsChange={setGuardrailsValid}
                guidedStepsEnabled={guidedStepsEnabled}
                onToggleGuidedSteps={handleToggleGuidedSteps}
              />
            </div>
          </div>
        )}

        {activeTab === 'knowledge' && (
          <KnowledgeBase onLoadPreset={handleLoadPresetFromDocs} />
        )}

        {activeTab === 'support' && (
          <InstructionsSupport
            guidedStepsEnabled={guidedStepsEnabled}
            onToggleGuidedSteps={handleToggleGuidedSteps}
            onGoToStudio={handleJumpToStudio}
          />
        )}

        {activeTab === 'roi' && (
          <EnterpriseLanding onOpenStudio={handleJumpToStudio} />
        )}
      </main>

      <footer className="bg-[#09090b] border-t border-[#27272a] py-6 text-xs font-mono text-[#a1a1aa]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <LionEmblem className="w-6 h-6" />
            <span className="text-white font-semibold">Virtual Bridge Connect</span>
            <span className="text-[#71717a]">· AI CAD/CAM Automation &amp; Validation</span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <button type="button" onClick={handleJumpToStudio} className="hover:text-white transition">
              Quick-Test Studio
            </button>
            <button type="button" onClick={() => setActiveTab('knowledge')} className="hover:text-white transition">
              Knowledge Base
            </button>
            <button type="button" onClick={() => setActiveTab('support')} className="hover:text-white transition">
              Instructions &amp; Support
            </button>
            <button type="button" onClick={() => setActiveTab('roi')} className="hover:text-white transition">
              ROI &amp; Cost Savings
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
