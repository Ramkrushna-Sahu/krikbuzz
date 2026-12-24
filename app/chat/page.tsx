"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import axios from "axios";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

type ChatMsg = { id: string; userName: string; text: string; createdAt: string };

export default function ChatPage() {
    const { isAuthenticated, hydrated } = useAuth();
    const [messages, setMessages] = useState<ChatMsg[]>([]);
    const [text, setText] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [sending, setSending] = useState(false);

    const loadMessages = useCallback(async () => {
        try {
            const { data } = await api.get("/api/matches/demo/chat");
            setMessages(data.messages || []);
        } catch {
            // ignore transient load error
        }
    }, []);

    useEffect(() => {
        loadMessages();
    }, [loadMessages]);

    async function onSend(e: FormEvent) {
        e.preventDefault();
        if (!text.trim()) return;
        setError(null);
        setSending(true);
        try {
            await api.post("/api/matches/demo/chat", { text: text.trim() });
            setText("");
            loadMessages();
        } catch (err: unknown) {
            if (axios.isAxiosError(err)) {
                const status = err.response?.status;
                const msg = err.response?.data?.error || "Failed to send message";
                setError(status === 422 ? `Moderated (422): ${msg}` : msg);
            } else {
                setError("Failed to send message");
            }
        } finally {
            setSending(false);
        }
    }

    if (hydrated && !isAuthenticated) {
        return (
            <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                <h1 className="text-xl font-bold text-slate-900">Sign In to Chat</h1>
                <p className="mt-2 text-sm text-slate-500">
                    Fan chat is AI-moderated and rate-limited (5 messages per 10 seconds).
                </p>
                <Link
                    href="/login?next=/chat"
                    className="mt-5 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                    Sign In
                </Link>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                    <h1 className="text-xl font-bold text-slate-900">Fan Chat</h1>
                    <p className="text-xs text-slate-500">Limit: 5 messages / 10s · AI moderated</p>
                </div>
            </div>

            {error && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                    {error}
                </div>
            )}

            <div className="mt-4 max-h-96 space-y-3 overflow-y-auto pr-1">
                {messages.map((m) => (
                    <div key={m.id} className="rounded-xl bg-slate-50 px-4 py-2.5 ring-1 ring-slate-200/70">
                        <p className="text-xs font-semibold text-emerald-700">{m.userName}</p>
                        <p className="mt-0.5 text-sm text-slate-800">{m.text}</p>
                    </div>
                ))}
                {messages.length === 0 && (
                    <p className="py-8 text-center text-sm text-slate-500">
                        No messages yet. Start the discussion.
                    </p>
                )}
            </div>

            <form onSubmit={onSend} className="mt-4 flex gap-2.5">
                <input
                    type="text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Say something about this over..."
                    className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                />
                <button
                    disabled={sending}
                    className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                    {sending ? "Sending..." : "Send"}
                </button>
            </form>
        </div>
    );
}