import React, { useState } from 'react';
import { Check, CircleAlert, CircleHelp } from 'lucide-react';
import type { JobMatchResult, MatchEvidence, SkillRequirement } from '../../types/jobMatch';
import { nameOf, nameOfTerm } from '../../services/jobMatch';

export type SkillRow = JobMatchResult['skills'][number];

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

export const where = (evidence: MatchEvidence): string => SECTION_NAMES[evidence.section] ?? evidence.section;

interface RowProps {
  row: SkillRow;
  /** Other members of an "any one of these" set. */
  alternatives: readonly SkillRow[];
  added: boolean;
  onToggle: (requirement: SkillRequirement, checked: boolean) => void;
}

const Row: React.FC<RowProps> = ({ row, alternatives, added, onToggle }) => {
  const { requirement, match } = row;
  const [open, setOpen] = useState(false);
  const name = nameOf(requirement);
  const coveredBy = match.status === 'matched'
    ? undefined
    : alternatives.find(other => other.match.status === 'matched');

  const icon = match.status === 'matched'
    ? <Check className="w-4 h-4 text-green-600 dark:text-green-400" aria-label="Found" />
    : coveredBy || match.status === 'unknown'
      ? <CircleHelp className="w-4 h-4 text-gray-400" aria-label={coveredBy ? 'Not needed' : "Can't judge"} />
      : <CircleAlert className="w-4 h-4 text-amber-500" aria-label="Not found" />;

  return (
    <li className="flex gap-3 py-2.5 border-b border-gray-100 dark:border-gray-700 last:border-b-0">
      <span className="mt-0.5 flex-shrink-0">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-medium text-gray-900 dark:text-gray-100">{name}</span>
          {added && <span className="text-xs px-1.5 rounded bg-blue-50 text-blue-700 dark:bg-gray-700 dark:text-blue-300">you added this</span>}
          {alternatives.length > 0 && (
            <span className="text-xs text-gray-500 dark:text-gray-400">
              one of: {[row, ...alternatives].map(item => nameOf(item.requirement)).join(', ')}
            </span>
          )}
        </div>

        {match.status === 'matched' && (
          <>
            <button
              type="button"
              onClick={() => setOpen(value => !value)}
              aria-expanded={open}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
            >
              Found in {match.evidence.length === 1 ? where(match.evidence[0]) : `${match.evidence.length} places`}
            </button>
            {open && (
              <ul className="mt-1 space-y-1">
                {match.evidence.map((evidence, i) => (
                  <li key={i} className="text-xs text-gray-600 dark:text-gray-300 break-words">
                    <span className="font-medium">{where(evidence)}:</span> “{evidence.rawText}”
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {match.status !== 'matched' && (
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {coveredBy
              ? `Covered by ${nameOf(coveredBy.requirement)}`
              : match.status === 'unknown'
                ? "Not named in your resume. We can't tell from the wording whether you have it."
                : 'Not found in your resume'}
            {match.status === 'missing' && match.related.length > 0 &&
              `. You list ${match.related.map(hit => nameOfTerm(hit.term)).join(', ')}, which is related but not the same.`}
          </p>
        )}

        {(added || match.status !== 'matched') && (
          <label className="mt-1 flex items-center gap-2 min-h-[32px] text-xs text-gray-700 dark:text-gray-200 cursor-pointer">
            <input
              type="checkbox"
              className="w-4 h-4"
              checked={added}
              onChange={e => onToggle(requirement, e.target.checked)}
              aria-label={`I do have ${name}`}
            />
            I do have this
            <span className="text-gray-500 dark:text-gray-400">
              {added ? '— untick to remove it again' : '— adds it to your Skills section'}
            </span>
          </label>
        )}
      </div>
    </li>
  );
};

interface RequirementListProps {
  title: string;
  rows: readonly SkillRow[];
  allRows: readonly SkillRow[];
  added: ReadonlySet<string>;
  onToggle: RowProps['onToggle'];
}

const RequirementList: React.FC<RequirementListProps> = ({ title, rows, allRows, added, onToggle }) => {
  if (rows.length === 0) return null;
  return (
    <section className="mt-5" aria-label={title}>
      <h3 className="text-sm font-semibold text-gray-800 dark:text-white">
        {title} <span className="font-normal text-gray-500 dark:text-gray-400">{rows.length}</span>
      </h3>
      <ul>
        {rows.map(row => (
          <Row
            key={row.requirement.id}
            row={row}
            alternatives={row.requirement.alternativeGroup
              ? allRows.filter(other => other !== row && other.requirement.alternativeGroup === row.requirement.alternativeGroup)
              : []}
            added={added.has(row.requirement.term)}
            onToggle={onToggle}
          />
        ))}
      </ul>
    </section>
  );
};

export default RequirementList;
