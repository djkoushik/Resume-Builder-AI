/**
 * @jest-environment jsdom
 */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import App from '../../App';

jest.mock('../../services/geminiService');

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
  window.scrollTo = jest.fn();
  window.print = jest.fn();
});

beforeEach(() => {
  Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1280 });
  window.history.pushState({}, '', '/build-resume/guided');
});
afterEach(cleanup);

describe('the guided builder route', () => {
  it('opens the guided builder at /build-resume/guided', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { level: 2, name: 'About you' })).toBeInTheDocument();
    expect(screen.getAllByText('Step 1 of 6').length).toBeGreaterThan(0);
  });

  it('sets its own page title instead of the home page title', async () => {
    render(<App />);
    await screen.findByRole('heading', { level: 2, name: 'About you' });
    expect(document.title).toBe('Build Your Resume Step by Step | BuildResumeNow');
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute('href', 'https://buildresumenow.in/resume-builder');
  });

  it('Back leaves for the resume builder page', async () => {
    render(<App />);
    await screen.findByRole('heading', { level: 2, name: 'About you' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Back' })[0]);
    expect(window.location.pathname).toBe('/resume-builder');
    expect(screen.queryByRole('heading', { level: 2, name: 'About you' })).toBeNull();
  });

  it('does not change how /build-resume works', async () => {
    window.history.pushState({}, '', '/build-resume');
    render(<App />);
    expect(screen.queryByRole('heading', { level: 2, name: 'About you' })).toBeNull();
    expect(await screen.findByText(/Work Experience/i)).toBeInTheDocument();
  });
});
