"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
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
    const { user, isAuthenticated, hydrated } = useAuth();
    const [innings, setInnings] = useState(1);
    const [over, setOver] = useState(2);
    const [bucket, setBucket] = useState<"0-5" | "6-10" | "11+">("6-10");
    const [statusMsg, setStatusMsg] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [leaderboard, setLeaderboard] = useState<Row[]>([]);

    const knownRowsRef = useRef(new Map());
    const initializedRef = useRef(false);

    const loadLeaderboard = useCallback(
        async (opts?: { celebrateOnChange?: boolean }) => {
            try {
                const { data } = await api.get("/api/matches/demo/leaderboard");
                const rows: Row[] = data.leaderboard || [];
                setLeaderboard(rows);

                const nextMap = new Map<string, Row>();
                for (const row of rows) {
                    nextMap.set(row.userId, row);
                }

                const currentUserId = user?.id ?? user?.email ?? user?.name;
                if (initializedRef.current && opts?.celebrateOnChange && currentUserId) {
                    const prevRow = knownRowsRef.current.get(currentUserId);
                    const newRow = nextMap.get(currentUserId);

                    if (!prevRow && newRow) {
                        toast.success(
                            `Congratulations ${newRow.name}! You're on the leaderboard at #${newRow.rank} with ${newRow.points} pts.`
                        );
                    } else if (prevRow && newRow && newRow.points > prevRow.points) {
                        toast.success(
                            `Congrats ${newRow.name}! Your score jumped to ${newRow.points} pts (Rank #${newRow.rank}).`
                        );
                    }
                }

                knownRowsRef.current = nextMap;
                initializedRef.current = true;
            } catch {
                // keep current rows on transient failure
            }
        },
        [user]
    );

    useEffect(() => {
        loadLeaderboard();
        const interval = setInterval(() => {
            loadLeaderboard({ celebrateOnChange: true });
        }, 8000);
        return () => clearInterval(interval);
    }, [loadLeaderboard]);

    async function submitPrediction() {
        setError(null);
        setStatusMsg(null);
        setSubmitting(true);
        try {
            await api.post("/api/matches/demo/predictions", {
                innings,
                over,
                bucket,
            });
            setStatusMsg(
                `Prediction locked for Innings ${innings}, Over ${over} (${bucket}).`
            );
            toast.success(`Locked ${bucket} for Innings ${innings}, Over ${over}.`);
            await loadLeaderboard({ celebrateOnChange: true });
        } catch (err: unknown) {
            const msg = axios.isAxiosError(err)
                ? err.response?.data?.error || "Could not submit prediction"
                : "Could not submit prediction";
            setError(msg);
            toast.error(msg);
        } finally {
            setSubmitting(false);
        }
    }

    if (hydrated && !isAuthenticated) {
        return (
            <div className="flex flex-1 items-center justify-center py-6">
                <div className="w-full max-w-md rounded-3xl border border-slate-200/90 bg-white p-8 text-center shadow-[0_18px_50px_-24px_rgba(15,23,42,0.16)]">
                    <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200/70">
                        Fan Pass Required
                    </span>
                    <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
                        Sign In Required
                    </h1>
                    <p className="mt-2 text-sm text-slate-500">
                        Log in to lock over predictions and compete on the live leaderboard.
                    </p>
                    <Link
                        href="/login?next=/predict"
                        className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700"
                    >
                        Go to Sign In
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="grid gap-6 lg:grid-cols-12">
            <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-[0_18px_50px_-28px_rgba(15,23,42,0.16)] sm:p-8 lg:col-span-6">
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200/70">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                    Over Predictor
                </div>
                <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                    Predict Next Over Runs
                </h1>
                <p className="mt-1.5 text-sm text-slate-500">
                    Exact bucket = 10 pts · Adjacent bucket = 3 pts. Locked once the over starts.
                </p>

                {statusMsg && (
                    <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
                        {statusMsg}
                    </div>
                )}
                {error && (
                    <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                        {error}
                    </div>
                )}

                <div className="mt-6 grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Innings
                        </label>
                        <select
                            value={innings}
                            onChange={(e) => setInnings(Number(e.target.value))}
                            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-900 transition focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-600/10"
                        >
                            <option value={1}>1st Innings</option>
                            <option value={2}>2nd Innings</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Over
                        </label>
                        <input
                            type="number"
                            min={1}
                            max={20}
                            value={over}
                            onChange={(e) => {
                                const raw = e.target.value.replace(/^0+(?=\d)/, "");
                                const next = raw === "" ? 1 : Number(raw);
                                setOver(Math.min(20, Math.max(1, next)));
                            }}
                            className="tabular-nums mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-900 transition focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-600/10"
                        />
                    </div>
                </div>

                <div className="mt-5">
                    <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Run Bucket
                    </span>
                    <div className="mt-2 grid grid-cols-3 gap-2.5">
                        {(["0-5", "6-10", "11+"] as const).map((b) => (
                            <button
                                key={b}
                                type="button"
                                onClick={() => setBucket(b)}
                                className={`tabular-nums rounded-xl border py-3 text-sm font-semibold transition ${bucket === b
                                        ? "border-emerald-600 bg-emerald-600 text-white shadow-sm shadow-emerald-600/20"
                                        : "border-slate-200 bg-[#f8faf9] text-slate-700 hover:border-slate-300 hover:bg-slate-100/70"
                                    }`}
                            >
                                {b}
                            </button>
                        ))}
                    </div>
                </div>

                <button
                    type="button"
                    disabled={submitting}
                    onClick={submitPrediction}
                    className="mt-6 w-full rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
                >
                    {submitting ? "Locking Prediction..." : "Lock Prediction"}
                </button>
            </section>

            <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-[0_18px_50px_-28px_rgba(15,23,42,0.16)] sm:p-8 lg:col-span-6">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                            Leaderboard
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-400">
                            Updates automatically as overs get scored
                        </p>
                    </div>
                    <span className="tabular-nums rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                        {leaderboard.length} fans
                    </span>
                </div>

                <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr className="border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                <th className="py-2.5">Rank</th>
                                <th className="py-2.5">Fan</th>
                                <th className="py-2.5">Picks</th>
                                <th className="py-2.5 text-right">Points</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {leaderboard.map((row) => (
                                <tr
                                    key={row.userId}
                                    className="transition hover:bg-emerald-50/40"
                                >
                                    <td className="tabular-nums py-3 font-semibold text-slate-900">
                                        #{row.rank}
                                    </td>
                                    <td className="py-3 font-medium text-slate-800">
                                        {row.name}
                                    </td>
                                    <td className="tabular-nums py-3 text-slate-500">
                                        {row.predictionsCount}
                                    </td>
                                    <td className="tabular-nums py-3 text-right font-bold text-emerald-700">
                                        {row.points}
                                    </td>
                                </tr>
                            ))}
                            {leaderboard.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={4}
                                        className="py-10 text-center text-sm text-slate-400"
                                    >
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




// "use client";

// import Link from "next/link";
// import { useCallback, useEffect, useState } from "react";
// import axios from "axios";
// import { api } from "@/lib/api";
// import { useAuth } from "@/contexts/AuthContext";

// type Row = {
//     rank: number;
//     userId: string;
//     name: string;
//     points: number;
//     predictionsCount: number;
// };

// export default function PredictPage() {
//     const { isAuthenticated, hydrated } = useAuth();
//     const [innings, setInnings] = useState(1);
//     const [over, setOver] = useState(2);
//     const [bucket, setBucket] = useState<"0-5" | "6-10" | "11+">("6-10");
//     const [statusMsg, setStatusMsg] = useState<string | null>(null);
//     const [error, setError] = useState<string | null>(null);
//     const [leaderboard, setLeaderboard] = useState<Row[]>([]);

//     const loadLeaderboard = useCallback(async () => {
//         try {
//             const { data } = await api.get("/api/matches/demo/leaderboard");
//             setLeaderboard(data.leaderboard || []);
//         } catch {
//             // keep current rows on transient failure
//         }
//     }, []);

//     useEffect(() => {
//         loadLeaderboard();
//     }, [loadLeaderboard]);

//     async function submitPrediction() {
//         setError(null);
//         setStatusMsg(null);
//         try {
//             await api.post("/api/matches/demo/predictions", { innings, over, bucket });
//             setStatusMsg(`Prediction locked for Innings ${innings}, Over ${over} (${bucket}).`);
//             loadLeaderboard();
//         } catch (err: unknown) {
//             if (axios.isAxiosError(err)) {
//                 setError(err.response?.data?.error || "Could not submit prediction");
//             } else {
//                 setError("Could not submit prediction");
//             }
//         }
//     }

//     if (hydrated && !isAuthenticated) {
//         return (
//             <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
//                 <h1 className="text-xl font-bold text-slate-900">Sign In Required</h1>
//                 <p className="mt-2 text-sm text-slate-500">
//                     Log in to submit over predictions and compete on the leaderboard.
//                 </p>
//                 <Link
//                     href="/login?next=/predict"
//                     className="mt-5 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
//                 >
//                     Go to Sign In
//                 </Link>
//             </div>
//         );
//     }

//     return (
//         <div className="grid gap-6 lg:grid-cols-2">
//             <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
//                 <h1 className="text-xl font-bold text-slate-900">Predict Next Over Runs</h1>
//                 <p className="mt-1 text-sm text-slate-500">
//                     Exact bucket = 10 pts · Adjacent bucket = 3 pts. Locked once the over starts.
//                 </p>

//                 {statusMsg && (
//                     <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
//                         {statusMsg}
//                     </div>
//                 )}
//                 {error && (
//                     <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
//                         {error}
//                     </div>
//                 )}

//                 <div className="mt-5 grid grid-cols-2 gap-4">
//                     <div>
//                         <label className="block text-xs font-semibold text-slate-600">Innings</label>
//                         <select
//                             value={innings}
//                             onChange={(e) => setInnings(Number(e.target.value))}
//                             className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
//                         >
//                             <option value={1}>1st Innings</option>
//                             <option value={2}>2nd Innings</option>
//                         </select>
//                     </div>
//                     <div>
//                         <label className="block text-xs font-semibold text-slate-600">Over</label>
//                         <input
//                             type="number"
//                             min={1}
//                             max={20}
//                             value={over}
//                             onChange={(e) => setOver(Number(e.target.value))}
//                             className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
//                         />
//                     </div>
//                 </div>

//                 <div className="mt-4 flex gap-2.5">
//                     {(["0-5", "6-10", "11+"] as const).map((b) => (
//                         <button
//                             key={b}
//                             type="button"
//                             onClick={() => setBucket(b)}
//                             className={`flex-1 rounded-xl border py-2.5 text-sm font-semibold ${bucket === b
//                                     ? "border-emerald-600 bg-emerald-600 text-white"
//                                     : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
//                                 }`}
//                         >
//                             {b}
//                         </button>
//                     ))}
//                 </div>

//                 <button
//                     onClick={submitPrediction}
//                     className="mt-5 w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
//                 >
//                     Lock Prediction
//                 </button>
//             </section>

//             <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
//                 <h2 className="text-xl font-bold text-slate-900">Leaderboard</h2>
//                 <div className="mt-4 overflow-x-auto">
//                     <table className="w-full text-left text-sm">
//                         <thead>
//                             <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
//                                 <th className="py-2">Rank</th>
//                                 <th className="py-2">Fan</th>
//                                 <th className="py-2">Picks</th>
//                                 <th className="py-2 text-right">Points</th>
//                             </tr>
//                         </thead>
//                         <tbody className="divide-y divide-slate-100">
//                             {leaderboard.map((row) => (
//                                 <tr key={row.userId}>
//                                     <td className="py-2.5 font-semibold">#{row.rank}</td>
//                                     <td className="py-2.5">{row.name}</td>
//                                     <td className="py-2.5 text-slate-500">{row.predictionsCount}</td>
//                                     <td className="py-2.5 text-right font-bold text-emerald-700">
//                                         {row.points}
//                                     </td>
//                                 </tr>
//                             ))}
//                             {leaderboard.length === 0 && (
//                                 <tr>
//                                     <td colSpan={4} className="py-6 text-center text-slate-500">
//                                         Scored predictions will appear here after an over finishes.
//                                     </td>
//                                 </tr>
//                             )}
//                         </tbody>
//                     </table>
//                 </div>
//             </section>
//         </div>
//     );
// }