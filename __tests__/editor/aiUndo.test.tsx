/** @jest-environment jsdom */
import React, { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import ExperienceSection from '../../components/editor/ExperienceSection';
import SummarySection from '../../components/editor/SummarySection';
import { enhanceExperience, enhanceSummary } from '../../services/geminiService';
import { WorkExperience } from '../../types';

jest.mock('../../services/geminiService', () => ({
  enhanceExperience: jest.fn(),
  enhanceSummary: jest.fn(),
}));

const summaryAi = enhanceSummary as jest.Mock;
const experienceAi = enhanceExperience as jest.Mock;
const restore = () => screen.queryByRole('button', { name: 'Restore my original' });
const field = () => screen.getByDisplayValue(/text/) as HTMLTextAreaElement;
const enhance = () => act(async () => { fireEvent.click(screen.getAllByRole('button', { name: /enhance/i })[0]); });

const Summary: React.FC<{ start: string }> = ({ start }) => {
  const [value, setValue] = useState(start);
  return <SummarySection summary={value} onUpdate={setValue} />;
};

const job: WorkExperience = { id: 'job-1', company: 'Northwind', position: 'Analyst', location: '', startDate: '', endDate: '', isCurrent: false, summary: 'my own text' };

const Experience: React.FC = () => {
  const [value, setValue] = useState([job]);
  return <ExperienceSection experience={value} onUpdate={setValue} />;
};

afterEach(cleanup);
beforeEach(() => jest.clearAllMocks());

describe('undoing an AI rewrite', () => {
  it('restores the original summary, even after a second rewrite and an edit', async () => {
    summaryAi.mockResolvedValueOnce('first AI text').mockResolvedValueOnce('second AI text');
    render(<Summary start="summary text A" />);
    expect(restore()).toBeNull();

    await enhance();
    await enhance();
    fireEvent.change(field(), { target: { value: 'second AI text, tweaked' } });
    fireEvent.click(restore()!);

    expect(field().value).toBe('summary text A');
    expect(restore()).toBeNull();
  });

  it('still offers the original after the section is closed and reopened', async () => {
    summaryAi.mockResolvedValueOnce('AI text B');
    const first = render(<Summary start="summary text B" />);
    await enhance();
    first.unmount();

    render(<Summary start="AI text B" />);
    expect(restore()).not.toBeNull();
  });

  it('offers nothing when the field was replaced from elsewhere', async () => {
    summaryAi.mockResolvedValueOnce('AI text C');
    const first = render(<Summary start="summary text C" />);
    await enhance();
    first.unmount();

    render(<Summary start="imported text" />);
    expect(restore()).toBeNull();
  });

  it('keeps other edits made while waiting, and restores the latest own text', async () => {
    let answer: (text: string) => void = () => {};
    experienceAi.mockReturnValueOnce(new Promise<string>(resolve => { answer = resolve; }));
    render(<Experience />);

    await enhance();
    fireEvent.change(screen.getByDisplayValue('Northwind'), { target: { value: 'Contoso' } });
    fireEvent.change(field(), { target: { value: 'my own text, longer' } });
    await act(async () => { answer('AI text'); });

    expect(screen.getByDisplayValue('Contoso')).toBeTruthy();
    fireEvent.click(restore()!);
    expect(field().value).toBe('my own text, longer');
  });
});
