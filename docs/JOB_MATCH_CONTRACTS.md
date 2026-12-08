# Job Gap Checker: type contracts (Phase 2 proposal)

**Status:** approved. The types are in `types/jobMatch.ts`; if the two differ, the file wins
and this document should be corrected. The rules below the types still apply.

## Decisions already taken

1. Six analytics events and five sources, with strict server validation.
2. Coverage is shown as "X of Y", never a percentage.
3. 20 reviewed JD/resume cases to start, 50 before launch.
4. Internship time is counted and shown separately from other experience.
5. "Check another job" keeps the skills the user confirmed. A separate "Remove added skills"
   action undoes them.

## How the types connect

```
unknown input --validate--> { jdText, ResumeData }     (else ValidationError[])
                               |             |
                          parseJD        normalizeResume
                               |             |
                            ParsedJD    NormalizedResume
                           /        \        /        \
              SkillRequirement[]   CredentialRequirement[]
                         |                   |  + asOfMonth
                 matchRequirements    evaluateCredentials
                         |                   |
                 RequirementMatch[]   CredentialResult[]
                           \                 /
                             JobMatchResult  --> UI, and later Feature 2

ResumeModification[]  lives in App state, outside the engine and the result
```

## Contracts

```ts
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
```

## Rules the types cannot express

**Skill matching**
- Order: exact, alias, contextual (an ambiguous term accepted because of its context), related.
- A skill listed in another's `implies` counts as found (`contextual`): MySQL, PostgreSQL and
  other SQL databases prove SQL; AWS certificates prove AWS; the CKA proves Kubernetes. It does
  not work the other way round.
- A related technology is always `missing`.
- A name inside a longer one does not count: "React Native" is not "React".
- A name outside the dictionary is `matched` if written in the resume, otherwise `unknown`.
- No stemming and no fuzzy matching. Word forms that mean the same thing go in `aliases`.
- A soft skill with no evidence is `unknown`, not `missing`.
- Interests and references are not evidence. Nor are company, institution, certificate issuer,
  location, skill group names or profiles.
- A term marked `ambiguous` needs context when written as itself. Its aliases ("golang",
  "ms excel") are clear on their own, except those listed in `ambiguousAliases` ("ml", "sem").
- Confidence: `high` for exact or alias in skills, experience, projects, certifications or languages;
  `medium` for contextual, or evidence only in summary, headline or education.

**Extraction**
- Confidence: `high` for a dictionary term in a list or under a heading; `medium` in prose;
  `low` for a phrase capture not in the dictionary.
- A `low` requirement is never promoted to `must`.
- Text under company, benefits and "what you will gain" headings is ignored.
- An employer's industry or a job title counts only when experience in it is asked for.
- Alternatives are "a or b" and "a, b or c". A bare slash ("HTML/CSS") is not.
- An ambiguous term counts if it stands alone, is listed beside a clear skill, or is
  capitalised next to skill wording ("experience with Excel").
- A sentence saying something is not required is skipped and reported.

**Coverage**
- An alternative group counts once and is matched if any member is.
- Credentials are never counted, and nor are `low` confidence requirements.
- `unspecified` is shown when a post has no must-have or preferred headings.
- If `evaluable` is 0, show no number.

**Experience**
- Both start and end month count: January 2022 to December 2023 is 24 months.
- Overlapping and touching periods are merged. Internship time overlapping a job is not added.
- `isCurrent` or "Present" ends at `asOfMonth`. Time after `asOfMonth` is not counted.
- End before start, or a missing end on a past job, makes that entry unreadable.
- `satisfied` if `months.min` meets the requirement.
- `unknown` if it is met only using the latest reading of year-only dates or internship time,
  or if any entry is unreadable.
- Otherwise `not_satisfied`.
- Relevant experience is `unknown`, unless even the highest total falls short.

**Degree**
- A higher level satisfies a lower one. The field is judged separately.
- Level met but field not found: `unknown`.
- A degree with a blank or unreadable end date is not confirmed as finished.
- No education entries, or a degree still in progress: `unknown`.
- A degree whose level cannot be read (including postgraduate diplomas) never counts as
  `not_satisfied`: if no readable degree meets the requirement, the result is `unknown`.
- School leaving qualifications are not education records.
- An accepted alternative turns `not_satisfied` into `unknown`.

**Ledger**
- A confirmed skill goes into the first skills group, or a new "Skills" group if there is none,
  written as the dictionary label (or as the job post wrote it, if not in the dictionary).
- A skill already in the skills section is not added and not owned.
- Untick removes one exact `text` from `groupId`; if it is not there, nothing is removed.
- After every resume change, drop ledger entries whose text is gone.
- **A JSON or file import clears the ledger.** Group ids such as `"1"` repeat across resumes,
  so a stale entry could delete the new resume's own skill. `App.tsx` therefore needs an
  import handler separate from the edit handler.
- A group the feature created is removed only if empty and not renamed.

**Sample data**
- Matching is refused while any job, degree, certificate or project is still identical to the
  built-in example, or the whole skills list or summary is.

**Input limits**
- JD: 200 to 20,000 characters after trimming. Resume: 100 entries per list, 5,000 characters
  per field.
