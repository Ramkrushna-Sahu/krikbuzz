"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";
import {
    clearAuth,
    getToken,
    getUser,
    saveAuth,
    type ClientUser,
} from "@/lib/client-auth";

type AuthContextValue = {
    user: ClientUser | null;
    token: string | null;
    isAuthenticated: boolean;
    isAdmin: boolean;
    hydrated: boolean;
    setSession: (token: string, user: ClientUser) => void;
    logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<ClientUser | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [hydrated, setHydrated] = useState(false);

    const syncFromStorage = useCallback(() => {
        setToken(getToken());
        setUser(getUser());
        setHydrated(true);
    }, []);

    useEffect(() => {
        syncFromStorage();
        window.addEventListener("krikbuzz-auth-change", syncFromStorage);
        window.addEventListener("storage", syncFromStorage);
        return () => {
            window.removeEventListener("krikbuzz-auth-change", syncFromStorage);
            window.removeEventListener("storage", syncFromStorage);
        };
    }, [syncFromStorage]);

    const setSession = useCallback((nextToken: string, nextUser: ClientUser) => {
        saveAuth(nextToken, nextUser);
        setToken(nextToken);
        setUser(nextUser);
    }, []);

    const logout = useCallback(() => {
        clearAuth();
        setToken(null);
        setUser(null);
    }, []);

    return (
        <AuthContext.Provider
            value={{
                user,
                token,
                isAuthenticated: Boolean(token && user),
                isAdmin: user?.role === "admin",
                hydrated,
                setSession,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) {
        throw new Error("useAuth must be used inside AuthProvider");
    }
    return ctx;
}