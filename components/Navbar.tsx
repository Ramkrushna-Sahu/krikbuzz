"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

const BASE_NAV_LINKS = [
    { href: "/", label: "Live" },
    { href: "/predict", label: "Predict" },
    { href: "/chat", label: "Fan Chat" },
    { href: "/ask", label: "Ask AI" },
    { href: "/about", label: "About" },
    // { href: "/contact", label: "Contact Us" },
];

export default function Navbar() {
    const pathname = usePathname();
    const { user, logout } = useAuth();
    const [menuOpen, setMenuOpen] = useState(false);

    const isAdmin =
        typeof user?.role === "string" && user.role.toUpperCase() === "ADMIN";

    const navLinks = useMemo(() => {
        if (!isAdmin) return BASE_NAV_LINKS;
        return [...BASE_NAV_LINKS, { href: "/admin", label: "Admin" }];
    }, [isAdmin]);

    useEffect(() => {
        setMenuOpen(false);
    }, [pathname]);

    return (
        <header className="sticky top-0 z-40 border-b border-emerald-900/70 bg-gradient-to-r from-black via-emerald-950 to-emerald-900 text-white backdrop-blur">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
                <Link href="/" className="flex shrink-0 items-center gap-2.5">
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
                    <span className="text-lg font-extrabold tracking-tight text-white">
                        Krikbuzz<span className="text-emerald-400">Live</span>
                    </span>
                </Link>

                {/* Desktop Nav */}
                <nav className="hidden items-center gap-1.5 md:flex">
                    {navLinks.map((item) => {
                        const active =
                            item.href === "/"
                                ? pathname === "/"
                                : pathname.startsWith(item.href);

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition ${active
                                    ? "bg-emerald-500 text-black"
                                    : "text-emerald-100/90 hover:bg-white/10 hover:text-white"
                                    }`}
                            >
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>

                {/* Desktop Auth + Mobile Dropdown Trigger */}
                <div className="flex items-center gap-2.5">
                    <div className="hidden items-center gap-2.5 md:flex">
                        {user ? (
                            <>
                                <span className="rounded-2xl border border-emerald-400/25 bg-black/30 px-3 py-2 text-sm font-medium text-emerald-200">
                                    {user.name.charAt(0)}
                                </span>
                                <button
                                    type="button"
                                    onClick={logout}
                                    className="rounded-xl border border-emerald-400/25 bg-red-700 px-3.5 py-2 text-sm font-semibold text-emerald-100 transition hover:bg-black/60 cursor-pointer"
                                >
                                    Logout
                                </button>
                            </>
                        ) : (
                            <>
                                <Link
                                    href="/login"
                                    className="rounded-xl border border-emerald-400/35 bg-black/35 px-4 py-2 text-sm font-semibold text-emerald-100 transition hover:bg-black/60 cursor-pointer"
                                >
                                    Sign in
                                </Link>
                                <Link
                                    href="/signup"
                                    className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-black transition hover:bg-emerald-400 cursor-pointer"
                                >
                                    Sign up
                                </Link>
                            </>
                        )}
                    </div>

                    <button
                        type="button"
                        aria-expanded={menuOpen}
                        aria-controls="mobile-nav-dropdown"
                        onClick={() => setMenuOpen((prev) => !prev)}
                        className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-black/35 px-3.5 py-2 text-sm font-semibold text-emerald-100 transition hover:bg-black/60 md:hidden"
                    >
                        <span>Menu</span>
                        <span className="text-xs">{menuOpen ? "▲" : "▼"}</span>
                    </button>
                </div>
            </div>

            {/* Mobile Dropdown Menu */}
            {menuOpen && (
                <div
                    id="mobile-nav-dropdown"
                    className="border-t border-emerald-900/70 bg-black/95 px-4 py-4 md:hidden"
                >
                    <nav className="flex flex-col space-y-1.5">
                        {navLinks.map((item) => {
                            const active =
                                item.href === "/"
                                    ? pathname === "/"
                                    : pathname.startsWith(item.href);

                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    onClick={() => setMenuOpen(false)}
                                    className={`rounded-2xl px-4 py-3 text-base font-semibold transition ${active
                                        ? "bg-emerald-500 text-black"
                                        : "text-emerald-100 hover:bg-emerald-950 hover:text-white"
                                        }`}
                                >
                                    {item.label}
                                </Link>
                            );
                        })}
                    </nav>

                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-emerald-900/70 pt-4">
                        {user ? (
                            <>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMenuOpen(false);
                                        logout();
                                    }}
                                    className="rounded-xl border border-emerald-400/30 bg-red-700 px-4 py-2 text-sm font-semibold text-emerald-100 cursor-pointer"
                                >
                                    Logout
                                </button>
                                {/* <span className="truncate text-sm font-medium text-emerald-200">
                                    {user.name}
                                </span> */}
                            </>
                        ) : (
                            <div className="grid w-full grid-cols-2 gap-2.5">
                                <Link
                                    href="/login"
                                    onClick={() => setMenuOpen(false)}
                                    className="rounded-xl border border-emerald-400/35 bg-emerald-950 px-4 py-2.5 text-center text-sm font-semibold text-emerald-100 cursor-pointer"
                                >
                                    Sign in
                                </Link>
                                <Link
                                    href="/signup"
                                    onClick={() => setMenuOpen(false)}
                                    className="rounded-xl bg-emerald-500 px-4 py-2.5 text-center text-sm font-bold text-black cursor-pointer"
                                >
                                    Sign up
                                </Link>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </header>
    );
}