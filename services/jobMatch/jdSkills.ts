// Finding the skills one clause of a job post asks for.

import type { SkillCategory } from '../../types/jobMatch';
import type { Lookup } from './dictionary';
import type { Clause } from './jdLines';
import { findMatches, inContext, tokenize, type Match, type Token } from './mentions';
import { cleanWord } from './phrases';

export interface FoundSkill {
  term: string;
  type: SkillCategory;
  origin: 'dictionary' | 'phrase';
  /** Skills sharing a number are alternatives: "Python or Java". */
  alternative: number | null;
}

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
    match =>
      (!match.resolved.ambiguous ||
        // "Tally: 1 year" under an Experience heading.
        (clause.experienceBlock && match.from === 0) ||
        inContext(match, all, tokens, clause.raw)) &&
      wanted(match, clause),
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
