import React from 'react';

interface GuidedStepFrameProps {
  /** "Step 3 of 6", shown above the title. */
  counter: string;
  title: string;
  hint: string;
  /** The heading takes focus whenever the step changes. */
  headingRef: React.RefObject<HTMLHeadingElement>;
  children: React.ReactNode;
}

/** The title, hint and body of one step. Knows nothing about resume data. */
const GuidedStepFrame: React.FC<GuidedStepFrameProps> = ({ counter, title, hint, headingRef, children }) => (
  <section aria-labelledby="guided-step-title">
    <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{counter}</p>
    <h2
      id="guided-step-title"
      ref={headingRef}
      tabIndex={-1}
      className="text-xl font-bold text-gray-900 dark:text-white focus:outline-none"
    >
      {title}
    </h2>
    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 mb-5">{hint}</p>
    {children}
  </section>
);

export default GuidedStepFrame;
