"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

type ChatTurn = {
    id: string;
    role: "user" | "assistant";
    text: string;
    timestamp: string;
    isError?: boolean;
};

const MATCH_ID = "demo";
const STORAGE_KEY = `krikbuzz_ask_history_${MATCH_ID}`;

const SUGGESTIONS = [
    "What happened in the last over?",
    "Who hit the most recent boundary?",
    "Any wickets in the last 25 balls?",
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
    const [messages, setMessages] = useState<ChatTurn[]>([]);
    const [loading, setLoading] = useState(false);
    const bottomRef = useRef<HTMLDivElement | null>(null);

    // Restore previous Q&A turns from sessionStorage so refresh keeps history
    useEffect(() => {
        try {
            const saved = sessionStorage.getItem(STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) setMessages(parsed);
            }
        } catch {
            // Ignore storage errors
        }
    }, []);

    useEffect(() => {
        try {
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)));
        } catch {
            // Ignore storage errors
        }
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, loading]);

    async function askQuestion(q: string) {
        const trimmed = q.trim();
        if (!trimmed || loading) return;

        const userTurn: ChatTurn = {
            id: `${Date.now()}-u`,
            role: "user",
            text: trimmed,
            timestamp: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, userTurn]);
        setQuestion("");
        setLoading(true);

        try {
            const { data } = await api.post(`/api/matches/${MATCH_ID}/ask`, {
                question: trimmed,
            });

            const botTurn: ChatTurn = {
                id: `${Date.now()}-a`,
                role: "assistant",
                text: data?.answer || "No answer returned.",
                timestamp: new Date().toISOString(),
            };
            setMessages((prev) => [...prev, botTurn]);
        } catch (err: any) {
            const errTurn: ChatTurn = {
                id: `${Date.now()}-e`,
                role: "assistant",
                text: err?.response?.data?.error || "Could not reach AI service.",
                timestamp: new Date().toISOString(),
                isError: true,
            };
            setMessages((prev) => [...prev, errTurn]);
        } finally {
            setLoading(false);
        }
    }

    function handleSubmit(e: FormEvent) {
        e.preventDefault();
        askQuestion(question);
    }

    function clearHistory() {
        setMessages([]);
        try {
            sessionStorage.removeItem(STORAGE_KEY);
        } catch {
            // Ignore storage errors
        }
    }

    return (
        <section className="mx-auto flex h-[calc(100dvh-7rem)] max-w-2xl flex-col rounded-3xl border border-slate-200/90 bg-white shadow-sm">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div>
                    <h1 className="text-xl font-bold text-slate-900">Ask the Match</h1>
                    <p className="text-xs text-slate-500">
                        Powered by Gemini · Answers strictly from live match data
                    </p>
                </div>
                {messages.length > 0 && (
                    <button
                        type="button"
                        onClick={clearHistory}
                        className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                    >
                        Clear chat
                    </button>
                )}
            </div>

            {/* Suggestions */}
            <div className="flex flex-wrap gap-2 border-b border-slate-100 bg-slate-50/60 px-5 py-3">
                {SUGGESTIONS.map((s) => (
                    <button
                        key={s}
                        type="button"
                        disabled={loading}
                        onClick={() => askQuestion(s)}
                        className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-500 hover:text-emerald-700 disabled:opacity-60"
                    >
                        {s}
                    </button>
                ))}
            </div>

            {/* Thread */}
            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
                {messages.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-center">
                        <p className="max-w-sm text-sm text-slate-400">
                            Start a conversation or tap a prompt above to check recent overs,
                            boundaries, or wickets.
                        </p>
                    </div>
                ) : (
                    messages.map((msg) => {
                        const isUser = msg.role === "user";
                        return (
                            <div
                                key={msg.id}
                                className={`flex flex-col ${isUser ? "items-end" : "items-start"
                                    }`}
                            >
                                <div
                                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${isUser
                                            ? "bg-emerald-600 text-white"
                                            : msg.isError
                                                ? "border border-rose-200 bg-rose-50 text-rose-700"
                                                : "border border-emerald-100 bg-emerald-50/70 text-slate-800"
                                        }`}
                                >
                                    {!isUser && !msg.isError && (
                                        <p className="mb-0.5 text-[11px] font-semibold text-emerald-700">
                                            Match Analyst
                                        </p>
                                    )}
                                    <p className="tabular-nums">{msg.text}</p>
                                </div>
                                <span className="mt-1 px-1 text-[10px] text-slate-400 tabular-nums">
                                    {formatTime(msg.timestamp)}
                                </span>
                            </div>
                        );
                    })
                )}

                {loading && (
                    <div className="flex items-start">
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-500">
                            Analyzing match data...
                        </div>
                    </div>
                )}
                <div ref={bottomRef} />
            </div>

            {/* Composer */}
            <form
                onSubmit={handleSubmit}
                className="flex gap-2.5 border-t border-slate-100 p-4"
            >
                <input
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Ask about recent overs, wickets, or players..."
                    className="flex-1 rounded-2xl border border-slate-200 px-4 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                />
                <button
                    type="submit"
                    disabled={loading || !question.trim()}
                    className="rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                    {loading ? "..." : "Ask"}
                </button>
            </form>
        </section>
    );
}



// "use client";

// import { FormEvent, useState } from "react";
// import { api } from "@/lib/api";

// const SUGGESTIONS = [
//     "What happened in the last over?",
//     "Who hit the most recent boundary?",
//     "Any wickets in the last 25 balls?",
// ];

// export default function AskPage() {
//     const [question, setQuestion] = useState("");
//     const [answer, setAnswer] = useState<string | null>(null);
//     const [loading, setLoading] = useState(false);
//     const [error, setError] = useState<string | null>(null);

//     async function askQuestion(q: string) {
//         const trimmed = q.trim();
//         if (!trimmed || loading) return;

//         setLoading(true);
//         setError(null);
//         setAnswer(null);

//         try {
//             const { data } = await api.post("/api/matches/demo/ask", {
//                 question: trimmed,
//             });
//             setAnswer(data?.answer || "No answer returned.");
//         } catch (err: any) {
//             setError(err?.response?.data?.error || "Could not reach AI service.");
//         } finally {
//             setLoading(false);
//         }
//     }

//     function handleSubmit(e: FormEvent) {
//         e.preventDefault();
//         askQuestion(question);
//     }

//     return (
//         <section className="mx-auto max-w-xl rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
//             <div className="border-b border-slate-100 pb-3">
//                 <h1 className="text-xl font-bold text-slate-900">Ask the Match</h1>
//                 <p className="text-xs text-slate-500">
//                     Powered by Gemini · Answers strictly from live match data
//                 </p>
//             </div>

//             <div className="mt-4 flex flex-wrap gap-2">
//                 {SUGGESTIONS.map((s) => (
//                     <button
//                         key={s}
//                         type="button"
//                         onClick={() => {
//                             setQuestion(s);
//                             askQuestion(s);
//                         }}
//                         className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-500 hover:text-emerald-700"
//                     >
//                         {s}
//                     </button>
//                 ))}
//             </div>

//             <form onSubmit={handleSubmit} className="mt-4 flex gap-2.5">
//                 <input
//                     value={question}
//                     onChange={(e) => setQuestion(e.target.value)}
//                     placeholder="Ask about recent overs, wickets, or players..."
//                     className="flex-1 rounded-2xl border border-slate-200 px-4 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
//                 />
//                 <button
//                     type="submit"
//                     disabled={loading}
//                     className="rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
//                 >
//                     {loading ? "..." : "Ask"}
//                 </button>
//             </form>

//             {error && (
//                 <p className="mt-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
//                     {error}
//                 </p>
//             )}

//             {answer && (
//                 <div className="mt-4 rounded-2xl border border-emerald-100 bg-emerald-50/60 px-4 py-3">
//                     <p className="text-xs font-semibold text-emerald-700">Match Analyst</p>
//                     <p className="mt-1 text-sm leading-relaxed text-slate-800">{answer}</p>
//                 </div>
//             )}
//         </section>
//     );
// }