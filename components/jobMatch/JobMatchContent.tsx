import React, { useMemo, useState } from 'react';
import type { ResumeData } from '../../types';
import type { JobMatchError, SkillRequirement } from '../../types/jobMatch';
import type { JobMatchSession } from '../../hooks/useJobMatchSession';
import {
  confirmSkill, monthOf, readResume, removeAllConfirmedSkills, removeConfirmedSkill, runJobMatch,
} from '../../services/jobMatch';
import JdInput from './JdInput';
import Results from './Results';
import { where } from './RequirementList';

const SECTIONS: Record<string, string> = {
  basics: 'Basics', summary: 'Summary', experience: 'Experience', education: 'Education',
  skills: 'Skills', projects: 'Projects', certifications: 'Certifications', languages: 'Languages',
};

/** What went wrong, and what the user can do about it. */
const errorMessage = (error: JobMatchError): string => {
  if (error.code === 'no_requirements') {
    return "We couldn't find any skills, degree or experience requirements in that text. Check that you pasted the whole job post.";
  }
  if (error.code === 'invalid_input') return 'The job description needs to be 200 to 20,000 characters.';
  if (error.code === 'unsupported_resume') {
    const names = [...new Set(error.errors.map(item => {
      const key = item.path.split(/[.[]/)[0];
      return SECTIONS[key] ?? key;
    }))].join(', ');
    return error.errors.every(item => item.code === 'sample_data')
      ? `Your resume still has the example content in: ${names}. Replace it with your own details, or upload your resume, then check again.`
      : `We couldn't read part of your resume (${names}). Check those sections, then try again.`;
  }
  return 'Something went wrong while checking. Please try again.';
};

export interface JobMatchContentProps {
  resumeData: ResumeData;
  onResumeChange: (data: ResumeData) => void;
  session: JobMatchSession;
  /** Why checking is not possible yet. The job post can still be pasted. */
  blocked?: string;
}

/** Paste, check and results. Shared by the builder popup and the public page. */
const JobMatchContent: React.FC<JobMatchContentProps> = ({ resumeData, onResumeChange, session, blocked }) => {
  const { draft, setDraft, submitted, setSubmitted, ledger, setLedger } = session;
  const [showReading, setShowReading] = useState(false);

  // Worked out again after every change, never patched by hand.
  const outcome = useMemo(
    () => (submitted === null ? null : runJobMatch(submitted, resumeData, monthOf(new Date()))),
    [submitted, resumeData],
  );
  const result = outcome && outcome.success === true ? outcome.data : null;
  const error = outcome && outcome.success === false ? outcome.error : null;
  const added = new Set(ledger.map(entry => entry.canonicalSkill));

  const apply = (change: { resume: ResumeData; ledger: JobMatchSession['ledger'] }) => {
    if (change.resume !== resumeData) onResumeChange(change.resume);
    setLedger(change.ledger);
  };

  const toggle = (requirement: SkillRequirement, checked: boolean) =>
    apply(checked
      ? confirmSkill(resumeData, ledger, requirement, Date.now())
      : removeConfirmedSkill(resumeData, ledger, requirement.term));

  return (
    <>
    {error && (
      <div role="alert" className="mb-4 p-3 rounded-md border border-amber-200 bg-amber-50 dark:border-amber-700 dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-200">
        {errorMessage(error)}
      </div>
    )}

    {result ? (
      <>
        <Results result={result} added={added} onToggle={toggle} onReset={() => setSubmitted(null)} />

        {ledger.length > 0 && (
          <button
            type="button"
            onClick={() => apply(removeAllConfirmedSkills(resumeData, ledger))}
            className="mt-4 text-sm text-red-500 hover:underline"
          >
            Remove added skills ({ledger.length})
          </button>
        )}

        <div className="mt-5 border-t border-gray-200 dark:border-gray-700 pt-3">
          <button
            type="button"
            onClick={() => setShowReading(value => !value)}
            aria-expanded={showReading}
            className="text-sm text-blue-600 dark:text-blue-400 hover:underline"
          >
            {showReading ? 'Hide' : 'Show'} how we read your resume
          </button>
          {showReading && (
            <>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                If something is marked as not found but you know it's in there, this is where you'll see why.
                Company, college and category names are not counted as skills.
              </p>
              <ul className="mt-2 p-3 rounded-md bg-gray-50 dark:bg-gray-900 font-mono text-xs text-gray-700 dark:text-gray-300 space-y-1">
                {readResume(resumeData).map((line, i) => (
                  <li key={i} className="break-words">
                    <span className="text-gray-400">{where({ ...line, rawText: line.raw })} · </span>
                    {line.raw}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </>
    ) : (
      <JdInput value={draft} onChange={setDraft} onSubmit={() => setSubmitted(draft)} blocked={blocked} />
    )}
    </>
  );
};

export default JobMatchContent;
