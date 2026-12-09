import React, { Suspense, lazy, useState } from 'react';
import type { ResumeData } from '../../types';
import type { JobMatchSession } from '../../hooks/useJobMatchSession';
import { isPristineResume } from '../../utils/resumeData';
import JobMatchContent from './JobMatchContent';

// The same chunk the builder uses, so the parser loads only when asked for.
const ImportResumeModal = lazy(() => import('../import/ImportResumeModal'));

interface MatchJobPageProps {
  resumeData: ResumeData;
  onResumeChange: (data: ResumeData) => void;
  /** For a resume loaded from a file, as opposed to an edit. */
  onResumeImport: (data: ResumeData) => void;
  session: JobMatchSession;
  onBack: () => void;
  onOpenBuilder: () => void;
}

const primary = 'px-4 py-2 min-h-[44px] text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700';
const secondary = 'px-4 py-2 min-h-[44px] text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-600';
const card = 'bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 sm:p-6';

/** For visitors who arrive with a resume and no wish to build one first. */
const MatchJobPage: React.FC<MatchJobPageProps> = ({
  resumeData, onResumeChange, onResumeImport, session, onBack, onOpenBuilder,
}) => {
  const [isImportOpen, setIsImportOpen] = useState(false);
  // Still the built-in example: there is nothing of the visitor's to check.
  const noResume = isPristineResume(resumeData);

  return (
    <main className="flex-grow bg-gray-100 dark:bg-gray-900 text-left px-4 py-6">
      <div className="max-w-2xl mx-auto space-y-4">
        {/* The same back button as the resume builder page. */}
        <button
          type="button"
          onClick={onBack}
          className="flex items-center text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Home
        </button>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-800 dark:text-white">Check your resume against a job</h1>

        <section className={card} aria-labelledby="your-resume">
          <h2 id="your-resume" className="text-base font-semibold text-gray-900 dark:text-white">1. Your resume</h2>
          {noResume ? (
            <>
              <p className="mt-1 mb-3 text-sm text-gray-600 dark:text-gray-300">
                Upload a PDF or Word file. It is read in your browser.
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setIsImportOpen(true)} className={primary}>Upload resume</button>
                <button type="button" onClick={onOpenBuilder} className={secondary}>Type it in the builder</button>
              </div>
            </>
          ) : (
            <>
              <p className="mt-1 mb-3 text-sm text-gray-600 dark:text-gray-300">
                Using the resume{resumeData.basics.name.trim() ? ` for ${resumeData.basics.name.trim()}` : ''}.
                Skills you mark as yours below are added to it.
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={onOpenBuilder} className={secondary}>Edit or download it</button>
                <button type="button" onClick={() => setIsImportOpen(true)} className={secondary}>Upload a different one</button>
              </div>
            </>
          )}
        </section>

        <section className={card} aria-labelledby="the-job">
          <h2 id="the-job" className="mb-2 text-base font-semibold text-gray-900 dark:text-white">2. The job</h2>
          <JobMatchContent
            resumeData={resumeData}
            onResumeChange={onResumeChange}
            session={session}
            blocked={noResume ? 'Add your resume above first.' : undefined}
          />
        </section>
      </div>

      {isImportOpen && (
        <Suspense fallback={null}>
          <ImportResumeModal
            isOpen
            onClose={() => setIsImportOpen(false)}
            currentResume={resumeData}
            onImport={data => {
              setIsImportOpen(false);
              onResumeImport(data);
            }}
          />
        </Suspense>
      )}
    </main>
  );
};

export default MatchJobPage;
