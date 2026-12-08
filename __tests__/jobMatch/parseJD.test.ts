import type { CredentialRequirement, SkillRequirement } from '../../types/jobMatch';
import { createLookup, dictionary } from '../../services/jobMatch/dictionary';
import { parseJD } from '../../services/jobMatch/parseJD';

const lookup = createLookup(dictionary);
const parse = (...lines: string[]) => parseJD(lines.join('\n'), lookup);

const skills = (...lines: string[]) =>
  parse(...lines).requirements.filter((r): r is SkillRequirement => r.type !== 'credential');
const terms = (...lines: string[]) => skills(...lines).map(s => s.term).sort();
const credentials = (...lines: string[]) =>
  parse(...lines).requirements.filter((r): r is CredentialRequirement => r.type === 'credential');
const priorityOf = (term: string, ...lines: string[]) => skills(...lines).find(s => s.term === term)?.priority;

describe('sections and priority', () => {
  const post = [
    'Backend Developer',
    'About us',
    'We love Ruby on Rails.',
    'Responsibilities',
    '- Maintain REST APIs',
    'Requirements:',
    '- SQL',
    'Nice to have:',
    '- Docker',
    'What You Will Gain',
    'Hands-on experience with Kubernetes',
  ];

  it('takes priority from the heading above', () => {
    expect(priorityOf('sql', ...post)).toBe('must');
    expect(priorityOf('docker', ...post)).toBe('preferred');
    expect(priorityOf('rest api', ...post)).toBe('unspecified');
  });

  it('ignores the company description and what the candidate will gain', () => {
    expect(terms(...post)).toEqual(['docker', 'rest api', 'sql']);
  });

  it('reads the title', () => {
    expect(parse(...post).title).toBe('Backend Developer');
    expect(parse('Job Title: Data Analyst', 'SQL is needed.').title).toBe('Data Analyst');
  });

  it.each(['What Will Set You Apart', 'Good to have', 'Preferred Qualifications', 'Bonus points'])(
    'treats "%s" as preferred', heading => {
      expect(priorityOf('docker', heading, 'Docker')).toBe('preferred');
    },
  );

  it('does not mistake a candidate profile or a sentence for another kind of heading', () => {
    expect(priorityOf('sql', 'Desired Candidate Profile', 'SQL')).toBe('must');
    expect(terms('About 3 years with SQL')).toEqual(['sql']);
    expect(terms('About Acme Labs', 'We love SQL.')).toEqual([]);
  });

  it('applies an inline label to that line only', () => {
    const lines = ['Good to have: Docker', 'We also use SQL daily.'];
    expect(priorityOf('docker', ...lines)).toBe('preferred');
    expect(priorityOf('sql', ...lines)).toBe('unspecified');
  });

  it('separates two priorities in one sentence', () => {
    const line = 'Experience with SQL and Python is required, and knowledge of Docker is a plus.';
    expect(priorityOf('sql', line)).toBe('must');
    expect(priorityOf('python', line)).toBe('must');
    expect(priorityOf('docker', line)).toBe('preferred');
  });

  it('keeps the strongest priority when a skill is repeated', () => {
    expect(priorityOf('sql', 'Responsibilities', 'Write SQL', 'Requirements', 'SQL')).toBe('must');
  });

  it('skips what the post says is not needed, and says so', () => {
    const result = parse('Requirements', '- SQL', '- No Java experience required', '- Docker is not mandatory');
    expect(result.requirements.map(r => r.id)).toEqual(['skill:sql']);
    expect(result.extraction.warnings).toContain('negation_skipped');
  });
});

describe('words that are only sometimes skills', () => {
  it.each([
    'You will go above and beyond.',
    'We want people who excel at their work.',
    'Express your ideas, and keep patients safe.',
    'Spring is our busiest season.',
    'You will report to the leadership team.',
  ])('does not read a skill into "%s"', line => {
    expect(terms(line)).toEqual([]);
  });

  it.each([
    ['Python, Go and Docker', 'go'],
    ['Experience with Excel', 'excel'],
    ['Advanced Excel skills', 'excel'],
    ['- R', 'r'],
    ['Strong leadership skills', 'leadership'],
    ['Experience working in Tally entry', 'tally'],
  ])('reads "%s" as %s', (line, term) => {
    expect(terms(line)).toContain(term);
  });
});

describe('what is not a requirement', () => {
  it('prefers the longest name', () => {
    expect(terms('Requirements', 'React Native')).toEqual(['react native']);
  });

  it('counts an industry only when experience in it is asked for', () => {
    expect(terms('We are a growing fintech company.')).toEqual([]);
    expect(terms('Experience in fintech helps.')).toEqual(['fintech']);
  });
});

describe('alternatives', () => {
  const groups = (line: string) => {
    const found = skills('Requirements', line);
    return [...new Set(found.map(s => s.alternativeGroup).filter(Boolean))]
      .map(group => found.filter(s => s.alternativeGroup === group).map(s => s.term).sort());
  };

  it.each([
    ['Java or Kotlin', [['java', 'kotlin']]],
    ['AWS, Azure or GCP', [['aws', 'azure', 'google cloud']]],
    ['Java or Kotlin, and SQL', [['java', 'kotlin']]],
    ['Java and Kotlin', []],
    ['HTML/CSS', []],
  ])('groups "%s"', (line, expected) => {
    expect(groups(line)).toEqual(expected);
  });
});

describe('names outside the dictionary', () => {
  it('captures them as low confidence, never as must-have', () => {
    const [found] = skills('Requirements', 'Experience with Debezium');
    expect(found).toMatchObject({ term: 'debezium', origin: 'phrase', confidence: 'low', priority: 'unspecified' });
  });

  it.each([
    'Experience with building large systems',
    'Knowledge of our products',
    'Experience in a fast moving environment',
  ])('does not capture prose from "%s"', line => {
    expect(terms(line)).toEqual([]);
  });
});

describe('degrees', () => {
  it('reads level, field and an accepted alternative', () => {
    expect(credentials("Bachelor's degree in Computer Science or a related field, or equivalent experience")[0])
      .toMatchObject({
        kind: 'degree',
        degreeLevel: 'bachelor',
        fieldOfStudy: ['computer science'],
        acceptedAlternatives: ['equivalent experience'],
      });
  });

  it.each([
    ["Bachelor's or Master's in Finance", 'bachelor'],
    ['B.E / B.Tech', 'bachelor'],
    ['Any graduate can apply', 'bachelor'],
    ['B.Sc Nursing / GNM Nursing', 'diploma'],
    ['MBA from a reputed institute', 'master'],
  ])('asks for the lowest level in "%s"', (line, level) => {
    expect(credentials(line)[0]).toMatchObject({ degreeLevel: level });
  });

  it.each(['You will be part of a team', 'Certified Scrum Master', 'Maintain master data in MS Excel'])(
    'finds no degree in "%s"', line => {
      expect(credentials(line)).toEqual([]);
    },
  );
});

describe('years of experience', () => {
  it.each([
    ['5+ years of experience', 5, 'total', undefined],
    ['3-5 years of work experience', 3, 'total', undefined],
    ['Minimum two years of experience', 2, 'total', undefined],
    ['5+ yrs of exp in digital marketing', 5, 'relevant', 'digital marketing'],
    ['7-12 years of experience in software development', 7, 'relevant', 'software development'],
    ["2 years' Java experience", 2, 'relevant', 'java'],
    ['At least 4 years of relevant experience', 4, 'relevant', undefined],
  ])('reads "%s"', (line, minYears, experienceType, subject) => {
    const [found] = credentials(line);
    expect(found).toMatchObject({ kind: 'experience', minYears, experienceType });
    expect(found.kind === 'experience' ? found.subject : null).toBe(subject);
  });

  it('reads an Experience block that names only the subject and the years', () => {
    const found = credentials('Experience:', '* Tally: 1 year (Required)', '* total work: 4 years (Required)');
    expect(found).toMatchObject([
      { minYears: 1, subject: 'tally', priority: 'must' },
      { minYears: 4, experienceType: 'total', priority: 'must' },
    ]);
    expect(terms('Experience:', '* Tally: 1 year (Required)')).toEqual(['tally']);
  });

  it.each([
    'We have 20 years of experience in this market',
    'Founded 10 years ago, we value experience',
    'The contract runs for 2 years',
    'Freshers with 0-1 years of experience',
  ])('requires nothing for "%s"', line => {
    expect(credentials(line)).toEqual([]);
  });
});

describe('extraction report', () => {
  it('admits when it read too little', () => {
    const result = parse('We are hiring nurses.', 'Freshers and experienced candidates can apply.');
    expect(result.extraction.isThin).toBe(true);
    expect(result.extraction.warnings).toEqual(expect.arrayContaining(['no_headings', 'few_requirements']));
  });

  it('counts by confidence', () => {
    const { extraction, requirements } = parse('Requirements', 'SQL, Docker, Java');
    expect(extraction).toMatchObject({ totalRequirements: 3, highConfidence: 3, isThin: false });
    expect(requirements).toHaveLength(3);
  });

  it('gives the same ids for the same text', () => {
    const lines = ['Requirements', 'Java or Kotlin', '3 years of experience'];
    expect(parse(...lines)).toEqual(parse(...lines));
  });

  it.each([
    ['one very long line', 'java, '.repeat(3_400)],
    ['digits and dashes', '1 - '.repeat(5_000)],
    ['many short lines', 'a\n'.repeat(10_000)],
    ['no spaces', 'x'.repeat(20_000)],
  ])('stays quick on %s', (_name, text) => {
    const started = Date.now();
    parseJD(text, lookup);
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});
