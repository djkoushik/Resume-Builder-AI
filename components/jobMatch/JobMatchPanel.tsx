import React, { useEffect, useMemo } from 'react';
import { X } from 'lucide-react';
import { monthOf, runJobMatch } from '../../services/jobMatch';
import JobMatchContent, { type JobMatchContentProps } from './JobMatchContent';

type JobMatchPanelProps = Omit<JobMatchContentProps, 'blocked' | 'onDone'> & { onClose: () => void };

/** The checker as a popup over the builder. */
const JobMatchPanel: React.FC<JobMatchPanelProps> = ({ onClose, ...content }) => {
  const { resumeData, session: { submitted } } = content;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const title = useMemo(() => {
    if (submitted === null) return null;
    const outcome = runJobMatch(submitted, resumeData, monthOf(new Date()));
    return outcome.success === true ? outcome.data.jdTitle : null;
  }, [submitted, resumeData]);
  const hasResults = title !== null;

  return (
    <div className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="job-match-title">
      <div className="absolute inset-0 bg-gray-500 bg-opacity-75" aria-hidden="true" onClick={onClose} />
      {/* A fixed height with results, so switching tabs does not resize the popup. */}
      <div className={`relative flex flex-col w-full sm:max-w-[720px] sm:max-h-[90vh] ${hasResults ? 'sm:h-[800px]' : ''} overflow-hidden bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 sm:border sm:rounded-2xl shadow-2xl text-left`}>
        <div className="flex items-start gap-3 px-4 sm:px-6 pt-5 pb-4">
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-widest text-purple-700 dark:text-purple-300">Job match</p>
            <h2 id="job-match-title" className="mt-1 text-lg sm:text-xl font-bold leading-snug text-gray-900 dark:text-white break-words">
              {title || 'Match to a job'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex-shrink-0 flex items-center justify-center w-11 h-11 rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <JobMatchContent {...content} onDone={onClose} />
      </div>
    </div>
  );
};

export default JobMatchPanel;
