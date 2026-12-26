"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import axios from "axios";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

function LoginForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { isAuthenticated, isAdmin, hydrated, setSession } = useAuth();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (hydrated && isAuthenticated) {
            router.replace(isAdmin ? "/admin" : "/predict");
        }
    }, [hydrated, isAuthenticated, isAdmin, router]);

    async function onSubmit(e: FormEvent) {
        e.preventDefault();
        setError(null);
        setSubmitting(true);
        try {
            const { data } = await api.post("/api/auth/login", { email, password });
            setSession(data.token, data.user);

            const next = searchParams.get("next");
            const target =
                next && next.startsWith("/")
                    ? next
                    : data.user.role === "admin"
                        ? "/admin"
                        : "/predict";

            router.replace(target);
            router.refresh();
        } catch (err: unknown) {
            if (axios.isAxiosError(err)) {
                setError(err.response?.data?.error || "Unable to sign in");
            } else {
                setError("Unable to sign in");
            }
        } finally {
            setSubmitting(false);
        }
    }

    if (!hydrated || isAuthenticated) {
        return (
            <div className="mx-auto my-auto h-96 w-full max-w-md animate-pulse rounded-3xl border border-slate-200 bg-white" />
        );
    }

    return (
        <div className="flex flex-1 items-center justify-center py-4">
            <div className="w-full max-w-md rounded-3xl border border-slate-200/90 bg-white p-7 shadow-[0_18px_50px_-24px_rgba(15,23,42,0.18)] sm:p-9">
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200/70">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                    Member Access
                </div>
                <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
                    Sign in to Krikbuzz
                </h1>
                <p className="mt-1.5 text-sm text-slate-500">
                    Lock over predictions, join moderated fan chat, and manage live simulation.
                </p>

                {error && (
                    <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {error}
                    </div>
                )}

                <form onSubmit={onSubmit} className="mt-6 space-y-4">
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Email
                        </label>
                        <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="fan@krikbuzz.live"
                            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-600/10"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Password
                        </label>
                        <input
                            type="password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-600/10"
                        />
                    </div>
                    <button
                        disabled={submitting}
                        className="mt-2 w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:opacity-60"
                    >
                        {submitting ? "Signing in..." : "Sign In"}
                    </button>
                </form>

                <p className="mt-6 text-center text-sm text-slate-500">
                    New to Krikbuzz?{" "}
                    <Link href="/signup" className="font-semibold text-emerald-700 hover:underline">
                        Create an account
                    </Link>
                </p>
            </div>
        </div>
    );
}

export default function LoginPage() {
    return (
        <Suspense
            fallback={
                <div className="mx-auto my-auto h-96 w-full max-w-md animate-pulse rounded-3xl border border-slate-200 bg-white" />
            }
        >
            <LoginForm />
        </Suspense>
    );
}