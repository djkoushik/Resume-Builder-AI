import React, { useEffect, useRef, useState } from 'react';
import { Check, Download } from 'lucide-react';
import { ResumeData, CustomizationSettings } from '../../types';
import { GuidedStepKey, GUIDED_STEPS, useGuidedSteps } from '../../hooks/useGuidedSteps';
import GuidedStepFrame from './GuidedStepFrame';
import BasicsSection from '../editor/BasicsSection';
import SummarySection from '../editor/SummarySection';
import ExperienceSection from '../editor/ExperienceSection';
import EducationSection from '../editor/EducationSection';
import SkillsSection from '../editor/SkillsSection';
import FinishStep from './FinishStep';
import { useViewport } from '../../hooks/useViewport';
import { usePdfExport } from '../../hooks/usePdfExport';
import { resumePrintConfig } from '../../utils/printConfig';

export interface GuidedBuilderProps {
  resumeData: ResumeData;
  customization: CustomizationSettings;
  onResumeChange: (data: ResumeData) => void;
  /** For a resume loaded from a file, as opposed to an edit. */
  onResumeImport: (data: ResumeData) => void;
  initialStep?: GuidedStepKey;
  /** To the resume builder page. */
  onBack: () => void;
  /** To the one-page editor. */
  onOpenEditor: () => void;
  onMatchJob: () => void;
  onBuildCoverLetter: () => void;
}

const NAME_REQUIRED = 'Add your name to continue';

const GuidedBuilder: React.FC<GuidedBuilderProps> = ({
  resumeData, customization, onResumeChange, initialStep, onBack, onOpenEditor, onMatchJob, onBuildCoverLetter,
}) => {
  const steps = useGuidedSteps(initialStep);
  const { index, step, total, isFirst, isLast, visited } = steps;
  const [notice, setNotice] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const isDesktop = useViewport() === 'desktop';
  const { downloadPdf } = usePdfExport({
    getConfig: () => resumePrintConfig(resumeData, customization),
  });
  const firstRender = useRef(true);

  // A new step starts at the top, with the heading focused, so keyboard and
  // screen-reader users land where the new content begins.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setNotice(null);
    scrollRef.current?.scrollTo?.(0, 0);
    headingRef.current?.focus();
  }, [index]);

  const handleNext = () => {
    // The only hard rule: a resume needs a name. Everything else may be skipped.
    if (step.key === 'about' && resumeData.basics.name.trim() === '') {
      setNotice(NAME_REQUIRED);
      document.getElementById('name')?.focus();
      return;
    }
    steps.next();
  };

  // Every section writes straight onto the latest resume from props. No copy is
  // kept here: a stale copy is how edits made during an AI wait used to be lost.
  const stepBody = (): React.ReactNode => {
    switch (step.key) {
      case 'about':
        return <BasicsSection compact basics={resumeData.basics} onUpdate={basics => onResumeChange({ ...resumeData, basics })} />;
      case 'summary':
        return <SummarySection summary={resumeData.summary} onUpdate={summary => onResumeChange({ ...resumeData, summary })} />;
      case 'experience':
        return <ExperienceSection compact experience={resumeData.experience} onUpdate={experience => onResumeChange({ ...resumeData, experience })} />;
      case 'education':
        return <EducationSection compact education={resumeData.education} onUpdate={education => onResumeChange({ ...resumeData, education })} />;
      case 'skills':
        return <SkillsSection compact skills={resumeData.skills} onUpdate={skills => onResumeChange({ ...resumeData, skills })} />;
      default:
        return (
          <FinishStep
            resumeData={resumeData}
            customization={customization}
            onDownload={downloadPdf}
            showDownload={isDesktop}
            onGoToAbout={() => steps.goTo(0)}
            onOpenEditor={onOpenEditor}
            onMatchJob={onMatchJob}
            onBuildCoverLetter={onBuildCoverLetter}
          />
        );
    }
  };

  const counter = `Step ${index + 1} of ${total}`;

  const focusRing = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500';

  return (
    <div className="flex flex-col h-screen [height:100dvh] overflow-hidden font-sans bg-gray-100 dark:bg-gray-900 text-gray-800 dark:text-gray-200">
      <div className="shrink-0 px-4 py-3">
        <button
          type="button"
          onClick={onBack}
          className={`flex items-center text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium rounded ${focusRing}`}
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back
        </button>
      </div>

      <div className="flex flex-1 min-h-0">
        <aside className="hidden lg:flex lg:flex-col w-60 shrink-0 px-5 py-4 border-r border-gray-200 dark:border-gray-800">
          <p className="font-semibold text-gray-900 dark:text-white">Build your resume</p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 mb-5">{counter}</p>
          <ol className="space-y-1" aria-label="Steps">
            {GUIDED_STEPS.map((s, i) => {
              const active = i === index;
              const done = visited.has(i) && !active;
              return (
                <li key={s.key}>
                  <button
                    type="button"
                    onClick={() => steps.goTo(i)}
                    aria-current={active ? 'step' : undefined}
                    className={`flex items-center gap-3 w-full px-2 py-2 rounded-md text-sm text-left ${focusRing} ${
                      active
                        ? 'font-medium text-gray-900 dark:text-white bg-gray-200/70 dark:bg-gray-800'
                        : done
                          ? 'text-green-700 dark:text-green-400 hover:bg-gray-200/50 dark:hover:bg-gray-800/60'
                          : 'text-gray-600 dark:text-gray-400 hover:bg-gray-200/50 dark:hover:bg-gray-800/60'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex items-center justify-center w-5 h-5 rounded-full shrink-0 ${
                        active
                          ? 'bg-blue-600'
                          : done
                            ? 'bg-green-100 dark:bg-green-900/40 text-green-600 dark:text-green-400'
                            : 'border border-gray-300 dark:border-gray-600'
                      }`}
                    >
                      {done && <Check className="w-3 h-3" />}
                    </span>
                    {s.label}
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>

        <div className="flex flex-col flex-1 min-w-0 min-h-0">
          <p className="sr-only" aria-live="polite">{`${counter}: ${step.title}`}</p>

          <div
            role="progressbar"
            aria-label="Progress"
            aria-valuemin={1}
            aria-valuemax={total}
            aria-valuenow={index + 1}
            aria-valuetext={counter}
            className="lg:hidden shrink-0 flex gap-1 px-4 pb-3"
          >
            {GUIDED_STEPS.map((s, i) => (
              <span key={s.key} className={`flex-1 h-1 rounded ${i <= index ? 'bg-blue-600' : 'bg-gray-200 dark:bg-gray-700'}`} />
            ))}
          </div>

          <main ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto px-4 lg:px-8 pb-4">
            <div className="w-full max-w-3xl mx-auto bg-white dark:bg-gray-800 rounded-xl shadow-md p-5">
              <GuidedStepFrame counter={counter} title={step.title} hint={step.hint} headingRef={headingRef}>
                {notice && resumeData.basics.name.trim() === '' && (
                  <p role="alert" className="mb-4 text-sm font-medium text-red-600 dark:text-red-400">{notice}</p>
                )}
                {stepBody()}
              </GuidedStepFrame>
            </div>
          </main>

          <nav
            aria-label="Step navigation"
            className="shrink-0 bg-gray-50 dark:bg-gray-900/80 border-t border-gray-200 dark:border-gray-800 pb-[env(safe-area-inset-bottom)]"
          >
            <div className="w-full max-w-3xl mx-auto px-4 lg:px-8 py-3 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={steps.back}
                className={`px-4 py-2 min-h-[44px] rounded-md border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium hover:bg-gray-200 dark:hover:bg-gray-800 ${focusRing} ${isFirst ? 'invisible' : ''}`}
                aria-hidden={isFirst}
                tabIndex={isFirst ? -1 : 0}
              >
                Back
              </button>
              <span className="text-xs text-gray-500 dark:text-gray-400 text-center">
                {isLast && isDesktop ? 'Done. Nothing else to fill in.' : step.skippable ? 'Skip if you like' : ''}
              </span>
              {isLast ? (
                !isDesktop ? (
                  <button
                    type="button"
                    onClick={downloadPdf}
                    className={`flex-1 flex items-center justify-center gap-2 px-6 py-2 min-h-[44px] rounded-md bg-blue-600 hover:bg-blue-700 text-white font-medium ${focusRing}`}
                  >
                    <Download className="w-5 h-5" aria-hidden="true" />
                    Download PDF
                  </button>
                ) : (
                  <span aria-hidden="true" className="w-20" />
                )
              ) : (
                <button
                  type="button"
                  onClick={handleNext}
                  className={`px-6 py-2 min-h-[44px] rounded-md bg-blue-600 hover:bg-blue-700 text-white font-medium ${focusRing}`}
                >
                  Next
                </button>
              )}
            </div>
          </nav>
        </div>
      </div>
    </div>
  );
};

export default GuidedBuilder;
