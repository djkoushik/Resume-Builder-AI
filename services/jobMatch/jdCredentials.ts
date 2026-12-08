// Degree and years-of-experience requirements in one clause of a job post.

import type { DegreeLevel } from '../../types/jobMatch';
import type { Clause } from './jdLines';

export interface FoundDegree {
  degreeLevel: DegreeLevel;
  fieldOfStudy?: string[];
  equivalentAccepted: boolean;
}

export interface FoundExperience {
  minYears: number;
  experienceType: 'total' | 'relevant';
  subject?: string;
}

// Lowest first: "Bachelor's or Master's" asks for a bachelor's.
// `raw` patterns are case-sensitive, because "be" and "ms" are ordinary words.
const LEVELS: ReadonlyArray<{ level: DegreeLevel; norm: RegExp; raw?: RegExp }> = [
  { level: 'diploma', norm: /(?<!pg |post graduate |postgraduate )\bdiploma\b|\b(?:gnm|anm)\b/ },
  {
    level: 'bachelor',
    norm: /\bbachelor|\b(?:btech|b\.tech|bsc|b\.sc|bcom|b\.com|bba|bca|bpharm|b\.pharm|mbbs|llb)\b|\b(?:any graduate|any degree|graduation|graduate in|degree in|university degree)\b/,
    raw: /\bB\.\s?(?:E|S|A)\b|\bBE ?\/|\bBE (?:in|or)\b|\b(?:BS|BA) (?:in|degree|or)\b/,
  },
  {
    level: 'master',
    norm: /\bmaster(?:'s|s)? (?:degree|of|in)\b|\bmaster's\b|\b(?:mtech|m\.tech|msc|m\.sc|mcom|m\.com|mca|mba|post[- ]?graduat(?:e|ion))\b/,
    raw: /\bM\.\s?(?:E|S|A)\b|\bMS (?:in|degree|or)\b/,
  },
  { level: 'doctorate', norm: /\b(?:ph\.?d|doctorate|doctoral)\b/ },
];

/** Degree names that state their own subject. */
const OWN_SUBJECT: ReadonlyArray<readonly [string, RegExp]> = [
  ['commerce', /\b[bm]\.?com\b/],
  ['computer applications', /\b(?:bca|mca)\b/],
  ['pharmacy', /\b[bm]\.?pharm/],
  ['nursing', /\b(?:gnm|anm)\b/],
  ['medicine', /\bmbbs\b/],
  ['law', /\bllb\b/],
];

/** "B.Sc Nursing", "M.Sc Physics": the subject follows with no "in". */
const AFTER_SCIENCE = /\b[bm]\.?sc\.?\s*\(?\s*([a-z]+(?: (?:science|technology|engineering))?)/g;
const NOT_A_SUBJECT = new Set(['in', 'or', 'and', 'with', 'from', 'degree', 'is', 'are', 'preferred', 'required', 'mandatory', 'graduate', 'graduates', 'candidates', 'holders']);

const namedFields = (norm: string): string[] => [
  ...[...norm.matchAll(AFTER_SCIENCE)].map(found => found[1]).filter(word => !NOT_A_SUBJECT.has(word)),
  ...OWN_SUBJECT.filter(([, pattern]) => pattern.test(norm)).map(([subject]) => subject),
];

const fieldsAfterIn = (norm: string): string[] | undefined => {
  const after = /(?:degree|bachelor(?:'s|s)?|master(?:'s|s)?|diploma|graduat(?:e|ion)|b\.?tech|b\.?e\.?|mba)(?: degree)? in ([^.;()]+)/.exec(norm)?.[1];
  if (!after) return undefined;

  const list = after
    .split(/\b(?:with|from|is|are|required|preferred|and \d|plus)\b/)[0]
    .split(/,|\/|\bor\b/)
    .map(field => field.replace(/^(?:an?|the) /, '').trim())
    .filter(field => field !== '' && field.split(' ').length <= 5)
    .filter(field => !/\b(?:related|equivalent|similar|any|relevant|discipline|field|stream)\b/.test(field));

  return list.length > 0 ? list : undefined;
};

const fields = (norm: string): string[] | undefined => {
  // "B.Com or any degree" leaves the subject open.
  if (/\bany (?:degree|graduate|discipline|stream|field)\b/.test(norm)) return undefined;
  const list = [...new Set([...(fieldsAfterIn(norm) ?? []), ...namedFields(norm)])];
  return list.length > 0 ? list : undefined;
};

export const degreeIn = (clause: Clause): FoundDegree | null => {
  const found = LEVELS.find(({ norm, raw }) => norm.test(clause.norm) || raw?.test(clause.raw));
  if (!found) return null;

  const fieldOfStudy = fields(clause.norm);
  return {
    degreeLevel: found.level,
    ...(fieldOfStudy ? { fieldOfStudy } : {}),
    equivalentAccepted: /\bor (?:an )?equivalent\b|\bequivalent (?:practical |work |professional )?experience\b/.test(clause.norm),
  };
};

const NUMBER_WORDS: Readonly<Record<string, string>> = {
  one: '1', two: '2', three: '3', four: '4', five: '5',
  six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
};

// "3+ years", "3-5 years", "3 to 5 yrs". The first number is the minimum.
const YEARS = /(?<![\d.])(\d{1,2}(?:\.\d)?)\s*(?:\+|plus)?(?:\s*(?:-|to)\s*\d{1,2}(?:\.\d)?\s*\+?)?\s*(?:years?|yrs?)\b/;
/** A company talking about itself. */
const ABOUT_THE_EMPLOYER = /\b(?:we have|we've|we bring|our company|company (?:has|with)|founded|established|has been|for over)\b/;
/** Words that describe experience in general, not a subject. */
const GENERAL = /\b(?:of|the|a|an|work|working|professional|total|overall|relevant|related|industry|prior|previous|practical|hands[- ]on|full[- ]time|post[- ]qualification|minimum|at least|proven|solid|strong|similar|role|field|required|preferred|mandatory)\b/g;

const tidy = (text: string): string =>
  text.replace(GENERAL, ' ').replace(/[^a-z0-9+#./& -]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[.-]+$/, '');

export const experienceIn = (clause: Clause): FoundExperience | null => {
  const text = clause.norm.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/g, word => NUMBER_WORDS[word]);
  // "Accounting: 1 year (Required)" under an Experience heading.
  const labelled = clause.experienceBlock ? /^([^:]{2,40}):/.exec(text)?.[1] : undefined;
  if (labelled === undefined && !/\b(?:experience|exp)\b/.test(text)) return null;
  if (ABOUT_THE_EMPLOYER.test(text)) return null;

  const years = YEARS.exec(text);
  if (!years) return null;
  const minYears = Number(years[1]);
  if (minYears <= 0 || minYears > 40) return null;

  const after = text.slice(years.index + years[0].length);
  // "years of java experience", "years' experience in java", "experience as a nurse"
  const between = tidy(/^'?\s*(.*?)\b(?:experience|exp)\b/.exec(after)?.[1] ?? '');
  const following = tidy(/\b(?:experience|exp)\s+(?:in|with|as|of)\s+([^,.;:()]+)/.exec(after)?.[1] ?? '')
    .split(/ (?:and|or|with) /)[0];
  // "years in sales" with "experience" earlier in the sentence
  const direct = tidy(/^'?\s*(?:in|as)\s+([^,.;:()]+)/.exec(after)?.[1] ?? '');

  const subject = [tidy(labelled ?? ''), between, following, direct].find(value => value !== '' && value.split(' ').length <= 5);
  const relevant = subject !== undefined || /\b(?:relevant|related|similar role)\b/.test(text);

  return {
    minYears,
    experienceType: relevant ? 'relevant' : 'total',
    ...(subject ? { subject } : {}),
  };
};
