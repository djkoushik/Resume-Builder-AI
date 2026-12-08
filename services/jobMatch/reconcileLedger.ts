// Kept apart from the rest of the ledger, with no imports that carry data, so
// the app can call it without loading the skill lists.

import type { ResumeData } from '../../types';
import type { ResumeModification } from '../../types/jobMatch';

/**
 * Run after every edit: forget entries whose text the user changed or removed.
 * After an import, start a new ledger instead, because group ids repeat.
 */
export const reconcileLedger = (
  resume: ResumeData,
  ledger: readonly ResumeModification[],
): readonly ResumeModification[] => {
  const kept = ledger.filter(entry =>
    resume.skills.some(group => group.id === entry.groupId && group.keywords.includes(entry.text)));
  return kept.length === ledger.length ? ledger : kept;
};
