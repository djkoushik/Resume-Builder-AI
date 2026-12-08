// Skill dictionary lookup. Edit the lists in data/; this file only reads them.

import skillsFile from '../../data/skills.json';
import aliasesFile from '../../data/aliases.json';
import type { Dictionary, SkillEntry } from '../../types/jobMatch';
import { normalizeText } from './normalizeText';

export const dictionary: Dictionary = {
  version: `${skillsFile.version}.${aliasesFile.version}`,
  terms: skillsFile.terms as SkillEntry[],
  aliases: aliasesFile.aliases,
  ambiguousAliases: aliasesFile.ambiguous,
};

export interface Resolved {
  entry: SkillEntry;
  method: 'exact' | 'alias';
  /** As written, could be an ordinary word: count it only with skills context. */
  ambiguous: boolean;
}

export interface Lookup {
  /** The skill a normalised word or phrase names, if it names one. */
  resolve: (phrase: string) => Resolved | undefined;
  /** Every spelling the dictionary recognises, for scanning text. */
  spellings: readonly string[];
}

// Maps, not plain objects: "constructor" must not resolve to anything.
export const createLookup = (source: Dictionary): Lookup => {
  const known = new Map<string, Resolved>();

  const shortForms = new Set(source.ambiguousAliases);

  for (const entry of source.terms) {
    known.set(normalizeText(entry.term), { entry, method: 'exact', ambiguous: entry.ambiguous === true });
  }
  for (const [variant, canonical] of Object.entries(source.aliases)) {
    const target = known.get(normalizeText(canonical));
    if (!target) continue;
    known.set(normalizeText(variant), {
      entry: target.entry,
      method: 'alias',
      ambiguous: shortForms.has(variant),
    });
  }

  return {
    resolve: phrase => known.get(phrase),
    spellings: [...known.keys()],
  };
};

const titleCase = (term: string): string =>
  term.replace(/(^|[ /-])([a-z])/g, (_, before: string, letter: string) => before + letter.toUpperCase());

/** A skill as it should be written on a resume. */
export const labelOf = (entry: SkillEntry): string => entry.label ?? titleCase(entry.term);
