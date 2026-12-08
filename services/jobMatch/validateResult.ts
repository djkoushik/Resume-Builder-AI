// A last check that a result keeps its promises before anyone sees it.

import type { JobMatchResult } from '../../types/jobMatch';

export const isConsistent = (result: JobMatchResult): boolean => {
  const ids = [
    ...result.skills.map(item => item.requirement.id),
    ...result.eligibility.map(item => item.requirement.id),
  ];

  return (
    new Set(ids).size === ids.length &&
    result.skills.every(({ requirement, match }) =>
      match.requirementId === requirement.id &&
      (match.status !== 'matched' || match.evidence.length > 0)) &&
    result.eligibility.every(({ requirement, result: outcome }) =>
      outcome.requirementId === requirement.id && outcome.detail.kind === requirement.kind) &&
    Object.values(result.coverage).every(
      bucket => bucket.matched >= 0 && bucket.matched <= bucket.evaluable)
  );
};
