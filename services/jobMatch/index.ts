// The job-gap check, start to finish. Runs in the browser: nothing here makes a
// network call, stores anything or writes to the console.

import type {
  CredentialRequirement,
  JobMatchError,
  JobMatchResult,
  SkillRequirement,
} from '../../types/jobMatch';
import { coverageOf } from './coverage';
import { monthNumber } from './dates';
import { createLookup, dictionary } from './dictionary';
import { evaluateCredentials } from './evaluateCredentials';
import { matchRequirements } from './matchRequirements';
import { normalizeResume } from './normalizeResume';
import { parseJD } from './parseJD';
import { validateJobDescription, validateResume } from './validation';
import { isConsistent } from './validateResult';

export type JobMatchOutcome =
  | { success: true; data: JobMatchResult }
  | { success: false; error: JobMatchError };

const lookup = createLookup(dictionary);

/** The month experience is counted up to. */
export const monthOf = (date: Date): number => monthNumber(date.getFullYear(), date.getMonth() + 1);

export const runJobMatch = (jobDescription: unknown, resume: unknown, asOfMonth: number): JobMatchOutcome => {
  const text = validateJobDescription(jobDescription);
  if (text.success === false) {
    return { success: false, error: { code: 'invalid_input', errors: text.errors } };
  }
  const checked = validateResume(resume);
  if (checked.success === false) {
    return { success: false, error: { code: 'unsupported_resume', errors: checked.errors } };
  }

  try {
    const parsed = parseJD(text.data, lookup);
    if (parsed.requirements.length === 0) {
      return { success: false, error: { code: 'no_requirements' } };
    }

    const normalized = normalizeResume(checked.data, lookup);
    const wanted = parsed.requirements.filter((r): r is SkillRequirement => r.type !== 'credential');
    const credentials = parsed.requirements.filter((r): r is CredentialRequirement => r.type === 'credential');

    const matches = matchRequirements(wanted, normalized, lookup);
    const outcomes = evaluateCredentials(credentials, normalized, asOfMonth);
    const skills = wanted.map((requirement, i) => ({ requirement, match: matches[i] }));

    const data: JobMatchResult = {
      jdTitle: parsed.title,
      skills,
      eligibility: credentials.map((requirement, i) => ({ requirement, result: outcomes[i] })),
      coverage: coverageOf(skills),
      extraction: parsed.extraction,
      meta: { dictionaryVersion: dictionary.version, asOfMonth },
    };

    return isConsistent(data) ? { success: true, data } : { success: false, error: { code: 'internal' } };
  } catch {
    // The cause is not logged: it could quote the resume or the job description.
    return { success: false, error: { code: 'internal' } };
  }
};
