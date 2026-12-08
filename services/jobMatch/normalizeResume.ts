// Turning a validated resume into what the matcher reads. Reads only; the
// resume is never changed.
//
// Left out on purpose, because a name there is not proof of a skill: company,
// institution, certificate issuer, location, skill group names, profiles,
// interests and references. ("Oracle" the employer is not Oracle the database.)

import type { ResumeData } from '../../types';
import type {
  EducationRecord,
  EvidenceType,
  ExperienceSpan,
  NormalizedResume,
  ResumeLine,
  ResumeSection,
} from '../../types/jobMatch';
import { parseEnd, parseMonth } from './dates';
import { degreeLevel, isSchoolLevel } from './degrees';
import type { Lookup } from './dictionary';
import { normalizeLineEndings, normalizeText } from './normalizeText';
import { phrasesIn } from './phrases';

/** "Trainee" is left out: a graduate engineer trainee holds a full-time job. */
const INTERNSHIP = /\b(intern|internship|apprentice|apprenticeship)\b/i;

const isBlank = (...values: string[]): boolean => values.every(value => value.trim() === '');

const collectLines = (resume: ResumeData): ResumeLine[] => {
  const lines: ResumeLine[] = [];

  const add = (
    section: ResumeSection,
    evidenceType: EvidenceType,
    entryId: string | null,
    text: string,
    bulletIndex: number | null = null,
  ): void => {
    const norm = normalizeText(text);
    if (norm === '') return;
    lines.push({ section, entryId, bulletIndex, evidenceType, raw: text.trim(), norm });
  };

  /** One line of evidence per line of a multi-line field. */
  const addEach = (
    section: ResumeSection,
    evidenceType: EvidenceType,
    entryId: string | null,
    text: string,
  ): void => {
    normalizeLineEndings(text)
      .split('\n')
      .forEach((line, i) => add(section, evidenceType, entryId, line, i));
  };

  add('basics', 'headline', null, resume.basics.headline);
  addEach('summary', 'summary', null, resume.summary);

  for (const group of resume.skills) {
    group.keywords.forEach((keyword, i) => add('skills', 'skill_section', group.id, keyword, i));
  }
  for (const job of resume.experience) {
    add('experience', 'experience', job.id, job.position);
    add('experience', 'experience', job.id, job.project ?? '');
    addEach('experience', 'experience', job.id, job.summary);
  }
  for (const project of resume.projects) {
    add('projects', 'project', project.id, project.name);
    add('projects', 'project', project.id, project.role);
    addEach('projects', 'project', project.id, project.description);
  }
  for (const certificate of resume.certifications) {
    add('certifications', 'certification', certificate.id, certificate.name);
  }
  for (const education of resume.education) {
    add('education', 'education', education.id, education.degree);
    add('education', 'education', education.id, education.areaOfStudy);
    addEach('education', 'education', education.id, education.summary);
  }
  for (const language of resume.languages) {
    add('languages', 'language', language.id, language.language);
  }

  return lines;
};

const indexPhrases = (lines: readonly ResumeLine[], lookup: Lookup): Map<string, number[]> => {
  const index = new Map<string, number[]>();

  lines.forEach((line, number) => {
    for (const phrase of phrasesIn(line.norm, lookup)) {
      const found = index.get(phrase);
      if (found) found.push(number);
      else index.set(phrase, [number]);
    }
  });

  return index;
};

// A row the user added and never filled in is skipped, so that it does not
// count as a job with unreadable dates.
const experienceSpans = (resume: ResumeData): ExperienceSpan[] =>
  resume.experience
    .filter(job => !isBlank(job.company, job.position, job.startDate, job.endDate, job.summary))
    .map(job => ({
      entryId: job.id,
      start: parseMonth(job.startDate),
      end: job.isCurrent ? 'present' : parseEnd(job.endDate),
      isInternship: INTERNSHIP.test(job.position),
    }));

const educationRecords = (resume: ResumeData): EducationRecord[] =>
  resume.education
    .filter(item => !isBlank(item.institution, item.degree, item.areaOfStudy))
    .filter(item => !isSchoolLevel(`${item.degree} ${item.areaOfStudy}`))
    .map(item => ({
      entryId: item.id,
      level: degreeLevel(item.degree.trim() === '' ? item.areaOfStudy : item.degree),
      fieldText: normalizeText(`${item.degree} ${item.areaOfStudy}`),
      end: parseEnd(item.endDate),
    }));

export const normalizeResume = (resume: ResumeData, lookup: Lookup): NormalizedResume => {
  const lines = collectLines(resume);
  return {
    lines,
    tokenIndex: indexPhrases(lines, lookup),
    experience: experienceSpans(resume),
    education: educationRecords(resume),
  };
};
