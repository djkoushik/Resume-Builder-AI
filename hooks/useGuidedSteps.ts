import { useCallback, useState } from 'react';

export type GuidedStepKey = 'about' | 'summary' | 'experience' | 'education' | 'skills' | 'finish';

export interface GuidedStepInfo {
  key: GuidedStepKey;
  /** Short label for the step pills. */
  label: string;
  title: string;
  hint: string;
  /** Whether the visitor may move on without filling anything in. */
  skippable: boolean;
}

export const GUIDED_STEPS: readonly GuidedStepInfo[] = [
  { key: 'about', label: 'About you', title: 'About you', hint: 'Just the basics. You can change anything later.', skippable: false },
  { key: 'summary', label: 'Summary', title: 'Summary', hint: 'Two or three lines on who you are at work.', skippable: true },
  { key: 'experience', label: 'Experience', title: 'Work experience', hint: 'Most recent job first.', skippable: true },
  { key: 'education', label: 'Education', title: 'Education', hint: 'Degree, school and year.', skippable: true },
  { key: 'skills', label: 'Skills', title: 'Skills', hint: 'Add the tools and skills you use.', skippable: true },
  { key: 'finish', label: 'Finish', title: 'Your resume is ready', hint: 'Download it, or take the next step.', skippable: false },
];

export interface GuidedSteps {
  index: number;
  step: GuidedStepInfo;
  total: number;
  isFirst: boolean;
  isLast: boolean;
  /** Indexes the visitor has moved past. A tick means "been through here", not "valid". */
  visited: ReadonlySet<number>;
  next: () => void;
  back: () => void;
  goTo: (index: number) => void;
}

const TOTAL = GUIDED_STEPS.length;

/** Pure step navigation for the guided builder. Holds no resume data. */
export const useGuidedSteps = (initial: GuidedStepKey = 'about'): GuidedSteps => {
  const [index, setIndex] = useState(() => Math.max(0, GUIDED_STEPS.findIndex(s => s.key === initial)));
  const [visited, setVisited] = useState<ReadonlySet<number>>(() => new Set());

  const goTo = useCallback((target: number) => {
    if (!Number.isInteger(target) || target < 0 || target >= TOTAL) return;
    setVisited(prev => {
      if (target <= index) return prev;
      const merged = new Set(prev);
      for (let i = index; i < target; i += 1) merged.add(i);
      return merged;
    });
    setIndex(target);
  }, [index]);

  const next = useCallback(() => goTo(index + 1), [goTo, index]);
  const back = useCallback(() => goTo(index - 1), [goTo, index]);

  return {
    index,
    step: GUIDED_STEPS[index],
    total: TOTAL,
    isFirst: index === 0,
    isLast: index === TOTAL - 1,
    visited,
    next,
    back,
    goTo,
  };
};
