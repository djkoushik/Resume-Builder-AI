import React, { useId } from 'react';
import { Check, ChevronRight, Download, Mail, Target } from 'lucide-react';
import { ResumeData, CustomizationSettings } from '../../types';
import ResumeThumb from './ResumeThumb';

interface FinishStepProps {
  resumeData: ResumeData;
  customization: CustomizationSettings;
  /** Opens the print dialog. Owned by the builder, which also uses it on phones. */
  onDownload: () => void;
  /** Show the Download button here. On phones it lives in the pinned bar instead. */
  showDownload: boolean;
  onGoToAbout: () => void;
  onOpenEditor: () => void;
  onMatchJob: () => void;
  onBuildCoverLetter: () => void;
}

const linkClass = 'text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium underline-offset-2 hover:underline rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

interface NextCardProps {
  icon: React.ReactNode;
  title: string;
  hint: string;
  onClick: () => void;
}

const NextCard: React.FC<NextCardProps> = ({ icon, title, hint, onClick }) => {
  const hintId = useId();
  return (
  <button
    type="button"
    onClick={onClick}
    aria-label={title}
    aria-describedby={hintId}
    className="group flex items-center gap-3 w-full text-left px-3 py-3 min-h-[44px] rounded-lg border border-gray-200 dark:border-gray-600 hover:border-blue-400 dark:hover:border-blue-500 hover:bg-gray-50 dark:hover:bg-gray-700/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
  >
    <span className="text-blue-600 dark:text-blue-400" aria-hidden="true">{icon}</span>
    <span className="flex-1 min-w-0">
      <span className="block text-sm font-medium text-gray-900 dark:text-gray-100">{title}</span>
      <span id={hintId} className="block text-xs text-gray-500 dark:text-gray-400">{hint}</span>
    </span>
    <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-blue-500" aria-hidden="true" />
  </button>
  );
};

/** The last step: see the resume, download it, then the things people do next. */
const FinishStep: React.FC<FinishStepProps> = ({
  resumeData, customization, onDownload, showDownload, onGoToAbout, onOpenEditor, onMatchJob, onBuildCoverLetter,
}) => {
  const hasName = resumeData.basics.name.trim() !== '';
  const roles = resumeData.experience.length;
  const degrees = resumeData.education.length;
  const skills = resumeData.skills.reduce((sum, group) => sum + group.keywords.length, 0);
  const counts = [
    roles > 0 && plural(roles, 'role', 'roles'),
    degrees > 0 && plural(degrees, 'degree', 'degrees'),
    skills > 0 && plural(skills, 'skill', 'skills'),
  ].filter(Boolean) as string[];

  return (
    <div className="grid grid-cols-1 md:grid-cols-[170px_1fr] gap-5 items-start">
      <div className="w-32 md:w-full mx-auto">
        <ResumeThumb resumeData={resumeData} customization={customization} />
        <p className="mt-1.5 text-center text-xs text-gray-500 dark:text-gray-400">
          Your resume · {customization.layout.pageFormat}
        </p>
      </div>

      <div className="space-y-4 min-w-0">
        <div className="flex items-center gap-3">
          <span className="flex items-center justify-center w-8 h-8 rounded-full bg-green-100 dark:bg-green-900/40 text-green-600 dark:text-green-400" aria-hidden="true">
            <Check className="w-5 h-5" />
          </span>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {counts.length > 0 ? counts.join(' · ') : 'Ready to download.'}
          </p>
        </div>

        {!hasName && (
          <p className="text-sm text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 rounded-md px-3 py-2">
            Your resume has no name yet.{' '}
            <button type="button" onClick={onGoToAbout} className={linkClass}>Go to About you</button>
          </p>
        )}

        {showDownload && (
          <div>
            <button
              type="button"
              onClick={onDownload}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-800"
            >
              <Download className="w-5 h-5" aria-hidden="true" />
              Download PDF
            </button>
            <p className="mt-1.5 text-center text-xs text-gray-500 dark:text-gray-400">
              Choose “Save as PDF” in the print window.
            </p>
          </div>
        )}

        <div>
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">What next</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <NextCard icon={<Target className="w-5 h-5" />} title="Check against a job post" hint="See what it asks for" onClick={onMatchJob} />
            <NextCard icon={<Mail className="w-5 h-5" />} title="Build a cover letter" hint="Your details are filled in" onClick={onBuildCoverLetter} />
          </div>
        </div>

        <p className="text-sm">
          <button type="button" onClick={onOpenEditor} className={linkClass}>Edit everything on one page</button>
        </p>
      </div>
    </div>
  );
};

export default FinishStep;
