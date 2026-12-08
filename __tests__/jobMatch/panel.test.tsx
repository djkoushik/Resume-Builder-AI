/**
 * @jest-environment jsdom
 */

import React, { useState } from 'react';
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import JobMatchPanel from '../../components/jobMatch/JobMatchPanel';
import { useJobMatchSession } from '../../hooks/useJobMatchSession';
import { initialResumeData, type ResumeData } from '../../types';

const own: ResumeData = {
  ...initialResumeData,
  basics: { ...initialResumeData.basics, headline: '' },
  summary: '',
  experience: [], education: [], projects: [], certifications: [], languages: [],
  skills: [{ id: 's1', name: 'Tech', keywords: ['MySQL'] }],
};

const POST = [
  'Requirements',
  '- SQL',
  '- Docker',
  '- Terraform',
  '- 3 years of experience',
  'About us',
  'We are a friendly group of people who enjoy what we do. '.repeat(4),
].join('\n');

let latest: ResumeData;

const App: React.FC<{ resume?: ResumeData }> = ({ resume = own }) => {
  const [data, setData] = useState(resume);
  const session = useJobMatchSession(data);
  latest = data;
  return <JobMatchPanel resumeData={data} onResumeChange={setData} session={session} onClose={() => {}} />;
};

const check = (text = POST) => {
  fireEvent.change(screen.getByLabelText('Job description'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Check my resume' }));
};

const coverage = () => screen.getByText('Keyword coverage').parentElement!.textContent;

describe('JobMatchPanel', () => {
  it('waits for enough text', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Job description'), { target: { value: 'SQL' } });
    expect(screen.getByRole('button', { name: 'Check my resume' })).toBeDisabled();
  });

  it('shows a count, never a score or a percentage', () => {
    render(<App />);
    check();
    expect(coverage()).toContain('1 of 3 must-haves');
    expect(screen.getByRole('dialog').textContent).not.toMatch(/score|\d%|\bATS\b/i);
  });

  it('shows where a skill was found', () => {
    render(<App />);
    check();
    fireEvent.click(screen.getByRole('button', { name: 'Found in Skills' }));
    expect(screen.getByText(/“MySQL”/)).toBeInTheDocument();
  });

  it('explains eligibility', () => {
    render(<App />);
    check();
    const section = screen.getByRole('region', { name: 'Eligibility' });
    expect(within(section).getByText('Not met')).toBeInTheDocument();
    expect(within(section).getByText(/add up to no time/)).toBeInTheDocument();
  });

  it('adds a ticked skill to the resume and takes it back on untick', () => {
    render(<App />);
    check();

    fireEvent.click(screen.getByRole('checkbox', { name: 'I do have Docker' }));
    expect(latest.skills[0].keywords).toEqual(['MySQL', 'Docker']);
    expect(coverage()).toContain('2 of 3 must-haves');
    expect(screen.getByText('you added this')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: 'I do have Docker' }));
    expect(latest).toEqual(own);
    expect(coverage()).toContain('1 of 3 must-haves');
  });

  it('removes everything it added at once', () => {
    render(<App />);
    check();
    fireEvent.click(screen.getByRole('checkbox', { name: 'I do have Docker' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'I do have Terraform' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove added skills (2)' }));
    expect(latest).toEqual(own);
  });

  it('asks for real details instead of matching the example resume', () => {
    render(<App resume={initialResumeData} />);
    check();
    expect(screen.getByRole('alert')).toHaveTextContent(/still has the example content/);
    expect(screen.getByLabelText('Job description')).toHaveValue(POST);
  });

  it('shows what it read from the resume', () => {
    render(<App />);
    check();
    fireEvent.click(screen.getByRole('button', { name: 'Show how we read your resume' }));
    expect(screen.getByText('MySQL')).toBeInTheDocument();
  });
});

describe('useJobMatchSession', () => {
  const entry = {
    id: '1:docker', canonicalSkill: 'docker', action: 'added' as const, origin: 'job_match_confirmation' as const,
    createdAt: 1, groupId: 's1', text: 'Docker', createdGroup: false,
  };
  const withDocker = { ...own, skills: [{ id: 's1', name: 'Tech', keywords: ['Docker'] }] };

  const start = () => renderHook(({ resume }) => useJobMatchSession(resume), { initialProps: { resume: withDocker } });

  it('forgets a skill the user deletes in the editor', () => {
    const { result, rerender } = start();
    act(() => result.current.setLedger([entry]));
    rerender({ resume: own });
    expect(result.current.ledger).toEqual([]);
  });

  it('forgets everything when another resume is imported', () => {
    const { result } = start();
    act(() => result.current.setLedger([entry]));
    act(() => result.current.forgetAddedSkills());
    expect(result.current.ledger).toEqual([]);
  });
});
