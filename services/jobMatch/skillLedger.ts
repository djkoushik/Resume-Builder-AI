// Adding skills the user says they have, and taking back only those.
//
// The ledger records exactly what this feature wrote, so undo can never remove
// something the user typed. Nothing here mutates its input.

import type { ResumeData, Skill } from '../../types';
import type { ResumeModification, SkillChange, SkillRequirement } from '../../types/jobMatch';
import { labelOf, type Lookup } from './dictionary';
import { findMatches, tokenize } from './mentions';
import { normalizeText } from './normalizeText';
import { MAX_LIST_ITEMS } from './validation';

type Ledger = readonly ResumeModification[];

const NEW_GROUP_NAME = 'Skills';

/** Does this skills entry already name the skill? "Advanced Excel" names Excel. */
const names = (keyword: string, term: string, lookup: Lookup): boolean => {
  const norm = normalizeText(keyword);
  if (norm === term) return true;
  const tokens = tokenize(norm, lookup);
  return findMatches(tokens, lookup).some(
    match => match.resolved.entry.term === term &&
      (!match.resolved.ambiguous || match.to - match.from === tokens.length),
  );
};

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The name as it should appear on the resume. */
const writtenForm = (requirement: SkillRequirement, lookup: Lookup): string => {
  const entry = requirement.origin === 'dictionary'
    ? lookup.resolve(normalizeText(requirement.term))?.entry
    : undefined;
  if (entry) return labelOf(entry);
  // Outside the dictionary: keep the capitals the job post used.
  const found = new RegExp(escape(requirement.term), 'i').exec(requirement.sourceText);
  return found ? found[0] : requirement.term;
};

export const addConfirmedSkill = (
  resume: ResumeData,
  ledger: Ledger,
  requirement: SkillRequirement,
  lookup: Lookup,
  now: number,
): SkillChange => {
  const { term } = requirement;
  const present = resume.skills.some(group => group.keywords.some(k => names(k, term, lookup)));
  if (present) return { resume, ledger };

  const text = writtenForm(requirement, lookup);
  const target = resume.skills.find(group => group.keywords.length < MAX_LIST_ITEMS);
  const group: Skill = target
    ? { ...target, keywords: [...target.keywords, text] }
    : { id: `job-match-${now}`, name: NEW_GROUP_NAME, keywords: [text] };
  const skills = target
    ? resume.skills.map(item => (item === target ? group : item))
    : [...resume.skills, group];

  const entry: ResumeModification = {
    id: `${now}:${term}`,
    canonicalSkill: term,
    action: 'added',
    origin: 'job_match_confirmation',
    createdAt: now,
    groupId: group.id,
    text,
    // Inherited, so the group goes when the last skill we put in it goes.
    createdGroup: !target || ledger.some(item => item.groupId === group.id && item.createdGroup),
  };

  return {
    resume: { ...resume, skills },
    ledger: [...ledger.filter(item => item.canonicalSkill !== term), entry],
  };
};

export const removeConfirmedSkill = (resume: ResumeData, ledger: Ledger, term: string): SkillChange => {
  const entry = ledger.find(item => item.canonicalSkill === term);
  if (!entry) return { resume, ledger };
  const rest = ledger.filter(item => item !== entry);

  const group = resume.skills.find(item => item.id === entry.groupId);
  const at = group ? group.keywords.lastIndexOf(entry.text) : -1;
  // The user has since edited or deleted it: leave their resume alone.
  if (!group || at === -1) return { resume, ledger: rest };

  const keywords = group.keywords.filter((_, i) => i !== at);
  const drop = keywords.length === 0 && entry.createdGroup && group.name === NEW_GROUP_NAME;
  const skills = drop
    ? resume.skills.filter(item => item !== group)
    : resume.skills.map(item => (item === group ? { ...group, keywords } : item));

  return { resume: { ...resume, skills }, ledger: rest };
};

export const removeAllConfirmedSkills = (resume: ResumeData, ledger: Ledger): SkillChange =>
  ledger.reduce<SkillChange>(
    (change, entry) => removeConfirmedSkill(change.resume, change.ledger, entry.canonicalSkill),
    { resume, ledger },
  );

/**
 * Run after every edit: forget entries whose text the user changed or removed.
 * After an import, start a new ledger instead, because group ids repeat.
 */
export const reconcileLedger = (resume: ResumeData, ledger: Ledger): Ledger =>
  ledger.filter(entry =>
    resume.skills.some(group => group.id === entry.groupId && group.keywords.includes(entry.text)));
