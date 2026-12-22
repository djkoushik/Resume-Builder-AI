import React from 'react';
import { Download } from 'lucide-react';
import { ResumeData, CustomizationSettings } from '../../types';
import { usePdfExport } from '../../hooks/usePdfExport';
import { resumePrintConfig } from '../../utils/printConfig';

interface FinishStepProps {
  resumeData: ResumeData;
  customization: CustomizationSettings;
  onGoToAbout: () => void;
  onOpenEditor: () => void;
  onMatchJob: () => void;
  onBuildCoverLetter: () => void;
}

const linkClass = 'text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium underline-offset-2 hover:underline';

/** The last step: download, then the things people do next. */
const FinishStep: React.FC<FinishStepProps> = ({ resumeData, customization, onGoToAbout, onOpenEditor, onMatchJob, onBuildCoverLetter }) => {
  const { downloadPdf } = usePdfExport({
    getConfig: () => resumePrintConfig(resumeData, customization),
  });
  const hasName = resumeData.basics.name.trim() !== '';

  return (
    <div className="space-y-4">
      {!hasName && (
        <p className="text-sm text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 rounded-md px-3 py-2">
          Your resume has no name yet.{' '}
          <button type="button" onClick={onGoToAbout} className={linkClass}>Go to About you</button>
        </p>
      )}

      <button
        type="button"
        onClick={downloadPdf}
        className="w-full flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-md bg-blue-600 hover:bg-blue-700 text-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        <Download className="w-5 h-5" aria-hidden="true" />
        Download PDF
      </button>

      <button
        type="button"
        onClick={onMatchJob}
        className="w-full px-4 py-3 min-h-[44px] rounded-md border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-200 font-medium hover:bg-gray-50 dark:hover:bg-gray-700"
      >
        Check against a job post
      </button>

      <p className="text-sm text-gray-600 dark:text-gray-400 flex flex-wrap gap-x-4 gap-y-1 justify-center pt-1">
        <button type="button" onClick={onBuildCoverLetter} className={linkClass}>Build a cover letter</button>
        <button type="button" onClick={onOpenEditor} className={linkClass}>Edit everything on one page</button>
      </p>
      <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
        Want to change something? Use Back to return to an earlier step.
      </p>
    </div>
  );
};

export default FinishStep;
