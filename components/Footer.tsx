import Link from "next/link";

export default function Footer() {
    return (
        <footer className="mt-auto border-t border-slate-200/80 bg-white/90 backdrop-blur-sm">
            <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    <span className="font-medium text-slate-700">Krikbuzz Live</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-xs">Real-Time Cricket Match Centre</span>
                </div>
                <div className="flex flex-wrap items-center gap-5 text-xs font-medium">
                    <Link href="/" className="transition hover:text-slate-900">
                        Scoreboard
                    </Link>
                    <Link href="/predict" className="transition hover:text-slate-900">
                        Predictions
                    </Link>
                    <Link href="/chat" className="transition hover:text-slate-900">
                        Fan Chat
                    </Link>
                    <Link href="/about" className="transition hover:text-slate-900">
                        About
                    </Link>
                </div>
            </div>
        </footer>
    );
}