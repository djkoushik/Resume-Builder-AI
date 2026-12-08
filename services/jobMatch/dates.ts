// Reading the free-text date fields. `new Date()` is not used: it guesses, and
// its guesses differ between browsers.

import type { MonthBound } from '../../types/jobMatch';
import { normalizeText } from './normalizeText';

const MONTH_NAMES = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];

const MONTHS = new Map<string, number>([['sept', 9]]);
MONTH_NAMES.forEach((name, i) => {
  MONTHS.set(name, i + 1);
  MONTHS.set(name.slice(0, 3), i + 1);
});

const PRESENT = /^(present|current|currently|now|ongoing|pursuing|to date|till date|till now|till present)$/;

export const monthNumber = (year: number, month: number): number => year * 12 + (month - 1);

const validYear = (year: number): boolean => year >= 1950 && year <= 2099;

const between = (year: number, first: number, last: number): MonthBound | null => {
  if (!validYear(year) || first < 1 || last > 12 || first > last) return null;
  return { earliest: monthNumber(year, first), latest: monthNumber(year, last) };
};

const oneMonth = (year: number, month: number): MonthBound | null => between(year, month, month);

/** "21" is 2021 and "98" is 1998. */
const fullYear = (text: string): number => {
  const year = Number(text);
  if (text.length === 4) return year;
  return year < 50 ? 2000 + year : 1900 + year;
};

/**
 * One date, as a range of months. A bare year covers all twelve.
 * Returns null for anything not understood, including blanks.
 */
export const parseMonth = (raw: string): MonthBound | null => {
  const value = normalizeText(raw).replace(/^expected(?: in| by)?:? /, '');

  let m = /^(\d{4})$/.exec(value);
  if (m) return between(Number(m[1]), 1, 12);

  // "march 2021", "mar. 2021", "march, 2021", "mar-2021", "mar '21", "mar 21"
  m = /^([a-z]{3,9})[.,]?[ -]?'?(\d{4}|\d{2})$/.exec(value);
  if (m) {
    const month = MONTHS.get(m[1]);
    return month ? oneMonth(fullYear(m[2]), month) : null;
  }

  // "03/2021", "3-2021"
  m = /^(\d{1,2})[/.-](\d{4})$/.exec(value);
  if (m) return oneMonth(Number(m[2]), Number(m[1]));

  // "2021-03", "2021-03-15"
  m = /^(\d{4})[/.-](\d{1,2})(?:[/.-]\d{1,2})?$/.exec(value);
  if (m) return oneMonth(Number(m[1]), Number(m[2]));

  // "15/03/2021" or "03/15/2021". When both numbers could be the month,
  // as in "03/04/2021", the answer is the range between them.
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(value);
  if (m) {
    const months = [Number(m[1]), Number(m[2])].filter(n => n >= 1 && n <= 12);
    if (months.length === 0) return null;
    return between(Number(m[3]), Math.min(...months), Math.max(...months));
  }

  return null;
};

/** An end date field, which may also say the period is still running. */
export const parseEnd = (raw: string): MonthBound | 'present' | null =>
  PRESENT.test(normalizeText(raw)) ? 'present' : parseMonth(raw);
