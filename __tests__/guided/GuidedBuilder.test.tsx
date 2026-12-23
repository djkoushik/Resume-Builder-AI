/** @jest-environment jsdom */
import React, { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import GuidedBuilder from '../../components/guided/GuidedBuilder';
import { blankResumeData } from '../../utils/guided/blankResume';
import { initialCustomizationSettings, ResumeData } from '../../types';

const named = (): ResumeData => ({ ...blankResumeData(), basics: { ...blankResumeData().basics, name: 'Priya' } });

const Harness: React.FC<{ start: ResumeData; initialStep?: 'finish'; onBack?: () => void }> = ({ start, initialStep, onBack = () => {} }) => {
  const [data, setData] = useState(start);
  return (
    <GuidedBuilder
      resumeData={data}
      customization={initialCustomizationSettings}
      onResumeChange={setData}
      onResumeImport={setData}
      initialStep={initialStep}
      onBack={onBack}
      onOpenEditor={() => {}}
      onMatchJob={() => {}}
      onBuildCoverLetter={() => {}}
    />
  );
};

const bar = () => screen.getByRole('progressbar');
const heading = () => screen.getByRole('heading', { level: 2 });

beforeEach(() => { window.scrollTo = jest.fn(); Element.prototype.scrollTo = jest.fn(); });
afterEach(cleanup);

describe('GuidedBuilder shell', () => {
  it('opens on step 1 of 6 with the first title', () => {
    render(<Harness start={named()} />);
    expect(heading()).toHaveTextContent('About you');
    expect(bar()).toHaveAttribute('aria-valuenow', '1');
    expect(bar()).toHaveAttribute('aria-valuemax', '6');
    expect(screen.getAllByText('Step 1 of 6').length).toBeGreaterThan(0);
  });

  it('hides Back on the first step', () => {
    render(<Harness start={named()} />);
    expect(screen.getByRole('navigation', { name: 'Step navigation' }).querySelector('button')).toHaveAttribute('aria-hidden', 'true');
  });

  it('hides Next on the last step', () => {
    render(<Harness start={named()} initialStep="finish" />);
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
  });

  it('moves forward and back and updates the progress bar', () => {
    render(<Harness start={named()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(heading()).toHaveTextContent('Summary');
    expect(bar()).toHaveAttribute('aria-valuenow', '2');
    fireEvent.click(screen.getAllByRole('button', { name: 'Back' }).find(b => b.closest('nav'))!);
    expect(heading()).toHaveTextContent('About you');
  });

  it('jumps with the step pills and marks the active one', () => {
    render(<Harness start={named()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Education' }));
    expect(heading()).toHaveTextContent('Education');
    expect(screen.getByRole('button', { name: 'Education' })).toHaveAttribute('aria-current', 'step');
  });

  it('puts focus on the heading and scrolls to the top after a step change', () => {
    render(<Harness start={named()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(document.activeElement).toBe(heading());
    expect(Element.prototype.scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('will not leave step 1 without a name, and says why', () => {
    render(<Harness start={blankResumeData()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(heading()).toHaveTextContent('About you');
    expect(screen.getByRole('alert')).toHaveTextContent('Add your name to continue');
  });

  it('takes the message away once a name is typed', () => {
    render(<Harness start={blankResumeData()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Priya' } });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('does not move on when Enter is pressed in a field', () => {
    render(<Harness start={named()} />);
    const field = screen.getByLabelText('Full Name');
    fireEvent.keyDown(field, { key: 'Enter', code: 'Enter' });
    fireEvent.keyPress(field, { key: 'Enter', code: 'Enter', charCode: 13 });
    expect(heading()).toHaveTextContent('About you');
  });

  it('treats a name of only spaces as no name', () => {
    const spaces: ResumeData = { ...blankResumeData(), basics: { ...blankResumeData().basics, name: '   ' } };
    render(<Harness start={spaces} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(heading()).toHaveTextContent('About you');
  });

  it('does not block jumping ahead with the pills (only Next is gated)', () => {
    render(<Harness start={blankResumeData()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Skills' }));
    expect(heading()).toHaveTextContent('Skills');
  });

  it('says a step can be skipped only where it can', () => {
    render(<Harness start={named()} />);
    expect(screen.queryByText('Skip if you like')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Skip if you like')).toBeInTheDocument();
  });

  it('calls onBack from the top button', () => {
    const onBack = jest.fn();
    render(<Harness start={named()} onBack={onBack} />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Back' })[0]);
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
