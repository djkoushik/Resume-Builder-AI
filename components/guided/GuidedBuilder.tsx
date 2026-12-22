import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { ResumeData, CustomizationSettings } from '../../types';
import { GuidedStepKey, GUIDED_STEPS, useGuidedSteps } from '../../hooks/useGuidedSteps';
import GuidedStepFrame from './GuidedStepFrame';
import BasicsSection from '../editor/BasicsSection';
import SummarySection from '../editor/SummarySection';
import ExperienceSection from '../editor/ExperienceSection';
import EducationSection from '../editor/EducationSection';
import SkillsSection from '../editor/SkillsSection';
import FinishStep from './FinishStep';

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
  const firstRender = useRef(true);

  // A new step starts at the top, with the heading focused, so keyboard and
  // screen-reader users land where the new content begins.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setNotice(null);
    if (typeof window.scrollTo === 'function') window.scrollTo(0, 0);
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
        return <BasicsSection basics={resumeData.basics} onUpdate={basics => onResumeChange({ ...resumeData, basics })} />;
      case 'summary':
        return <SummarySection summary={resumeData.summary} onUpdate={summary => onResumeChange({ ...resumeData, summary })} />;
      case 'experience':
        return <ExperienceSection experience={resumeData.experience} onUpdate={experience => onResumeChange({ ...resumeData, experience })} />;
      case 'education':
        return <EducationSection education={resumeData.education} onUpdate={education => onResumeChange({ ...resumeData, education })} />;
      case 'skills':
        return <SkillsSection skills={resumeData.skills} onUpdate={skills => onResumeChange({ ...resumeData, skills })} />;
      default:
        return (
          <FinishStep
            resumeData={resumeData}
            customization={customization}
            onGoToAbout={() => steps.goTo(0)}
            onOpenEditor={onOpenEditor}
            onMatchJob={onMatchJob}
            onBuildCoverLetter={onBuildCoverLetter}
          />
        );
    }
  };

  const counter = `Step ${index + 1} of ${total}`;
  const progress = Math.round(((index + 1) / total) * 100);

  return (
    <div className="flex flex-col min-h-screen font-sans bg-gray-100 dark:bg-gray-900 text-gray-800 dark:text-gray-200">
      <div className="px-4 py-4">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back
        </button>
      </div>

      <main className="flex-grow w-full max-w-xl mx-auto px-4 pb-24 md:pb-10">
        <p className="sr-only" aria-live="polite">{`${counter}: ${step.title}`}</p>

        <ol className="hidden md:flex flex-wrap gap-2 mb-4" aria-label="Steps">
          {GUIDED_STEPS.map((s, i) => {
            const active = i === index;
            const done = visited.has(i) && !active;
            return (
              <li key={s.key}>
                <button
                  type="button"
                  onClick={() => steps.goTo(i)}
                  aria-current={active ? 'step' : undefined}
                  className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    active
                      ? 'bg-gray-900 text-white border-gray-900 dark:bg-white dark:text-gray-900 dark:border-white'
                      : done
                        ? 'border-green-600 text-green-700 dark:border-green-500 dark:text-green-400'
                        : 'border-gray-300 text-gray-600 dark:border-gray-600 dark:text-gray-400'
                  }`}
                >
                  {done && <Check className="w-3 h-3" aria-hidden="true" />}
                  {s.label}
                </button>
              </li>
            );
          })}
        </ol>

        <div
          role="progressbar"
          aria-label="Progress"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={index + 1}
          aria-valuetext={counter}
          className="h-1 rounded bg-gray-200 dark:bg-gray-700 mb-4"
        >
          <div className="h-1 rounded bg-blue-600 transition-all" style={{ width: `${progress}%` }} />
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md p-5">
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
        className="sticky bottom-0 md:static bg-gray-100 dark:bg-gray-900 border-t md:border-t-0 border-gray-200 dark:border-gray-700 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="w-full max-w-xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={steps.back}
            className={`px-4 py-2 min-h-[44px] rounded-md border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium hover:bg-gray-200 dark:hover:bg-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${isFirst ? 'invisible' : ''}`}
            aria-hidden={isFirst}
            tabIndex={isFirst ? -1 : 0}
          >
            Back
          </button>
          <span className="text-xs text-gray-500 dark:text-gray-400 text-center">
            {step.skippable ? 'Skip if you like' : ''}
          </span>
          <button
            type="button"
            onClick={handleNext}
            className={`px-6 py-2 min-h-[44px] rounded-md bg-blue-600 hover:bg-blue-700 text-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 ${isLast ? 'invisible' : ''}`}
            aria-hidden={isLast}
            tabIndex={isLast ? -1 : 0}
          >
            Next
          </button>
        </div>
      </nav>
    </div>
  );
};

export default GuidedBuilder;
