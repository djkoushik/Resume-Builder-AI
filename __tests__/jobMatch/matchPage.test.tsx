/**
 * @jest-environment jsdom
 */

import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import LandingPage from '../../components/LandingPage';
import MatchJobPage from '../../components/jobMatch/MatchJobPage';
import { useJobMatchSession } from '../../hooks/useJobMatchSession';
import { initialResumeData, type ResumeData } from '../../types';

const own: ResumeData = {
  ...initialResumeData,
  basics: { ...initialResumeData.basics, name: 'Test Person', headline: '' },
  summary: '',
  experience: [], education: [], projects: [], certifications: [], languages: [],
  skills: [{ id: 's1', name: 'Tech', keywords: ['SQL'] }],
};

const POST = 'Requirements\n- SQL\n- Docker\n- Terraform\nAbout us\n' + 'We enjoy what we do here. '.repeat(8);

const Page: React.FC<{ resume: ResumeData }> = ({ resume }) => {
  const [data, setData] = useState(resume);
  const session = useJobMatchSession(data);
  return (
    <MatchJobPage
      resumeData={data} onResumeChange={setData} onResumeImport={setData}
      session={session} onBack={() => {}} onOpenBuilder={() => {}}
    />
  );
};

const paste = () => fireEvent.change(screen.getByLabelText('Job description'), { target: { value: POST } });

describe('home page entry', () => {
  it('links to the match page', () => {
    render(<LandingPage onSelectResume={() => {}} onSelectCoverLetter={() => {}} />);
    expect(screen.getByRole('link', { name: 'Check against a job' })).toHaveAttribute('href', '/match-to-a-job');
  });

  it('shows an example of the product, hidden from screen readers, with fixed numbers', () => {
    // A visitor who prefers no motion sees the final number straight away.
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes('prefers-reduced-motion'), media: query,
      addEventListener: () => {}, removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    const { container } = render(<LandingPage onSelectResume={() => {}} onSelectCoverLetter={() => {}} />);
    const example = screen.getByText('Example resume and job post').closest('[aria-hidden="true"]')!;
    expect(example).toHaveAttribute('aria-hidden', 'true');
    expect(example).toHaveTextContent('13');
    expect(example).toHaveTextContent('of 15');
    expect(container.textContent).not.toMatch(/Free · no account/);
    window.matchMedia = original;
  });
});

describe('match page', () => {
  it('asks a first-time visitor for a resume before checking', () => {
    render(<Page resume={initialResumeData} />);
    paste();
    expect(screen.getByRole('button', { name: 'Upload resume' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check my resume' })).toBeDisabled();
    expect(screen.getByText('Add your resume above first.')).toBeInTheDocument();
  });

  it('checks a resume that is already loaded', () => {
    render(<Page resume={own} />);
    expect(screen.getByText(/Using the resume for Test Person/)).toBeInTheDocument();
    paste();
    fireEvent.click(screen.getByRole('button', { name: 'Check my resume' }));
    expect(screen.getByRole('group', { name: 'Keyword coverage' })).toHaveTextContent('Must-haves1 of 3');
    expect(screen.queryByRole('button', { name: 'Done' })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
