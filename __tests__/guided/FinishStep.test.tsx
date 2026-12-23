/** @jest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import FinishStep from '../../components/guided/FinishStep';
import GuidedBuilder from '../../components/guided/GuidedBuilder';
import { blankResumeData } from '../../utils/guided/blankResume';
import { initialCustomizationSettings, ResumeData } from '../../types';

const mockDownload = jest.fn();

const named = (): ResumeData => ({ ...blankResumeData(), basics: { ...blankResumeData().basics, name: 'Priya' } });

const setup = (data: ResumeData) => {
  const props = { onGoToAbout: jest.fn(), onOpenEditor: jest.fn(), onMatchJob: jest.fn(), onBuildCoverLetter: jest.fn() };
  render(<FinishStep resumeData={data} customization={initialCustomizationSettings} onDownload={mockDownload} showDownload {...props} />);
  return props;
};

beforeEach(() => { jest.clearAllMocks(); window.scrollTo = jest.fn(); });
afterEach(cleanup);

describe('FinishStep', () => {
  it('downloads the PDF once per click', () => {
    setup(named());
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    expect(mockDownload).toHaveBeenCalledTimes(1);
  });

  it('opens the job match, the cover letter and the one-page editor', () => {
    const p = setup(named());
    fireEvent.click(screen.getByRole('button', { name: 'Check against a job post' }));
    fireEvent.click(screen.getByRole('button', { name: 'Build a cover letter' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit everything on one page' }));
    expect(p.onMatchJob).toHaveBeenCalledTimes(1);
    expect(p.onBuildCoverLetter).toHaveBeenCalledTimes(1);
    expect(p.onOpenEditor).toHaveBeenCalledTimes(1);
  });

  it('shows no warning when the resume has a name', () => {
    setup(named());
    expect(screen.queryByText(/no name yet/)).toBeNull();
  });

  it('warns when there is no name, links back to step 1, and still allows the download', () => {
    const p = setup(blankResumeData());
    expect(screen.getByText(/Your resume has no name yet/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Go to About you' }));
    expect(p.onGoToAbout).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    expect(mockDownload).toHaveBeenCalledTimes(1);
  });

  it('counts a name of only spaces as no name', () => {
    setup({ ...blankResumeData(), basics: { ...blankResumeData().basics, name: '  ' } });
    expect(screen.getByText(/no name yet/)).toBeInTheDocument();
  });
});

describe('FinishStep summary', () => {
  it('counts roles, degrees and skills from the resume', () => {
    const data: ResumeData = {
      ...named(),
      experience: [
        { id: '1', company: 'A', project: '', position: 'x', location: '', startDate: '', endDate: '', isCurrent: false, summary: '' },
        { id: '2', company: 'B', project: '', position: 'y', location: '', startDate: '', endDate: '', isCurrent: false, summary: '' },
      ],
      education: [{ id: '3', institution: 'U', degree: 'BSc', areaOfStudy: '', startDate: '', endDate: '', summary: '' }],
      skills: [{ id: '4', name: 'Languages', keywords: ['Python', 'SQL', 'R'] }],
    };
    setup(data);
    expect(screen.getByText('2 roles · 1 degree · 3 skills')).toBeInTheDocument();
  });

  it('hides the download button when the builder shows it in its own bar', () => {
    render(
      <FinishStep resumeData={named()} customization={initialCustomizationSettings} onDownload={mockDownload} showDownload={false}
        onGoToAbout={() => {}} onOpenEditor={() => {}} onMatchJob={() => {}} onBuildCoverLetter={() => {}} />
    );
    expect(screen.queryByRole('button', { name: 'Download PDF' })).toBeNull();
  });

  it('draws the real resume preview, which is what the PDF export prints', () => {
    setup(named());
    expect(document.getElementById('resume-preview')).not.toBeNull();
  });
});

describe('the Finish step inside the guided builder', () => {
  it('opens on Finish, and "Go to About you" returns to step 1', () => {
    render(
      <GuidedBuilder
        resumeData={blankResumeData()}
        customization={initialCustomizationSettings}
        onResumeChange={() => {}}
        onResumeImport={() => {}}
        initialStep="finish"
        onBack={() => {}}
        onOpenEditor={() => {}}
        onMatchJob={() => {}}
        onBuildCoverLetter={() => {}}
      />
    );
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Your resume is ready');
    fireEvent.click(screen.getByRole('button', { name: 'Go to About you' }));
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('About you');
  });
});

describe('Download PDF in the guided builder (no mocked export)', () => {
  const finish = () => render(
    <GuidedBuilder
      resumeData={named()}
      customization={initialCustomizationSettings}
      onResumeChange={() => {}}
      onResumeImport={() => {}}
      initialStep="finish"
      onBack={() => {}}
      onOpenEditor={() => {}}
      onMatchJob={() => {}}
      onBuildCoverLetter={() => {}}
    />
  );
  const originalWidth = window.innerWidth;
  afterEach(() => {
    (window as any).innerWidth = originalWidth;
    // A mocked print() never fires afterprint, so tidy up what the export left.
    document.getElementById('print-root')?.remove();
    document.getElementById('print-page-rule')?.remove();
    document.documentElement.classList.remove('printing');
  });

  it.each([['desktop', 1280], ['phone', 400]])('opens the print dialog on %s, with no error popup', (_name, width) => {
    (window as any).innerWidth = width;
    window.print = jest.fn();
    window.alert = jest.fn();
    finish();
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    expect(window.alert).not.toHaveBeenCalled();
    expect(window.print).toHaveBeenCalledTimes(1);
    // Still mounted, so it is on screen to be cloned for printing.
    expect(document.getElementById('resume-preview')).not.toBeNull();
  });

  it('shows exactly one Download PDF button at each size', () => {
    (window as any).innerWidth = 400;
    finish();
    expect(screen.getAllByRole('button', { name: 'Download PDF' })).toHaveLength(1);
  });
});
