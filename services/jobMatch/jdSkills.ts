// Finding the skills one clause of a job post asks for.

import type { SkillCategory } from '../../types/jobMatch';
import type { Lookup, Resolved } from './dictionary';
import type { Clause } from './jdLines';
import { BASED, MAX_PHRASE_WORDS, SEGMENT_BREAKS, cleanWord } from './phrases';

export interface FoundSkill {
  term: string;
  type: SkillCategory;
  origin: 'dictionary' | 'phrase';
  /** Skills sharing a number are alternatives: "Python or Java". */
  alternative: number | null;
}

interface Token {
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

const tokenize = (norm: string, lookup: Lookup): Token[] => {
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

interface Match {
  from: number;
  to: number; // exclusive
  written: string;
  resolved: Resolved;
}

/** Longest spelling first, so "react native" is not also "react". */
const findMatches = (tokens: readonly Token[], lookup: Lookup): Match[] => {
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
const inContext = (
  match: Match,
  matches: readonly Match[],
  tokens: readonly Token[],
  clause: Clause,
): boolean => {
  if (match.from === 0 && (match.to === tokens.length || clause.experienceBlock)) return true;

  const previous = tokens[match.from - 1];
  const next = tokens[match.to];
  const lead = tokens.slice(0, match.from).map(token => token.word).join(' ');

  const startsItem = !previous || tokens[match.from].before !== '' || JOINERS.has(previous.word) || SKILL_LEAD.test(lead);
  const endsItem = !next || next.before !== '' || JOINERS.has(next.word);
  const besideClearSkill = matches.some(other => other !== match && !other.resolved.ambiguous);
  if (startsItem && endsItem && besideClearSkill) return true;

  const followed = next !== undefined && next.before === '' && SKILL_FOLLOW.has(next.word);
  if (followed && match.resolved.entry.type === 'soft-skill') return true;

  return (SKILL_LEAD.test(lead) || followed) && capitalised(clause.raw, match.written);
};

/** An employer's industry or a job title counts only when experience in it is asked for. */
const EXPERIENCE_CUE = /\b(?:experience|knowledge|background|understanding|domain|exposure|worked)\b/;

const wanted = (match: Match, clause: Clause): boolean => {
  const { type } = match.resolved.entry;
  if (type === 'title') return /\bexperience as\b|\bworked as\b/.test(clause.norm);
  if (type === 'domain') return EXPERIENCE_CUE.test(clause.norm) || clause.priority !== 'unspecified';
  return true;
};

/**
 * Numbers alternative groups. "a or b" and "a, b or c" are alternatives; "and"
 * and a bare slash ("HTML/CSS") are not.
 */
const alternatives = (matches: readonly Match[], tokens: readonly Token[]): (number | null)[] => {
  const groups: (number | null)[] = matches.map(() => null);
  let run = [0];
  let hasOr = false;
  let count = 0;

  const close = (): void => {
    if (hasOr && run.length > 1) {
      count += 1;
      for (const i of run) groups[i] = count;
    }
    hasOr = false;
  };

  for (let i = 1; i < matches.length; i += 1) {
    const between = tokens.slice(matches[i - 1].to, matches[i].from);
    const words = between.map(token => token.word).filter(word => !['a', 'an', 'any'].includes(word));
    const isOr = words.length === 1 && words[0] === 'or';
    const isComma = between.length === 0 && tokens[matches[i].from].before === ',';

    if (isOr || (isComma && !hasOr)) {
      run.push(i);
      hasOr = hasOr || isOr;
    } else {
      close();
      run = [i];
    }
  }
  close();

  return groups;
};

// Words that show a captured phrase is prose, not the name of a skill.
const NOT_A_SKILL = new Set(('a an the our your their this that these any some all various other new modern similar related relevant ' +
  'and or of to for with in on at from as is are be will ' +
  'experience environment environments team teams tools tool technologies technology field role work working ' +
  'ability skills skill industry products product systems system solutions services projects business processes ' +
  'building developing designing managing leading creating handling writing using delivering implementing ' +
  'maintaining running driving supporting one more least years year').split(' '));

const CUE = /\b(?:experience (?:with|in)|knowledge of|proficien(?:t|cy) (?:in|with)|familiar(?:ity)? with|expertise in|skilled in)\s+/g;

/** Names the dictionary does not have, taken only from just after a skill cue. */
const phraseSkills = (clause: Clause, lookup: Lookup): string[] => {
  const phrases: string[] = [];

  for (const cue of clause.norm.matchAll(CUE)) {
    const rest = clause.norm.slice((cue.index ?? 0) + cue[0].length);
    const first = rest.split(/[,;:()]|\.(?:\s|$)|\s(?:and|or)\s/)[0].trim();
    const words = first.split(' ').map(cleanWord).filter(Boolean);
    if (words.length === 0 || words.length > 3) continue;
    if (words.some(word => NOT_A_SKILL.has(word) || /\d/.test(word) || lookup.resolve(word))) continue;
    if (lookup.resolve(words.join(' ')) || words.some(word => word.includes('/'))) continue;
    phrases.push(words.join(' '));
  }

  return phrases;
};

export const skillsIn = (clause: Clause, lookup: Lookup): FoundSkill[] => {
  const tokens = tokenize(clause.norm, lookup);
  const all = findMatches(tokens, lookup);
  const accepted = all.filter(
    match => (!match.resolved.ambiguous || inContext(match, all, tokens, clause)) && wanted(match, clause),
  );
  const groups = alternatives(accepted, tokens);

  return [
    ...accepted.map((match, i): FoundSkill => ({
      term: match.resolved.entry.term,
      type: match.resolved.entry.type,
      origin: 'dictionary',
      alternative: groups[i],
    })),
    ...phraseSkills(clause, lookup).map((term): FoundSkill => ({
      term, type: 'skill', origin: 'phrase', alternative: null,
    })),
  ];
};
