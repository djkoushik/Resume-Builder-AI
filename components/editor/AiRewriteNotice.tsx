import React from 'react';

const AiRewriteNotice: React.FC<{ onRestore: () => void }> = ({ onRestore }) => (
  <p className="-mt-2 mb-4 flex flex-wrap items-center gap-x-3 text-xs text-gray-600 dark:text-gray-300" role="status">
    <span>Rewritten by AI. Check the facts.</span>
    <button type="button" onClick={onRestore} className="min-h-[32px] font-semibold text-blue-600 hover:underline dark:text-blue-400">
      Restore my original
    </button>
  </p>
);

export default AiRewriteNotice;
