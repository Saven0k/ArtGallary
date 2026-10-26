import { BASE_URL_API } from '../main.api';
import { apiFetch } from '../request';
import type { Language } from '../../context/LanguageContext';

export type AnnouncementText = Record<Language, string>;
export type AnnouncementKind = 'notice' | 'banner' | 'poll' | 'form';
export type AnnouncementFieldType = 'text' | 'textarea' | 'email' | 'number' | 'select' | 'radio';
export interface AnnouncementField {
    id: string;
    type: AnnouncementFieldType;
    label: AnnouncementText;
    required: boolean;
    options: { value: string; label: AnnouncementText }[];
}
export interface AnnouncementPayload {
    title: AnnouncementText;
    body: AnnouncementText;
    buttonLabel: AnnouncementText;
    imageUrl: string;
    actionUrl: string;
    fields: AnnouncementField[];
}
export interface Announcement {
    id: number;
    kind: AnnouncementKind;
    payload: AnnouncementPayload;
    expiresAt: string;
}
export interface AnnouncementSummary {
    id: number;
    kind: AnnouncementKind;
    title: AnnouncementText;
    active: boolean;
    expiresAt: string;
    createdAt: string;
    viewed: number;
    submitted: number;
    dismissed: number;
}
export interface AnnouncementReceipt {
    id: number;
    userId: number;
    status: 'viewed' | 'submitted' | 'dismissed';
    payload: { answers: Record<string, string | number | null> };
    createdAt: string;
    updatedAt: string;
}
export interface AnnouncementPage<T> {
    items: T[];
    total: number;
    page: number;
    limit: number;
}

export const announcementText = (text: AnnouncementText, language: Language) => text[language]?.trim() || text.ru;
export const isAnnouncementUrl = (value: string) => {
    if (!value || /[\s\\]/.test(value) || [...value].some((character) => character.charCodeAt(0) < 32)) return false;
    if (/^\/(?!\/)/.test(value)) return true;
    try {
        const url = new URL(value);
        return url.protocol === 'https:' && !url.username && !url.password;
    } catch {
        return false;
    }
};

export class AnnouncementError extends Error {
    constructor(public readonly status: number) {
        super('ANNOUNCEMENT_REQUEST_FAILED');
    }
}
const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
    const separator = path.includes('?') ? '&' : '?';
    const response = await apiFetch(`${BASE_URL_API}/announcements${path}${separator}original=true`, init);
    if (!response.ok) throw new AnnouncementError(response.status);
    const text = await response.text();
    return (text ? JSON.parse(text) : null) as T;
};
const json = (body: unknown): RequestInit => ({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
});
export const getAnnouncements = (page: number, signal?: AbortSignal) =>
    request<AnnouncementPage<AnnouncementSummary>>(`?page=${page}&limit=20`, { signal });
export const getAnnouncement = (id: number, signal?: AbortSignal) => request<Announcement>(`/${id}`, { signal });
export const getAnnouncementResponses = (id: number, page: number, signal?: AbortSignal) =>
    request<AnnouncementPage<AnnouncementReceipt>>(`/${id}/responses?page=${page}&limit=20`, { signal });
export const setAnnouncementActive = (id: number, active: boolean) =>
    request<{ id: number; active: boolean }>(`/${id}`, { ...json({ active }), method: 'PATCH' });
export const claimAnnouncement = (signal?: AbortSignal) =>
    request<Announcement | null>('/next', { method: 'POST', signal });
export const respondToAnnouncement = (
    id: number,
    status: 'submitted' | 'dismissed',
    answers?: Record<string, string | number | null>,
    signal?: AbortSignal,
) => request(`/${id}/respond`, { ...json({ status, ...(answers ? { answers } : {}) }), signal });
export const createAnnouncement = (
    kind: AnnouncementKind,
    ttlHours: number,
    payload: AnnouncementPayload,
    image?: File,
) => {
    const body = new FormData();
    body.append('kind', kind);
    body.append('ttlHours', String(ttlHours));
    body.append('payload', JSON.stringify(payload));
    if (image) body.append('image', image);
    return request<Announcement>('', { method: 'POST', body });
};
