import React, { useState } from 'react';

interface DisclosureProps {
  /** The link text while closed, e.g. "More details". A "+" is added. */
  label: string;
  /** Open from the start, e.g. when the hidden fields already hold something. */
  defaultOpen?: boolean;
  children: React.ReactNode;
}

/** A quiet "+ label" link that reveals extra fields in place. */
const Disclosure: React.FC<DisclosureProps> = ({ label, defaultOpen = false, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  if (open) return <>{children}</>;
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="mb-3 text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
    >
      + {label}
    </button>
  );
};

export default Disclosure;
