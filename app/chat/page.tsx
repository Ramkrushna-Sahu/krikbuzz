"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

type ChatMsg = {
    id: string;
    author: string;
    text: string;
    cycle: number;
    createdAt: string;
};

let inflightChatLoad: Promise<{ cycle: number; messages: ChatMsg[] }> | null = null;

export default function ChatPage() {
    const { user } = useAuth();
    const [messages, setMessages] = useState<ChatMsg[]>([]);
    const [cycle, setCycle] = useState(1);
    const [text, setText] = useState("");
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);

    const cycleRef = useRef(1);
    const wsRef = useRef<WebSocket | null>(null);

    useEffect(() => {
        let active = true;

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
            const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
            const ws = new WebSocket(`${protocol}//${window.location.host}/ws?matchId=demo`);
            wsRef.current = ws;

            ws.onmessage = (event) => {
                try {
                    const msg = JSON.parse(event.data);
                    if (msg.type === "reset") {
                        const nextCycle = Number(msg.cycle ?? cycleRef.current + 1);
                        cycleRef.current = nextCycle;
                        setCycle(nextCycle);
                        setMessages([]);
                        return;
                    }
                    if (msg.type === "chat" && msg.message) {
                        const incoming: ChatMsg = msg.message;
                        if (incoming.cycle !== cycleRef.current) return;
                        setMessages((prev) =>
                            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
                        );
                    }
                } catch {
                    // ignore malformed frame
                }
            };
        }

        load();
        connectWs();

        return () => {
            active = false;
            wsRef.current?.close();
        };
    }, []);

    async function handleSend(e: FormEvent) {
        e.preventDefault();
        const trimmed = text.trim();
        if (!trimmed || sending) return;

        setSending(true);
        try {
            const { data } = await api.post("/api/matches/demo/chat", {
                author: user?.name || "Fan",
                text: trimmed,
            });
            setText("");
            if (data?.message) {
                setMessages((prev) =>
                    prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
                );
            }
        } finally {
            setSending(false);
        }
    }

    return (
        <section className="mx-auto max-w-xl rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                    <h1 className="text-xl font-bold text-slate-900">Fan Chat</h1>
                    <p className="text-xs text-slate-500">
                        Match #{cycle} · Limit: 5 messages / 10s · AI moderated
                    </p>
                </div>
            </div>

            <div className="mt-4 space-y-3">
                {loading ? (
                    <div className="h-36 animate-pulse rounded-2xl bg-slate-100" />
                ) : messages.length === 0 ? (
                    <p className="rounded-2xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-400">
                        New match started — say something about this over.
                    </p>
                ) : (
                    messages.map((m) => (
                        <div
                            key={m.id}
                            className="rounded-2xl border border-slate-200/70 bg-[#f5f8f7] px-4 py-3"
                        >
                            <p className="text-xs font-semibold text-emerald-700">{m.author}</p>
                            <p className="mt-0.5 text-sm text-slate-800">{m.text}</p>
                        </div>
                    ))
                )}
            </div>

            <form onSubmit={handleSend} className="mt-4 flex gap-2.5">
                <input
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Say something about this match..."
                    className="flex-1 rounded-2xl border border-slate-200 px-4 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                />
                <button
                    type="submit"
                    disabled={sending}
                    className="rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                    Send
                </button>
            </form>
        </section>
    );
}