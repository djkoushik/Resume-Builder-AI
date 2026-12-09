import React, { useState } from 'react';
import { Check } from 'lucide-react';
import type { JobMatchResult, MatchEvidence, Priority, SkillRequirement } from '../../types/jobMatch';
import { nameOf, nameOfTerm } from '../../services/jobMatch';

type SkillRow = JobMatchResult['skills'][number];

const SECTION_NAMES: Record<string, string> = {
  basics: 'Headline',
  summary: 'Summary',
  skills: 'Skills',
  experience: 'Experience',
  projects: 'Projects',
  certifications: 'Certifications',
  education: 'Education',
  languages: 'Languages',
};

export const where = (evidence: Pick<MatchEvidence, 'section'>): string =>
  SECTION_NAMES[evidence.section] ?? evidence.section;

const PRIORITIES: ReadonlyArray<{ priority: Priority; label: string; found: string }> = [
  { priority: 'must', label: 'Must-have', found: 'Must-haves found' },
  { priority: 'preferred', label: 'Preferred', found: 'Preferred found' },
  { priority: 'unspecified', label: 'Mentioned', found: 'Also mentioned, found' },
];

const card = 'rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40';

const alternativesOf = (row: SkillRow, all: readonly SkillRow[]): SkillRow[] =>
  row.requirement.alternativeGroup
    ? all.filter(other => other !== row && other.requirement.alternativeGroup === row.requirement.alternativeGroup)
    : [];

const oneOf = (row: SkillRow, alternatives: readonly SkillRow[]): string =>
  alternatives.length > 0 ? `One of: ${[row, ...alternatives].map(item => nameOf(item.requirement)).join(', ')}.` : '';

/** Why this one is listed as a gap. */
const gapNote = (row: SkillRow, alternatives: readonly SkillRow[]): string => {
  const { match, requirement } = row;
  return [
    `${PRIORITIES.find(item => item.priority === requirement.priority)!.label}.`,
    oneOf(row, alternatives),
    match.status === 'unknown'
      ? "Not named in your resume. We can't tell from the wording whether you have it."
      : '',
    match.status === 'missing' && match.related.length > 0
      ? `You list ${match.related.map(hit => nameOfTerm(hit.term)).join(', ')}, which is related but not the same.`
      : '',
  ].filter(Boolean).join(' ');
};

interface GroupProps {
  title: string;
  rows: readonly SkillRow[];
  all: readonly SkillRow[];
}

/** Skills already in the resume, as chips. One can be opened to see where. */
const FoundGroup: React.FC<GroupProps> = ({ title, rows, all }) => {
  const [picked, setPicked] = useState<string | null>(null);
  const open = rows.find(row => row.requirement.id === picked);

  return (
    <section aria-label={title}>
      <h3 className="text-[13px] font-semibold text-gray-900 dark:text-white">
        {title} <span className="font-normal text-gray-500 dark:text-gray-400">{rows.length}</span>
      </h3>
      <div className="mt-2 flex flex-wrap gap-2">
        {rows.map(row => {
          const active = row === open;
          return (
            <button
              key={row.requirement.id}
              type="button"
              onClick={() => setPicked(active ? null : row.requirement.id)}
              aria-expanded={active}
              className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full border text-[13px] font-medium text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-900/40 ${active ? 'border-blue-600' : 'border-gray-200 dark:border-gray-700 hover:border-gray-400 dark:hover:border-gray-500'}`}
            >
              <Check className="w-3.5 h-3.5 text-green-700 dark:text-green-400" strokeWidth={3} aria-hidden="true" />
              {nameOf(row.requirement)}
            </button>
          );
        })}
      </div>
      {open && open.match.status === 'matched' && (
        <div className="mt-2 rounded-xl border border-blue-600 bg-gray-50 dark:bg-gray-900/40 px-3.5 py-3 text-[13px] leading-relaxed">
          <p className="font-semibold text-gray-900 dark:text-white">{nameOf(open.requirement)} · found in your resume</p>
          {alternativesOf(open, all).length > 0 && (
            <p className="text-gray-500 dark:text-gray-400">{oneOf(open, alternativesOf(open, all))}</p>
          )}
          <ul className="space-y-1">
            {open.match.evidence.map((evidence, i) => (
              <li key={i} className="break-words text-gray-700 dark:text-gray-300">
                <span className="font-medium">{where(evidence)}:</span> “{evidence.rawText}”
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

interface GapRowProps {
  row: SkillRow;
  note: string;
  added: boolean;
  onToggle: (requirement: SkillRequirement, checked: boolean) => void;
}

const GapRow: React.FC<GapRowProps> = ({ row, note, added, onToggle }) => {
  const name = nameOf(row.requirement);
  const dot = added ? 'bg-green-600' : row.match.status === 'unknown' ? 'bg-gray-400' : 'bg-amber-400';
  return (
    <li className={`${card} flex flex-wrap items-center gap-3 px-3.5 py-3`}>
      <span className={`w-2 h-2 flex-shrink-0 rounded-full ${dot}`} aria-hidden="true" />
      <div className="flex-1 basis-36 min-w-0">
        <p className="text-sm font-semibold text-gray-900 dark:text-white break-words">{name}</p>
        <p className="text-xs text-gray-500 dark:text-gray-400">{note}</p>
      </div>
      <button
        type="button"
        onClick={() => onToggle(row.requirement, !added)}
        aria-label={added ? `Undo adding ${name}` : `I have ${name}`}
        className={`min-h-[44px] px-3.5 rounded-lg border text-[13px] font-semibold ${added ? 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700' : 'border-blue-600 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-gray-700'}`}
      >
        {added ? 'Undo' : '+ I have this'}
      </button>
    </li>
  );
};

interface SkillsTabProps {
  skills: readonly SkillRow[];
  added: ReadonlySet<string>;
  onToggle: (requirement: SkillRequirement, checked: boolean) => void;
  /** Skills added from any job post, not only this one. */
  addedCount: number;
  onRemoveAll: () => void;
}

const SkillsTab: React.FC<SkillsTabProps> = ({ skills, added, onToggle, addedCount, onRemoveAll }) => {
  const rank = (row: SkillRow) => PRIORITIES.findIndex(item => item.priority === row.requirement.priority);
  const isAdded = (row: SkillRow) => added.has(row.requirement.term);
  const coveredBy = (row: SkillRow) => (row.match.status === 'matched'
    ? undefined
    : alternativesOf(row, skills).find(other => other.match.status === 'matched'));

  const gaps = skills
    .filter(row => !isAdded(row) && row.match.status !== 'matched' && !coveredBy(row))
    .sort((a, b) => rank(a) - rank(b));
  // Kept apart, so they can be undone where they were added.
  const mine = skills.filter(isAdded).sort((a, b) => rank(a) - rank(b));
  const found = skills.filter(row => !isAdded(row) && row.match.status === 'matched');
  const covered = skills.filter(row => !isAdded(row) && coveredBy(row));

  return (
    <div className="space-y-5">
      <section aria-label="Not found in your resume">
        <h3 className="text-[13px] font-semibold text-gray-900 dark:text-white">Not found in your resume</h3>
        {gaps.length === 0 ? (
          <p className="mt-1 text-[13px] text-gray-600 dark:text-gray-300">
            {skills.length === 0 ? 'No skills were read from this post.' : 'Nothing is missing from the skills we could check.'}
          </p>
        ) : (
          <>
            <p className="text-xs text-gray-500 dark:text-gray-400">“I have this” adds it to your Skills section.</p>
            <ul className="mt-2 space-y-2">
              {gaps.map(row => (
                <GapRow key={row.requirement.id} row={row} note={gapNote(row, alternativesOf(row, skills))} added={false} onToggle={onToggle} />
              ))}
            </ul>
          </>
        )}
      </section>

      {addedCount > 0 && (
        <section aria-label="Added by you">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 className="text-[13px] font-semibold text-gray-900 dark:text-white">
              Added by you <span className="font-normal text-gray-500 dark:text-gray-400">{addedCount}</span>
            </h3>
            <button type="button" onClick={onRemoveAll} className="text-xs text-red-600 dark:text-red-400 hover:underline">
              Remove added skills ({addedCount})
            </button>
          </div>
          {mine.length === 0 ? (
            <p className="mt-1 text-[13px] text-gray-600 dark:text-gray-300">None of them are in this post.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {mine.map(row => (
                <GapRow key={row.requirement.id} row={row} note="Added to your Skills section." added onToggle={onToggle} />
              ))}
            </ul>
          )}
        </section>
      )}

      {PRIORITIES.map(({ priority, found: title }) => {
        const rows = found.filter(row => row.requirement.priority === priority);
        return rows.length > 0 && <FoundGroup key={priority} title={title} rows={rows} all={skills} />;
      })}

      {covered.length > 0 && (
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Not needed: {covered.map(row => `${nameOf(row.requirement)} (covered by ${nameOf(coveredBy(row)!.requirement)})`).join(', ')}.
        </p>
      )}
      {found.length > 0 && <p className="text-xs text-gray-500 dark:text-gray-400">Tap a skill to see where we found it.</p>}
    </div>
  );
};

export default SkillsTab;
