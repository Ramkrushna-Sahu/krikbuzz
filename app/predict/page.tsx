"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

type Row = {
    rank: number;
    userId: string;
    name: string;
    points: number;
    predictionsCount: number;
};

export default function PredictPage() {
    const { isAuthenticated, hydrated } = useAuth();
    const [innings, setInnings] = useState(1);
    const [over, setOver] = useState(2);
    const [bucket, setBucket] = useState<"0-5" | "6-10" | "11+">("6-10");
    const [statusMsg, setStatusMsg] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [leaderboard, setLeaderboard] = useState<Row[]>([]);

    const loadLeaderboard = useCallback(async () => {
        try {
            const { data } = await api.get("/api/matches/demo/leaderboard");
            setLeaderboard(data.leaderboard || []);
        } catch {
            // keep current rows on transient failure
        }
    }, []);

    useEffect(() => {
        loadLeaderboard();
    }, [loadLeaderboard]);

    async function submitPrediction() {
        setError(null);
        setStatusMsg(null);
        try {
            await api.post("/api/matches/demo/predictions", { innings, over, bucket });
            setStatusMsg(`Prediction locked for Innings ${innings}, Over ${over} (${bucket}).`);
            loadLeaderboard();
        } catch (err: unknown) {
            if (axios.isAxiosError(err)) {
                setError(err.response?.data?.error || "Could not submit prediction");
            } else {
                setError("Could not submit prediction");
            }
        }
    }

    if (hydrated && !isAuthenticated) {
        return (
            <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                <h1 className="text-xl font-bold text-slate-900">Sign In Required</h1>
                <p className="mt-2 text-sm text-slate-500">
                    Log in to submit over predictions and compete on the leaderboard.
                </p>
                <Link
                    href="/login?next=/predict"
                    className="mt-5 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                    Go to Sign In
                </Link>
            </div>
        );
    }

    return (
        <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h1 className="text-xl font-bold text-slate-900">Predict Next Over Runs</h1>
                <p className="mt-1 text-sm text-slate-500">
                    Exact bucket = 10 pts · Adjacent bucket = 3 pts. Locked once the over starts.
                </p>

                {statusMsg && (
                    <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
                        {statusMsg}
                    </div>
                )}
                {error && (
                    <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                        {error}
                    </div>
                )}

                <div className="mt-5 grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-semibold text-slate-600">Innings</label>
                        <select
                            value={innings}
                            onChange={(e) => setInnings(Number(e.target.value))}
                            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        >
                            <option value={1}>1st Innings</option>
                            <option value={2}>2nd Innings</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-600">Over</label>
                        <input
                            type="number"
                            min={1}
                            max={20}
                            value={over}
                            onChange={(e) => setOver(Number(e.target.value))}
                            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                    </div>
                </div>

                <div className="mt-4 flex gap-2.5">
                    {(["0-5", "6-10", "11+"] as const).map((b) => (
                        <button
                            key={b}
                            type="button"
                            onClick={() => setBucket(b)}
                            className={`flex-1 rounded-xl border py-2.5 text-sm font-semibold ${bucket === b
                                    ? "border-emerald-600 bg-emerald-600 text-white"
                                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                                }`}
                        >
                            {b}
                        </button>
                    ))}
                </div>

                <button
                    onClick={submitPrediction}
                    className="mt-5 w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                >
                    Lock Prediction
                </button>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-xl font-bold text-slate-900">Leaderboard</h2>
                <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                                <th className="py-2">Rank</th>
                                <th className="py-2">Fan</th>
                                <th className="py-2">Picks</th>
                                <th className="py-2 text-right">Points</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {leaderboard.map((row) => (
                                <tr key={row.userId}>
                                    <td className="py-2.5 font-semibold">#{row.rank}</td>
                                    <td className="py-2.5">{row.name}</td>
                                    <td className="py-2.5 text-slate-500">{row.predictionsCount}</td>
                                    <td className="py-2.5 text-right font-bold text-emerald-700">
                                        {row.points}
                                    </td>
                                </tr>
                            ))}
                            {leaderboard.length === 0 && (
                                <tr>
                                    <td colSpan={4} className="py-6 text-center text-slate-500">
                                        Scored predictions will appear here after an over finishes.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}