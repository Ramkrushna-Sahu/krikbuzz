"use client";

export type ClientUser = {
    id: string;
    email: string;
    name: string;
    role: "fan" | "admin";
};

const TOKEN_KEY = "krikbuzz_token";
const USER_KEY = "krikbuzz_user";

export function saveAuth(token: string, user: ClientUser) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    window.dispatchEvent(new Event("krikbuzz-auth-change"));
}

export function clearAuth() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    window.dispatchEvent(new Event("krikbuzz-auth-change"));
}

export function getToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(TOKEN_KEY);
}

export function getUser(): ClientUser | null {
    if (typeof window === "undefined") return null;
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
        return JSON.parse(raw) as ClientUser;
    } catch {
        return null;
    }
}