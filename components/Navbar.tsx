"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

export default function Navbar() {
    const pathname = usePathname();
    const router = useRouter();
    const { user, isAdmin, logout } = useAuth();
    const [menuOpen, setMenuOpen] = useState(false);

    const handleLogout = () => {
        logout();
        setMenuOpen(false);
        router.push("/");
    };

    const navClass = (href: string) =>
        `rounded-full px-3.5 py-1.5 text-sm font-medium transition ${pathname === href
            ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/80"
            : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
        }`;

    return (
        <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
            <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
                <Link href="/" className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-sm font-bold text-white shadow-sm shadow-emerald-600/20">
                        K
                    </span>
                    <div className="leading-tight">
                        <span className="block text-sm font-bold tracking-tight text-slate-900">
                            Krikbuzz Live
                        </span>
                        <span className="block text-[11px] font-medium text-slate-400">
                            Match Centre
                        </span>
                    </div>
                </Link>

                <nav className="hidden items-center gap-1 md:flex">
                    <Link href="/" className={navClass("/")}>
                        Live Score
                    </Link>
                    <Link href="/predict" className={navClass("/predict")}>
                        Predictions
                    </Link>
                    <Link href="/chat" className={navClass("/chat")}>
                        Fan Chat
                    </Link>
                    <Link href="/ask" className={navClass("/ask")}>
                        Ask to AI
                    </Link>
                    {isAdmin && (
                        <Link href="/admin" className={navClass("/admin")}>
                            Admin
                        </Link>
                    )}
                    <Link href="/about" className={navClass("/about")}>
                        About
                    </Link>
                </nav>

                <div className="hidden items-center gap-2 md:flex">
                    {user ? (
                        <>
                            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
                                {user.name} · {user.role}
                            </span>
                            <button
                                onClick={handleLogout}
                                className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                                Logout
                            </button>
                        </>
                    ) : (
                        <>
                            <Link
                                href="/login"
                                className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                                Sign In
                            </Link>
                            <Link
                                href="/signup"
                                className="rounded-full bg-slate-900 px-4 py-1.5 text-sm font-medium text-white shadow-sm transition hover:bg-slate-800"
                            >
                                Sign Up
                            </Link>
                        </>
                    )}
                </div>

                <button
                    onClick={() => setMenuOpen((v) => !v)}
                    aria-label="Toggle navigation menu"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 md:hidden"
                >
                    {menuOpen ? "✕" : "☰"}
                </button>
            </div>

            {menuOpen && (
                <div className="border-t border-slate-200/80 bg-white px-4 py-4 md:hidden">
                    <div className="flex flex-col gap-1.5">
                        <Link href="/" onClick={() => setMenuOpen(false)} className={navClass("/")}>
                            Live Score
                        </Link>
                        <Link href="/predict" onClick={() => setMenuOpen(false)} className={navClass("/predict")}>
                            Predictions
                        </Link>
                        <Link href="/chat" onClick={() => setMenuOpen(false)} className={navClass("/chat")}>
                            Fan Chat
                        </Link>
                        <Link href="/ask" onClick={() => setMenuOpen(false)} className={navClass("/ask")}>
                            Ask to AI
                        </Link>
                        {isAdmin && (
                            <Link href="/admin" onClick={() => setMenuOpen(false)} className={navClass("/admin")}>
                                Admin
                            </Link>
                        )}
                        <Link href="/about" onClick={() => setMenuOpen(false)} className={navClass("/about")}>
                            About
                        </Link>
                        <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
                            {user ? (
                                <button
                                    onClick={handleLogout}
                                    className="w-full rounded-xl border border-slate-200 py-2 text-sm font-medium text-slate-700"
                                >
                                    Logout ({user.name})
                                </button>
                            ) : (
                                <>
                                    <Link
                                        href="/login"
                                        onClick={() => setMenuOpen(false)}
                                        className="flex-1 rounded-xl border border-slate-200 py-2 text-center text-sm font-medium text-slate-700"
                                    >
                                        Sign In
                                    </Link>
                                    <Link
                                        href="/signup"
                                        onClick={() => setMenuOpen(false)}
                                        className="flex-1 rounded-xl bg-slate-900 py-2 text-center text-sm font-medium text-white"
                                    >
                                        Sign Up
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </header>
    );
}