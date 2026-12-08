// Turning a validated job description into a list of requirements. Rules only:
// anything the rules cannot read is left out, never guessed.

import type {
  Confidence,
  CredentialRequirement,
  ExtractionWarning,
  ParsedJD,
  Priority,
  Requirement,
  SkillRequirement,
} from '../../types/jobMatch';
import { degreeIn, experienceIn } from './jdCredentials';
import { readJobPost, type Clause } from './jdLines';
import { skillsIn } from './jdSkills';
import type { Lookup } from './dictionary';
import { toLines } from './normalizeText';

const RANK: Readonly<Record<Priority, number>> = { must: 2, preferred: 1, unspecified: 0 };
const SURE: Readonly<Record<Confidence, number>> = { high: 2, medium: 1, low: 0 };
const FEW = 3;

const stronger = (a: Requirement, b: Requirement): boolean =>
  RANK[a.priority] > RANK[b.priority] ||
  (a.priority === b.priority && SURE[a.confidence] > SURE[b.confidence]);

/** A group needs two members; after de-duplication some are left with one. */
const dropLoneGroups = (skills: SkillRequirement[]): SkillRequirement[] => {
  const size = new Map<string, number>();
  for (const { alternativeGroup } of skills) {
    if (alternativeGroup) size.set(alternativeGroup, (size.get(alternativeGroup) ?? 0) + 1);
  }
  return skills.map(skill => {
    if (!skill.alternativeGroup || (size.get(skill.alternativeGroup) ?? 0) > 1) return skill;
    const { alternativeGroup: _, ...alone } = skill;
    return alone;
  });
};

const collect = (clauses: readonly Clause[], lookup: Lookup) => {
  const skills = new Map<string, SkillRequirement>();
  const credentials = new Map<string, CredentialRequirement>();
  const keep = <T extends Requirement>(into: Map<string, T>, requirement: T): void => {
    const existing = into.get(requirement.id);
    if (!existing || stronger(requirement, existing)) into.set(requirement.id, requirement);
  };

  clauses.forEach((clause, number) => {
    const confidence: Confidence = clause.listed ? 'high' : 'medium';
    const base = { priority: clause.priority, confidence, sourceText: clause.raw };

    for (const found of skillsIn(clause, lookup)) {
      const guessed = found.origin === 'phrase';
      keep(skills, {
        ...base,
        // A guess is never presented as a must-have.
        priority: guessed && clause.priority === 'must' ? 'unspecified' : clause.priority,
        confidence: guessed ? 'low' : confidence,
        id: `skill:${found.term}`,
        type: found.type,
        term: found.term,
        origin: found.origin,
        ...(found.alternative === null ? {} : { alternativeGroup: `alt-${number}-${found.alternative}` }),
      });
    }

    const degree = degreeIn(clause);
    if (degree) {
      keep(credentials, {
        ...base,
        id: `degree:${degree.degreeLevel}:${clause.priority}`,
        type: 'credential',
        kind: 'degree',
        degreeLevel: degree.degreeLevel,
        ...(degree.fieldOfStudy ? { fieldOfStudy: degree.fieldOfStudy } : {}),
        ...(degree.equivalentAccepted ? { acceptedAlternatives: ['equivalent experience'] } : {}),
      });
    }

    const experience = experienceIn(clause);
    if (experience) {
      keep(credentials, {
        ...base,
        id: `experience:${experience.minYears}:${experience.subject ?? experience.experienceType}`,
        type: 'credential',
        kind: 'experience',
        ...experience,
      });
    }
  });

  return { skills: dropLoneGroups([...skills.values()]), credentials: [...credentials.values()] };
};

export const parseJD = (text: string, lookup: Lookup): ParsedJD => {
  const lines = toLines(text, word => lookup.resolve(word) !== undefined);
  const post = readJobPost(lines);
  const { skills, credentials } = collect(post.clauses, lookup);
  const requirements: Requirement[] = [...skills, ...credentials];

  const count = (level: Confidence): number => requirements.filter(r => r.confidence === level).length;
  const isThin = skills.filter(skill => skill.confidence !== 'low').length < FEW;
  // Text copied from columns or a PDF: wide gaps inside lines, or broken characters.
  const gappy = lines.filter(line => /\S(?: {4,}|\t+)\S/.test(line)).length;

  const warnings: ExtractionWarning[] = [];
  if (!post.hasPriorityHeadings) warnings.push('no_headings');
  if (isThin) warnings.push('few_requirements');
  if (post.skippedNegation) warnings.push('negation_skipped');
  if (skills.some(skill => skill.alternativeGroup)) warnings.push('alternatives_present');
  if (text.includes('\uFFFD') || gappy > lines.length * 0.2) warnings.push('layout_artifacts');

  return {
    title: post.title,
    requirements,
    extraction: {
      totalRequirements: requirements.length,
      highConfidence: count('high'),
      mediumConfidence: count('medium'),
      lowConfidence: count('low'),
      warnings,
      jdWordCount: text.split(/\s+/).filter(Boolean).length,
      isThin,
    },
  };
};
