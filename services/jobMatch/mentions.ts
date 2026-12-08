// Finding dictionary names in a line. The job description and the resume are
// both read with this, so neither sees a name the other would not.

import type { Lookup, Resolved } from './dictionary';
import { BASED, MAX_PHRASE_WORDS, SEGMENT_BREAKS, cleanWord } from './phrases';

export interface Token {
  word: string;
  /** What separates this word from the one before it. */
  before: '' | ',' | '/' | 'break';
}

const BREAKS_KEPT = new RegExp(`(${SEGMENT_BREAKS.source})`);

// Words with a slash that belong to a longer name: "a/b testing", "sap fi/co".
const slashedCache = new WeakMap<Lookup, Set<string>>();
const slashedWords = (lookup: Lookup): Set<string> => {
  let words = slashedCache.get(lookup);
  if (!words) {
    words = new Set(lookup.spellings.flatMap(s => s.split(' ')).filter(w => w.includes('/')));
    slashedCache.set(lookup, words);
  }
  return words;
};

export const tokenize = (norm: string, lookup: Lookup): Token[] => {
  const slashed = slashedWords(lookup);
  const tokens: Token[] = [];
  let before: Token['before'] = 'break';

  for (const chunk of norm.split(' ')) {
    if (chunk === '/') {
      before = '/';
      continue;
    }
    for (const piece of chunk.split(BREAKS_KEPT)) {
      if (SEGMENT_BREAKS.test(piece)) {
        before = piece === ',' ? ',' : 'break';
        continue;
      }
      const word = cleanWord(piece);
      if (word !== '') {
        const parts = lookup.resolve(word) || slashed.has(word) ? [word] : word.split('/');
        parts.forEach((part, i) => {
          if (part === '') return;
          const stem = lookup.resolve(part) ? part : BASED.exec(part)?.[1] ?? part;
          tokens.push({ word: stem, before: i > 0 ? '/' : before });
          before = '';
        });
      }
      if (piece.endsWith('.')) before = 'break';
    }
  }

  return tokens;
};

export interface Match {
  from: number;
  to: number; // exclusive
  written: string;
  resolved: Resolved;
}

/** Longest spelling first, so "react native" is not also "react". */
export const findMatches = (tokens: readonly Token[], lookup: Lookup): Match[] => {
  const matches: Match[] = [];

  for (let from = 0; from < tokens.length; ) {
    let found: Match | null = null;
    for (let length = Math.min(MAX_PHRASE_WORDS, tokens.length - from); length > 0 && !found; length -= 1) {
      const span = tokens.slice(from, from + length);
      if (span.slice(1).some(token => token.before !== '')) continue;
      const written = span.map(token => token.word).join(' ');
      const resolved = lookup.resolve(written);
      if (resolved) found = { from, to: from + length, written, resolved };
    }
    if (found) matches.push(found);
    from = found ? found.to : from + 1;
  }

  return matches;
};

const SKILL_LEAD = /(?:experience (?:in|with|of|using)|knowledge of|proficien(?:t|cy) (?:in|with)|familiar(?:ity)? with|expertise (?:in|with)|skilled (?:in|with)|skills? in|hands[- ]on(?: with| in)?|using|understanding of|command (?:of|over)|work(?:ed|ing) (?:in|on|with))$/;
const SKILL_FOLLOW = new Set(['programming', 'language', 'framework', 'developer', 'skills', 'skill', 'scripting']);
const JOINERS = new Set(['and', 'or', '&']);

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const capitalised = (raw: string, written: string): boolean => {
  const found = new RegExp(`(?<![A-Za-z])${escape(written)}(?![A-Za-z])`, 'i').exec(raw);
  return found !== null && found[0][0] !== found[0][0].toLowerCase();
};

/**
 * "go", "excel" and "safe" are skills only when the sentence shows it: standing
 * alone, listed beside a clear skill, or capitalised next to skill wording.
 */
export const inContext = (
  match: Match,
  matches: readonly Match[],
  tokens: readonly Token[],
  raw: string,
): boolean => {
  if (match.from === 0 && match.to === tokens.length) return true;

  const previous = tokens[match.from - 1];
  const next = tokens[match.to];
  const lead = tokens.slice(0, match.from).map(token => token.word).join(' ');

  const startsItem = !previous || tokens[match.from].before !== '' || JOINERS.has(previous.word) || SKILL_LEAD.test(lead);
  const endsItem = !next || next.before !== '' || JOINERS.has(next.word);
  const besideClearSkill = matches.some(other => other !== match && !other.resolved.ambiguous);
  if (startsItem && endsItem && besideClearSkill) return true;

  const followed = next !== undefined && next.before === '' && SKILL_FOLLOW.has(next.word);
  if (followed && match.resolved.entry.type === 'soft-skill') return true;

  return (SKILL_LEAD.test(lead) || followed) && capitalised(raw, match.written);
};
