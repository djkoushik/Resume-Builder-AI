import { initialResumeData, type ResumeData } from '../../types';
import { monthNumber } from '../../services/jobMatch/dates';
import { createLookup, dictionary } from '../../services/jobMatch/dictionary';
import { normalizeResume } from '../../services/jobMatch/normalizeResume';
import { MAX_PHRASE_WORDS, phrasesIn } from '../../services/jobMatch/phrases';

const lookup = createLookup(dictionary);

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

const job = (changes = {}) => ({
  id: 'j1', company: 'Acme', position: 'Developer', location: '', startDate: 'Jan 2022',
  endDate: 'Dec 2023', isCurrent: false, summary: '', ...changes,
});

const degree = (changes = {}) => ({
  id: 'e1', institution: 'State University', degree: 'B.Tech', areaOfStudy: 'Computer Science',
  startDate: '2016', endDate: '2020', summary: '', ...changes,
});

const read = (changes: Partial<ResumeData>) => normalizeResume(resume(changes), lookup);

describe('phrasesIn', () => {
  const found = (line: string) => phrasesIn(line, lookup);

  it('is long enough for every dictionary spelling', () => {
    const longest = Math.max(...lookup.spellings.map(s => s.split(' ').length));
    expect(longest).toBeLessThanOrEqual(MAX_PHRASE_WORDS);
  });

  it('can find every dictionary spelling in a sentence', () => {
    const missed = lookup.spellings.filter(s => !found(`used ${s}, daily`).has(s));
    expect(missed).toEqual([]);
  });

  it('keeps the symbols that are part of a name', () => {
    const phrases = found('built in c++, c#, .net and node.js.');
    for (const name of ['c++', 'c#', '.net', 'node.js']) expect(phrases.has(name)).toBe(true);
  });

  it('does not build a phrase across punctuation or sentences', () => {
    expect(found('managed the project, management reported').has('project management')).toBe(false);
    expect(found('i like machine. learning is fun').has('machine learning')).toBe(false);
  });

  it('splits an unknown slashed pair but not a known one', () => {
    expect(found('java/spring boot services').has('java')).toBe(true);
    expect(found('java/spring boot services').has('spring boot')).toBe(true);
    expect(found('owned ci/cd pipelines').has('ci/cd')).toBe(true);
    expect(found('owned ci/cd pipelines').has('ci')).toBe(false);
  });

  it('reads "x-based" as x, and leaves other hyphenated words alone', () => {
    expect(found('a java-based service').has('java')).toBe(true);
    expect(found('used scikit-learn').has('scikit')).toBe(false);
  });

  it('ignores markdown around a word', () => {
    expect(found('**python** and _sql_').has('python')).toBe(true);
    expect(found('**python** and _sql_').has('sql')).toBe(true);
  });
});

describe('normalizeResume lines', () => {
  it('records where each piece of evidence came from', () => {
    const result = read({
      skills: [{ id: 's1', name: 'Languages', keywords: ['Python', 'SQL'] }],
      experience: [job({ summary: '* Built APIs\n\n* Used Docker' })],
    });

    const [line] = result.tokenIndex.get('docker')!.map(i => result.lines[i]);
    expect(line).toEqual({
      section: 'experience', entryId: 'j1', bulletIndex: 2, evidenceType: 'experience',
      raw: '* Used Docker', norm: 'used docker',
    });
    expect(result.lines[result.tokenIndex.get('sql')![0]]).toMatchObject({
      section: 'skills', entryId: 's1', bulletIndex: 1, evidenceType: 'skill_section',
    });
  });

  it('lists every line a phrase appears on', () => {
    const result = read({
      summary: 'Python developer',
      skills: [{ id: 's1', name: '', keywords: ['Python'] }],
    });
    expect(result.tokenIndex.get('python')).toEqual([0, 1]);
  });

  it('takes no evidence from names and labels that prove nothing', () => {
    const result = read({
      experience: [job({ company: 'Oracle', location: 'Salesforce Tower', position: 'Analyst' })],
      education: [degree({ institution: 'Tableau Institute' })],
      certifications: [{ id: 'c1', name: 'Cloud basics', issuer: 'AWS', date: '' }],
      skills: [{ id: 's1', name: 'Docker', keywords: [] }],
      interests: [{ id: 'i1', name: 'Python' }],
      references: 'Knows Java',
    });

    for (const name of ['oracle', 'salesforce', 'tableau', 'aws', 'docker', 'python', 'java']) {
      expect(result.tokenIndex.has(name)).toBe(false);
    }
  });

  it('does not change the resume', () => {
    const input = resume({ experience: [job({ summary: 'Used  Docker ' })] });
    const before = JSON.stringify(input);
    normalizeResume(input, lookup);
    expect(JSON.stringify(input)).toBe(before);
  });
});

describe('normalizeResume experience', () => {
  it('reads the dates of a job', () => {
    expect(read({ experience: [job()] }).experience).toEqual([{
      entryId: 'j1',
      start: { earliest: monthNumber(2022, 1), latest: monthNumber(2022, 1) },
      end: { earliest: monthNumber(2023, 12), latest: monthNumber(2023, 12) },
      isInternship: false,
    }]);
  });

  it('treats a ticked "current" box as still running, whatever the end date says', () => {
    expect(read({ experience: [job({ isCurrent: true, endDate: '2020' })] }).experience[0].end).toBe('present');
  });

  it('keeps a job with unreadable dates rather than dropping it', () => {
    const [span] = read({ experience: [job({ startDate: 'a while ago', endDate: '' })] }).experience;
    expect(span).toMatchObject({ start: null, end: null });
  });

  it('skips a row that was never filled in', () => {
    const empty = job({ company: '', position: '', startDate: '', endDate: '' });
    expect(read({ experience: [empty] }).experience).toEqual([]);
  });

  it.each([
    ['Software Engineering Intern', true],
    ['Marketing Internship', true],
    ['Apprentice Technician', true],
    ['Internal Auditor', false],
    ['International Sales Manager', false],
    ['Graduate Engineer Trainee', false],
  ])('marks "%s" as internship: %s', (position, expected) => {
    expect(read({ experience: [job({ position })] }).experience[0].isInternship).toBe(expected);
  });
});

describe('normalizeResume education', () => {
  it('reads level, field and end date', () => {
    expect(read({ education: [degree()] }).education).toEqual([{
      entryId: 'e1',
      level: 'bachelor',
      fieldText: 'b.tech computer science',
      end: { earliest: monthNumber(2020, 1), latest: monthNumber(2020, 12) },
    }]);
  });

  it('tells a degree in progress apart from one with no end date', () => {
    expect(read({ education: [degree({ endDate: 'Present' })] }).education[0].end).toBe('present');
    expect(read({ education: [degree({ endDate: '' })] }).education[0].end).toBeNull();
  });

  it('keeps a degree it cannot place, and leaves out school', () => {
    const records = read({
      education: [
        degree({ id: 'a', degree: 'PGDM', areaOfStudy: 'Marketing' }),
        degree({ id: 'b', degree: 'Intermediate', areaOfStudy: 'MPC' }),
      ],
    }).education;
    expect(records.map(r => [r.entryId, r.level])).toEqual([['a', null]]);
  });
});
