"use client";

import Link from "next/link";
import { useState } from "react";
import axios from "axios";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

type SimResult = {
    seq: number;
    runs: number;
    isWicket: boolean;
    innings?: number;
    over?: number;
    ballInOver?: number;
    commentary?: string;
};

export default function AdminPage() {
    const { user, isAdmin, hydrated } = useAuth();
    const [lastBall, setLastBall] = useState<SimResult | null>(null);
    const [history, setHistory] = useState<SimResult[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    async function triggerBall() {
        if (busy) return;
        setBusy(true);
        setError(null);
        try {
            const { data } = await api.post("/api/matches/demo/simulate");
            const ball: SimResult = data.ball;
            setLastBall(ball);
            setHistory((prev) => [ball, ...prev].slice(0, 8));
        } catch (err: unknown) {
            if (axios.isAxiosError(err)) {
                setError(err.response?.data?.error || "Simulate failed");
            } else {
                setError("Failed to trigger ball simulation.");
            }
        } finally {
            setBusy(false);
        }
    }

    if (hydrated && !user) {
        return (
            <div className="mx-auto max-w-2xl pb-10">
                <section className="overflow-hidden rounded-3xl border border-emerald-900/70 bg-gradient-to-r from-black via-emerald-950 to-emerald-900 p-8 text-center text-white shadow-sm">
                    <span className="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/35">
                        Protected Route
                    </span>
                    <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
                        Admin Login Required
                    </h1>
                    <p className="mx-auto mt-2 max-w-md text-sm text-emerald-100/80">
                        Sign in with an account that has the ADMIN role to control the live match simulator.
                    </p>
                    <Link
                        href="/login?next=/admin"
                        className="mt-6 inline-block rounded-2xl bg-emerald-500 px-6 py-3 text-sm font-bold text-black transition hover:bg-emerald-400"
                    >
                        Sign In to Admin
                    </Link>
                </section>
            </div>
        );
    }

    if (hydrated && !isAdmin) {
        return (
            <div className="mx-auto max-w-2xl pb-10">
                <section className="overflow-hidden rounded-3xl border border-amber-300/80 bg-white p-8 text-center shadow-sm">
                    <span className="inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                        Restricted Access
                    </span>
                    <h1 className="mt-4 text-2xl font-extrabold text-slate-900">
                        Admins Only
                    </h1>
                    <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
                        Your current role is <span className="font-semibold text-slate-900">fan</span>. Ball simulation and WebSocket overrides are restricted to admins.
                    </p>
                    <div className="mt-6 flex flex-wrap justify-center gap-3">
                        <Link
                            href="/"
                            className="rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
                        >
                            Back to Live Match
                        </Link>
                        <Link
                            href="/predict"
                            className="rounded-2xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:border-emerald-500 hover:text-emerald-700"
                        >
                            Predict Over
                        </Link>
                    </div>
                </section>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-4xl space-y-6 pb-10">
            {/* Hero Header */}
            <section className="overflow-hidden rounded-3xl border border-emerald-900/70 bg-gradient-to-r from-black via-emerald-950 to-emerald-900 p-6 text-white shadow-sm sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <span className="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/35">
                            <span className="h-2 w-2 rounded-full bg-emerald-400" />
                            Admin Console · demo
                        </span>
                        {user?.name && (
                            <span className="rounded-full bg-black/35 px-3 py-1 text-xs text-emerald-100">
                                {user.name}
                            </span>
                        )}
                    </div>

                    <div className="flex gap-2">
                        <Link
                            href="/"
                            className="rounded-xl border border-emerald-400/25 bg-black/35 px-4 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-black/60"
                        >
                            Watch Live
                        </Link>
                        <Link
                            href="/chat"
                            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-black transition hover:bg-emerald-400"
                        >
                            Fan Chat
                        </Link>
                    </div>
                </div>

                <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
                    Match Admin Controls
                </h1>
                <p className="mt-2 max-w-2xl text-sm text-emerald-100/85">
                    Manually trigger the next delivery on the live demo match and fan it out to connected clients over WebSocket.
                </p>
            </section>

            {/* Controls & Telemetry */}
            <section className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
                <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div>
                            <h2 className="text-lg font-bold text-slate-900">
                                Simulator Trigger
                            </h2>
                            <p className="text-xs text-slate-500">
                                Posts to <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800">/api/matches/demo/simulate</code>
                            </p>
                        </div>
                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                            WS Broadcast
                        </span>
                    </div>

                    {error && (
                        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                            <span>{error}</span>
                            <button
                                type="button"
                                onClick={() => setError(null)}
                                className="shrink-0 font-semibold underline cursor-pointer"
                            >
                                Dismiss
                            </button>
                        </div>
                    )}

                    {lastBall && (
                        <div className="mt-4 rounded-2xl border border-emerald-200 bg-[#f5f8f7] p-4">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                                    Latest Dispatched Ball
                                </span>
                                <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-slate-900 ring-1 ring-slate-200 tabular-nums">
                                    Seq #{lastBall.seq}
                                </span>
                            </div>
                            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs font-semibold tabular-nums">
                                <span className="rounded-full bg-emerald-600 px-3 py-1 text-white">
                                    {lastBall.runs} run(s)
                                </span>
                                <span
                                    className={`rounded-full px-3 py-1 ${lastBall.isWicket
                                            ? "bg-rose-100 text-rose-700"
                                            : "bg-slate-200/70 text-slate-700"
                                        }`}
                                >
                                    {lastBall.isWicket ? "Wicket" : "No Wicket"}
                                </span>
                                {lastBall.over !== undefined && lastBall.ballInOver !== undefined && (
                                    <span className="text-slate-500">
                                        Over {lastBall.over}.{lastBall.ballInOver}
                                    </span>
                                )}
                            </div>
                            {lastBall.commentary && (
                                <p className="mt-2.5 text-sm text-slate-700">
                                    {lastBall.commentary}
                                </p>
                            )}
                        </div>
                    )}

                    <button
                        type="button"
                        disabled={busy}
                        onClick={triggerBall}
                        className="mt-5 w-full rounded-2xl bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                    >
                        {busy ? "Simulating Delivery..." : "Simulate Next Ball"}
                    </button>
                </div>

                {/* Session Dispatch Log */}
                <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
                    <div className="border-b border-slate-100 pb-3">
                        <h2 className="text-lg font-bold text-slate-900">
                            Session Dispatch Log
                        </h2>
                        <p className="text-xs text-slate-500">
                            Last {history.length} balls triggered from this console
                        </p>
                    </div>

                    <div className="mt-4 max-h-72 space-y-2 overflow-y-auto pr-1 [scrollbar-width:thin] [scrollbar-color:rgba(15,23,42,0.2)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-400/40">
                        {history.length === 0 ? (
                            <p className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-400">
                                No manual balls dispatched yet.
                            </p>
                        ) : (
                            history.map((item, idx) => (
                                <div
                                    key={`${item.seq}-${idx}`}
                                    className="flex items-center justify-between rounded-2xl border border-slate-200/70 bg-[#f5f8f7] px-4 py-2.5 text-sm"
                                >
                                    <span className="font-semibold text-slate-900 tabular-nums">
                                        Seq #{item.seq}
                                    </span>
                                    <span className="text-xs font-medium text-slate-600 tabular-nums">
                                        {item.runs} run(s) · {item.isWicket ? "Wicket" : "Safe"}
                                    </span>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </section>
        </div>
    );
}