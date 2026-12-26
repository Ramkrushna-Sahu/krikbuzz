"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { getWsBaseUrl } from "@/lib/ws";
import { RequireAuth } from "@/components/RequireAuth";

type ChatMsg = {
    id: string;
    author: string;
    text: string;
    cycle: number;
    createdAt: string;
};

let inflightChatLoad: Promise<{ cycle: number; messages: ChatMsg[] }> | null = null;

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

export default function ChatPage() {
    const { user } = useAuth();
    const [messages, setMessages] = useState<ChatMsg[]>([]);
    const [cycle, setCycle] = useState(1);
    const [text, setText] = useState("");
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [chatError, setChatError] = useState<string | null>(null);

    const cycleRef = useRef(1);
    const wsRef = useRef<WebSocket | null>(null);
    const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const bottomRef = useRef<HTMLDivElement | null>(null);

    function clearChatError() {
        if (errorTimerRef.current) {
            clearTimeout(errorTimerRef.current);
            errorTimerRef.current = null;
        }
        setChatError(null);
    }

    function showChatError(msg: string) {
        if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
        setChatError(msg);
        errorTimerRef.current = setTimeout(() => {
            setChatError(null);
            errorTimerRef.current = null;
        }, 5000);
    }

    useEffect(() => {
        let active = true;
        let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

        async function load() {
            try {
                if (!inflightChatLoad) {
                    inflightChatLoad = api
                        .get("/api/matches/demo/chat?limit=50")
                        .then((res) => ({
                            cycle: Number(res.data?.cycle ?? 1),
                            messages: (res.data?.messages || []) as ChatMsg[],
                        }))
                        .finally(() => {
                            inflightChatLoad = null;
                        });
                }

                const data = await inflightChatLoad;
                if (!active) return;
                setCycle(data.cycle);
                cycleRef.current = data.cycle;
                setMessages(data.messages);
            } finally {
                if (active) setLoading(false);
            }
        }

        function connectWs() {
            if (!active) return;
            const wsBase = getWsBaseUrl();
            const ws = new WebSocket(`${wsBase}/ws?matchId=demo`);
            wsRef.current = ws;

            ws.onmessage = (event) => {
                try {
                    const msg = JSON.parse(event.data);
                    if (msg.type === "reset") {
                        const nextCycle = Number(msg.cycle ?? cycleRef.current + 1);
                        cycleRef.current = nextCycle;
                        setCycle(nextCycle);
                        setMessages([]);
                        clearChatError();
                        return;
                    }
                    if (msg.type === "chat" && msg.message) {
                        const incoming: ChatMsg = msg.message;
                        const incomingCycle = Number(incoming.cycle ?? cycleRef.current);
                        if (incomingCycle !== cycleRef.current) return;
                        clearChatError();
                        setMessages((prev) => {
                            if (prev.some((m) => m.id === incoming.id)) return prev;
                            const withoutOptimistic = prev.filter(
                                (m) =>
                                    !(
                                        m.id.startsWith("temp-") &&
                                        m.author === incoming.author &&
                                        m.text === incoming.text
                                    )
                            );
                            return [...withoutOptimistic, { ...incoming, cycle: incomingCycle }];
                        });
                    }
                } catch {
                    // ignore malformed frame
                }
            };
            ws.onclose = () => {
                if (!active) return;
                reconnectTimer = setTimeout(connectWs, 2000);
            };
        }

        load();
        connectWs();

        return () => {
            active = false;
            if (reconnectTimer) clearTimeout(reconnectTimer);
            wsRef.current?.close();
        };
    }, []);

    useEffect(() => {
        return () => {
            if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
        };
    }, []);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages.length]);

    async function handleSend(e: FormEvent) {
        e.preventDefault();
        const trimmed = text.trim();
        if (!trimmed || sending) return;

        const author = user?.name || "Fan";
        const tempId = `temp-${Date.now()}`;
        const optimisticMsg: ChatMsg = {
            id: tempId,
            author,
            text: trimmed,
            cycle: cycleRef.current,
            createdAt: new Date().toISOString(),
        };

        setSending(true);
        clearChatError();
        setText("");
        setMessages((prev) => [...prev, optimisticMsg]);

        try {
            const { data } = await api.post("/api/matches/demo/chat", {
                author,
                text: trimmed,
            });

            const saved: ChatMsg | undefined =
                data?.message ?? data?.data?.message ?? (data?.id ? data : undefined);

            if (saved) {
                setMessages((prev) => {
                    const withoutTemp = prev.filter((m) => m.id !== tempId);
                    return withoutTemp.some((m) => m.id === saved.id)
                        ? withoutTemp
                        : [...withoutTemp, saved];
                });
            }
        } catch (err: any) {
            setMessages((prev) => prev.filter((m) => m.id !== tempId));
            setText(trimmed);
            const status = err?.response?.status;
            const serverMsg = err?.response?.data?.error;
            const msg =
                serverMsg ||
                (status === 429
                    ? "Too many messages (5 / 10s). Wait a moment."
                    : "Could not send message. Try rephrasing.");
            showChatError(msg);
        } finally {
            setSending(false);
        }
    }

    const currentAuthor = user?.name || "Fan";

    return (
        <RequireAuth>
            <div className="mx-auto flex h-[calc(100dvh-7.5rem)] min-h-[400px] w-full max-w-3xl min-w-0 flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-[#f6f8f7] shadow-sm sm:h-[calc(100dvh-6rem)]">
                {/* Slim App Header */}
                <header className="flex min-w-0 items-center justify-between gap-2 border-b border-emerald-900/70 bg-gradient-to-r from-black via-emerald-950 to-emerald-900 px-3.5 py-3 text-white sm:px-5 sm:py-3.5">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/40 sm:h-9 sm:w-9 sm:rounded-2xl">
                            #{cycle}
                        </span>
                        <div className="min-w-0 flex-1">
                            <div className="flex min-w-0 items-center gap-1.5">
                                <h1 className="truncate text-sm font-bold text-white sm:text-base">
                                    Stadium Fan Chat
                                </h1>
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200 ring-1 ring-emerald-400/35 sm:text-[11px]">
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                    AI Guard
                                </span>
                            </div>
                            <p className="truncate text-[11px] text-emerald-200/75">
                                5 msgs / 10s · Auto-clears on new match cycle
                            </p>
                        </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                        <Link
                            href="/ask"
                            className="shrink-0 rounded-xl bg-emerald-500 px-2.5 py-1.5 text-xs font-semibold text-black transition hover:bg-emerald-400 sm:px-3"
                        >
                            Ask AI
                        </Link>
                        <Link
                            href="/"
                            className="shrink-0 rounded-xl border border-emerald-400/25 bg-black/30 px-2.5 py-1.5 text-xs font-medium text-emerald-100 transition hover:bg-black/50"
                        >
                            Live
                        </Link>
                    </div>
                </header>

                {/* Message Feed */}
                <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overflow-x-hidden px-3.5 py-4 sm:px-5">
                    {loading ? (
                        <div className="space-y-2.5">
                            <div className="h-14 w-2/3 animate-pulse rounded-2xl bg-white" />
                            <div className="ml-auto h-14 w-1/2 animate-pulse rounded-2xl bg-emerald-100/70" />
                            <div className="h-14 w-3/4 animate-pulse rounded-2xl bg-white" />
                        </div>
                    ) : messages.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center text-center">
                            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-4">
                                <p className="text-sm font-semibold text-slate-700">
                                    Match #{cycle} room is fresh
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                    Drop a reaction for the current over.
                                </p>
                            </div>
                        </div>
                    ) : (
                        messages.map((m, idx) => {
                            const isMine = m.author === currentAuthor;
                            const prevSame = idx > 0 && messages[idx - 1].author === m.author;

                            return (
                                <div
                                    key={m.id}
                                    className={`flex min-w-0 flex-col ${isMine ? "items-end" : "items-start"}`}
                                >
                                    {!prevSame && (
                                        <span className="mb-1 max-w-full truncate px-1.5 text-[11px] font-semibold text-slate-500">
                                            {isMine ? "You" : m.author}
                                        </span>
                                    )}
                                    <div
                                        className={`min-w-0 max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-snug shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${isMine
                                            ? "rounded-tr-md bg-slate-900 text-white"
                                            : "rounded-tl-md border border-slate-200/80 bg-white text-slate-800"
                                            }`}
                                    >
                                        <p className="break-words [overflow-wrap:anywhere]">{m.text}</p>
                                        <p className="mt-1 text-right text-[10px] tabular-nums text-slate-400">
                                            {formatTime(m.createdAt)}
                                        </p>
                                    </div>
                                </div>
                            );
                        })
                    )}
                    <div ref={bottomRef} />
                </div>

                {/* Floating Error Toast Bar */}
                {chatError && (
                    <div className="mx-3.5 mb-2 flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 sm:mx-5">
                        <span className="min-w-0 flex-1 break-words">{chatError}</span>
                        <button
                            type="button"
                            onClick={clearChatError}
                            className="shrink-0 rounded-lg bg-rose-100 px-2 py-0.5 font-semibold text-rose-800 hover:bg-rose-200"
                        >
                            Dismiss
                        </button>
                    </div>
                )}

                {/* Docked Composer */}
                <form
                    onSubmit={handleSend}
                    className="flex w-full min-w-0 items-center gap-2 border-t border-slate-200/80 bg-white p-2.5 sm:px-4 sm:py-3"
                >
                    <input
                        value={text}
                        onChange={(e) => {
                            setText(e.target.value);
                            if (chatError) clearChatError();
                        }}
                        placeholder="Type a message..."
                        className="min-w-0 flex-1 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none sm:px-4 sm:text-sm"
                    />
                    <button
                        type="submit"
                        disabled={sending || !text.trim()}
                        className="shrink-0 rounded-full bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50 sm:px-5"
                    >
                        {sending ? "..." : "Send"}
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
// import { useAuth } from "@/contexts/AuthContext";
// import { getWsBaseUrl } from "@/lib/ws";

// type ChatMsg = {
//     id: string;
//     author: string;
//     text: string;
//     cycle: number;
//     createdAt: string;
// };

// let inflightChatLoad: Promise<{ cycle: number; messages: ChatMsg[] }> | null = null;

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

// export default function ChatPage() {
//     const { user } = useAuth();
//     const [messages, setMessages] = useState<ChatMsg[]>([]);
//     const [cycle, setCycle] = useState(1);
//     const [text, setText] = useState("");
//     const [loading, setLoading] = useState(true);
//     const [sending, setSending] = useState(false);
//     const [chatError, setChatError] = useState<string | null>(null);

//     const cycleRef = useRef(1);
//     const wsRef = useRef<WebSocket | null>(null);
//     const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
//     const bottomRef = useRef<HTMLDivElement | null>(null);

//     function clearChatError() {
//         if (errorTimerRef.current) {
//             clearTimeout(errorTimerRef.current);
//             errorTimerRef.current = null;
//         }
//         setChatError(null);
//     }

//     function showChatError(msg: string) {
//         if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
//         setChatError(msg);
//         errorTimerRef.current = setTimeout(() => {
//             setChatError(null);
//             errorTimerRef.current = null;
//         }, 5000);
//     }

//     useEffect(() => {
//         let active = true;
//         let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

//         async function load() {
//             try {
//                 if (!inflightChatLoad) {
//                     inflightChatLoad = api
//                         .get("/api/matches/demo/chat?limit=50")
//                         .then((res) => ({
//                             cycle: Number(res.data?.cycle ?? 1),
//                             messages: (res.data?.messages || []) as ChatMsg[],
//                         }))
//                         .finally(() => {
//                             inflightChatLoad = null;
//                         });
//                 }

//                 const data = await inflightChatLoad;
//                 if (!active) return;
//                 setCycle(data.cycle);
//                 cycleRef.current = data.cycle;
//                 setMessages(data.messages);
//             } finally {
//                 if (active) setLoading(false);
//             }
//         }

//         function connectWs() {
//             if (!active) return;
//             // const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
//             const wsBase = getWsBaseUrl();
//             const ws = new WebSocket(`${wsBase}/ws?matchId=demo`);
//             wsRef.current = ws;

//             ws.onmessage = (event) => {
//                 try {
//                     const msg = JSON.parse(event.data);
//                     if (msg.type === "reset") {
//                         const nextCycle = Number(msg.cycle ?? cycleRef.current + 1);
//                         cycleRef.current = nextCycle;
//                         setCycle(nextCycle);
//                         setMessages([]);
//                         clearChatError();
//                         return;
//                     }
//                     if (msg.type === "chat" && msg.message) {
//                         const incoming: ChatMsg = msg.message;
//                         if (incoming.cycle !== cycleRef.current) return;
//                         clearChatError();
//                         setMessages((prev) =>
//                             prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
//                         );
//                     }
//                 } catch {
//                     // ignore malformed frame
//                 }
//             };

//             ws.onclose = () => {
//                 if (!active) return;
//                 reconnectTimer = setTimeout(connectWs, 2000);
//             };
//         }

//         load();
//         connectWs();

//         return () => {
//             active = false;
//             if (reconnectTimer) clearTimeout(reconnectTimer);
//             wsRef.current?.close();
//         };
//     }, []);

//     useEffect(() => {
//         return () => {
//             if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
//         };
//     }, []);

//     useEffect(() => {
//         bottomRef.current?.scrollIntoView({ behavior: "smooth" });
//     }, [messages.length]);

//     async function handleSend(e: FormEvent) {
//         e.preventDefault();
//         const trimmed = text.trim();
//         if (!trimmed || sending) return;

//         setSending(true);
//         clearChatError();
//         try {
//             const { data } = await api.post("/api/matches/demo/chat", {
//                 author: user?.name || "Fan",
//                 text: trimmed,
//             });
//             setText("");
//             if (data?.message) {
//                 setMessages((prev) =>
//                     prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
//                 );
//             }
//         } catch (err: any) {
//             const status = err?.response?.status;
//             const serverMsg = err?.response?.data?.error;
//             const msg =
//                 serverMsg ||
//                 (status === 429
//                     ? "Too many messages (5 / 10s). Wait a moment."
//                     : "Could not send message. Try rephrasing.");
//             showChatError(msg);
//         } finally {
//             setSending(false);
//         }
//     }

//     const currentAuthor = user?.name || "Fan";

//     return (
//         <div className="mx-auto flex h-[calc(100dvh-5.5rem)] max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-[#f6f8f7] shadow-sm">
//             {/* Slim App Header */}
//             <header className="flex items-center justify-between border-b border-emerald-900/70 bg-gradient-to-r from-black via-emerald-950 to-emerald-900 px-4 py-3.5 text-white sm:px-5">
//                 <div className="flex min-w-0 items-center gap-3">
//                     <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/20 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/40">
//                         #{cycle}
//                     </span>
//                     <div className="min-w-0">
//                         <div className="flex items-center gap-2">
//                             <h1 className="truncate text-sm font-bold text-white sm:text-base">
//                                 Stadium Fan Chat
//                             </h1>
//                             <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-200 ring-1 ring-emerald-400/35">
//                                 <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
//                                 AI Guard
//                             </span>
//                         </div>
//                         <p className="truncate text-[11px] text-emerald-200/75">
//                             5 msgs / 10s · Auto-clears on new match cycle
//                         </p>
//                     </div>
//                 </div>

//                 <div className="flex shrink-0 items-center gap-1.5">
//                     <Link
//                         href="/ask"
//                         className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-black transition hover:bg-emerald-400"
//                     >
//                         Ask AI
//                     </Link>
//                     <Link
//                         href="/"
//                         className="rounded-xl border border-emerald-400/25 bg-black/30 px-2.5 py-1.5 text-xs font-medium text-emerald-100 transition hover:bg-black/50"
//                     >
//                         Live
//                     </Link>
//                 </div>
//             </header>

//             {/* Message Feed */}
//             <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-4 sm:px-5">
//                 {loading ? (
//                     <div className="space-y-2.5">
//                         <div className="h-14 w-2/3 animate-pulse rounded-2xl bg-white" />
//                         <div className="ml-auto h-14 w-1/2 animate-pulse rounded-2xl bg-emerald-100/70" />
//                         <div className="h-14 w-3/4 animate-pulse rounded-2xl bg-white" />
//                     </div>
//                 ) : messages.length === 0 ? (
//                     <div className="flex h-full flex-col items-center justify-center text-center">
//                         <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-5">
//                             <p className="text-sm font-semibold text-slate-700">
//                                 Match #{cycle} room is fresh
//                             </p>
//                             <p className="mt-1 text-xs text-slate-500">
//                                 Drop a reaction for the current over.
//                             </p>
//                         </div>
//                     </div>
//                 ) : (
//                     messages.map((m, idx) => {
//                         const isMine = m.author === currentAuthor;
//                         const prevSame = idx > 0 && messages[idx - 1].author === m.author;

//                         return (
//                             <div
//                                 key={m.id}
//                                 className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
//                             >
//                                 {!prevSame && (
//                                     <span className="mb-1 px-1.5 text-[11px] font-semibold text-slate-500">
//                                         {isMine ? "You" : m.author}
//                                     </span>
//                                 )}
//                                 <div
//                                     className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm leading-snug shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${isMine
//                                         ? "rounded-tr-md bg-slate-900 text-white"
//                                         : "rounded-tl-md border border-slate-200/80 bg-white text-slate-800"
//                                         }`}
//                                 >
//                                     <p className="break-words">{m.text}</p>
//                                     <p
//                                         className={`mt-1 text-right text-[10px] tabular-nums ${isMine ? "text-slate-400" : "text-slate-400"
//                                             }`}
//                                     >
//                                         {formatTime(m.createdAt)}
//                                     </p>
//                                 </div>
//                             </div>
//                         );
//                     })
//                 )}
//                 <div ref={bottomRef} />
//             </div>

//             {/* Floating Error Toast Bar */}
//             {chatError && (
//                 <div className="mx-4 mb-2 flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 sm:mx-5">
//                     <span>{chatError}</span>
//                     <button
//                         type="button"
//                         onClick={clearChatError}
//                         className="shrink-0 rounded-lg bg-rose-100 px-2 py-0.5 font-semibold text-rose-800 hover:bg-rose-200"
//                     >
//                         Dismiss
//                     </button>
//                 </div>
//             )}

//             {/* Docked Composer */}
//             <form
//                 onSubmit={handleSend}
//                 className="flex items-center gap-2 border-t border-slate-200/80 bg-white p-3 sm:px-4"
//             >
//                 <input
//                     value={text}
//                     onChange={(e) => {
//                         setText(e.target.value);
//                         if (chatError) clearChatError();
//                     }}
//                     placeholder="Type a message for the stands..."
//                     className="flex-1 rounded-full border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
//                 />
//                 <button
//                     type="submit"
//                     disabled={sending || !text.trim()}
//                     className="rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
//                 >
//                     {sending ? "..." : "Send"}
//                 </button>
//             </form>
//         </div>
//     );
// }