/** @jest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import FinishStep from '../../components/guided/FinishStep';
import GuidedBuilder from '../../components/guided/GuidedBuilder';
import { blankResumeData } from '../../utils/guided/blankResume';
import { initialCustomizationSettings, ResumeData } from '../../types';

const mockDownload = jest.fn();
jest.mock('../../hooks/usePdfExport', () => ({
  usePdfExport: () => ({ downloadPdf: mockDownload }),
}));

const named = (): ResumeData => ({ ...blankResumeData(), basics: { ...blankResumeData().basics, name: 'Priya' } });

const setup = (data: ResumeData) => {
  const props = { onGoToAbout: jest.fn(), onOpenEditor: jest.fn(), onMatchJob: jest.fn(), onBuildCoverLetter: jest.fn() };
  render(<FinishStep resumeData={data} customization={initialCustomizationSettings} {...props} />);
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
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Finish');
    fireEvent.click(screen.getByRole('button', { name: 'Go to About you' }));
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('About you');
  });
});
