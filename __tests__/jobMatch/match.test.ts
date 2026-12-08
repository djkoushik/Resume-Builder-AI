import { initialResumeData, type ResumeData } from '../../types';
import type { JobMatchResult } from '../../types/jobMatch';
import { monthNumber } from '../../services/jobMatch/dates';
import { monthOf, runJobMatch } from '../../services/jobMatch';

const NOW = monthNumber(2026, 12);

const resume = (changes: Partial<ResumeData> = {}): ResumeData => ({
  ...initialResumeData,
  basics: { ...initialResumeData.basics, headline: '' },
  summary: '',
  profiles: [],
  experience: [],
  education: [],
  skills: [],
  languages: [],
  certifications: [],
  projects: [],
  interests: [],
  references: '',
  ...changes,
});

const skillList = (...keywords: string[]) => [{ id: 's1', name: 'Skills', keywords }];

const job = (startDate: string, endDate: string, changes = {}) => ({
  id: `j-${startDate}-${endDate}`, company: 'Acme', position: 'Developer', location: '',
  startDate, endDate, isCurrent: false, summary: '', ...changes,
});

const degree = (name: string, field: string, endDate: string) => ({
  id: `e-${name}`, institution: 'State University', degree: name, areaOfStudy: field,
  startDate: '', endDate, summary: '',
});

/** Pads a short post past the minimum length without adding requirements. */
const post = (...lines: string[]) =>
  [...lines, 'About us', 'We are a friendly group of people who enjoy what we do. '.repeat(4)].join('\n');

const run = (jd: string, data: ResumeData): JobMatchResult => {
  const outcome = runJobMatch(jd, data, NOW);
  if (outcome.success === false) throw new Error(outcome.error.code);
  return outcome.data;
};

const matchFor = (term: string, jd: string, data: ResumeData) =>
  run(jd, data).skills.find(s => s.requirement.term === term)!.match;

const credential = (jd: string, data: ResumeData) => run(jd, data).eligibility[0].result;

describe('skill matching', () => {
  const wants = (line: string) => post('Requirements', line);

  it('shows where a skill was found, strongest place first', () => {
    const data = resume({
      summary: 'Docker enthusiast',
      experience: [job('2020', '2021', { summary: 'Shipped with Docker' })],
    });
    expect(matchFor('docker', wants('Docker'), data)).toMatchObject({
      status: 'matched', matchMethod: 'exact', confidence: 'high',
      evidence: [{ section: 'experience', rawText: 'Shipped with Docker' }, { section: 'summary' }],
    });
  });

  it('says when it matched another spelling', () => {
    expect(matchFor('kubernetes', wants('Kubernetes'), resume({ skills: skillList('K8s') })))
      .toMatchObject({ status: 'matched', matchMethod: 'alias' });
  });

  it('is less sure of a skill only mentioned in the summary', () => {
    expect(matchFor('docker', wants('Docker'), resume({ summary: 'Docker user' })))
      .toMatchObject({ status: 'matched', confidence: 'medium' });
  });

  it.each([
    ['react', 'React', 'React Native'],
    ['java', 'Java', 'JavaScript'],
    ['sql', 'SQL', 'NoSQL'],
  ])('does not read %s into a longer name', (term, wanted, has) => {
    expect(matchFor(term, wants(wanted), resume({ skills: skillList(has) })).status).toBe('missing');
  });

  it('mentions a related skill without counting it', () => {
    const match = matchFor('postgresql', wants('PostgreSQL'), resume({ skills: skillList('MySQL') }));
    expect(match).toMatchObject({ status: 'missing', matchMethod: 'related', related: [{ term: 'mysql' }] });
  });

  it.each(['MySQL', 'Postgres', 'SQL Server', 'Oracle Database', 'SQLite'])('counts %s as SQL', has => {
    expect(matchFor('sql', wants('SQL'), resume({ skills: skillList(has) }))).toMatchObject({
      status: 'matched', matchMethod: 'contextual', confidence: 'medium', evidence: [{ rawText: has }],
    });
  });

  it('does not count SQL as a particular database', () => {
    expect(matchFor('mysql', wants('MySQL'), resume({ skills: skillList('SQL') })).status).toBe('missing');
  });

  it('counts a certificate as its platform', () => {
    const data = resume({ certifications: [{ id: 'c1', name: 'AWS Certified Developer', issuer: '', date: '' }] });
    expect(matchFor('aws', wants('AWS'), data).status).toBe('matched');
  });

  it('accepts an everyday word when it is a skill entry', () => {
    expect(matchFor('go', wants('Python, Go'), resume({ skills: skillList('Go') })))
      .toMatchObject({ status: 'matched', matchMethod: 'contextual', confidence: 'medium' });
  });

  it('does not accept an everyday word in ordinary prose', () => {
    const data = resume({ experience: [job('2020', '2021', { summary: 'Helped the team go live' })] });
    expect(matchFor('go', wants('Python, Go'), data).status).toBe('missing');
  });

  it('cannot judge a soft skill that is not named', () => {
    expect(matchFor('communication', wants('Communication'), resume()).status).toBe('unknown');
  });

  it('cannot judge an unlisted name it does not find, but matches one it does', () => {
    const jd = wants('Experience with Debezium');
    expect(matchFor('debezium', jd, resume()).status).toBe('unknown');
    expect(matchFor('debezium', jd, resume({ skills: skillList('Debezium') })).status).toBe('matched');
  });
});

describe('coverage', () => {
  it('counts alternatives once and leaves out what cannot be judged', () => {
    const jd = post(
      'Requirements', 'Java or Kotlin', 'SQL', 'Docker', 'Communication', 'Experience with Debezium',
      'Nice to have', 'Terraform',
    );
    expect(run(jd, resume({ skills: skillList('Kotlin', 'SQL') })).coverage).toEqual({
      must: { matched: 2, evaluable: 3, unknown: 1 },
      preferred: { matched: 0, evaluable: 1, unknown: 0 },
      unspecified: { matched: 0, evaluable: 0, unknown: 0 },
    });
  });
});

describe('years of experience', () => {
  const needs = (years: number) => post('Requirements', `${years} years of experience`);
  const months = (data: ResumeData) => {
    const detail = credential(needs(2), data).detail;
    return detail.kind === 'experience' ? detail : null;
  };

  it('counts both the first and last month', () => {
    const result = credential(needs(2), resume({ experience: [job('January 2022', 'December 2023')] }));
    expect(result.status).toBe('satisfied');
    expect(result.detail).toMatchObject({ months: { min: 24, max: 24 } });
  });

  it('does not count overlapping jobs twice', () => {
    const data = resume({ experience: [job('Jan 2022', 'Dec 2022'), job('Jun 2022', 'Dec 2022')] });
    expect(months(data)?.months).toEqual({ min: 12, max: 12 });
  });

  it('counts a current job up to this month only', () => {
    const data = resume({ experience: [job('Jan 2026', '', { isCurrent: true })] });
    expect(months(data)?.months).toEqual({ min: 12, max: 12 });
  });

  it('is unsure when only the generous reading of year-only dates is enough', () => {
    const result = credential(needs(2), resume({ experience: [job('2022', '2023')] }));
    expect(result.status).toBe('unknown');
    expect(result.detail).toMatchObject({ months: { min: 2, max: 24 } });
  });

  it('shows internship time separately and does not rely on it', () => {
    const data = resume({
      experience: [
        job('Jan 2025', 'Dec 2025'),
        job('Jan 2024', 'Dec 2024', { position: 'Software Intern' }),
      ],
    });
    expect(credential(needs(2), data).status).toBe('unknown');
    expect(months(data)).toMatchObject({ months: { min: 12 }, internshipMonths: { min: 12 } });
  });

  it('says no when even the most generous total is short', () => {
    expect(credential(needs(5), resume({ experience: [job('2024', '2025')] })).status).toBe('not_satisfied');
    expect(credential(needs(1), resume()).status).toBe('not_satisfied');
  });

  it('is unsure when a job has dates it cannot read', () => {
    const data = resume({ experience: [job('Dec 2023', 'Jan 2020')] });
    expect(credential(needs(2), data).status).toBe('unknown');
    expect(months(data)?.unreadableEntries).toBe(1);
  });

  it('cannot confirm experience in a particular subject', () => {
    const jd = post('Requirements', '2 years of experience in accounting');
    expect(credential(jd, resume({ experience: [job('2015', '2025')] })).status).toBe('unknown');
    expect(credential(jd, resume()).status).toBe('not_satisfied');
  });
});

describe('degrees', () => {
  const jd = post('Requirements', "Bachelor's degree in Computer Science");
  const with_ = (...education: ResumeData['education']) => credential(jd, resume({ education }));

  it('accepts a higher degree in the field', () => {
    expect(with_(degree('M.Tech', 'Computer Science and Engineering', '2020')).status).toBe('satisfied');
  });

  it.each([
    ['another field', degree('B.Tech', 'Mechanical', '2020')],
    ['still studying', degree('B.Tech', 'Computer Science', 'Present')],
    ['finishing later', degree('B.Tech', 'Computer Science', 'May 2028')],
    ['no end date', degree('B.Tech', 'Computer Science', '')],
    ['a level it cannot read', degree('PGDM', 'Computer Science', '2020')],
  ])('is unsure for %s', (_name, record) => {
    expect(with_(record).status).toBe('unknown');
  });

  it.each([
    'B.Sc Nursing / GNM Nursing',
    'B.Sc (Nursing)',
    'MBBS',
  ])('does not pass a commerce degree for "%s"', line => {
    const data = resume({ education: [degree('B.Com', '', '2020')] });
    expect(credential(post('Qualification', line), data).status).toBe('unknown');
  });

  it.each([
    ['B.Com graduates', degree('B.Com', '', '2020')],
    ['B.Com graduates', degree('Bachelor of Commerce', '', '2020')],
    ['B.Sc Nursing', degree('B.Sc', 'Nursing', '2020')],
    ["Bachelor's degree in Computer Science", degree('B.E', 'CSE', '2020')],
  ])('accepts the same subject written differently for "%s"', (line, record) => {
    expect(credential(post('Qualification', line), resume({ education: [record] })).status).toBe('satisfied');
  });

  it('is unsure when no education is listed', () => {
    expect(with_().status).toBe('unknown');
  });

  it('says no for a clearly lower qualification', () => {
    expect(with_(degree('Diploma', 'Computer Science', '2020')).status).toBe('not_satisfied');
  });

  it('is unsure, not negative, when equivalent experience is accepted', () => {
    const open = post('Requirements', "Bachelor's degree or equivalent experience");
    expect(credential(open, resume({ education: [degree('Diploma', 'IT', '2020')] })).status).toBe('unknown');
  });
});

describe('runJobMatch', () => {
  const jd = post('Requirements', 'SQL, Docker');

  it('refuses a short job description', () => {
    expect(runJobMatch('SQL', resume(), NOW)).toMatchObject({ success: false, error: { code: 'invalid_input' } });
  });

  it('refuses the untouched sample resume', () => {
    expect(runJobMatch(jd, initialResumeData, NOW))
      .toMatchObject({ success: false, error: { code: 'unsupported_resume' } });
  });

  it('says when nothing could be read from the post', () => {
    expect(runJobMatch(post('Join our happy group today.'), resume(), NOW))
      .toMatchObject({ success: false, error: { code: 'no_requirements' } });
  });

  it('changes neither input and gives the same answer twice', () => {
    const data = resume({ skills: skillList('SQL') });
    const before = JSON.stringify(data);
    expect(run(jd, data)).toEqual(run(jd, data));
    expect(JSON.stringify(data)).toBe(before);
  });

  it('records what it was judged against', () => {
    expect(run(jd, resume()).meta).toEqual({ dictionaryVersion: '1.1', asOfMonth: NOW });
    expect(monthOf(new Date(2026, 11, 8))).toBe(NOW);
  });

  it('stays quick on a large resume', () => {
    const summary = 'Built services with Java, SQL and Docker. '.repeat(100);
    const data = resume({ experience: Array.from({ length: 100 }, (_, i) => job('2020', '2021', { id: `j${i}`, summary })) });
    const started = Date.now();
    run(jd, data);
    expect(Date.now() - started).toBeLessThan(5_000);
  });
});
