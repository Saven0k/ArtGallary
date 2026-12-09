import { apiErrorText } from '../lang';
import { apiFetch, apiRequest, refreshSession } from '../request';

import { BASE_URL_API, contentType } from "../main.api";
import type { UserRole } from "../users/main.api";

const BASE_URL = `${BASE_URL_API}/auth`;

export type Gender = 'M' | 'F';

export interface AuthResponse {
    user: {
        id: number;
        email: string;
        role: string;
    };
}

export interface ChangePasswordPayload {
    resetToken: string;
    newPassword: string;
}

export interface ChangePasswordResponse {
    message: string;
}

export interface LoginData {
    email: string;
    password: string;
}

export interface RegisterData {
    email: string;
    password: string;
    name: string;
    surname: string;
    second_name?: string;
    date_birthday: string;
    gender: Gender;
    country_id?: number;
    city_id?: number;
}

export interface MeResponse {
    id: number;
    email: string;
    role: UserRole;
    date_birthday?: string | null;
}

export const changePassword = async (
    payload: ChangePasswordPayload,
): Promise<ChangePasswordResponse | null> => {
    try {
        const res = await apiFetch(`${BASE_URL_API}/auth/change-password`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });

        if (!res.ok) {
            const data = await res.json().catch(() => null);
            const message =
                data?.message ||
                (res.status === 401
                    ? apiErrorText('invalidCode')
                    : res.status === 409
                        ? apiErrorText('samePassword')
                        : apiErrorText('changePassword'));
            throw new Error(message);
        }

        return (await res.json()) as ChangePasswordResponse;
    } catch (e) {
        console.error('changePassword error:', e);
        throw e;
    }
};

export const login = async (userData: LoginData): Promise<AuthResponse | null> => {
    try {
        const res = await apiRequest(`${BASE_URL}/login`, {
            method: "POST",
            headers: contentType,
            body: JSON.stringify(userData),
            credentials: 'include'
        });

        if (!res.ok) {
            const errorData = await res.json().catch(() => ({}));
            throw new Error(errorData.message || res.statusText);
        }

        return await res.json();
    } catch (e) {
        console.error("login error:", e);
        return null;
    }
};

export const register = async (userData: RegisterData): Promise<AuthResponse | null> => {
    try {
        const res = await apiRequest(`${BASE_URL}/register`, {
            method: "POST",
            headers: contentType,
            body: JSON.stringify(userData),
            credentials: 'include'
        });

        if (!res.ok) {
            const errorData = await res.json().catch(() => ({}));
            throw new Error(errorData.message || res.statusText);
        }

        return await res.json();
    } catch (e) {
        console.error("register error:", e);
        return null;
    }
};

export const logout = async (): Promise<{ message: string } | null> => {
    try {
        const res = await apiFetch(`${BASE_URL}/logout`, {
            method: "POST",
            credentials: "include",
            headers: contentType
        });

        if (!res.ok) {
            const errorData = await res.json().catch(() => ({}));
            throw new Error(errorData.message || res.statusText);
        }

        return await res.json();
    } catch (e) {
        console.error("logout error:", e);
        return null;
    }
};

export const me = async (): Promise<{ data?: MeResponse; status: number; success: boolean }> => {
    try {
        const res = await apiRequest(`${BASE_URL}/me`, {
            credentials: "include"
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            return { status: res.status, data, success: false };
        }

        return { status: res.status, data, success: true };
    } catch (e) {
        console.error("me error:", e);
        return { status: 0, success: false };
    }
};

export const refresh = refreshSession;

export interface RequestCodePayload { email: string; }
export interface VerifyCodePayload { email: string; code: string; }

export const requestResetCode = async (payload: RequestCodePayload) => {
    const res = await apiRequest(`${BASE_URL}/password-reset/request-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(apiErrorText('sendCode'));
    return await res.json();
};

export interface VerifyCodeResponse {
    resetToken: string;
    message: string;
}

export const requestPasswordChangeCode = async (): Promise<{ message: string }> => {
    const res = await apiFetch(`${BASE_URL}/password-change/request-code`, { method: 'POST' });
    if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || apiErrorText('sendCode'));
    }
    return res.json();
};

export const verifyPasswordChangeCode = async (code: string): Promise<VerifyCodeResponse> => {
    const res = await apiRequest(`${BASE_URL}/password-change/verify-code`, {
        method: 'POST', headers: contentType, body: JSON.stringify({ code }),
    });
    if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || apiErrorText('invalidCode'));
    }
    return res.json();
};

export const verifyResetCode = async (
    payload: VerifyCodePayload,
): Promise<VerifyCodeResponse> => {
    const res = await apiRequest(`${BASE_URL}/password-reset/verify-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || apiErrorText('invalidCode'));
    }
    return await res.json();
};

export interface ResetPasswordPayload {
    resetToken: string;
    newPassword: string;
}

export const resetPassword = async (
    payload: ResetPasswordPayload,
): Promise<{ message: string; restored?: boolean }> => {
    const res = await apiRequest(`${BASE_URL}/password-reset/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || apiErrorText('changePassword'));
    }
    return await res.json();
};

export interface VerifyCurrentEmailPayload { email: string; }
export interface RequestEmailChangeCodePayload { newEmail: string; }
export interface ConfirmEmailChangePayload {
    newEmail: string;
    code: string;
}
export interface VerifyPasswordPayload { password: string; }

export const verifyCurrentEmail = async (payload: VerifyCurrentEmailPayload) => {
    const res = await apiFetch(`${BASE_URL}/email-change/verify-current`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || apiErrorText('emailMismatch'));
    }
    return await res.json();
};

export const requestEmailChangeCode = async (payload: RequestEmailChangeCodePayload) => {
    const res = await apiFetch(`${BASE_URL}/email-change/request-code`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || apiErrorText('sendCode'));
    }
    return await res.json();
};

export const confirmEmailChange = async (payload: ConfirmEmailChangePayload) => {
    const res = await apiRequest(`${BASE_URL}/email-change/confirm`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || apiErrorText('changeEmail'));
    }
    return await res.json();
};

export const verifyPassword = async (payload: VerifyPasswordPayload) => {
    const res = await apiFetch(`${BASE_URL}/verify-password`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || apiErrorText('invalidPassword'));
    }
    return await res.json();
};

export const requestAccountDeletionCode = async (): Promise<{ message: string }> => {
    const res = await apiFetch(`${BASE_URL}/account/delete/request-code`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || apiErrorText('sendCode'));
    }
    return await res.json();
};

export const verifyAccountDeletionCode = async (
    code: string,
): Promise<{ ok: true; deletionToken: string }> => {
    const res = await apiRequest(`${BASE_URL}/account/delete/verify-code`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
    });
    if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || apiErrorText('invalidCode'));
    }
    return await res.json();
};
