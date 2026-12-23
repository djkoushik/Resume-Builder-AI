import React, { useRef, useState } from 'react';
import { WorkExperience } from '../../types';
import Input from '../ui/Input';
import RemoveButton from '../ui/RemoveButton';
import AiRewriteNotice from './AiRewriteNotice';
import { useAiUndo } from '../../hooks/useAiUndo';
import Textarea from '../ui/Textarea';
import Disclosure from '../ui/Disclosure';
import { enhanceExperience } from '../../services/geminiService';

interface ExperienceSectionProps {
  experience: WorkExperience[];
  onUpdate: (experience: WorkExperience[]) => void;
  /** Two columns, optional fields tucked away, "Present" beside End Date. */
  compact?: boolean;
}

const ExperienceSection: React.FC<ExperienceSectionProps> = ({ experience, onUpdate, compact = false }) => {
  const [enhancingId, setEnhancingId] = useState<string | null>(null);
  const undo = useAiUndo();
  // The AI answers seconds later; apply it to the list as it is then, so that
  // anything typed while waiting is not reverted.
  const latest = useRef(experience);
  latest.current = experience;

  const handleAddItem = () => {
    onUpdate([...experience, { id: Date.now().toString(), company: '', project: '', position: '', location: '', startDate: '', endDate: '', isCurrent: false, summary: '' }]);
  };

  const handleRemoveItem = (id: string) => {
    onUpdate(experience.filter(e => e.id !== id));
  };

  const handleChange = (id: string, field: keyof WorkExperience, value: string | boolean) => {
    onUpdate(experience.map(e => (e.id === id ? { ...e, [field]: value } : e)));
  };

  const handleEnhance = async (id: string, text: string) => {
    if (typeof (window as any).checkUserLimit === 'function' && !(window as any).checkUserLimit()) {
      return;
    }
    // FIX: Removed API key check. The service now handles the key from the environment.
    setEnhancingId(id);
    try {
      // The instruction lives on the server, in api/aiPresets.ts.
      const enhancedSummary = await enhanceExperience(text);
      const before = latest.current.find(e => e.id === id)?.summary;
      if (before === undefined) return;
      undo.remember(`experience:${id}`, before, enhancedSummary);
      onUpdate(latest.current.map(e => (e.id === id ? { ...e, summary: enhancedSummary } : e)));
    } catch (error) {
      console.error(error);
      // Surfaced verbatim so the rate-limit message reaches the user.
      alert(error instanceof Error ? error.message : "Failed to enhance summary. Check the console for details.");
    } finally {
      setEnhancingId(null);
    }
  };


  return (
    <div>
      {experience.map(exp => {
        const undoKey = `experience:${exp.id}`;
        const original = undo.originalFor(undoKey, exp.summary);
        return (
        <div key={exp.id} className="p-4 mb-2 border rounded-md relative bg-gray-50 dark:bg-gray-700">
          <RemoveButton onClick={() => handleRemoveItem(exp.id)} />
          {compact ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-4">
                <Input label="Company" value={exp.company} onChange={e => handleChange(exp.id, 'company', e.target.value)} />
                <Input label="Position" value={exp.position} onChange={e => handleChange(exp.id, 'position', e.target.value)} />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4">
                <div className="col-span-2 sm:col-span-1">
                  <Input label="Location" value={exp.location} onChange={e => handleChange(exp.id, 'location', e.target.value)} />
                </div>
                <Input label="Start Date" type="text" placeholder="e.g. January 2019" value={exp.startDate} onChange={e => handleChange(exp.id, 'startDate', e.target.value)} />
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor={`end-date-${exp.id}`} className="block text-sm font-medium text-gray-700 dark:text-gray-300">End Date</label>
                    <label htmlFor={`current-job-${exp.id}`} className="flex items-center gap-1 text-xs text-gray-700 dark:text-gray-300">
                      <input
                        type="checkbox"
                        id={`current-job-${exp.id}`}
                        checked={exp.isCurrent}
                        onChange={e => handleChange(exp.id, 'isCurrent', e.target.checked)}
                        className="h-3.5 w-3.5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                      />
                      I currently work here
                    </label>
                  </div>
                  <input
                    id={`end-date-${exp.id}`}
                    type="text"
                    placeholder={exp.isCurrent ? 'Present' : 'e.g. March 2023'}
                    value={exp.endDate}
                    disabled={exp.isCurrent}
                    onChange={e => handleChange(exp.id, 'endDate', e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 border rounded-md shadow-sm bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-60 sm:min-h-0 sm:text-sm"
                  />
                </div>
              </div>
              <Disclosure label="Add project or website" defaultOpen={Boolean(exp.project || exp.url)}>
                <div className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-4">
                  <Input label="Project (Optional)" value={exp.project || ''} onChange={e => handleChange(exp.id, 'project', e.target.value)} />
                  <Input label="Company Website (Optional)" value={exp.url || ''} onChange={e => handleChange(exp.id, 'url', e.target.value)} />
                </div>
              </Disclosure>
            </>
          ) : (
            <>
          <Input label="Company" value={exp.company} onChange={e => handleChange(exp.id, 'company', e.target.value)} />
          <Input label="Project (Optional)" value={exp.project || ''} onChange={e => handleChange(exp.id, 'project', e.target.value)} />
          <Input label="Position" value={exp.position} onChange={e => handleChange(exp.id, 'position', e.target.value)} />
          <Input label="Company Website (Optional)" value={exp.url || ''} onChange={e => handleChange(exp.id, 'url', e.target.value)} />
          <Input label="Location" value={exp.location} onChange={e => handleChange(exp.id, 'location', e.target.value)} />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Start Date" type="text" placeholder="e.g. January 2019" value={exp.startDate} onChange={e => handleChange(exp.id, 'startDate', e.target.value)} />
            <Input label="End Date" type="text" placeholder="e.g. Present" value={exp.endDate} onChange={e => handleChange(exp.id, 'endDate', e.target.value)} disabled={exp.isCurrent} />
          </div>
          <div className="flex items-center mb-4">
            <input
              type="checkbox"
              id={`current-job-${exp.id}`}
              checked={exp.isCurrent}
              onChange={e => handleChange(exp.id, 'isCurrent', e.target.checked)}
              className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
            <label htmlFor={`current-job-${exp.id}`} className="ml-2 block text-sm text-gray-900 dark:text-gray-300">I currently work here</label>
          </div>
            </>
          )}
          <Textarea
            label="Summary / Achievements"
            value={exp.summary}
            onChange={e => {
              undo.edited(undoKey, exp.summary, e.target.value);
              handleChange(exp.id, 'summary', e.target.value);
            }}
            onEnhance={() => handleEnhance(exp.id, exp.summary)}
            isEnhancing={enhancingId === exp.id}
          />
          {original !== null && (
            <AiRewriteNotice onRestore={() => { undo.forget(undoKey); handleChange(exp.id, 'summary', original); }} />
          )}
        </div>
        );
      })}
      <button onClick={handleAddItem} className="mt-2 w-full text-blue-600 dark:text-blue-400 font-medium py-2 rounded-md hover:bg-blue-50 dark:hover:bg-blue-900">+ Add Experience</button>
    </div>
  );
};

export default ExperienceSection;