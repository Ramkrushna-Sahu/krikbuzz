import Link from "next/link";

const HIGHLIGHTS = [
    {
        title: "3-Second Ball Simulator",
        desc: "Drives the always-live demo match (id: demo), loops innings cleanly, and isolates chat & history across match cycles.",
        tag: "Realtime Engine",
    },
    {
        title: "WebSocket Fan-Out",
        desc: "Broadcasts every ball and chat event over /ws with bounded replay so reconnecting fans never miss the action.",
        tag: "Low Latency",
    },
    {
        title: "Over Predictions & Leaderboard",
        desc: "Pick 0-5, 6-10, or 11+ runs before an over starts, lock automatically on first ball, and score on over completion.",
        tag: "Gamified",
    },
    {
        title: "Grounded AI Analyst",
        desc: "Uses Gemini via LangChain to moderate fan chat and answer 'Ask the Match' strictly from live database context.",
        tag: "AI Safety & Q&A",
    },
];

const STACK = [
    "Next.js (App Router)",
    "TypeScript & Tailwind",
    "Custom Node + ws Hub",
    "Prisma & PostgreSQL",
    "LangChain + Gemini",
];

const SCORE_RULES = [
    { outcome: "Exact bucket match", points: "+10 pts" },
    { outcome: "Adjacent bucket (1 step away)", points: "+3 pts" },
    { outcome: "Missed by 2 buckets", points: "0 pts" },
];

export default function AboutPage() {
    return (
        <div className="mx-auto max-w-4xl space-y-6 pb-10">
            {/* Hero */}
            <section className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 p-7 text-white shadow-sm sm:p-9">
                <div className="relative z-10 max-w-2xl">
                    <span className="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-300/30">
                        <span className="h-2 w-2 rounded-full bg-emerald-400" />
                        Live Demo Architecture
                    </span>
                    <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
                        About Krikbuzz Live
                    </h1>
                    <p className="mt-3 text-sm leading-relaxed text-emerald-50/90 sm:text-base">
                        A mobile-first live cricket companion built for instant ball-by-ball
                        updates, cycle-isolated fan chat, over-level predictions, and
                        context-grounded AI match Q&amp;A.
                    </p>

                    <div className="mt-6 flex flex-wrap gap-3">
                        <Link
                            href="/"
                            className="rounded-2xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
                        >
                            Watch Live Match
                        </Link>
                        <Link
                            href="/ask"
                            className="rounded-2xl border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
                        >
                            Ask the Match
                        </Link>
                    </div>
                </div>
            </section>

            {/* Feature Grid */}
            <section className="grid gap-4 sm:grid-cols-2">
                {HIGHLIGHTS.map((item) => (
                    <div
                        key={item.title}
                        className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm transition hover:border-emerald-300"
                    >
                        <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                            {item.tag}
                        </span>
                        <h2 className="mt-3 text-base font-bold text-slate-900">
                            {item.title}
                        </h2>
                        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                            {item.desc}
                        </p>
                    </div>
                ))}
            </section>

            {/* Scoring & Cycle Isolation */}
            <section className="grid gap-4 md:grid-cols-2">
                <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
                    <h2 className="text-lg font-bold text-slate-900">Prediction Scoring</h2>
                    <p className="mt-1 text-xs text-slate-500">
                        Evaluated automatically once the 6th ball of an over lands.
                    </p>
                    <div className="mt-4 divide-y divide-slate-100">
                        {SCORE_RULES.map((row) => (
                            <div
                                key={row.outcome}
                                className="flex items-center justify-between py-3 text-sm"
                            >
                                <span className="text-slate-700">{row.outcome}</span>
                                <span className="rounded-xl bg-slate-100 px-3 py-1 font-semibold text-slate-900 tabular-nums">
                                    {row.points}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
                    <h2 className="text-lg font-bold text-slate-900">
                        How Match Cycles Work
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        When the demo match completes 20 overs of the second innings,{" "}
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-800">
                            currentCycle
                        </code>{" "}
                        increments instead of wiping historical chat rows. Fans immediately
                        get a fresh room while past match cycles remain intact in PostgreSQL.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <Link
                            href="/chat"
                            className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-500 hover:text-emerald-700"
                        >
                            Open Fan Chat
                        </Link>
                        <Link
                            href="/predict"
                            className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-500 hover:text-emerald-700"
                        >
                            Make Predictions
                        </Link>
                    </div>
                </div>
            </section>

            {/* Stack Footer Card */}
            <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h2 className="text-base font-bold text-slate-900">Built With</h2>
                        <p className="text-xs text-slate-500">
                            Designed for fast demos, clean fallbacks, and zero-reload updates.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {STACK.map((tech) => (
                            <span
                                key={tech}
                                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700"
                            >
                                {tech}
                            </span>
                        ))}
                    </div>
                </div>
            </section>
        </div>
    );
}