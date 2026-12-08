import React from 'react';
import type { CoverageBucket, JobMatchResult, SkillRequirement } from '../../types/jobMatch';
import RequirementList from './RequirementList';

type Eligibility = JobMatchResult['eligibility'][number];

const years = (months: number): string => {
  const whole = Math.floor(months / 12);
  const rest = months % 12;
  const parts = [
    whole > 0 ? `${whole} ${whole === 1 ? 'year' : 'years'}` : '',
    rest > 0 ? `${rest} ${rest === 1 ? 'month' : 'months'}` : '',
  ].filter(Boolean);
  return parts.join(' ') || 'no time';
};

const span = ({ min, max }: { min: number; max: number }): string =>
  min === max ? years(min) : `between ${years(min)} and ${years(max)}`;

/** Why the answer is what it is, in the user's terms. */
const explain = ({ requirement, result }: Eligibility): string => {
  if (result.detail.kind === 'experience') {
    const { months, internshipMonths, unreadableEntries } = result.detail;
    return [
      `Your job dates add up to ${span(months)}`,
      internshipMonths.max > 0 ? `, plus ${span(internshipMonths)} of internships` : '',
      '.',
      requirement.kind === 'experience' && requirement.experienceType === 'relevant' && result.status === 'unknown'
        ? ' Dates alone do not show how much of it was in this area.'
        : '',
      unreadableEntries > 0 ? ' Some job dates could not be read.' : '',
    ].join('');
  }
  if (result.detail.level === 'not_satisfied') return 'No degree at this level is listed in your resume.';
  if (result.detail.level === 'unknown') return "We couldn't confirm a finished degree at this level.";
  if (result.detail.field === 'unknown') return 'You have a degree at this level. Check that the subject fits.';
  return 'Your education shows this.';
};

const STATUS = {
  satisfied: { label: 'Met', style: 'bg-green-50 text-green-700 dark:bg-gray-700 dark:text-green-300' },
  not_satisfied: { label: 'Not met', style: 'bg-amber-50 text-amber-700 dark:bg-gray-700 dark:text-amber-300' },
  unknown: { label: 'Check yourself', style: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300' },
} as const;

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

/** The headline count: must-haves when the post has them, otherwise what it does have. */
const headline = (coverage: JobMatchResult['coverage']): { bucket: CoverageBucket; noun: string } | null => {
  if (coverage.must.evaluable > 0) return { bucket: coverage.must, noun: 'must-haves' };
  if (coverage.unspecified.evaluable > 0) return { bucket: coverage.unspecified, noun: 'skills the post mentions' };
  if (coverage.preferred.evaluable > 0) return { bucket: coverage.preferred, noun: 'preferred skills' };
  return null;
};

interface ResultsProps {
  result: JobMatchResult;
  added: ReadonlySet<string>;
  onToggle: (requirement: SkillRequirement, checked: boolean) => void;
  onReset: () => void;
}

const Results: React.FC<ResultsProps> = ({ result, added, onToggle, onReset }) => {
  const { coverage, extraction, skills, eligibility } = result;
  const main = headline(coverage);
  const unknown = coverage.must.unknown + coverage.preferred.unknown + coverage.unspecified.unknown;
  const found = coverage.must.matched + coverage.preferred.matched + coverage.unspecified.matched;
  const counted = coverage.must.evaluable + coverage.preferred.evaluable + coverage.unspecified.evaluable;
  const rows = (priority: SkillRequirement['priority']) => skills.filter(row => row.requirement.priority === priority);

  return (
    <div>
      {extraction.isThin ? (
        <div className="p-4 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-700 dark:bg-gray-700">
          <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
            We found only {plural(extraction.totalRequirements, 'clear requirement')} in this post
          </p>
          <p className="mt-1 text-sm text-gray-700 dark:text-gray-200">
            This works best for roles that name specific tools and skills. Read the post yourself as well.
            What's below is a starting point, not a full reading of it.
          </p>
          {counted > 0 && (
            <p className="mt-2 text-xs text-gray-600 dark:text-gray-300">
              Of the {plural(counted, 'skill')} we could check, {found} {found === 1 ? 'is' : 'are'} in your resume.
            </p>
          )}
        </div>
      ) : (
        <div className="p-4 rounded-lg border border-gray-200 dark:border-gray-700">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">Keyword coverage</p>
          {main ? (
            <p className="text-gray-700 dark:text-gray-200">
              <span className="text-3xl font-bold text-gray-900 dark:text-white">{main.bucket.matched}</span>{' '}
              of {main.bucket.evaluable} {main.noun}
            </p>
          ) : (
            <p className="text-sm text-gray-700 dark:text-gray-200">Nothing here can be counted. See the details below.</p>
          )}
          {main && main.bucket !== coverage.preferred && coverage.preferred.evaluable > 0 && (
            <p className="text-sm text-gray-600 dark:text-gray-300">
              {coverage.preferred.matched} of {coverage.preferred.evaluable} preferred
            </p>
          )}
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            Read {plural(extraction.totalRequirements, 'requirement')} from this post
            {unknown > 0 ? `; ${unknown} can't be judged from a resume` : ''}.
          </p>
        </div>
      )}

      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
        This shows how well your resume wording matches this job post. It does not predict whether you'll get an interview.
      </p>
      <button type="button" onClick={onReset} className="mt-1 text-sm text-blue-600 dark:text-blue-400 hover:underline">
        Check another job
      </button>

      {eligibility.length > 0 && (
        <section className="mt-5" aria-label="Eligibility">
          <h3 className="text-sm font-semibold text-gray-800 dark:text-white">Eligibility</h3>
          <ul>
            {eligibility.map(item => (
              <li key={item.requirement.id} className="py-2.5 border-b border-gray-100 dark:border-gray-700 last:border-b-0">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm text-gray-900 dark:text-gray-100 break-words">
                    “{item.requirement.sourceText}”
                    {item.requirement.priority === 'preferred' && <span className="text-xs text-gray-500"> (preferred)</span>}
                  </p>
                  <span className={`flex-shrink-0 text-xs font-medium px-2 py-0.5 rounded ${STATUS[item.result.status].style}`}>
                    {STATUS[item.result.status].label}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{explain(item)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <RequirementList title="Must-have" rows={rows('must')} allRows={skills} added={added} onToggle={onToggle} />
      <RequirementList title="Preferred" rows={rows('preferred')} allRows={skills} added={added} onToggle={onToggle} />
      <RequirementList title="Also mentioned" rows={rows('unspecified')} allRows={skills} added={added} onToggle={onToggle} />
    </div>
  );
};

export default Results;
