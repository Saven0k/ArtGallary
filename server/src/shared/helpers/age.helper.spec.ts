import { isAdultBirthDate } from './age.helper';

it('accepts exactly eighteen years and uses the calendar date of a database birthday', () => {
  const today = new Date(2026, 9, 26, 12);
  expect(isAdultBirthDate('2008-10-26', today)).toBe(true);
  expect(isAdultBirthDate(new Date('2008-10-26T00:00:00Z'), today)).toBe(true);
  expect(isAdultBirthDate('2008-10-27', today)).toBe(false);
  expect(isAdultBirthDate('2008-02-29', new Date(2026, 1, 28))).toBe(false);
  expect(isAdultBirthDate('2008-02-29', new Date(2026, 2, 1))).toBe(true);
  for (const value of [
    null,
    undefined,
    '',
    '2008-02-30',
    '1900-02-29',
    '2030-01-01',
    '18',
    new Date('invalid'),
  ])
    expect(isAdultBirthDate(value, today)).toBe(false);
});
