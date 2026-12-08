import React, { Suspense, lazy } from 'react';
import { ResumeData, CustomizationSettings } from '../types';
// import AuthButton from './AuthButton';

interface HeaderProps {
  resumeData: ResumeData;
  customization: CustomizationSettings;
  onBack: () => void;
  onBuildCoverLetter: () => void;
  onImport: (data: ResumeData) => void;
  onMatchJob: () => void;
  onPrefetchMatch?: () => void;
}

import { useState } from 'react';

// Lazy so the import parser stays out of the main bundle.
const ImportResumeModal = lazy(() => import('./import/ImportResumeModal'));
const prefetchImportModal = () => { void import('./import/ImportResumeModal'); };

import { usePdfExport } from '../hooks/usePdfExport';
import { resumePrintConfig } from '../utils/printConfig';

import { Download } from 'lucide-react';

const Header: React.FC<HeaderProps> = ({ resumeData, customization, onBack, onBuildCoverLetter, onImport, onMatchJob, onPrefetchMatch }) => {
  const [isImportOpen, setIsImportOpen] = useState(false);


  // Export goes through the shared hook: it clones the preview into a
  // body-level #print-root and opens the browser's print dialog, so the PDF
  // carries a real text layer instead of a rasterised image.
  const { downloadPdf } = usePdfExport({
    getConfig: () => resumePrintConfig(resumeData, customization),
  });

  return (
    <>
      <header className="bg-white dark:bg-gray-800 shadow-md p-4 z-10 relative" role="banner">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center space-x-4">
          <button
            onClick={onBack}
            className="p-2 text-gray-600 hover:text-gray-800 dark:text-gray-300 dark:hover:text-white rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            aria-label="Back"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
          <h1 className="text-lg sm:text-xl font-bold text-gray-800 dark:text-white">
            <span className="text-blue-500">AI</span> Resume Builder
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsImportOpen(true)}
            onMouseEnter={prefetchImportModal}
            onFocus={prefetchImportModal}
            className="px-2 sm:px-3 py-2 text-xs sm:text-sm font-medium text-teal-700 bg-teal-50 border border-teal-200 rounded-md shadow-sm hover:bg-teal-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-500 dark:bg-gray-700 dark:text-teal-300 dark:border-gray-600 dark:hover:bg-gray-600 transition-colors"
          >
            Upload Resume
          </button>

          <button
            onClick={onMatchJob}
            onMouseEnter={onPrefetchMatch}
            onFocus={onPrefetchMatch}
            className="px-2 sm:px-3 py-2 text-xs sm:text-sm font-medium text-purple-700 bg-purple-50 border border-purple-200 rounded-md shadow-sm hover:bg-purple-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 dark:bg-gray-700 dark:text-purple-300 dark:border-gray-600 dark:hover:bg-gray-600 transition-colors"
          >
            Match to a job
          </button>

          <button
            onClick={onBuildCoverLetter}
            className="px-2 sm:px-3 py-2 text-xs sm:text-sm font-medium text-green-700 bg-green-50 border border-green-200 rounded-md shadow-sm hover:bg-green-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 dark:bg-gray-700 dark:text-green-300 dark:border-gray-600 dark:hover:bg-gray-600 transition-colors"
          >
            Build Cover Letter
          </button>

          <button
            type="button"
            onClick={() => downloadPdf()}
            title={'Opens your browser\'s print dialog — choose "Save as PDF"'}
            className="inline-flex justify-center items-center px-2 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
          >
            <Download className="mr-1 sm:mr-2 h-4 w-4" aria-hidden="true" />
            Download PDF
          </button>

          {/* <AuthButton /> */}
        </div>
        </div>
      </header>
      {isImportOpen && (
        <Suspense fallback={null}>
          <ImportResumeModal
            isOpen
            onClose={() => setIsImportOpen(false)}
            currentResume={resumeData}
            onImport={data => {
              setIsImportOpen(false);
              onImport(data);
            }}
          />
        </Suspense>
      )}
    </>
  );
};

export default Header;
