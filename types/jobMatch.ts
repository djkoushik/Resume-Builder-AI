// Data contract for the job-gap checker (Feature 1). `JobMatchResult` is also
// the input to AI tailoring (Feature 2).
//
// Types only. The rules the types cannot express are in
// docs/JOB_MATCH_CONTRACTS.md.

import type { ReorderableSectionKey, ResumeData } from '../types';

// ---- Dictionary ----

export type SkillCategory = 'skill' | 'tool' | 'certification' | 'title' | 'domain' | 'soft-skill';

export interface SkillEntry {
  term: string;                      // canonical name
  type: SkillCategory;
  ambiguous?: boolean;               // also an ordinary word: needs context
  related?: readonly string[];       // shown as a hint, never counted
  implies?: readonly string[];       // using this proves those: MySQL proves SQL
  label?: string;                    // written form, where title case is wrong
}

export interface Dictionary {
  version: string;
  terms: readonly SkillEntry[];
  aliases: Readonly<Record<string, string>>;   // equivalent spellings only
  ambiguousAliases: readonly string[];         // short forms that need context
}

// ---- Requirements ----

export type Priority = 'must' | 'preferred' | 'unspecified';
export type Confidence = 'high' | 'medium' | 'low';
export type DegreeLevel = 'diploma' | 'bachelor' | 'master' | 'doctorate';

interface RequirementBase {
  id: string;                        // stable for the same JD and dictionary
  priority: Priority;
  confidence: Confidence;            // how sure the parser is it was asked for
  sourceText: string;                // JD line; browser only, never sent
}

export interface SkillRequirement extends RequirementBase {
  type: SkillCategory;
  term: string;
  origin: 'dictionary' | 'phrase';
  alternativeGroup?: string;         // "Python or Java": one requirement in coverage
}

interface CredentialBase extends RequirementBase {
  type: 'credential';
  acceptedAlternatives?: readonly string[];    // e.g. "or equivalent experience"
}

export type CredentialRequirement =
  | (CredentialBase & { kind: 'degree'; degreeLevel: DegreeLevel; fieldOfStudy?: readonly string[] })
  | (CredentialBase & { kind: 'experience'; minYears: number; experienceType: 'total' | 'relevant'; subject?: string });

export type Requirement = SkillRequirement | CredentialRequirement;

// ---- Extraction ----

export type ExtractionWarning =
  | 'no_headings' | 'few_requirements' | 'negation_skipped'
  | 'alternatives_present' | 'layout_artifacts';

export interface ExtractionReport {
  totalRequirements: number;
  highConfidence: number;
  mediumConfidence: number;
  lowConfidence: number;
  warnings: readonly ExtractionWarning[];
  jdWordCount: number;
  isThin: boolean;                   // too little read to trust coverage
}

export interface ParsedJD {
  title: string;
  requirements: readonly Requirement[];
  extraction: ExtractionReport;
}

// ---- Normalised resume ----

export type ResumeSection = ReorderableSectionKey | 'basics';

export type EvidenceType =
  | 'skill_section' | 'experience' | 'project' | 'certification'
  | 'education' | 'summary' | 'headline' | 'language';

export interface ResumeLine {
  section: ResumeSection;
  entryId: string | null;            // id of the ResumeData entry
  bulletIndex: number | null;
  evidenceType: EvidenceType;
  raw: string;
  norm: string;
}

/** Months since year 0. A year-only date has different earliest and latest. */
export interface MonthBound { earliest: number; latest: number }

export interface ExperienceSpan {
  entryId: string;
  start: MonthBound | null;          // null: could not be read
  end: MonthBound | 'present' | null;
  isInternship: boolean;
}

export interface EducationRecord {
  entryId: string;
  level: DegreeLevel | null;
  fieldText: string;                 // degree + areaOfStudy
  end: MonthBound | 'present' | null; // null: blank or unreadable
}

export interface NormalizedResume {
  lines: readonly ResumeLine[];
  tokenIndex: ReadonlyMap<string, readonly number[]>;   // phrase as written -> line numbers
  experience: readonly ExperienceSpan[];
  education: readonly EducationRecord[];
}

// ---- Skill matching ----

export type MatchStatus = 'matched' | 'missing' | 'unknown';
export type MatchMethod = 'exact' | 'alias' | 'contextual' | 'related' | 'none';

export interface MatchEvidence {
  section: ResumeSection;
  entryId: string | null;
  bulletIndex: number | null;
  evidenceType: EvidenceType;
  rawText: string;
}

export interface RelatedHit { term: string; evidence: MatchEvidence }

interface MatchBase { requirementId: string; canonicalTerm: string }

export type RequirementMatch = MatchBase & (
  | { status: 'matched'; matchMethod: 'exact' | 'alias' | 'contextual';
      confidence: Confidence; evidence: readonly [MatchEvidence, ...MatchEvidence[]] }
  | { status: 'missing'; matchMethod: 'none' | 'related'; related: readonly RelatedHit[] }
  | { status: 'unknown'; matchMethod: 'none'; reason: 'not_judgeable' }
);

// ---- Credentials ----

export type CredentialStatus = 'satisfied' | 'not_satisfied' | 'unknown';

export interface CredentialResult {
  requirementId: string;
  status: CredentialStatus;
  evidence: readonly MatchEvidence[];
  detail:
    | { kind: 'degree'; level: CredentialStatus; field: CredentialStatus | 'not_required' }
    | { kind: 'experience';
        months: { min: number; max: number };             // excluding internships
        internshipMonths: { min: number; max: number };
        unreadableEntries: number };
}

// ---- Result ----

export interface CoverageBucket {
  matched: number;
  evaluable: number;                 // matched + missing
  unknown: number;
}

export interface JobMatchResult {
  jdTitle: string;
  skills: readonly { requirement: SkillRequirement; match: RequirementMatch }[];
  eligibility: readonly { requirement: CredentialRequirement; result: CredentialResult }[];
  coverage: { must: CoverageBucket; preferred: CoverageBucket; unspecified: CoverageBucket };
  extraction: ExtractionReport;
  meta: { dictionaryVersion: string; asOfMonth: number };
}

// ---- Resume changes made by this feature ----

export interface ResumeModification {
  id: string;
  canonicalSkill: string;
  action: 'added';
  origin: 'job_match_confirmation';
  createdAt: number;
  groupId: string;                   // Skill.id it was added to
  text: string;                      // exact string added
  createdGroup: boolean;
}

export interface SkillChange {
  resume: ResumeData;                // new object; input is not mutated
  ledger: readonly ResumeModification[];
}

// ---- Validation, errors, UI state ----

export interface ValidationError {
  path: string;                      // e.g. "experience[1].startDate"; never the value
  code: 'wrong_type' | 'too_short' | 'too_long' | 'empty' | 'too_many' | 'sample_data';
}

export type ValidationResult<T> =
  | { success: true; data: T }
  | { success: false; errors: readonly ValidationError[] };

export type JobMatchError =
  | { code: 'invalid_input' | 'unsupported_resume'; errors: readonly ValidationError[] }
  | { code: 'extraction_failed' | 'no_requirements' | 'internal' };

export type PanelState =
  | { status: 'idle' }
  | { status: 'validating' | 'loading'; revision: number }
  | { status: 'results' | 'partial_results'; revision: number; result: JobMatchResult }
  | { status: 'input_error' | 'processing_error'; revision: number; error: JobMatchError };

// ---- API payloads ----

export type JobMatchEventName =
  | 'jd_pasted' | 'gap_check_completed' | 'gap_confirmed_have'
  | 'tailor_button_clicked' | 'tailor_waitlist_submitted' | 'tailor_price_choice';

export type EntryPoint = 'builder_menu' | 'landing' | 'upload_followup' | 'post_download' | 'direct';

export interface AnalyticsEvent {    // the server adds the timestamp
  name: JobMatchEventName;
  anonId: string;
  source: EntryPoint;
  props?: {
    requirementCount?: number;
    matchCount?: number;
    missingCount?: number;
    unknownCount?: number;
    hasEmail?: boolean;
    priceChoice?: 'pass_7d' | 'pass_30d' | 'monthly' | 'no_pay';
  };
}

export interface WaitlistRequest {
  email: string;
  priceChoice?: 'pass_7d' | 'pass_30d' | 'monthly' | 'no_pay';
  consent: true;
}
