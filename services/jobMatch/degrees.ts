// Which level of qualification a degree name states. Anything unclear is null,
// which callers must treat as "unknown", never as "no degree".

import type { DegreeLevel } from '../../types/jobMatch';
import { normalizeText } from './normalizeText';

/** Dots removed, and "b. tech" or "m. sc" closed up. */
const compact = (text: string): string =>
  normalizeText(text)
    .replace(/\./g, '')
    .replace(/\b([bm]) (?=(?:tech|sc|com|ed|pharm|arch|des|e|s|a)\b)/g, '$1');

/** A postgraduate diploma is a master's equivalent at some institutes only. */
const UNCLEAR = /\b(pg ?diploma|pgd[a-z]*|post[ -]?graduate)\b/;

// Two-letter forms ("be", "ms") are ordinary words elsewhere, so they count
// only at the start. Highest level first: a dual degree takes the higher one.
const LEVELS: ReadonlyArray<readonly [DegreeLevel, RegExp]> = [
  ['doctorate', /\b(phd|doctorate|doctoral|doctor of philosophy)\b/],
  ['master', /\b(mtech|msc|mba|mca|mcom|mpharm)\b|\bmaster(?:'s|s)? (?:of|in|degree)\b|^master(?:'s|s)\b|^(?:me|ma|ms(?! (?:office|excel|word)))\b/],
  ['bachelor', /\b(btech|bsc|bcom|bba|bca|bpharm|barch|bdes|bed|bds|mbbs|llb)\b|\bbachelor|^(?:be|ba|bs)\b/],
  ['diploma', /\b(diploma|gnm|anm)\b/],
];

const SCHOOL = /\b(high school|higher secondary|secondary school|senior secondary|intermediate|matriculation|ssc|sslc|hsc|10th|12th|class (?:x|xii|10|12))\b/;

export const degreeLevel = (text: string): DegreeLevel | null => {
  const value = compact(text);
  if (UNCLEAR.test(value)) return null;
  return LEVELS.find(([, pattern]) => pattern.test(value))?.[0] ?? null;
};

/** School leaving qualifications are not degrees. */
export const isSchoolLevel = (text: string): boolean => {
  const value = compact(text);
  return SCHOOL.test(value) && degreeLevel(text) === null;
};
