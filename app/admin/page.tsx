"use client";

import Link from "next/link";
import { useState } from "react";
import axios from "axios";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

export default function AdminPage() {
    const { user, isAdmin, hydrated } = useAuth();
    const [status, setStatus] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    async function triggerBall() {
        setBusy(true);
        setStatus(null);
        setError(null);
        try {
            const { data } = await api.post("/api/matches/demo/simulate");
            setStatus(
                `Simulated seq #${data.ball.seq} (${data.ball.runs} run(s), wicket=${data.ball.isWicket})`
            );
        } catch (err: unknown) {
            if (axios.isAxiosError(err)) {
                setError(err.response?.data?.error || "Simulate failed");
            } else {
                setError("Failed");
            }
        } finally {
            setBusy(false);
        }
    }

    if (hydrated && !user) {
        return (
            <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                <h1 className="text-xl font-bold text-slate-900">Admin Login Required</h1>
                <Link
                    href="/login?next=/admin"
                    className="mt-4 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white"
                >
                    Sign In
                </Link>
            </div>
        );
    }

    if (hydrated && !isAdmin) {
        return (
            <div className="mx-auto max-w-lg rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center text-amber-900">
                <h1 className="text-xl font-bold">Admins Only</h1>
                <p className="mt-2 text-sm">Your account role is fan. Simulation controls are restricted.</p>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h1 className="text-xl font-bold text-slate-900">Match Admin Controls</h1>
            <p className="mt-1 text-sm text-slate-500">
                Manually trigger a ball on the live demo match and broadcast over WebSocket.
            </p>

            {status && (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
                    {status}
                </div>
            )}
            {error && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                    {error}
                </div>
            )}

            <button
                disabled={busy}
                onClick={triggerBall}
                className="mt-5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
                {busy ? "Simulating..." : "Simulate Next Ball"}
            </button>
        </div>
    );
}