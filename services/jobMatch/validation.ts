// The boundary between untrusted input and the matching engine.
//
// ResumeData comes from app state, file import and hand-edited JSON, so its
// TypeScript type promises nothing at runtime. Nothing here repairs data: input
// is accepted as it is or rejected with the paths that are wrong. Errors never
// carry values, so they are safe to log or count.
//
// Dates are only checked to be text. An unreadable date is not an input error;
// the credential evaluator reports it as unknown.

import { initialResumeData, type ResumeData } from '../../types';
import type { ValidationError, ValidationResult } from '../../types/jobMatch';
import { normalizeLineEndings } from './normalizeText';

export const JD_MIN_CHARS = 200;
export const JD_MAX_CHARS = 20_000;
export const MAX_LIST_ITEMS = 100;
export const MAX_FIELD_CHARS = 5_000;

type Errors = ValidationError[];
type Code = ValidationError['code'];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const fail = (errors: Errors, path: string, code: Code): void => {
  errors.push({ path, code });
};

export const validateJobDescription = (input: unknown): ValidationResult<string> => {
  const reject = (code: Code): ValidationResult<string> => ({
    success: false,
    errors: [{ path: 'jobDescription', code }],
  });

  if (typeof input !== 'string') return reject('wrong_type');

  const text = normalizeLineEndings(input).trim();
  if (text === '') return reject('empty');
  if (text.length < JD_MIN_CHARS) return reject('too_short');
  if (text.length > JD_MAX_CHARS) return reject('too_long');

  return { success: true, data: text };
};

// ---- Resume ----

const checkString = (errors: Errors, value: unknown, path: string): void => {
  if (typeof value !== 'string') fail(errors, path, 'wrong_type');
  else if (value.length > MAX_FIELD_CHARS) fail(errors, path, 'too_long');
};

/** Returns the list's items, or nothing when the list itself is unusable. */
const checkList = (errors: Errors, value: unknown, path: string): unknown[] => {
  if (!Array.isArray(value)) {
    fail(errors, path, 'wrong_type');
    return [];
  }
  if (value.length > MAX_LIST_ITEMS) {
    fail(errors, path, 'too_many');
    return [];
  }
  return value;
};

const checkEntries = (
  errors: Errors,
  value: unknown,
  path: string,
  fields: readonly string[],
  extra?: (entry: Record<string, unknown>, at: string) => void,
): void => {
  checkList(errors, value, path).forEach((entry, index) => {
    const at = `${path}[${index}]`;
    if (!isRecord(entry)) {
      fail(errors, at, 'wrong_type');
      return;
    }
    for (const field of fields) checkString(errors, entry[field], `${at}.${field}`);
    extra?.(entry, at);
  });
};

/** Content still identical to the seeded "John Doe" example. */
const findSampleContent = (resume: ResumeData): Errors => {
  const errors: Errors = [];
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

  // A job, degree, certificate or project from the example is never the user's.
  for (const key of ['experience', 'education', 'certifications', 'projects'] as const) {
    const samples: readonly unknown[] = initialResumeData[key];
    resume[key].forEach((entry, index) => {
      if (samples.some(sample => same(sample, entry))) fail(errors, `${key}[${index}]`, 'sample_data');
    });
  }

  // A single skill group could genuinely be the same, so compare the whole list.
  if (same(resume.skills, initialResumeData.skills)) fail(errors, 'skills', 'sample_data');
  if (same(resume.summary, initialResumeData.summary)) fail(errors, 'summary', 'sample_data');

  return errors;
};

export const validateResume = (input: unknown): ValidationResult<ResumeData> => {
  const errors: Errors = [];

  if (!isRecord(input)) {
    return { success: false, errors: [{ path: 'resume', code: 'wrong_type' }] };
  }

  // Only what the engine reads. `photo` is a large data URL and presentation
  // settings do not affect matching.
  const { basics } = input;
  if (isRecord(basics)) checkString(errors, basics.headline, 'basics.headline');
  else fail(errors, 'basics', 'wrong_type');

  checkString(errors, input.summary, 'summary');

  checkEntries(errors, input.experience, 'experience',
    ['id', 'company', 'position', 'startDate', 'endDate', 'summary'],
    (entry, at) => {
      if (typeof entry.isCurrent !== 'boolean') fail(errors, `${at}.isCurrent`, 'wrong_type');
      if (entry.project !== undefined) checkString(errors, entry.project, `${at}.project`);
    });

  checkEntries(errors, input.education, 'education',
    ['id', 'institution', 'degree', 'areaOfStudy', 'startDate', 'endDate', 'summary']);

  checkEntries(errors, input.skills, 'skills', ['id', 'name'], (entry, at) => {
    checkList(errors, entry.keywords, `${at}.keywords`).forEach((keyword, index) => {
      checkString(errors, keyword, `${at}.keywords[${index}]`);
    });
  });

  checkEntries(errors, input.certifications, 'certifications', ['id', 'name', 'issuer']);
  checkEntries(errors, input.projects, 'projects', ['id', 'name', 'role', 'description']);
  checkEntries(errors, input.languages, 'languages', ['id', 'language', 'fluency']);

  if (errors.length > 0) return { success: false, errors };

  const resume = input as unknown as ResumeData;
  const sample = findSampleContent(resume);
  return sample.length > 0 ? { success: false, errors: sample } : { success: true, data: resume };
};
