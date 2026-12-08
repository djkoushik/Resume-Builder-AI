import { degreeLevel, isSchoolLevel } from '../../services/jobMatch/degrees';

describe('degreeLevel', () => {
  it.each([
    ['diploma', 'Diploma in Mechanical Engineering'],
    ['bachelor', 'B.Tech'],
    ['bachelor', 'B. Tech in Computer Science'],
    ['bachelor', 'B.E.'],
    ['bachelor', 'BE Computer Science'],
    ['bachelor', 'Bachelor of Science'],
    ['bachelor', "Bachelor's Degree"],
    ['bachelor', 'B.Com (Hons)'],
    ['bachelor', 'MBBS'],
    ['master', 'M.Tech'],
    ['master', 'M.S. in Data Science'],
    ['master', 'Master of Business Administration'],
    ['master', "Master's in Economics"],
    ['master', 'MBA'],
    ['master', 'B.Tech + M.Tech dual degree'],
    ['doctorate', 'Ph.D. in Physics'],
  ])('reads %s from "%s"', (level, text) => {
    expect(degreeLevel(text)).toBe(level);
  });

  it.each([
    '', 'PGDM', 'PG Diploma in Analytics', 'Post Graduate Programme', 'Certified Scrum Master',
    'MS Office certificate', 'Full stack course', 'Learn to be a manager',
  ])('does not guess a level for "%s"', text => {
    expect(degreeLevel(text)).toBeNull();
  });
});

describe('isSchoolLevel', () => {
  it.each(['Intermediate (MPC)', '12th Standard', 'SSC', 'High School', 'Class XII'])('recognises "%s"', text => {
    expect(isSchoolLevel(text)).toBe(true);
  });

  it('does not hide a degree that mentions school', () => {
    expect(isSchoolLevel('B.Ed in Secondary School Teaching')).toBe(false);
    expect(isSchoolLevel('B.Tech')).toBe(false);
  });
});
