import { normalizeText, toLines } from '../../services/jobMatch/normalizeText';

describe('normalizeText', () => {
  it.each([
    ['curly apostrophe', 'Bachelor\u2019s degree', "bachelor's degree"],
    ['non-breaking space', 'Power\u00A0BI', 'power bi'],
    ['PDF ligature', '\uFB01nance', 'finance'],
    ['full-width letters', '\uFF33\uFF31\uFF2C', 'sql'],
    ['zero-width space', 'Docker\u200B', 'docker'],
    ['soft hyphen', 'Kuber\u00ADnetes', 'kubernetes'],
    ['bullet glyph', '\u2022 Python', 'python'],
    ['plain list marker', '- Python', 'python'],
    ['em dash', 'Skills\u2014SQL', 'skills sql'],
    ['numeric range', '3\u20135 years', '3-5 years'],
    ['spaced range', '2019 \u2013 2021', '2019-2021'],
    ['musical sharp', 'C\u266F', 'c#'],
  ])('handles a %s', (_name, input, expected) => {
    expect(normalizeText(input)).toBe(expected);
  });

  it('keeps the punctuation technical names depend on', () => {
    expect(normalizeText('C++, C#, .NET, Node.js, CI/CD, scikit-learn'))
      .toBe('c++, c#, .net, node.js, ci/cd, scikit-learn');
  });
});

describe('toLines', () => {
  const known = (word: string) => word === 'kubernetes';

  it('keeps line structure across Windows and old Mac endings', () => {
    expect(toLines('Required:\r\n- SQL\r- Git')).toEqual(['Required:', '- SQL', '- Git']);
  });

  it('removes a break hyphen when the joined word is known', () => {
    expect(toLines('Experience with Kuber-\nnetes', known)).toEqual(['Experience with Kubernetes']);
  });

  it('keeps the hyphen of a compound word', () => {
    expect(toLines('Work in cross-\nfunctional teams', known))
      .toEqual(['Work in cross-functional teams']);
  });

  it('joins a soft-hyphen break', () => {
    expect(toLines('Kuber\u00AD\nnetes')).toEqual(['Kubernetes']);
  });

  it('does not join a following heading or list item', () => {
    expect(toLines('pre-\n- SQL')).toEqual(['pre-', '- SQL']);
    expect(toLines('pre-\nRequired')).toEqual(['pre-', 'Required']);
  });
});
