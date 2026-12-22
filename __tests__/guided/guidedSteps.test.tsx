/** @jest-environment jsdom */
import React, { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import GuidedBuilder from '../../components/guided/GuidedBuilder';
import { blankResumeData } from '../../utils/guided/blankResume';
import { enhanceSummary } from '../../services/geminiService';
import { initialCustomizationSettings, ResumeData } from '../../types';

jest.mock('../../services/geminiService', () => ({
  enhanceExperience: jest.fn(),
  enhanceSummary: jest.fn(),
}));

const summaryAi = enhanceSummary as jest.Mock;
let latest: ResumeData;

const withName = (): ResumeData => ({ ...blankResumeData(), basics: { ...blankResumeData().basics, name: 'Priya' } });

const Harness: React.FC<{ start: ResumeData }> = ({ start }) => {
  const [data, setData] = useState(start);
  latest = data;
  return (
    <GuidedBuilder
      resumeData={data}
      customization={initialCustomizationSettings}
      onResumeChange={setData}
      onResumeImport={setData}
      onBack={() => {}}
      onOpenEditor={() => {}}
      onMatchJob={() => {}}
      onBuildCoverLetter={() => {}}
    />
  );
};

const goTo = (label: string) => fireEvent.click(screen.getByRole('button', { name: label }));

beforeEach(() => { window.scrollTo = jest.fn(); jest.clearAllMocks(); });
afterEach(cleanup);

describe('guided steps hold the real sections', () => {
  it('typing a name updates only the name', () => {
    const start = blankResumeData();
    render(<Harness start={start} />);
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Priya' } });
    expect(latest.basics.name).toBe('Priya');
    expect(latest.basics.email).toBe('');
    expect(latest.experience).toEqual(start.experience);
  });

  it('moves on once the name is filled in', () => {
    render(<Harness start={blankResumeData()} />);
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Priya' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Summary');
  });

  it('the summary step edits the summary', () => {
    render(<Harness start={withName()} />);
    goTo('Summary');
    fireEvent.change(screen.getByRole('textbox', { name: 'Summary' }), { target: { value: 'Analyst who builds dashboards.' } });
    expect(latest.summary).toBe('Analyst who builds dashboards.');
    expect(latest.basics.name).toBe('Priya');
  });

  it('adds a job and an education entry', () => {
    render(<Harness start={withName()} />);
    goTo('Experience');
    fireEvent.click(screen.getByRole('button', { name: '+ Add Experience' }));
    expect(latest.experience).toHaveLength(1);
    goTo('Education');
    fireEvent.click(screen.getByRole('button', { name: '+ Add Education' }));
    expect(latest.education).toHaveLength(1);
    expect(latest.experience).toHaveLength(1);
  });

  it('adds a skill group', () => {
    render(<Harness start={withName()} />);
    goTo('Skills');
    fireEvent.click(screen.getByRole('button', { name: '+ Add Skill' }));
    expect(latest.skills).toHaveLength(1);
  });

  it('keeps what was typed when the visitor goes back and forward', () => {
    render(<Harness start={withName()} />);
    goTo('Summary');
    fireEvent.change(screen.getByRole('textbox', { name: 'Summary' }), { target: { value: 'Kept text.' } });
    goTo('Education');
    goTo('Summary');
    expect((screen.getByRole('textbox', { name: 'Summary' }) as HTMLTextAreaElement).value).toBe('Kept text.');
  });

  it('still offers undo after an AI rewrite of the summary', async () => {
    summaryAi.mockResolvedValueOnce('A rewritten summary.');
    render(<Harness start={{ ...withName(), summary: 'my own words' }} />);
    goTo('Summary');
    await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: /enhance/i })[0]); });
    expect(latest.summary).toBe('A rewritten summary.');
    fireEvent.click(screen.getByRole('button', { name: 'Restore my original' }));
    expect(latest.summary).toBe('my own words');
  });
});
