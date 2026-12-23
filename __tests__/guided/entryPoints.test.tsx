/**
 * @jest-environment jsdom
 */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import App from '../../App';

jest.mock('../../services/geminiService');

// A stand-in for the upload dialog: one button that "uploads" a finished resume.
jest.mock('../../components/import/ImportResumeModal', () => {
  const { initialResumeData } = jest.requireActual('../../types');
  return {
    __esModule: true,
    default: ({ onImport }: { onImport: (d: unknown) => void }) => (
      <button
        type="button"
        onClick={() => onImport({ ...initialResumeData, basics: { ...initialResumeData.basics, name: 'Uploaded Person' } })}
      >
        Fake upload
      </button>
    ),
  };
});

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
  window.scrollTo = jest.fn();
  window.print = jest.fn();
});

beforeEach(() => {
  Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1280 });
  window.history.pushState({}, '', '/resume-builder');
});
afterEach(cleanup);

const aboutHeading = () => screen.findByRole('heading', { level: 2, name: 'About you' });
const nameField = () => screen.getByLabelText('Full Name') as HTMLInputElement;
const startSimple = () => fireEvent.click(screen.getByRole('button', { name: /Start Simple Build/i }));

describe('Simple Resume starts the guided flow', () => {
  it('opens step 1 with a blank resume, not the sample', async () => {
    render(<App />);
    startSimple();
    await aboutHeading();
    expect(window.location.pathname).toBe('/build-resume/guided');
    expect(nameField().value).toBe('');
    expect(screen.queryByDisplayValue('John Doe')).toBeNull();
  });

  it('keeps what the visitor already wrote when they come back to it', async () => {
    render(<App />);
    startSimple();
    await aboutHeading();
    fireEvent.change(nameField(), { target: { value: 'Priya' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Back' })[0]);
    expect(window.location.pathname).toBe('/resume-builder');
    startSimple();
    await aboutHeading();
    expect(nameField().value).toBe('Priya');
  });

  it('a typed address shows a blank resume too, not the sample', async () => {
    window.history.pushState({}, '', '/build-resume/guided');
    render(<App />);
    await aboutHeading();
    expect(nameField().value).toBe('');
  });

  it('the Custom card still opens the custom builder', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Start Custom Build/i }));
    expect(window.location.pathname).toBe('/build-custom-resume');
    expect(screen.queryByRole('heading', { level: 2, name: 'About you' })).toBeNull();
  });

  it('the old one-page editor is still at /build-resume', async () => {
    window.history.pushState({}, '', '/build-resume');
    render(<App />);
    expect(screen.queryByRole('heading', { level: 2, name: 'About you' })).toBeNull();
    expect(await screen.findByText(/Work Experience/i)).toBeInTheDocument();
  });
});

describe('an uploaded resume', () => {
  it('lands on Finish with the data intact', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Upload and Continue/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'Fake upload' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Your resume is ready' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/build-resume/guided');
    // Every step is still one click away, and the data is the uploaded one.
    fireEvent.click(screen.getByRole('button', { name: 'About you' }));
    expect(nameField().value).toBe('Uploaded Person');
  });
});

describe('the Finish step buttons, through the app', () => {
  const openFinish = async () => {
    window.history.pushState({}, '', '/build-resume/guided');
    render(<App />);
    await aboutHeading();
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
  };

  it('"Edit everything on one page" opens the one-page editor', async () => {
    await openFinish();
    fireEvent.click(screen.getByRole('button', { name: 'Edit everything on one page' }));
    expect(window.location.pathname).toBe('/build-resume');
    expect(screen.queryByRole('heading', { level: 2, name: 'Your resume is ready' })).toBeNull();
  });

  it('"Check against a job post" opens the match page', async () => {
    await openFinish();
    fireEvent.click(screen.getByRole('button', { name: 'Check against a job post' }));
    expect(window.location.pathname).toBe('/match-to-a-job');
  });

  it('"Build a cover letter" opens the cover letter builder without the sample name in it', async () => {
    await openFinish();
    fireEvent.click(screen.getByRole('button', { name: 'Build a cover letter' }));
    expect(window.location.pathname).toBe('/cover-letter-builder/build');
    expect(screen.queryByDisplayValue('John Doe')).toBeNull();
  });
});
