export function isAdultBirthDate(
  value: Date | string | null | undefined,
  today = new Date(),
): boolean {
  const text =
    value instanceof Date && Number.isFinite(value.getTime())
      ? value.toISOString()
      : value;
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(text))
    return false;
  const [year, month, day] = text.slice(0, 10).split('-').map(Number);
  const birth = new Date(year, month - 1, day);
  if (
    year < 1900 ||
    birth.getFullYear() !== year ||
    birth.getMonth() !== month - 1 ||
    birth.getDate() !== day ||
    birth > today
  )
    return false;
  const age =
    today.getFullYear() -
    year -
    (today.getMonth() < month - 1 ||
    (today.getMonth() === month - 1 && today.getDate() < day)
      ? 1
      : 0);
  return age >= 18;
}
