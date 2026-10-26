export const GUEST_BIRTH_DATE_KEY = 'gallery.guestBirthDate';

export function ageInYears(value: unknown, today = new Date()): number | null {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value)) return null;
    const [year, month, day] = value.slice(0, 10).split('-').map(Number);
    const birth = new Date(year, month - 1, day);
    if (year < 1900 || birth.getFullYear() !== year || birth.getMonth() !== month - 1 || birth.getDate() !== day || birth > today) return null;
    return today.getFullYear() - year - (today.getMonth() < month - 1 || (today.getMonth() === month - 1 && today.getDate() < day) ? 1 : 0);
}

export function canViewAdultArt(user: { date_birthday?: string | null } | null, guestBirthDate: string | null, loading: boolean, today = new Date()): boolean {
    if (loading) return false;
    const age = ageInYears(user ? user.date_birthday : guestBirthDate, today);
    return age !== null && age >= 18;
}
