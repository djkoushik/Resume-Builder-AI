import { initialResumeData, type ResumeData } from '../../types';
import {
  JD_MAX_CHARS,
  JD_MIN_CHARS,
  validateJobDescription,
  validateResume,
} from '../../services/jobMatch/validation';

const resume: ResumeData = {
  ...initialResumeData,
  summary: 'Analyst who builds reporting.',
  experience: [{
    id: 'e1', company: 'Acme', position: 'Analyst', location: '', startDate: 'March 2021',
    endDate: '', isCurrent: true, summary: '* Wrote SQL reports.',
  }],
  education: [],
  skills: [{ id: 's1', name: 'Data', keywords: ['SQL', 'Excel'] }],
  certifications: [],
  projects: [],
};

const errorsOf = (input: unknown) => {
  const result = validateResume(input);
  return result.success === true ? [] : result.errors;
};

const jdCode = (input: unknown) => {
  const result = validateJobDescription(input);
  return result.success === true ? 'ok' : result.errors[0].code;
};

describe('validateJobDescription', () => {
  it.each([
    ['a number', 42, 'wrong_type'],
    ['nothing', undefined, 'wrong_type'],
    ['whitespace', ' \n\t ', 'empty'],
    ['one under the minimum', 'a'.repeat(JD_MIN_CHARS - 1), 'too_short'],
    ['the minimum', 'a'.repeat(JD_MIN_CHARS), 'ok'],
    ['the maximum', 'a'.repeat(JD_MAX_CHARS), 'ok'],
    ['one over the maximum', 'a'.repeat(JD_MAX_CHARS + 1), 'too_long'],
  ])('judges %s', (_name, input, expected) => {
    expect(jdCode(input)).toBe(expected);
  });

  it('does not count padding, and returns trimmed text with plain line endings', () => {
    expect(jdCode(`   ${'a'.repeat(JD_MIN_CHARS - 1)}   `)).toBe('too_short');
    const result = validateJobDescription(`  ${'a'.repeat(JD_MIN_CHARS)}\r\nb  `);
    expect(result.success === true && result.data).toBe(`${'a'.repeat(JD_MIN_CHARS)}\nb`);
  });
});

describe('validateResume', () => {
  it('accepts a real resume and returns the same object unchanged', () => {
    const before = JSON.stringify(resume);
    const result = validateResume(resume);
    expect(result.success === true && result.data).toBe(resume);
    expect(JSON.stringify(resume)).toBe(before);
  });

  it.each([null, undefined, 'resume', []])('rejects %p without throwing', input => {
    expect(errorsOf(input)).toEqual([{ path: 'resume', code: 'wrong_type' }]);
  });

  it('reports the wrong types a hand-edited JSON file can carry', () => {
    expect(errorsOf({ ...resume, skills: 'Python', summary: 42 })).toEqual([
      { path: 'summary', code: 'wrong_type' },
      { path: 'skills', code: 'wrong_type' },
    ]);
  });

  it('points at the broken entry and never includes its value', () => {
    const errors = errorsOf({
      ...resume,
      experience: [null, { ...resume.experience[0], startDate: 2021, isCurrent: 'yes' }],
      skills: [{ id: 's1', name: 'Data', keywords: ['SQL', null] }],
    });
    expect(errors).toEqual([
      { path: 'experience[0]', code: 'wrong_type' },
      { path: 'experience[1].startDate', code: 'wrong_type' },
      { path: 'experience[1].isCurrent', code: 'wrong_type' },
      { path: 'skills[0].keywords[1]', code: 'wrong_type' },
    ]);
  });

  it('limits list and field sizes', () => {
    expect(errorsOf({ ...resume, projects: Array(101).fill({}) }))
      .toEqual([{ path: 'projects', code: 'too_many' }]);
    expect(errorsOf({ ...resume, summary: 'a'.repeat(5001) }))
      .toEqual([{ path: 'summary', code: 'too_long' }]);
  });

  it('accepts free-text dates it cannot read', () => {
    const experience = [{ ...resume.experience[0], startDate: 'Summer 2020' }];
    expect(errorsOf({ ...resume, experience })).toEqual([]);
  });

  it('refuses the untouched example resume', () => {
    expect(errorsOf(initialResumeData).every(e => e.code === 'sample_data')).toBe(true);
    expect(errorsOf(initialResumeData).map(e => e.path)).toContain('skills');
  });

  it('still refuses after only the name was edited', () => {
    const edited = { ...initialResumeData, basics: { ...initialResumeData.basics, name: 'Asha' } };
    expect(errorsOf(edited).length).toBeGreaterThan(0);
  });

  it('names an example entry left among real ones', () => {
    const projects = [initialResumeData.projects[0]];
    expect(errorsOf({ ...resume, projects }))
      .toEqual([{ path: 'projects[0]', code: 'sample_data' }]);
  });
});
