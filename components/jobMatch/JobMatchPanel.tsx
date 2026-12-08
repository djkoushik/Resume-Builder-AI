import React, { useEffect, useMemo } from 'react';
import { X } from 'lucide-react';
import { monthOf, runJobMatch } from '../../services/jobMatch';
import JobMatchContent, { type JobMatchContentProps } from './JobMatchContent';

type JobMatchPanelProps = Omit<JobMatchContentProps, 'blocked'> & { onClose: () => void };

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
    if (submitted === null) return '';
    const outcome = runJobMatch(submitted, resumeData, monthOf(new Date()));
    return outcome.success === true ? outcome.data.jdTitle : '';
  }, [submitted, resumeData]);

  return (
    <div className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="job-match-title">
      <div className="absolute inset-0 bg-gray-500 bg-opacity-75" aria-hidden="true" onClick={onClose} />
      <div className="relative flex flex-col w-full sm:max-w-2xl sm:max-h-[90vh] bg-white dark:bg-gray-800 sm:rounded-lg shadow-xl text-left">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
          <h2 id="job-match-title" className="text-lg font-semibold text-gray-900 dark:text-white truncate">
            Match to a job{title ? `: ${title}` : ''}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex-shrink-0 flex items-center justify-center w-11 h-11 rounded-full text-gray-500 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          <JobMatchContent {...content} />
        </div>
      </div>
    </div>
  );
};

export default JobMatchPanel;
