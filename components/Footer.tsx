import Link from "next/link";

const EXPLORE_LINKS = [
    { href: "/", label: "Live Match" },
    { href: "/predict", label: "Over Predictions" },
    { href: "/chat", label: "Fan Chat" },
    { href: "/ask", label: "Ask AI" },
];

const INFO_LINKS = [
    { href: "/about", label: "About & Architecture" },
    { href: "/login", label: "Sign in" },
    { href: "/signup", label: "Sign up" },
];

const COPYRIGHT_YEAR = 2026;

export default function Footer() {
    return (
        <footer className="mt-12 border-t border-emerald-900/70 bg-gradient-to-r from-black via-emerald-950 to-emerald-900 text-emerald-100/90">
            <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
                <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr]">
                    <div className="space-y-3">
                        <Link href="/" className="inline-flex items-center gap-2.5">
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-sm font-extrabold text-emerald-300 ring-1 ring-emerald-400/40">
                                {/* KB */}
                                <img
                                    src="/icons/icon.svg"
                                    alt="Krikbuzz Live"
                                    width={32}
                                    height={32}
                                    className="h-8 w-8 rounded-lg shrink-0"
                                />
                            </span>
                            <span className="text-xl font-extrabold tracking-tight text-white">
                                Krikbuzz<span className="text-emerald-400">Live</span>
                            </span>
                        </Link>
                        <p className="max-w-sm text-sm leading-relaxed text-emerald-100/75">
                            Real-time ball-by-ball cricket companion with WebSocket fan-out,
                            cycle-isolated chat, over predictions, and Gemini-grounded match Q&amp;A.
                        </p>
                    </div>

                    <div>
                        <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-300">
                            Match Center
                        </h2>
                        <ul className="mt-3.5 space-y-2.5 text-base font-medium">
                            {EXPLORE_LINKS.map((link) => (
                                <li key={link.href}>
                                    <Link
                                        href={link.href}
                                        className="text-emerald-100/90 transition hover:text-emerald-300"
                                    >
                                        {link.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div>
                        <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-300">
                            Project &amp; Account
                        </h2>
                        <ul className="mt-3.5 space-y-2.5 text-base font-medium">
                            {INFO_LINKS.map((link) => (
                                <li key={link.href}>
                                    <Link
                                        href={link.href}
                                        className="text-emerald-100/90 transition hover:text-emerald-300"
                                    >
                                        {link.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                <div className="mt-8 flex flex-col gap-2 border-t border-emerald-800/60 pt-5 text-sm text-emerald-200/75 sm:flex-row sm:items-center sm:justify-between">
                    <p>© {COPYRIGHT_YEAR} Krikbuzz Live. All rights reserved.</p>
                    <p>3s Simulator · WS Hub · Gemini Moderation</p>
                </div>
            </div>
        </footer>
    );
}