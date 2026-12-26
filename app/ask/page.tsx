"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { RequireAuth } from "@/components/RequireAuth";

type QaEntry = {
    id: string;
    question: string;
    answer: string;
    timestamp: string;
    isError?: boolean;
};

const MATCH_ID = "demo";
const STORAGE_KEY = `krikbuzz_ask_history_${MATCH_ID}`;

const QUICK_QUERIES = [
    "What happened in the last over?",
    "Who hit the most recent boundary?",
    "Any wickets in the last 25 balls?",
    "How is the scoring momentum?",
];

function formatTime(iso: string) {
    try {
        return new Date(iso).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
        });
    } catch {
        return "";
    }
}

export default function AskPage() {
    const [question, setQuestion] = useState("");
    const [entries, setEntries] = useState<QaEntry[]>([]);
    const [loading, setLoading] = useState(false);
    const bottomRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        try {
            const saved = sessionStorage.getItem(STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) setEntries(parsed);
            }
        } catch {
            // ignore storage errors
        }
    }, []);

    useEffect(() => {
        try {
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(-30)));
        } catch {
            // ignore storage errors
        }
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [entries, loading]);

    async function askQuestion(q: string) {
        const trimmed = q.trim();
        if (!trimmed || loading) return;

        setQuestion("");
        setLoading(true);

        try {
            const { data } = await api.post(`/api/matches/${MATCH_ID}/ask`, {
                question: trimmed,
            });

            const next: QaEntry = {
                id: `${Date.now()}`,
                question: trimmed,
                answer: data?.answer || "No answer returned.",
                timestamp: new Date().toISOString(),
            };
            setEntries((prev) => [...prev, next]);
        } catch (err: any) {
            const next: QaEntry = {
                id: `${Date.now()}-err`,
                question: trimmed,
                answer: err?.response?.data?.error || "Could not reach AI service.",
                timestamp: new Date().toISOString(),
                isError: true,
            };
            setEntries((prev) => [...prev, next]);
        } finally {
            setLoading(false);
        }
    }

    function handleSubmit(e: FormEvent) {
        e.preventDefault();
        askQuestion(question);
    }

    function clearHistory() {
        setEntries([]);
        try {
            sessionStorage.removeItem(STORAGE_KEY);
        } catch {
            // ignore storage errors
        }
    }

    return (
        <RequireAuth>
            <div className="mx-auto flex h-[calc(100dvh-7.5rem)] min-h-[400px] w-full max-w-3xl min-w-0 flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm sm:h-[calc(100dvh-6rem)]">
                {/* Green & Black Analyst Header */}
                <header className="min-w-0 border-b border-emerald-900/70 bg-gradient-to-r from-black via-emerald-950 to-emerald-900 px-3.5 py-3 text-white sm:px-5 sm:py-3.5">
                    <div className="flex min-w-0 items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/40">
                                AI
                            </span>
                            <div className="min-w-0 flex-1">
                                <h1 className="truncate text-sm font-bold sm:text-base">
                                    Match Analyst Desk
                                </h1>
                                <p className="truncate text-[11px] text-emerald-200/75">
                                    Grounded in last 25 balls · Gemini via LangChain
                                </p>
                            </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                            {entries.length > 0 && (
                                <button
                                    type="button"
                                    onClick={clearHistory}
                                    className="shrink-0 rounded-xl border border-emerald-400/25 bg-black/30 px-2.5 py-1.5 text-xs font-medium text-emerald-100 hover:bg-black/50"
                                >
                                    Clear
                                </button>
                            )}
                            <Link
                                href="/chat"
                                className="shrink-0 rounded-xl bg-emerald-500 px-2.5 py-1.5 text-xs font-semibold text-black hover:bg-emerald-400 sm:px-3"
                            >
                                Fan Chat
                            </Link>
                        </div>
                    </div>

                    {/* Single-row Quick Query Strip */}
                    <div className="mt-3 flex w-full max-w-full gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:thin] [scrollbar-color:rgba(52,211,153,0.45)_transparent] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-emerald-400/45 [&::-webkit-scrollbar-track]:bg-transparent">
                        {QUICK_QUERIES.map((q) => (
                            <button
                                key={q}
                                type="button"
                                disabled={loading}
                                onClick={() => askQuestion(q)}
                                className="shrink-0 whitespace-nowrap rounded-full border border-emerald-400/25 bg-black/35 px-3 py-1 text-[11px] font-medium text-emerald-100 transition hover:border-emerald-400/60 hover:bg-emerald-500/20 disabled:opacity-50"
                            >
                                {q}
                            </button>
                        ))}
                    </div>
                </header>

                {/* Q&A Log Cards */}
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden bg-[#f6f8f7] px-3.5 py-4 sm:px-5 [scrollbar-width:thin] [scrollbar-color:rgba(15,23,42,0.2)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-400/40 [&::-webkit-scrollbar-track]:bg-transparent">
                    {entries.length === 0 && !loading ? (
                        <div className="flex h-full items-center justify-center">
                            <div className="max-w-sm rounded-2xl border border-slate-200/80 bg-white px-5 py-4 text-center">
                                <p className="text-sm font-semibold text-slate-800">
                                    Ask a match-specific question
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                    Tap a chip above or type below. Old Q&amp;A cards stay here for
                                    the session.
                                </p>
                            </div>
                        </div>
                    ) : (
                        entries.map((entry) => (
                            <article
                                key={entry.id}
                                className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
                            >
                                <div className="flex min-w-0 items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-2">
                                    <p className="min-w-0 flex-1 break-words text-xs font-semibold text-slate-900">
                                        Q: {entry.question}
                                    </p>
                                    <span className="shrink-0 text-[10px] text-slate-400 tabular-nums">
                                        {formatTime(entry.timestamp)}
                                    </span>
                                </div>
                                <div
                                    className={`min-w-0 px-4 py-3 text-sm leading-relaxed ${entry.isError
                                        ? "bg-rose-50/60 text-rose-700"
                                        : "text-slate-800"
                                        }`}
                                >
                                    <p className="break-words tabular-nums [overflow-wrap:anywhere]">
                                        {entry.answer}
                                    </p>
                                </div>
                            </article>
                        ))
                    )}

                    {loading && (
                        <div className="rounded-2xl border border-emerald-200/70 bg-white px-4 py-3">
                            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                                Reading latest deliveries...
                            </div>
                        </div>
                    )}
                    <div ref={bottomRef} />
                </div>

                {/* Command Input */}
                <form
                    onSubmit={handleSubmit}
                    className="flex w-full min-w-0 items-center gap-2 border-t border-slate-200/80 bg-white p-2.5 sm:px-4 sm:py-3"
                >
                    <input
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        placeholder="Ask about recent overs, boundaries..."
                        className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none sm:px-4 sm:text-sm"
                    />
                    <button
                        type="submit"
                        disabled={loading || !question.trim()}
                        className="shrink-0 rounded-2xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50 sm:px-5"
                    >
                        {loading ? "..." : "Run"}
                    </button>
                </form>
            </div>
        </RequireAuth>
    );
}







// "use client";

// import Link from "next/link";
// import { FormEvent, useEffect, useRef, useState } from "react";
// import { api } from "@/lib/api";

// type QaEntry = {
//     id: string;
//     question: string;
//     answer: string;
//     timestamp: string;
//     isError?: boolean;
// };

// const MATCH_ID = "demo";
// const STORAGE_KEY = `krikbuzz_ask_history_${MATCH_ID}`;

// const QUICK_QUERIES = [
//     "What happened in the last over?",
//     "Who hit the most recent boundary?",
//     "Any wickets in the last 25 balls?",
//     "How is the scoring momentum?",
// ];

// function formatTime(iso: string) {
//     try {
//         return new Date(iso).toLocaleTimeString([], {
//             hour: "2-digit",
//             minute: "2-digit",
//         });
//     } catch {
//         return "";
//     }
// }

// export default function AskPage() {
//     const [question, setQuestion] = useState("");
//     const [entries, setEntries] = useState<QaEntry[]>([]);
//     const [loading, setLoading] = useState(false);
//     const bottomRef = useRef<HTMLDivElement | null>(null);

//     useEffect(() => {
//         try {
//             const saved = sessionStorage.getItem(STORAGE_KEY);
//             if (saved) {
//                 const parsed = JSON.parse(saved);
//                 if (Array.isArray(parsed)) setEntries(parsed);
//             }
//         } catch {
//             // ignore storage errors
//         }
//     }, []);

//     useEffect(() => {
//         try {
//             sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(-30)));
//         } catch {
//             // ignore storage errors
//         }
//         bottomRef.current?.scrollIntoView({ behavior: "smooth" });
//     }, [entries, loading]);

//     async function askQuestion(q: string) {
//         const trimmed = q.trim();
//         if (!trimmed || loading) return;

//         setQuestion("");
//         setLoading(true);

//         try {
//             const { data } = await api.post(`/api/matches/${MATCH_ID}/ask`, {
//                 question: trimmed,
//             });

//             const next: QaEntry = {
//                 id: `${Date.now()}`,
//                 question: trimmed,
//                 answer: data?.answer || "No answer returned.",
//                 timestamp: new Date().toISOString(),
//             };
//             setEntries((prev) => [...prev, next]);
//         } catch (err: any) {
//             const next: QaEntry = {
//                 id: `${Date.now()}-err`,
//                 question: trimmed,
//                 answer: err?.response?.data?.error || "Could not reach AI service.",
//                 timestamp: new Date().toISOString(),
//                 isError: true,
//             };
//             setEntries((prev) => [...prev, next]);
//         } finally {
//             setLoading(false);
//         }
//     }

//     function handleSubmit(e: FormEvent) {
//         e.preventDefault();
//         askQuestion(question);
//     }

//     function clearHistory() {
//         setEntries([]);
//         try {
//             sessionStorage.removeItem(STORAGE_KEY);
//         } catch {
//             // ignore storage errors
//         }
//     }

//     return (
//         <div className="mx-auto flex h-[calc(100dvh-5.5rem)] max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
//             {/* Green & Black Analyst Header */}
//             <header className="border-b border-emerald-900/70 bg-gradient-to-r from-black via-emerald-950 to-emerald-900 px-4 py-3.5 text-white sm:px-5">
//                 <div className="flex items-center justify-between gap-3">
//                     <div className="flex items-center gap-2.5 min-w-0">
//                         <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/40">
//                             AI
//                         </span>
//                         <div className="min-w-0">
//                             <h1 className="truncate text-sm font-bold sm:text-base">
//                                 Match Analyst Desk
//                             </h1>
//                             <p className="truncate text-[11px] text-emerald-200/75">
//                                 Grounded in last 25 balls · Gemini via LangChain
//                             </p>
//                         </div>
//                     </div>

//                     <div className="flex items-center gap-1.5 shrink-0">
//                         {entries.length > 0 && (
//                             <button
//                                 type="button"
//                                 onClick={clearHistory}
//                                 className="rounded-xl border border-emerald-400/25 bg-black/30 px-2.5 py-1.5 text-xs font-medium text-emerald-100 hover:bg-black/50"
//                             >
//                                 Clear
//                             </button>
//                         )}
//                         <Link
//                             href="/chat"
//                             className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-black hover:bg-emerald-400"
//                         >
//                             Fan Chat
//                         </Link>
//                     </div>
//                 </div>

//                 {/* Single-row Quick Query Strip */}
//                 <div className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:thin] [scrollbar-color:rgba(52,211,153,0.45)_transparent] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-emerald-400/45 [&::-webkit-scrollbar-track]:bg-transparent">
//                     {QUICK_QUERIES.map((q) => (
//                         <button
//                             key={q}
//                             type="button"
//                             disabled={loading}
//                             onClick={() => askQuestion(q)}
//                             className="shrink-0 rounded-full border border-emerald-400/25 bg-black/35 px-3 py-1 text-[11px] font-medium text-emerald-100 transition hover:border-emerald-400/60 hover:bg-emerald-500/20 disabled:opacity-50"
//                         >
//                             {q}
//                         </button>
//                     ))}
//                 </div>
//             </header>

//             {/* Q&A Log Cards */}
//             <div className="flex-1 space-y-3 overflow-y-auto bg-[#f6f8f7] px-4 py-4 sm:px-5 [scrollbar-width:thin] [scrollbar-color:rgba(15,23,42,0.2)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-400/40 [&::-webkit-scrollbar-track]:bg-transparent">
//                 {entries.length === 0 && !loading ? (
//                     <div className="flex h-full items-center justify-center">
//                         <div className="max-w-sm rounded-2xl border border-slate-200/80 bg-white px-5 py-4 text-center">
//                             <p className="text-sm font-semibold text-slate-800">
//                                 Ask a match-specific question
//                             </p>
//                             <p className="mt-1 text-xs text-slate-500">
//                                 Tap a chip above or type below. Old Q&amp;A cards stay here for
//                                 the session.
//                             </p>
//                         </div>
//                     </div>
//                 ) : (
//                     entries.map((entry) => (
//                         <article
//                             key={entry.id}
//                             className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
//                         >
//                             <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-2">
//                                 <p className="text-xs font-semibold text-slate-900">
//                                     Q: {entry.question}
//                                 </p>
//                                 <span className="shrink-0 text-[10px] text-slate-400 tabular-nums">
//                                     {formatTime(entry.timestamp)}
//                                 </span>
//                             </div>
//                             <div
//                                 className={`px-4 py-3 text-sm leading-relaxed ${entry.isError
//                                         ? "bg-rose-50/60 text-rose-700"
//                                         : "text-slate-800"
//                                     }`}
//                             >
//                                 <p className="tabular-nums">{entry.answer}</p>
//                             </div>
//                         </article>
//                     ))
//                 )}

//                 {loading && (
//                     <div className="rounded-2xl border border-emerald-200/70 bg-white px-4 py-3">
//                         <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
//                             <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
//                             Reading latest deliveries...
//                         </div>
//                     </div>
//                 )}
//                 <div ref={bottomRef} />
//             </div>

//             {/* Command Input */}
//             <form
//                 onSubmit={handleSubmit}
//                 className="flex items-center gap-2 border-t border-slate-200/80 bg-white p-3 sm:px-4"
//             >
//                 <input
//                     value={question}
//                     onChange={(e) => setQuestion(e.target.value)}
//                     placeholder="Ask about recent overs, boundaries, or wickets..."
//                     className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
//                 />
//                 <button
//                     type="submit"
//                     disabled={loading || !question.trim()}
//                     className="rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
//                 >
//                     {loading ? "..." : "Run"}
//                 </button>
//             </form>
//         </div>
//     );
// }