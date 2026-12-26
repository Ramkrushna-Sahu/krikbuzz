"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { RequireAuth } from "@/components/RequireAuth";

type Bucket = "0-5" | "6-10" | "11+";

type PredictionItem = {
    id: string;
    innings: number;
    over: number;
    bucket: Bucket;
    pointsAwarded: number | null;
    status?: string;
};

const MATCH_ID = "demo";
const BUCKETS: { value: Bucket; label: string; hint: string }[] = [
    { value: "0-5", label: "0–5 runs", hint: "Tight over / wicket" },
    { value: "6-10", label: "6–10 runs", hint: "Balanced over" },
    { value: "11+", label: "11+ runs", hint: "Boundary blitz" },
];

export default function PredictPage() {
    const { user } = useAuth();
    const [innings, setInnings] = useState(1);
    const [over, setOver] = useState(1);
    const [bucket, setBucket] = useState<Bucket>("6-10");
    const [history, setHistory] = useState<PredictionItem[]>([]);
    const [submitting, setSubmitting] = useState(false);
    const [feedback, setFeedback] = useState<{
        type: "ok" | "err";
        text: string;
    } | null>(null);

    async function loadPredictions() {
        try {
            const { data } = await api.get(`/api/matches/${MATCH_ID}/predictions`);
            if (Array.isArray(data?.predictions)) {
                setHistory(data.predictions);
            }
        } catch {
            // Keep current list if endpoint is still warming up
        }
    }

    useEffect(() => {
        loadPredictions();
    }, []);

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        if (submitting) return;

        const clampedOver = Math.min(20, Math.max(1, Number(over) || 1));
        setOver(clampedOver);
        setSubmitting(true);
        setFeedback(null);

        try {
            await api.post(`/api/matches/${MATCH_ID}/predictions`, {
                innings,
                over: clampedOver,
                bucket,
            });
            setFeedback({
                type: "ok",
                text: `Locked ${bucket} for Innings ${innings}, Over ${clampedOver}.`,
            });
            await loadPredictions();
        } catch (err: any) {
            const status = err?.response?.status;
            const msg =
                err?.response?.data?.error ||
                (status === 409
                    ? "Over already locked or duplicate prediction."
                    : "Could not submit prediction.");
            setFeedback({ type: "err", text: msg });
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <RequireAuth>
            <div className="mx-auto max-w-5xl space-y-6 pb-10">
                {/* Hero Header */}
                <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 p-6 text-white shadow-sm sm:p-8">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-300/30">
                            <span className="h-2 w-2 rounded-full bg-emerald-400" />
                            Over Predictions · Demo Match
                        </span>
                        <div className="flex gap-2">
                            <Link
                                href="/"
                                className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
                            >
                                Live Score
                            </Link>
                            <Link
                                href="/chat"
                                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
                            >
                                Fan Chat
                            </Link>
                        </div>
                    </div>

                    <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
                        Call the Next Over
                    </h1>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-emerald-50/90">
                        Lock a run bucket before the first delivery lands. Exact matches earn
                        +10 pts, adjacent buckets earn +3 pts.
                    </p>
                </section>

                <section className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
                    {/* Form Card */}
                    <form
                        onSubmit={handleSubmit}
                        className="space-y-5 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div>
                                <h2 className="text-lg font-bold text-slate-900">
                                    Submit Prediction
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Playing as {user?.name || "Guest Fan"}
                                </p>
                            </div>
                            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                                1–20 Overs
                            </span>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <label className="block">
                                <span className="text-xs font-semibold text-slate-600">
                                    Innings
                                </span>
                                <select
                                    value={innings}
                                    onChange={(e) => setInnings(Number(e.target.value))}
                                    className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 focus:border-emerald-600 focus:outline-none"
                                >
                                    <option value={1}>1st Innings</option>
                                    <option value={2}>2nd Innings</option>
                                </select>
                            </label>

                            <label className="block">
                                <span className="text-xs font-semibold text-slate-600">
                                    Over (1–20)
                                </span>
                                <input
                                    type="number"
                                    min={1}
                                    max={20}
                                    value={over}
                                    onChange={(e) => setOver(Number(e.target.value))}
                                    className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-800 tabular-nums focus:border-emerald-600 focus:outline-none"
                                />
                            </label>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                            {BUCKETS.map((b) => {
                                const active = bucket === b.value;
                                return (
                                    <button
                                        key={b.value}
                                        type="button"
                                        onClick={() => setBucket(b.value)}
                                        className={`rounded-2xl border p-3.5 text-left transition ${active
                                            ? "border-emerald-600 bg-emerald-50/80 ring-1 ring-emerald-600"
                                            : "border-slate-200 bg-[#f5f8f7] hover:border-emerald-300"
                                            }`}
                                    >
                                        <p className="text-sm font-bold text-slate-900 tabular-nums">
                                            {b.label}
                                        </p>
                                        <p className="mt-0.5 text-xs text-slate-500">{b.hint}</p>
                                    </button>
                                );
                            })}
                        </div>

                        {feedback && (
                            <div
                                className={`rounded-2xl border px-4 py-3 text-xs font-medium ${feedback.type === "ok"
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                    : "border-rose-200 bg-rose-50 text-rose-700"
                                    }`}
                            >
                                {feedback.text}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={submitting}
                            className="w-full rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                        >
                            {submitting ? "Locking..." : "Lock Prediction"}
                        </button>
                    </form>

                    {/* Recent Picks */}
                    <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
                        <div className="border-b border-slate-100 pb-3">
                            <h2 className="text-lg font-bold text-slate-900">Your Picks</h2>
                            <p className="text-xs text-slate-500">
                                Updates automatically after over completion
                            </p>
                        </div>

                        <div className="mt-4 max-h-[22rem] space-y-2.5 overflow-y-auto pr-1">
                            {history.length === 0 ? (
                                <p className="rounded-2xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-400">
                                    No predictions locked yet.
                                </p>
                            ) : (
                                history.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex items-center justify-between rounded-2xl border border-slate-200/70 bg-[#f5f8f7] px-4 py-3 text-sm"
                                    >
                                        <div>
                                            <p className="font-semibold text-slate-900 tabular-nums">
                                                Inn {item.innings} · Over {item.over}
                                            </p>
                                            <p className="text-xs text-slate-500">Bucket: {item.bucket}</p>
                                        </div>
                                        <span className="rounded-xl bg-white px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-slate-200 tabular-nums">
                                            {item.pointsAwarded === null
                                                ? "Pending"
                                                : `+${item.pointsAwarded} pts`}
                                        </span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </section>
            </div>
        </RequireAuth>
    );
}