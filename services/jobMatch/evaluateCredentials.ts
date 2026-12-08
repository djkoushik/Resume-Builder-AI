// Degree and years of experience. These are worked out, not searched for, and
// say "unknown" whenever the resume does not settle the question.

import type {
  CredentialRequirement,
  CredentialResult,
  CredentialStatus,
  DegreeLevel,
  EducationRecord,
  ExperienceSpan,
  MatchEvidence,
  NormalizedResume,
} from '../../types/jobMatch';
import { normalizeText } from './normalizeText';

type DegreeRequirement = Extract<CredentialRequirement, { kind: 'degree' }>;
type ExperienceRequirement = Extract<CredentialRequirement, { kind: 'experience' }>;

/** First and last month, both counted. */
type Interval = readonly [number, number];

const RANK: Readonly<Record<DegreeLevel, number>> = { diploma: 1, bachelor: 2, master: 3, doctorate: 4 };
const MAX_EVIDENCE = 5;

const monthsIn = (intervals: readonly Interval[]): number => {
  let total = 0;
  let counted = -Infinity;
  for (const [start, end] of [...intervals].sort((a, b) => a[0] - b[0])) {
    const from = Math.max(start, counted + 1);
    if (end >= from) total += end - from + 1;
    counted = Math.max(counted, end);
  }
  return total;
};

interface Worked {
  min: Interval[];
  max: Interval[];
}

/** The shortest and longest reading of each span, up to this month. */
export const totalExperience = (spans: readonly ExperienceSpan[], asOfMonth: number) => {
  const jobs: Worked = { min: [], max: [] };
  const internships: Worked = { min: [], max: [] };
  const counted: string[] = [];
  let unreadableEntries = 0;

  for (const { entryId, start, end, isInternship } of spans) {
    const last = end === 'present' ? { earliest: asOfMonth, latest: asOfMonth } : end;
    if (!start || !last || (end !== 'present' && last.latest < start.earliest)) {
      unreadableEntries += 1;
      continue;
    }
    if (start.earliest > asOfMonth) continue; // not started yet

    const into = isInternship ? internships : jobs;
    into.min.push([start.latest, Math.min(last.earliest, asOfMonth)]);
    into.max.push([start.earliest, Math.min(last.latest, asOfMonth)]);
    counted.push(entryId);
  }

  const range = (worked: Worked) => ({ min: monthsIn(worked.min), max: monthsIn(worked.max) });
  const months = range(jobs);
  // Internship time that overlaps a job is not counted twice.
  const internshipMonths = {
    min: monthsIn([...jobs.min, ...internships.min]) - months.min,
    max: monthsIn([...jobs.max, ...internships.max]) - months.max,
  };

  return { months, internshipMonths, unreadableEntries, counted };
};

const evidenceFor = (resume: NormalizedResume, section: 'experience' | 'education', ids: readonly string[]): MatchEvidence[] =>
  ids.slice(0, MAX_EVIDENCE).flatMap(id => {
    const line = resume.lines.find(item => item.section === section && item.entryId === id);
    return line
      ? [{ section: line.section, entryId: line.entryId, bulletIndex: line.bulletIndex, evidenceType: line.evidenceType, rawText: line.raw }]
      : [];
  });

const experienceResult = (
  requirement: ExperienceRequirement,
  resume: NormalizedResume,
  asOfMonth: number,
): CredentialResult => {
  const { months, internshipMonths, unreadableEntries, counted } = totalExperience(resume.experience, asOfMonth);
  const needed = Math.ceil(requirement.minYears * 12);
  const couldReach = months.max + internshipMonths.max >= needed || unreadableEntries > 0;

  let status: CredentialStatus;
  if (!couldReach) status = 'not_satisfied';
  // Whether the time was in the asked-for subject cannot be told from dates.
  else if (requirement.experienceType === 'relevant') status = 'unknown';
  else status = months.min >= needed ? 'satisfied' : 'unknown';

  return {
    requirementId: requirement.id,
    status,
    evidence: evidenceFor(resume, 'experience', counted),
    detail: { kind: 'experience', months, internshipMonths, unreadableEntries },
  };
};

const finished = (record: EducationRecord, asOfMonth: number): boolean =>
  record.end !== null && record.end !== 'present' && record.end.latest <= asOfMonth;

/** Other ways a resume writes a subject. */
const SAME_FIELD: Readonly<Record<string, readonly string[]>> = {
  commerce: ['b com', 'bcom', 'm com', 'mcom'],
  'computer applications': ['bca', 'mca'],
  'computer science': ['cse'],
  pharmacy: ['b pharm', 'bpharm', 'm pharm', 'mpharm'],
  nursing: ['gnm', 'anm'],
  medicine: ['mbbs'],
  law: ['llb'],
};

const words = (text: string): string => ` ${text.replace(/[^a-z0-9+#&]+/g, ' ').trim()} `;

const inField = (record: EducationRecord, fields: readonly string[]): boolean => {
  const text = words(record.fieldText);
  return fields
    .map(field => normalizeText(field))
    .flatMap(field => [field, ...(SAME_FIELD[field] ?? [])])
    .some(field => text.includes(words(field)));
};

const degreeResult = (
  requirement: DegreeRequirement,
  resume: NormalizedResume,
  asOfMonth: number,
): CredentialResult => {
  const needed = RANK[requirement.degreeLevel];
  const records = resume.education;
  const high = records.filter(record => record.level !== null && RANK[record.level] >= needed);
  const done = high.filter(record => finished(record, asOfMonth));

  let level: CredentialStatus;
  if (done.length > 0) level = 'satisfied';
  else if (
    records.length === 0 || high.length > 0 || records.some(record => record.level === null) ||
    requirement.acceptedAlternatives !== undefined
  ) level = 'unknown';
  else level = 'not_satisfied';

  const fields = requirement.fieldOfStudy;
  let field: CredentialStatus | 'not_required';
  if (!fields) field = 'not_required';
  // Never "not satisfied": subjects are named too many ways.
  else field = done.some(record => inField(record, fields)) ? 'satisfied' : 'unknown';

  const status: CredentialStatus =
    level === 'satisfied' && field === 'unknown' ? 'unknown' : level;

  return {
    requirementId: requirement.id,
    status,
    evidence: evidenceFor(resume, 'education', (done.length > 0 ? done : high).map(record => record.entryId)),
    detail: { kind: 'degree', level, field },
  };
};

export const evaluateCredentials = (
  requirements: readonly CredentialRequirement[],
  resume: NormalizedResume,
  asOfMonth: number,
): CredentialResult[] =>
  requirements.map(requirement =>
    requirement.kind === 'degree'
      ? degreeResult(requirement, resume, asOfMonth)
      : experienceResult(requirement, resume, asOfMonth),
  );
