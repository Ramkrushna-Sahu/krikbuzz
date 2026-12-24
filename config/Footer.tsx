import Link from "next/link";

export default function Footer() {
    return (
        <footer className="border-t border-slate-200 bg-white">
            <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <p className="font-medium text-slate-700">
                    Krikbuzz Live · Real-Time Match Centre
                </p>
                <div className="flex flex-wrap items-center gap-5">
                    <Link href="/" className="hover:text-slate-900">
                        Scoreboard
                    </Link>
                    <Link href="/predict" className="hover:text-slate-900">
                        Predictions
                    </Link>
                    <Link href="/chat" className="hover:text-slate-900">
                        Fan Chat
                    </Link>
                    <Link href="/about" className="hover:text-slate-900">
                        About
                    </Link>
                </div>
            </div>
        </footer>
    );
}