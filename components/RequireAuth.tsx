"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

export function RequireAuth({ children }: { children: React.ReactNode }) {
    const { isAuthenticated, hydrated } = useAuth();
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        if (hydrated && !isAuthenticated) {
            router.replace(`/login?next=${encodeURIComponent(pathname)}`);
        }
    }, [hydrated, isAuthenticated, pathname, router]);

    if (!hydrated) {
        return (
            <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-500">
                Checking session...
            </div>
        );
    }

    if (!isAuthenticated) {
        return null;
    }

    return <>{children}</>;
}