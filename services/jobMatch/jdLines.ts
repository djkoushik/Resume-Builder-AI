// The shape of a job post: which lines are headings, what priority each clause
// carries, and which sentences say something is not wanted.

import type { Priority } from '../../types/jobMatch';
import { normalizeText } from './normalizeText';

export interface Clause {
  raw: string;
  norm: string;
  priority: Priority;
  /** In a bulleted or numbered list, or under a requirements heading. */
  listed: boolean;
  /** Under an "Experience" heading, where "Tally: 1 year" needs no more words. */
  experienceBlock: boolean;
}

export interface JobPost {
  title: string;
  clauses: Clause[];
  hasPriorityHeadings: boolean;
  skippedNegation: boolean;
}

type Section = Priority | 'ignore';

// Checked in this order: "preferred qualifications" is not a must-have, and
// "about the role" is not about the company.
const HEADINGS: ReadonlyArray<readonly [Section, RegExp]> = [
  ['preferred', /^(?:(?:preferred|desired|desirable|bonus|optional)(?: (?:qualifications?|skills?|experience|requirements?))?(?: (?:and|&) [a-z]+)?|(?:nice|good) to have(?: skills?)?|(?:added )?advantage|pluses?|bonus points|what (?:will )?sets? you apart)$/],
  ['unspecified', /^(?:(?:key |primary |your |job )?(?:responsibilities|duties)(?: and .*)?|roles? (?:and|&) responsibilities|what you(?:'ll| will) (?:do|be doing)|about the (?:role|job|position)|the role|job (?:description|summary)|role (?:overview|summary)|overview|summary|day to day)$/],
  ['must', /^(?:(?:(?:key|job|minimum|basic|required|mandatory|essential|technical|candidate|position) )?(?:requirements?|qualifications?|skills?|competencies)(?: (?:and|&) .*| required)?|must[- ]haves?(?: skills?)?|what (?:you(?:'ll| will)? need|we(?:'re| are) looking for|you(?:'ll| will)? bring)|who you are|you (?:have|are|should have)|(?:desired )?candidate profile|eligibility(?: criteria)?|education(?:al)?(?: qualifications?)?|experience(?: required)?)$/],
  ['ignore', /^(?:what you(?:'ll| will) (?:gain|get|learn)|we offer|application question.*|about (?:us|the company|the team|the organi[sz]ation|[a-z&.'-]+(?: [a-z&.'-]+)?)|company (?:overview|description|profile)|who we are|our (?:company|story|culture|values)|benefits.*|perks.*|what we offer|why (?:join|work).*|compensation.*|salary.*|pay|work location|schedule|job types?|how to apply|equal (?:opportunity|employment).*|diversity.*|disclaimer)$/],
];

const PREFERRED = /\b(?:preferred|preferably|a (?:big |strong )?plus|is a plus|nice[- ]to[- ]have|good[- ]to[- ]have|bonus|desirable|an? (?:added )?advantage|advantageous|ideally)\b/;
const MUST = /\b(?:must(?:[- ]have)?|required|mandatory|essential)\b/;
const NEGATION = /\b(?:not (?:be )?(?:required|necessary|needed|mandatory|expected)|no (?:prior |previous )?(?:[a-z0-9+#./-]+ ){0,3}(?:required|needed|necessary)|(?:do not|don't) (?:need|require))\b/;

const LIST_MARKER = /^\s*(?:[\u2022\u2023\u2043\u2219\u00B7\u25AA\u25CF\u25CB\u25E6\u27A2\u2713\u2714*+-]|\d{1,2}[.)])\s+/;
const DECORATION = /^[#>\s*_]+|[\s*_]+$/g;
const TITLE_LABEL = /^(?:job title|position|role|designation)\s*:\s*(.+)$/i;
const SENTENCE_END = /(?<=[.!?;])\s+(?=[A-Z0-9])|;\s*/;

const headingSection = (text: string): Section | null => {
  const value = normalizeText(text).replace(/[\s:?]+$/, '');
  // "Good to have: Docker" is a labelled line, not a heading.
  if (value === '' || value.includes(':') || value.split(' ').length > 6) return null;
  return HEADINGS.find(([, pattern]) => pattern.test(value))?.[0] ?? null;
};

const looksLikeTitle = (text: string): boolean =>
  text.split(/\s+/).length <= 10 &&
  !/[.:,]/.test(text.replace(/\.(?=\w)/g, '')) &&
  !/\b(?:experience|years?|skills?|knowledge|degree|proficien\w*|required|preferred)\b/i.test(text);

/** "Java required, Kafka preferred" carries two priorities, so cut it in two. */
const splitMixed = (sentence: string): string[] =>
  // Commas and "but" first; "and" only if a part still carries both.
  isMixed(sentence)
    ? sentence
        .split(/,\s*(?:(?:and|but|while)\s+)?|\s+(?:but|while)\s+/)
        .flatMap(part => (isMixed(part) ? part.split(/\s+and\s+/) : [part]))
    : [sentence];

const isMixed = (text: string): boolean => {
  const lower = text.toLowerCase();
  return PREFERRED.test(lower) && MUST.test(lower);
};

export const readJobPost = (lines: readonly string[]): JobPost => {
  const post: JobPost = { title: '', clauses: [], hasPriorityHeadings: false, skippedNegation: false };
  let section: Section = 'unspecified';
  let first = true;
  let experienceBlock = false;

  for (const line of lines) {
    const marked = LIST_MARKER.test(line);
    let text = line.replace(LIST_MARKER, '').replace(DECORATION, '').replace(/\*\*/g, '').trim();
    if (text === '') continue;

    const labelled = TITLE_LABEL.exec(text);
    if (labelled && post.title === '') {
      post.title = labelled[1].trim();
      first = false;
      continue;
    }

    const heading = marked ? null : headingSection(text);
    if (heading) {
      section = heading;
      experienceBlock = /^experience\b/.test(normalizeText(text));
      first = false;
      if (heading === 'must' || heading === 'preferred') post.hasPriorityHeadings = true;
      continue;
    }

    // A short opening line is shown as the job title. It is still read below, so
    // a paste that starts with a requirement does not lose it.
    if (first) {
      first = false;
      if (!marked && looksLikeTitle(text)) post.title = text;
    }

    // "Good to have: Docker" applies to this line only.
    let lineSection: Section = section;
    const inline = /^([^:]{2,50}):\s*(.+)$/.exec(text);
    const inlineSection = inline ? headingSection(inline[1]) : null;
    if (inline && inlineSection) {
      lineSection = inlineSection;
      text = inline[2];
      if (inlineSection === 'must' || inlineSection === 'preferred') post.hasPriorityHeadings = true;
    }
    if (lineSection === 'ignore') continue;

    for (const raw of text.split(SENTENCE_END).flatMap(splitMixed)) {
      const norm = normalizeText(raw);
      if (norm === '') continue;
      if (NEGATION.test(norm)) {
        post.skippedNegation = true;
        continue;
      }
      const priority = PREFERRED.test(norm) ? 'preferred' : MUST.test(norm) ? 'must' : lineSection;
      post.clauses.push({
        raw: raw.trim(),
        norm,
        priority,
        listed: marked || lineSection === 'must' || lineSection === 'preferred',
        experienceBlock,
      });
    }
  }

  return post;
};
