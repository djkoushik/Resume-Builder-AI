import { useState } from 'react';

interface Rewrite {
  /** The person's own text, from before the first AI rewrite. */
  original: string;
  /** What the field holds now, including edits made after the rewrite. */
  current: string;
}

// In memory only. Kept outside the component because the editor unmounts a
// section when another is opened, and the original must survive that.
const rewrites = new Map<string, Rewrite>();

/** Lets a person get their own text back after an AI rewrite. */
export const useAiUndo = () => {
  const [, setVersion] = useState(0);
  const refresh = () => setVersion(v => v + 1);

  return {
    remember(key: string, before: string, after: string) {
      const earlier = rewrites.get(key);
      // A second rewrite still restores to the person's own text.
      const original = earlier && earlier.current === before ? earlier.original : before;
      rewrites.set(key, { original, current: after });
      refresh();
    },
    edited(key: string, before: string, after: string) {
      const entry = rewrites.get(key);
      if (entry && entry.current === before) entry.current = after;
    },
    /** Null unless the field still holds this rewrite (an import replaces it). */
    originalFor(key: string, value: string): string | null {
      const entry = rewrites.get(key);
      return entry && entry.current === value && entry.original !== value ? entry.original : null;
    },
    forget(key: string) {
      rewrites.delete(key);
      refresh();
    },
  };
};
