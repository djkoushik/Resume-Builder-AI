import React, { useState } from 'react';
import type { CoverageBucket, JobMatchResult, SkillRequirement } from '../../types/jobMatch';
import SkillsTab from './SkillsTab';
import EligibilityTab from './EligibilityTab';

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

/** The headline count: must-haves when the post has them, otherwise what it does have. */
const headline = (coverage: JobMatchResult['coverage']): { bucket: CoverageBucket; label: string } | null => {
  if (coverage.must.evaluable > 0) return { bucket: coverage.must, label: 'Must-haves' };
  if (coverage.unspecified.evaluable > 0) return { bucket: coverage.unspecified, label: 'Skills mentioned' };
  if (coverage.preferred.evaluable > 0) return { bucket: coverage.preferred, label: 'Preferred' };
  return null;
};

const stat = 'min-w-0 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40 p-3';

interface StatProps {
  label: string;
  value: number;
  total: number;
  suffix?: string;
  children?: React.ReactNode;
}

const Stat: React.FC<StatProps> = ({ label, value, total, suffix = '', children }) => (
  <div className={stat}>
    <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
    <p className="mt-1 text-[13px] text-gray-700 dark:text-gray-300">
      <span className="text-[28px] leading-tight font-bold text-gray-900 dark:text-white">{value}</span> of {total}{suffix}
    </p>
    {children}
  </div>
);

/** One segment per requirement. Decoration: the numbers above say the same. */
const Bar: React.FC<{ bucket: CoverageBucket }> = ({ bucket }) => (
  <div className="mt-2 flex gap-0.5" aria-hidden="true">
    {Array.from({ length: bucket.evaluable }, (_, i) => (
      <span key={i} className={`h-1 flex-1 rounded-sm ${i < bucket.matched ? 'bg-green-600 dark:bg-green-400' : 'bg-gray-200 dark:bg-gray-700'}`} />
    ))}
  </div>
);

interface ResultsProps {
  result: JobMatchResult;
  added: ReadonlySet<string>;
  onToggle: (requirement: SkillRequirement, checked: boolean) => void;
  addedCount: number;
  onRemoveAll: () => void;
}

const Results: React.FC<ResultsProps> = ({ result, added, onToggle, addedCount, onRemoveAll }) => {
  const { coverage, extraction, skills, eligibility } = result;
  const [chosen, setChosen] = useState<'skills' | 'eligibility'>(skills.length > 0 ? 'skills' : 'eligibility');
  const tab = eligibility.length === 0 ? 'skills' : chosen;

  const main = headline(coverage);
  const preferred = main && main.bucket !== coverage.preferred && coverage.preferred.evaluable > 0 ? coverage.preferred : null;
  const unknown = coverage.must.unknown + coverage.preferred.unknown + coverage.unspecified.unknown;
  const found = coverage.must.matched + coverage.preferred.matched + coverage.unspecified.matched;
  const counted = coverage.must.evaluable + coverage.preferred.evaluable + coverage.unspecified.evaluable;

  const met = eligibility.filter(item => item.result.status === 'satisfied').length;
  const toCheck = eligibility.filter(item => item.result.status === 'unknown').length;
  const notMet = eligibility.length - met - toCheck;
  const rest = [toCheck > 0 ? `${toCheck} to check` : '', notMet > 0 ? `${notMet} not met` : ''].filter(Boolean).join(' · ');

  const tabStyle = (name: typeof tab) =>
    `min-h-[44px] border-b-2 text-sm font-semibold ${tab === name ? 'border-blue-600 text-gray-900 dark:text-white' : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`;

  return (
    <div>
      <div className="px-4 sm:px-6">
        {extraction.isThin ? (
          <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-700 dark:bg-gray-700">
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
          <div role="group" aria-label="Keyword coverage" className="grid grid-flow-col auto-cols-fr gap-2">
            {main && (
              <Stat label={main.label} value={main.bucket.matched} total={main.bucket.evaluable}>
                <Bar bucket={main.bucket} />
              </Stat>
            )}
            {preferred && (
              <Stat label="Preferred" value={preferred.matched} total={preferred.evaluable}>
                <Bar bucket={preferred} />
              </Stat>
            )}
            {eligibility.length > 0 && (
              <Stat label="Eligibility" value={met} total={eligibility.length} suffix=" met">
                {rest && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{rest}</p>}
              </Stat>
            )}
          </div>
        )}

        <p className="mt-2.5 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
          {extraction.isThin ? '' : `Keyword coverage from ${plural(extraction.totalRequirements, 'requirement')} we read${unknown > 0 ? `; ${unknown} can't be judged from a resume` : ''}. `}
          It shows how well your wording matches this post, not whether you'll get an interview.
        </p>
      </div>

      {eligibility.length > 0 && (
        <div className="sticky top-0 z-10 flex gap-6 px-4 sm:px-6 pt-2 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
          <button type="button" onClick={() => setChosen('skills')} aria-pressed={tab === 'skills'} className={tabStyle('skills')}>
            Skills
          </button>
          <button type="button" onClick={() => setChosen('eligibility')} aria-pressed={tab === 'eligibility'} className={tabStyle('eligibility')}>
            Eligibility{toCheck > 0 ? ` · ${toCheck} to check` : ''}
          </button>
        </div>
      )}

      <div className="px-4 sm:px-6 py-4">
        {tab === 'skills'
          ? <SkillsTab skills={skills} added={added} onToggle={onToggle} addedCount={addedCount} onRemoveAll={onRemoveAll} />
          : <EligibilityTab items={eligibility} />}
      </div>
    </div>
  );
};

export default Results;
