import fs from 'fs';
import path from 'path';
import { createLookup, dictionary, labelOf } from '../../services/jobMatch/dictionary';
import { normalizeText } from '../../services/jobMatch/normalizeText';

const lookup = createLookup(dictionary);
const terms = dictionary.terms.map(entry => entry.term);
const termSet = new Set(terms);
const aliases = Object.entries(dictionary.aliases);
const canonical = (phrase: string) => lookup.resolve(phrase)?.entry.term;

describe('skill and alias lists', () => {
  it('has no duplicate terms or alias keys', () => {
    expect(termSet.size).toBe(terms.length);

    // JSON.parse silently keeps the last of two equal keys, so read the file.
    const raw = fs.readFileSync(path.join(__dirname, '../../data/aliases.json'), 'utf8');
    const keys = [...raw.matchAll(/^ {4}"([^"]+)":/gm)].map(match => match[1]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(aliases.length);
  });

  it('points every alias and related term at a real term', () => {
    expect(aliases.filter(([, target]) => !termSet.has(target))).toEqual([]);
    expect(aliases.filter(([variant]) => termSet.has(variant))).toEqual([]);
    const related = dictionary.terms.flatMap(entry => entry.related ?? []);
    expect(related.filter(term => !termSet.has(term))).toEqual([]);
  });

  it('is written in normalised form, at most four words long', () => {
    const spellings = [...terms, ...aliases.map(([variant]) => variant)];
    expect(spellings.filter(s => normalizeText(s) !== s)).toEqual([]);
    expect(spellings.filter(s => s.split(' ').length > 4)).toEqual([]);
  });

  it('uses only known categories', () => {
    const categories = ['skill', 'tool', 'certification', 'title', 'domain', 'soft-skill'];
    expect(dictionary.terms.filter(e => !categories.includes(e.type))).toEqual([]);
  });
});

describe('lookup', () => {
  it.each([
    ['js', 'javascript'], ['react.js', 'react'], ['k8s', 'kubernetes'], ['golang', 'go'],
    ['powerbi', 'power bi'], ['ms excel', 'excel'], ['amazon web services', 'aws'],
    ['financial modeling', 'financial modelling'], ['pyspark', 'spark'],
  ])('treats %s as %s', (variant, expected) => {
    expect(lookup.resolve(variant)).toMatchObject({ method: 'alias' });
    expect(canonical(variant)).toBe(expected);
  });

  it.each([
    ['java', 'javascript'], ['c', 'c++'], ['c', 'c#'], ['react', 'react native'],
    ['angular', 'angularjs'], ['spring', 'spring boot'], ['django', 'django rest framework'],
    ['sql', 'postgresql'], ['aws', 'azure'],
  ])('keeps %s and %s apart', (a, b) => {
    expect(canonical(a)).toBe(a);
    expect(canonical(b)).toBe(b);
  });

  it.each(['go', 'r', 'c', 'safe', 'spark', 'lean', 'express', 'excel', 'react', 'tally'])(
    'marks the ordinary word "%s" as ambiguous', word => {
      expect(lookup.resolve(word)?.ambiguous).toBe(true);
    });

  it.each(['constructor', 'toString', '__proto__', 'node', 'spring framework x'])(
    'does not recognise "%s"', word => {
      expect(lookup.resolve(word)).toBeUndefined();
    });

  it.each(['ml', 'sem', 'llm'])('needs context for the short form "%s"', word => {
    expect(lookup.resolve(word)?.ambiguous).toBe(true);
  });

  it.each(['golang', 'ms excel', 'k8s'])('trusts the clear spelling "%s"', word => {
    expect(lookup.resolve(word)?.ambiguous).toBe(false);
  });

  it.each(['b2b', 'social media', 'onboarding'])('does not stretch "%s" into a skill', word => {
    expect(lookup.resolve(word)).toBeUndefined();
  });

  it('covers spoken languages', () => {
    expect(canonical('english')).toBe('english');
  });
});

describe('written forms', () => {
  it('changes only the capitals, never the name', () => {
    const wrong = dictionary.terms.filter(entry => labelOf(entry).toLowerCase() !== entry.term);
    expect(wrong).toEqual([]);
  });

  it.each([
    ['sql', 'SQL'], ['mysql', 'MySQL'], ['javascript', 'JavaScript'], ['react', 'React'],
    ['spring boot', 'Spring Boot'], ['ci/cd', 'CI/CD'], ['.net', '.NET'], ['gst', 'GST'],
  ])('writes "%s" as "%s"', (term, written) => {
    expect(labelOf(lookup.resolve(term)!.entry)).toBe(written);
  });

  it('only implies skills that exist', () => {
    const missing = dictionary.terms.flatMap(entry => entry.implies ?? []).filter(term => !lookup.resolve(term));
    expect(missing).toEqual([]);
  });
});
