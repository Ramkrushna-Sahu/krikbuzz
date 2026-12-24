export default function AboutPage() {
    return (
        <div className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div>
                <h1 className="text-2xl font-bold text-slate-900">About Krikbuzz Live</h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Built as a real-time cricket match centre for hackathons: a single Next.js + custom Node
                    WebSocket server with sequence-based reconnect replay, server-enforced fan/admin roles,
                    over predictions, rate-limited AI-moderated chat, and grounded Q&amp;A.
                </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200/70">
                    <h2 className="text-sm font-bold text-slate-900">Realtime &amp; Storage</h2>
                    <p className="mt-1 text-xs text-slate-600">
                        Node.js ws hub, always-live demo ball simulator, Supabase PostgreSQL, Prisma ORM.
                    </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200/70">
                    <h2 className="text-sm font-bold text-slate-900">AI Guardrails</h2>
                    <p className="mt-1 text-xs text-slate-600">
                        LangChain.js + Gemini for chat moderation (HTTP 422) and database-grounded match answers.
                    </p>
                </div>
            </div>
        </div>
    );
}