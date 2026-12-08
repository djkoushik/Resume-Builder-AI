// The "X of Y" counts. Never a percentage or a score.

import type { CoverageBucket, JobMatchResult, MatchStatus } from '../../types/jobMatch';

export const coverageOf = (skills: JobMatchResult['skills']): JobMatchResult['coverage'] => {
  // One unit per skill, or per set of alternatives.
  const units = new Map<string, { priority: keyof JobMatchResult['coverage']; statuses: MatchStatus[] }>();

  for (const { requirement, match } of skills) {
    if (requirement.confidence === 'low') continue; // a guess is shown, not counted
    const key = `${requirement.priority}:${requirement.alternativeGroup ?? requirement.id}`;
    const unit = units.get(key) ?? { priority: requirement.priority, statuses: [] };
    unit.statuses.push(match.status);
    units.set(key, unit);
  }

  const empty = (): CoverageBucket => ({ matched: 0, evaluable: 0, unknown: 0 });
  const coverage = { must: empty(), preferred: empty(), unspecified: empty() };

  for (const { priority, statuses } of units.values()) {
    const bucket = coverage[priority];
    if (statuses.includes('matched')) {
      bucket.matched += 1;
      bucket.evaluable += 1;
    } else if (statuses.includes('missing')) {
      bucket.evaluable += 1;
    } else {
      bucket.unknown += 1;
    }
  }

  return coverage;
};
