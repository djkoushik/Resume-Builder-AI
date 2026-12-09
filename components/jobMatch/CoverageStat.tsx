import React from 'react';

interface StatProps {
  label: string;
  value: React.ReactNode;
  total: number;
  suffix?: string;
  children?: React.ReactNode;
}

/** A count such as "13 of 15", used by the results popup and the home page preview. */
export const Stat: React.FC<StatProps> = ({ label, value, total, suffix = '', children }) => (
  <div className="min-w-0 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40 p-3">
    <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
    <p className="mt-1 text-[13px] text-gray-700 dark:text-gray-300">
      <span className="text-[28px] leading-tight font-bold text-gray-900 dark:text-white">{value}</span> of {total}{suffix}
    </p>
    {children}
  </div>
);

interface BarProps {
  bucket: { matched: number; evaluable: number };
  /** Fill the segments in one after another, unless the visitor prefers no motion. */
  animateFrom?: number;
}

/** One segment per requirement. Decoration: the numbers above say the same. */
export const Bar: React.FC<BarProps> = ({ bucket, animateFrom }) => (
  <div className="mt-2 flex gap-0.5" aria-hidden="true">
    {Array.from({ length: bucket.evaluable }, (_, i) => (
      <span
        key={i}
        className={`h-1 flex-1 rounded-sm ${i < bucket.matched ? 'bg-green-600 dark:bg-green-400' : 'bg-gray-200 dark:bg-gray-700'} ${animateFrom === undefined ? '' : 'origin-left motion-safe:animate-hero-grow'}`}
        style={animateFrom === undefined ? undefined : { animationDelay: `${animateFrom + i * 0.05}s` }}
      />
    ))}
  </div>
);
