/** @jest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ExperienceSection from '../../components/editor/ExperienceSection';
import EducationSection from '../../components/editor/EducationSection';
import { WorkExperience, Education } from '../../types';

afterEach(cleanup);

const job = (over: Partial<WorkExperience> = {}): WorkExperience => ({
  id: 'e1', company: 'Acme', project: '', position: 'Analyst', location: 'Pune', startDate: 'Jan 2020',
  endDate: '', isCurrent: false, summary: '', ...over,
});
const school = (over: Partial<Education> = {}): Education => ({
  id: 'd1', institution: 'IIT', degree: 'BTech', areaOfStudy: '', startDate: '', endDate: '', summary: '', ...over,
});

describe('compact ExperienceSection', () => {
  it('hides project and website until asked, and keeps what they hold', () => {
    const onUpdate = jest.fn();
    render(<ExperienceSection compact experience={[job()]} onUpdate={onUpdate} />);
    expect(screen.queryByLabelText(/Project/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Add project or website/ }));
    expect(screen.getByLabelText(/Project/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Company Website/)).toBeInTheDocument();
  });

  it('opens the optional fields at once when they already hold something', () => {
    render(<ExperienceSection compact experience={[job({ project: 'Atlas' })]} onUpdate={() => {}} />);
    expect(screen.getByLabelText(/Project/)).toHaveValue('Atlas');
  });

  it('turns End Date into Present with the checkbox, and writes the same fields as before', () => {
    const onUpdate = jest.fn();
    render(<ExperienceSection compact experience={[job()]} onUpdate={onUpdate} />);
    const end = screen.getByLabelText('End Date');
    expect(end).not.toBeDisabled();
    fireEvent.click(screen.getByLabelText('I currently work here'));
    expect(onUpdate).toHaveBeenCalledWith([expect.objectContaining({ isCurrent: true, endDate: '' })]);
  });

  it('shows Present and disables End Date for a current job', () => {
    render(<ExperienceSection compact experience={[job({ isCurrent: true })]} onUpdate={() => {}} />);
    const end = screen.getByLabelText('End Date') as HTMLInputElement;
    expect(end).toBeDisabled();
    expect(end.placeholder).toBe('Present');
  });

  it('keeps every field in the default layout when not compact', () => {
    render(<ExperienceSection experience={[job()]} onUpdate={() => {}} />);
    expect(screen.getByLabelText(/Project/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Company Website/)).toBeInTheDocument();
  });
});

describe('compact EducationSection', () => {
  it('hides the summary until asked, and shows it when it has text', () => {
    const { unmount } = render(<EducationSection compact education={[school()]} onUpdate={() => {}} />);
    expect(screen.queryByLabelText('Summary')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Add summary/ }));
    expect(screen.getByLabelText('Summary')).toBeInTheDocument();
    unmount();
    render(<EducationSection compact education={[school({ summary: 'Honours' })]} onUpdate={() => {}} />);
    expect(screen.getByLabelText('Summary')).toHaveValue('Honours');
  });
});
