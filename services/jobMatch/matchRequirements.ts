// Which of the job's skills the resume shows, and where.

import type {
  Confidence,
  MatchEvidence,
  NormalizedResume,
  RelatedHit,
  RequirementMatch,
  ResumeLine,
  SkillRequirement,
} from '../../types/jobMatch';
import type { Lookup } from './dictionary';
import { findMatches, inContext, tokenize } from './mentions';
import { normalizeText } from './normalizeText';

const MAX_EVIDENCE = 3;

type Method = 'exact' | 'alias' | 'contextual';
const METHOD_RANK: Readonly<Record<Method, number>> = { exact: 2, alias: 1, contextual: 0 };

/** Lines where a bare entry is itself a claim of the skill. */
const LISTS = new Set(['skill_section', 'certification', 'language']);
/** Evidence here is stronger than a mention in a summary or a degree. */
const STRONG = new Set(['skill_section', 'experience', 'project', 'certification', 'language']);

interface Hit {
  line: ResumeLine;
  method: Method;
}

/** Every dictionary skill the resume names, read once for all requirements. */
const skillsShown = (resume: NormalizedResume, lookup: Lookup): Map<string, Hit[]> => {
  const shown = new Map<string, Hit[]>();
  const add = (term: string, hit: Hit): void => {
    const hits = shown.get(term);
    if (hits) hits.push(hit);
    else shown.set(term, [hit]);
  };

  for (const line of resume.lines) {
    const tokens = tokenize(line.norm, lookup);
    const matches = findMatches(tokens, lookup);

    for (const match of matches) {
      const { entry, method, ambiguous } = match.resolved;
      if (ambiguous) {
        // "Go" as a skill entry counts; "Safe driving" does not.
        const next = tokens[match.to];
        const listed = LISTS.has(line.evidenceType) &&
          tokens[match.from].before !== '' && (!next || next.before !== '');
        if (!listed && !inContext(match, matches, tokens, line.raw)) continue;
      }
      add(entry.term, { line, method: ambiguous ? 'contextual' : method });
      // Using MySQL is evidence of SQL. The line itself shows why.
      for (const proven of entry.implies ?? []) add(proven, { line, method: 'contextual' });
    }
  }

  return shown;
};

const evidenceOf = (line: ResumeLine): MatchEvidence => ({
  section: line.section,
  entryId: line.entryId,
  bulletIndex: line.bulletIndex,
  evidenceType: line.evidenceType,
  rawText: line.raw,
});

const byStrength = (a: Hit, b: Hit): number =>
  Number(STRONG.has(b.line.evidenceType)) - Number(STRONG.has(a.line.evidenceType));

const matched = (
  requirement: SkillRequirement,
  hits: readonly [Hit, ...Hit[]],
): RequirementMatch => {
  const ordered = [...hits].sort(byStrength);
  // One entry per line, even when the line names the skill twice.
  const lines = [...new Set(ordered.map(hit => hit.line))].slice(0, MAX_EVIDENCE);
  const method = ordered.reduce<Method>(
    (best, hit) => (METHOD_RANK[hit.method] > METHOD_RANK[best] ? hit.method : best),
    'contextual',
  );
  const confidence: Confidence =
    method !== 'contextual' && STRONG.has(ordered[0].line.evidenceType) ? 'high' : 'medium';
  const [first, ...rest] = lines.map(evidenceOf);

  return {
    requirementId: requirement.id,
    canonicalTerm: requirement.term,
    status: 'matched',
    matchMethod: method,
    confidence,
    evidence: [first, ...rest],
  };
};

const nonEmpty = <T>(items: readonly T[] | undefined): items is readonly [T, ...T[]] =>
  items !== undefined && items.length > 0;

export const matchRequirements = (
  requirements: readonly SkillRequirement[],
  resume: NormalizedResume,
  lookup: Lookup,
): RequirementMatch[] => {
  const shown = skillsShown(resume, lookup);

  return requirements.map(requirement => {
    const base = { requirementId: requirement.id, canonicalTerm: requirement.term };
    const unknown: RequirementMatch = { ...base, status: 'unknown', matchMethod: 'none', reason: 'not_judgeable' };

    // A name outside the dictionary has no known spellings, so not finding it
    // proves nothing.
    if (requirement.origin === 'phrase') {
      const hits = (resume.tokenIndex.get(requirement.term) ?? [])
        .map((number): Hit => ({ line: resume.lines[number], method: 'exact' }));
      return nonEmpty(hits) ? matched(requirement, hits) : unknown;
    }

    const hits = shown.get(requirement.term);
    if (nonEmpty(hits)) return matched(requirement, hits);
    // People show these through their work rather than by naming them.
    if (requirement.type === 'soft-skill') return unknown;

    const entry = lookup.resolve(normalizeText(requirement.term))?.entry;
    const related: RelatedHit[] = (entry?.related ?? []).flatMap(term => {
      const hit = shown.get(term)?.[0];
      return hit ? [{ term, evidence: evidenceOf(hit.line) }] : [];
    });

    return { ...base, status: 'missing', matchMethod: related.length > 0 ? 'related' : 'none', related };
  });
};
