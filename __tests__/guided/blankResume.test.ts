import { blankResumeData, isSampleResume } from '../../utils/guided/blankResume';
import { initialResumeData } from '../../types';

describe('blankResumeData', () => {
  it('has exactly the same top-level keys as the sample resume', () => {
    expect(Object.keys(blankResumeData()).sort()).toEqual(Object.keys(initialResumeData).sort());
  });

  it('keeps the sample layout and section order', () => {
    const blank = blankResumeData();
    expect(blank.sectionOrder).toEqual(initialResumeData.sectionOrder);
    expect(blank.layout).toEqual(initialResumeData.layout);
    expect(blank.resumeMode).toBe('simple');
  });

  it('leaks nothing from the sample', () => {
    const text = JSON.stringify({ ...blankResumeData(), layout: null, sectionOrder: null }).toLowerCase();
    expect(text).not.toContain('john');
    expect(text).not.toContain('johndoe');
    expect(text).not.toContain('pleasantville');
  });

  it('returns a new object each time', () => {
    const a = blankResumeData();
    const b = blankResumeData();
    expect(a).not.toBe(b);
    a.experience.push({} as never);
    expect(b.experience).toHaveLength(0);
  });
});

describe('isSampleResume', () => {
  it('is true for the sample and false for a blank resume', () => {
    expect(isSampleResume(initialResumeData)).toBe(true);
    expect(isSampleResume(blankResumeData())).toBe(false);
  });

  it('is false as soon as the name, email or summary is edited', () => {
    expect(isSampleResume({ ...initialResumeData, basics: { ...initialResumeData.basics, name: 'Priya' } })).toBe(false);
    expect(isSampleResume({ ...initialResumeData, basics: { ...initialResumeData.basics, email: 'p@x.in' } })).toBe(false);
    expect(isSampleResume({ ...initialResumeData, summary: 'Mine.' })).toBe(false);
  });
});
