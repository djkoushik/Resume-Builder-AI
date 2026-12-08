// Splitting a normalised line into the phrases that can be looked up. The resume
// and the job description both go through this, so they cut text the same way.

import type { Lookup } from './dictionary';

/** The longest phrase indexed. No dictionary spelling is longer. */
export const MAX_PHRASE_WORDS = 4;

/** A phrase never continues across these. */
export const SEGMENT_BREAKS = /[,;:|()[\]{}"!?]+/;
const LEADING_NOISE = /^['*_`~<>]+/;
const TRAILING_NOISE = /['*_`~<>.-]+$/;
/** "java-based" is evidence of Java. No other suffix is stripped. */
export const BASED = /^(.+)-based$/;

export const cleanWord = (word: string): string =>
  word.replace(LEADING_NOISE, '').replace(TRAILING_NOISE, '');

/** Runs of words, cut at punctuation and at the end of a sentence. */
const segments = (norm: string): string[][] => {
  const result: string[][] = [];

  for (const part of norm.split(SEGMENT_BREAKS)) {
    let words: string[] = [];
    for (const rough of part.split(' ')) {
      const word = cleanWord(rough);
      if (word !== '') words.push(word);
      if (rough.endsWith('.') && words.length > 0) {
        result.push(words);
        words = [];
      }
    }
    if (words.length > 0) result.push(words);
  }

  return result;
};

/**
 * Cut at a slash ("java/spring boot") or drop "-based", unless the dictionary
 * knows the word as written: "ci/cd" and "pl/sql" stay whole.
 */
const splitCompounds = (words: string[], lookup: Lookup): string[][] => {
  const result: string[][] = [[]];

  for (const word of words) {
    if (lookup.resolve(word)) {
      result[result.length - 1].push(word);
      continue;
    }
    word.split('/').forEach((part, i) => {
      if (i > 0) result.push([]);
      const stem = BASED.exec(part)?.[1] ?? part;
      if (stem !== '') result[result.length - 1].push(stem);
    });
  }

  return result;
};

/** Every distinct phrase of one to MAX_PHRASE_WORDS words in a normalised line. */
export const phrasesIn = (norm: string, lookup: Lookup): Set<string> => {
  const phrases = new Set<string>();

  const add = (words: string[]): void => {
    for (let start = 0; start < words.length; start += 1) {
      const end = Math.min(words.length, start + MAX_PHRASE_WORDS);
      for (let stop = start + 1; stop <= end; stop += 1) {
        phrases.add(words.slice(start, stop).join(' '));
      }
    }
  };

  for (const words of segments(norm)) {
    add(words); // as written, so "a/b testing" is found
    splitCompounds(words, lookup).forEach(add);
  }

  return phrases;
};
