import { monthNumber, parseEnd, parseMonth } from '../../services/jobMatch/dates';

const month = (year: number, m: number) => ({ earliest: monthNumber(year, m), latest: monthNumber(year, m) });
const span = (year: number, a: number, b: number) => ({ earliest: monthNumber(year, a), latest: monthNumber(year, b) });

describe('parseMonth', () => {
  it.each([
    'March 2021', 'Mar 2021', 'Mar. 2021', 'march, 2021', 'Mar-2021', "Mar '21", "Mar'21", 'Mar 21',
    '03/2021', '3-2021', '2021-03', '2021-03-15', '15/03/2021', '03/15/2021', 'Expected March 2021',
  ])('reads "%s" as March 2021', text => {
    expect(parseMonth(text)).toEqual(month(2021, 3));
  });

  it('reads a bare year as the whole year', () => {
    expect(parseMonth('2021')).toEqual(span(2021, 1, 12));
  });

  it('keeps both readings of a date that could be day-first or month-first', () => {
    expect(parseMonth('03/04/2021')).toEqual(span(2021, 3, 4));
  });

  it('reads two-digit years in the right century', () => {
    expect(parseMonth("Jun '98")).toEqual(month(1998, 6));
  });

  it.each([
    '', '  ', 'last year', 'Summer 2021', '13/2021', '2021-13', '1890', '2019 - 2021', 'March', '31/31/2021',
  ])('does not guess at "%s"', text => {
    expect(parseMonth(text)).toBeNull();
  });
});

describe('parseEnd', () => {
  it.each(['Present', 'current', 'Till Date', 'Ongoing', 'Pursuing'])('reads "%s" as still running', text => {
    expect(parseEnd(text)).toBe('present');
  });

  it('otherwise reads a date, or nothing', () => {
    expect(parseEnd('May 2016')).toEqual(month(2016, 5));
    expect(parseEnd('')).toBeNull();
  });
});
