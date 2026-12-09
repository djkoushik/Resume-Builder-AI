/**
 * @jest-environment jsdom
 */

import React, { useState } from 'react';
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import JobMatchPanel from '../../components/jobMatch/JobMatchPanel';
import { shortTitle } from '../../components/jobMatch/EligibilityTab';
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

const App: React.FC<{ resume?: ResumeData; onClose?: () => void }> = ({ resume = own, onClose = () => {} }) => {
  const [data, setData] = useState(resume);
  const session = useJobMatchSession(data);
  latest = data;
  return <JobMatchPanel resumeData={data} onResumeChange={setData} session={session} onClose={onClose} />;
};

const check = (text = POST) => {
  fireEvent.change(screen.getByLabelText('Job description'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Check my resume' }));
};

const coverage = () => screen.getByRole('group', { name: 'Keyword coverage' }).textContent;
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

describe('JobMatchPanel', () => {
  it('waits for enough text', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Job description'), { target: { value: 'SQL' } });
    expect(screen.getByRole('button', { name: 'Check my resume' })).toBeDisabled();
  });

  it('shows a count, never a score or a percentage', () => {
    render(<App />);
    check();
    expect(coverage()).toContain('Must-haves1 of 3');
    expect(screen.getByRole('dialog').textContent).not.toMatch(/score|\d%|\bATS\b/i);
  });

  it('shows where a skill was found', () => {
    render(<App />);
    check();
    click('SQL');
    expect(screen.getByText(/“MySQL”/)).toBeInTheDocument();
  });

  it('explains eligibility on its own tab', () => {
    render(<App />);
    check();
    click(/^Eligibility/);
    const section = screen.getByRole('region', { name: 'Eligibility' });
    expect(within(section).getByText('3+ years of total experience')).toBeInTheDocument();
    expect(within(section).getByText('Not met')).toBeInTheDocument();
    click(/3\+ years of total experience/);
    expect(within(section).getByText(/add up to no time/)).toBeInTheDocument();
    expect(within(section).getByText(/From the job post/)).toBeInTheDocument();
  });

  it('adds a skill to the resume and takes it back on undo', () => {
    render(<App />);
    check();

    click('I have Docker');
    expect(latest.skills[0].keywords).toEqual(['MySQL', 'Docker']);
    expect(coverage()).toContain('Must-haves2 of 3');
    const addedList = screen.getByRole('region', { name: 'Added by you' });
    expect(within(addedList).getByText('Docker')).toBeInTheDocument();
    expect(within(addedList).getByText('Added to your Skills section.')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Not found in your resume' })).queryByText('Docker')).not.toBeInTheDocument();

    click('Undo adding Docker');
    expect(screen.queryByRole('region', { name: 'Added by you' })).not.toBeInTheDocument();
    expect(latest).toEqual(own);
    expect(coverage()).toContain('Must-haves1 of 3');
  });

  it('removes everything it added at once', () => {
    render(<App />);
    check();
    click('I have Docker');
    click('I have Terraform');
    click('Remove added skills (2)');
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
    click('How we read your resume');
    expect(screen.getByText('MySQL')).toBeInTheDocument();
    click('Back to results');
    expect(screen.queryByText('MySQL')).not.toBeInTheDocument();
  });
});

describe('JobMatchPanel edge cases', () => {
  const about = 'About us\n' + 'We are a friendly group of people who enjoy what we do. '.repeat(4);

  it('warns instead of counting when the post says very little', () => {
    render(<App />);
    check(`Requirements\n- SQL\n${about}`);
    expect(screen.getByText('We found only 1 clear requirement in this post')).toBeInTheDocument();
    expect(screen.getByText(/Of the 1 skill we could check, 1 is in your resume/)).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Keyword coverage' })).not.toBeInTheDocument();
  });

  it('treats "one of these" skills as one requirement', () => {
    render(<App />);
    check(`Requirements\n- Python or Java\n- SQL\n- Docker\n${about}`);
    expect(coverage()).toContain('Must-haves1 of 3');
    // Each row names its own skill first.
    expect(screen.getByText(/One of: Python, Java\./)).toBeInTheDocument();
    expect(screen.getByText(/One of: Java, Python\./)).toBeInTheDocument();

    click('I have Python');
    expect(coverage()).toContain('Must-haves2 of 3');
    expect(screen.queryByRole('button', { name: 'I have Java' })).not.toBeInTheDocument();
    expect(screen.getByText('Not needed: Java (covered by Python).')).toBeInTheDocument();
  });

  it('closes from the Done button', () => {
    const onClose = jest.fn();
    render(<App onClose={onClose} />);
    check();
    click('Done');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('short eligibility titles', () => {
  const base = { id: 'c', type: 'credential' as const, priority: 'must' as const, confidence: 'high' as const };

  it("uses the post's own capitals", () => {
    expect(shortTitle({
      ...base, kind: 'degree', degreeLevel: 'bachelor', fieldOfStudy: ['computer science', 'information technology'],
      sourceText: "Bachelor's degree in Computer Science or Information Technology",
    })).toBe("Bachelor's degree in Computer Science or Information Technology");
    expect(shortTitle({
      ...base, kind: 'experience', minYears: 2, experienceType: 'relevant', subject: 'python development',
      sourceText: 'Minimum 2 years of hands-on Python development experience.',
    })).toBe('2+ years · Python development');
  });

  it('keeps the whole sentence when the subject is not written that way', () => {
    const sourceText = 'B.Com graduates only';
    expect(shortTitle({ ...base, kind: 'degree', degreeLevel: 'bachelor', fieldOfStudy: ['commerce'], sourceText }))
      .toBe(sourceText);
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
