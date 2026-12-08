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
import { labelOf } from './dictionary';
import { normalizeText } from './normalizeText';
import { addConfirmedSkill, writtenForm } from './skillLedger';
import type { ResumeData } from '../../types';
import type { ResumeModification, ResumeLine, SkillChange } from '../../types/jobMatch';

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

export { removeConfirmedSkill, removeAllConfirmedSkills } from './skillLedger';
export { JD_MIN_CHARS, JD_MAX_CHARS } from './validation';

export const confirmSkill = (
  resume: ResumeData,
  ledger: readonly ResumeModification[],
  requirement: SkillRequirement,
  now: number,
): SkillChange => addConfirmedSkill(resume, ledger, requirement, lookup, now);

/** A requirement's name as a person would write it. */
export const nameOf = (requirement: SkillRequirement): string => writtenForm(requirement, lookup);

export const nameOfTerm = (term: string): string => {
  const entry = lookup.resolve(normalizeText(term))?.entry;
  return entry ? labelOf(entry) : term;
};

/** What the matcher reads from a resume, for showing to its owner. */
export const readResume = (resume: ResumeData): readonly ResumeLine[] => normalizeResume(resume, lookup).lines;
