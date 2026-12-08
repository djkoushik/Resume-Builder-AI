import React, { useState } from 'react';
import type { CredentialRequirement, DegreeLevel, JobMatchResult } from '../../types/jobMatch';

export type Eligibility = JobMatchResult['eligibility'][number];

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

/** The same, in a few words, for the closed row. */
const summarise = ({ requirement, result }: Eligibility): string => {
  const { detail, status } = result;
  if (detail.kind === 'experience') {
    if (status === 'satisfied') return 'Your job dates cover it';
    if (status === 'not_satisfied') return 'Your job dates add up to less';
    if (detail.unreadableEntries > 0) return 'Some job dates could not be read';
    return requirement.kind === 'experience' && requirement.experienceType === 'relevant'
      ? "Dates don't show time spent in this area"
      : 'Depends on exact months or internships';
  }
  if (detail.level === 'not_satisfied') return 'No degree at this level listed';
  if (detail.level === 'unknown') return "Couldn't confirm a finished degree";
  return detail.field === 'unknown' ? 'Check that the subject fits' : 'Your education shows this';
};

const DEGREES: Record<DegreeLevel, string> = {
  diploma: 'Diploma',
  bachelor: "Bachelor's degree",
  master: "Master's degree",
  doctorate: 'Doctorate',
};

/** A phrase in the post's own capitals, or null if the post does not say it that way. */
const asWritten = (source: string, phrase: string): string | null => {
  const at = source.toLowerCase().indexOf(phrase);
  return at < 0 ? null : source.slice(at, at + phrase.length);
};

/**
 * A short name for a requirement. Falls back to the post's own sentence when a
 * short one would drop or change something.
 */
export const shortTitle = (requirement: CredentialRequirement): string => {
  const { sourceText } = requirement;

  if (requirement.kind === 'experience') {
    const { minYears, subject, experienceType } = requirement;
    const length = `${minYears}+ ${minYears === 1 ? 'year' : 'years'}`;
    if (!subject) return `${length} of ${experienceType === 'total' ? 'total' : 'relevant'} experience`;
    const written = /(?:^| )(?:and|or|in|with)$/.test(subject) ? null : asWritten(sourceText, subject);
    return written ? `${length} · ${written}` : sourceText;
  }

  const level = DEGREES[requirement.degreeLevel];
  const fields = (requirement.fieldOfStudy ?? []).map(field => asWritten(sourceText, field));
  if (fields.some(field => field === null)) return sourceText;
  const subject = fields.length > 0 ? ` in ${fields.join(' or ')}` : '';
  return `${level}${subject}${requirement.acceptedAlternatives ? ', or equivalent' : ''}`;
};

const STATUS = {
  satisfied: { label: 'Met', style: 'border-green-700 text-green-700 dark:border-green-400 dark:text-green-400' },
  not_satisfied: { label: 'Not met', style: 'border-amber-700 text-amber-700 dark:border-amber-300 dark:text-amber-300' },
  unknown: { label: 'Check', style: 'border-gray-400 text-gray-700 dark:border-gray-500 dark:text-gray-300' },
} as const;

const Row: React.FC<{ item: Eligibility }> = ({ item }) => {
  const [open, setOpen] = useState(false);
  const { requirement, result } = item;

  return (
    <li className="rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40">
      <button
        type="button"
        onClick={() => setOpen(value => !value)}
        aria-expanded={open}
        className="flex items-center gap-3 w-full min-h-[56px] px-3.5 py-2.5 text-left"
      >
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-semibold text-gray-900 dark:text-white break-words">{shortTitle(requirement)}</span>
          <span className="block text-xs text-gray-500 dark:text-gray-400">
            {requirement.priority === 'preferred' ? 'Preferred · ' : ''}{summarise(item)}
          </span>
        </span>
        <span className={`flex-shrink-0 px-2.5 py-0.5 rounded-full border text-xs font-semibold ${STATUS[result.status].style}`}>
          {STATUS[result.status].label}
        </span>
      </button>
      {open && (
        <div className="px-3.5 pt-2.5 pb-3.5 border-t border-gray-200 dark:border-gray-700 text-[13px] leading-relaxed text-gray-700 dark:text-gray-300">
          <p className="break-words">From the job post: “{requirement.sourceText}”</p>
          <p className="mt-1.5">{explain(item)}</p>
        </div>
      )}
    </li>
  );
};

const EligibilityTab: React.FC<{ items: readonly Eligibility[] }> = ({ items }) => (
  <section aria-label="Eligibility">
    <ul className="space-y-2">
      {items.map(item => <Row key={item.requirement.id} item={item} />)}
    </ul>
  </section>
);

export default EligibilityTab;
