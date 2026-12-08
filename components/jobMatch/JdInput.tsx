import React from 'react';
import { JD_MAX_CHARS, JD_MIN_CHARS } from '../../services/jobMatch';

interface JdInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  blocked?: string;
}

const JdInput: React.FC<JdInputProps> = ({ value, onChange, onSubmit, blocked }) => {
  const length = value.trim().length;
  const ready = !blocked && length >= JD_MIN_CHARS && length <= JD_MAX_CHARS;

  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        if (ready) onSubmit();
      }}
    >
      <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
        Paste a job post. We'll list what it asks for and mark what your resume already shows.
      </p>
      <label htmlFor="job-description" className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
        Job description
      </label>
      <textarea
        id="job-description"
        value={value}
        onChange={e => onChange(e.target.value)}
        rows={12}
        className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
      <div className="mt-1 flex justify-between text-xs text-gray-500 dark:text-gray-400">
        <span>Needs 200–20,000 characters</span>
        <span className={length > JD_MAX_CHARS ? 'text-red-500' : ''}>
          {length.toLocaleString('en-US')} / {JD_MAX_CHARS.toLocaleString('en-US')}
        </span>
      </div>
      <button
        type="submit"
        disabled={!ready}
        className="mt-4 w-full sm:w-auto px-4 py-2 min-h-[44px] text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Check my resume
      </button>
      {blocked && <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">{blocked}</p>}
      <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
        The job post stays in your browser. Matching runs on your device.
      </p>
    </form>
  );
};

export default JdInput;
