import { useCallback, useEffect, useState } from 'react';
import type { ResumeData } from '../types';
import type { ResumeModification } from '../types/jobMatch';
import { reconcileLedger } from '../services/jobMatch/reconcileLedger';

export interface JobMatchSession {
  /** What is in the paste box. */
  draft: string;
  setDraft: (text: string) => void;
  /** The job post being checked, or null while editing. */
  submitted: string | null;
  setSubmitted: (text: string | null) => void;
  /** Skills this feature added to the resume. */
  ledger: readonly ResumeModification[];
  setLedger: (ledger: readonly ResumeModification[]) => void;
  forgetAddedSkills: () => void;
}

/**
 * Held by App, so closing the panel or rotating a tablet loses nothing. Kept in
 * memory only: a refresh clears it, as it does the resume.
 */
export const useJobMatchSession = (resume: ResumeData): JobMatchSession => {
  const [draft, setDraft] = useState('');
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [ledger, setLedger] = useState<readonly ResumeModification[]>([]);

  useEffect(() => {
    setLedger(current => reconcileLedger(resume, current));
  }, [resume]);

  const forgetAddedSkills = useCallback(() => setLedger([]), []);

  return { draft, setDraft, submitted, setSubmitted, ledger, setLedger, forgetAddedSkills };
};
