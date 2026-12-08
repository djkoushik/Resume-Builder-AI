// Character clean-up shared by the resume and the job description, so the two
// sides of a comparison never disagree about what a character is.
//
// Pure, and linear in the input length.

const INVISIBLE = /[\u00AD\u200B-\u200D\u2060\uFEFF]/g;
const SINGLE_QUOTES = /[\u2018\u2019\u201A\u201B\u2032]/g;
const DOUBLE_QUOTES = /[\u201C\u201D\u201E\u201F\u2033]/g;
const HYPHENS = /[\u2010\u2011\u2012\u2212]/g;
const BULLETS = /[\u2022\u2023\u2043\u2219\u00B7\u25AA\u25AB\u25CF\u25CB\u25E6]/g;
/** En dash, em dash and horizontal bar. */
const DASHES = /[\u2013\u2014\u2015]/g;
const RANGE_DASH = /(\d)\s*[\u2013\u2014\u2015]\s*(?=\d)/g;

/**
 * Normalise ONE line for matching. Keeps `+ # . / -` inside words, which
 * C++, C#, .NET, Node.js, CI/CD and scikit-learn depend on.
 */
export const normalizeText = (line: string): string =>
  line
    .normalize('NFKC') // ligatures, full-width forms, non-breaking spaces
    .replace(INVISIBLE, '')
    .replace(SINGLE_QUOTES, "'")
    .replace(DOUBLE_QUOTES, '"')
    .replace(HYPHENS, '-')
    .replace(/\u266F/g, '#') // musical sharp, as in "C\u266F"
    .replace(RANGE_DASH, '$1-') // "3\u20135 years" stays a range
    .replace(DASHES, ' ')
    .replace(BULLETS, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[-*] /, '') // a plain-text list marker
    .toLowerCase();

export const normalizeLineEndings = (text: string): string =>
  text.replace(/\r\n?|[\u2028\u2029]/g, '\n');

const ENDS_IN_SPLIT_WORD = /(\p{L}+)-$/u;
const STARTS_LOWERCASE = /^\s*(\p{Ll}+)/u;

/**
 * Split text into lines, repairing words broken across a line end.
 *
 * A soft hyphen is always a layout break. A visible hyphen may belong to the
 * word ("cross-functional"), so it is removed only when `isKnownTerm` accepts
 * the joined word; otherwise the word is rejoined with its hyphen.
 */
export const toLines = (
  text: string,
  isKnownTerm: (word: string) => boolean = () => false,
): string[] => {
  const lines: string[] = [];

  for (const next of normalizeLineEndings(text).split('\n')) {
    const previous = lines.length > 0 ? lines[lines.length - 1] : undefined;

    if (previous !== undefined) {
      if (previous.endsWith('\u00AD')) {
        lines[lines.length - 1] = previous.slice(0, -1) + next.trimStart();
        continue;
      }

      const head = ENDS_IN_SPLIT_WORD.exec(previous);
      const tail = head ? STARTS_LOWERCASE.exec(next) : null;
      if (head && tail) {
        const joined = (head[1] + tail[1]).toLowerCase();
        const stem = isKnownTerm(joined) ? previous.slice(0, -1) : previous;
        lines[lines.length - 1] = stem + next.trimStart();
        continue;
      }
    }

    lines.push(next);
  }

  return lines;
};
