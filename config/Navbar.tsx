"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clearAuth, getUser, type ClientUser } from "@/lib/client-auth";

export default function Navbar() {
    const pathname = usePathname();
    const router = useRouter();
    const [user, setUser] = useState<ClientUser | null>(null);
    const [menuOpen, setMenuOpen] = useState(false);

    useEffect(() => {
        const sync = () => setUser(getUser());
        sync();
        window.addEventListener("krikbuzz-auth-change", sync);
        return () => window.removeEventListener("krikbuzz-auth-change", sync);
    }, []);

    const handleLogout = () => {
        clearAuth();
        setMenuOpen(false);
        router.push("/");
    };

    const navClass = (href: string) =>
        `text-sm font-medium transition-colors ${pathname === href
            ? "text-emerald-700"
            : "text-slate-600 hover:text-slate-900"
        }`;

    return (
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
            <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
                <Link href="/" className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-sm font-bold text-white">
                        K
                    </span>
                    <span className="text-base font-bold tracking-tight text-slate-900">
                        Krikbuzz Live
                    </span>
                </Link>

                <nav className="hidden items-center gap-6 md:flex">
                    <Link href="/" className={navClass("/")}>
                        Live Score
                    </Link>
                    <Link href="/predict" className={navClass("/predict")}>
                        Predictions
                    </Link>
                    <Link href="/chat" className={navClass("/chat")}>
                        Fan Chat
                    </Link>
                    {user?.role === "admin" && (
                        <Link href="/admin" className={navClass("/admin")}>
                            Admin
                        </Link>
                    )}
                    <Link href="/about" className={navClass("/about")}>
                        About
                    </Link>
                </nav>

                <div className="hidden items-center gap-2.5 md:flex">
                    {user ? (
                        <>
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                                {user.name} · {user.role}
                            </span>
                            <button
                                onClick={handleLogout}
                                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                            >
                                Logout
                            </button>
                        </>
                    ) : (
                        <>
                            <Link
                                href="/login"
                                className="rounded-lg border border-slate-300 px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                            >
                                Sign In
                            </Link>
                            <Link
                                href="/signup"
                                className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-emerald-700"
                            >
                                Sign Up
                            </Link>
                        </>
                    )}
                </div>

                <button
                    onClick={() => setMenuOpen((v) => !v)}
                    aria-label="Toggle navigation menu"
                    className="rounded-lg border border-slate-200 p-2 text-slate-700 md:hidden"
                >
                    {menuOpen ? "✕" : "☰"}
                </button>
            </div>

            {menuOpen && (
                <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
                    <div className="flex flex-col gap-3">
                        <Link href="/" onClick={() => setMenuOpen(false)} className={navClass("/")}>
                            Live Score
                        </Link>
                        <Link href="/predict" onClick={() => setMenuOpen(false)} className={navClass("/predict")}>
                            Predictions
                        </Link>
                        <Link href="/chat" onClick={() => setMenuOpen(false)} className={navClass("/chat")}>
                            Fan Chat
                        </Link>
                        {user?.role === "admin" && (
                            <Link href="/admin" onClick={() => setMenuOpen(false)} className={navClass("/admin")}>
                                Admin
                            </Link>
                        )}
                        <Link href="/about" onClick={() => setMenuOpen(false)} className={navClass("/about")}>
                            About
                        </Link>
                        <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                            {user ? (
                                <button
                                    onClick={handleLogout}
                                    className="w-full rounded-lg border border-slate-300 py-2 text-sm font-medium text-slate-700"
                                >
                                    Logout ({user.name})
                                </button>
                            ) : (
                                <>
                                    <Link
                                        href="/login"
                                        onClick={() => setMenuOpen(false)}
                                        className="flex-1 rounded-lg border border-slate-300 py-2 text-center text-sm font-medium text-slate-700"
                                    >
                                        Sign In
                                    </Link>
                                    <Link
                                        href="/signup"
                                        onClick={() => setMenuOpen(false)}
                                        className="flex-1 rounded-lg bg-emerald-600 py-2 text-center text-sm font-medium text-white"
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