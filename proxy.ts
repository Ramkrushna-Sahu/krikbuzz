import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const PROTECTED_PREFIXES = ["/predict", "/chat", "/admin", "/ask"];
const ADMIN_PREFIXES = ["/admin"];
const AUTH_PAGES = ["/login", "/signup"];

const secret = new TextEncoder().encode(
    process.env.JWT_SECRET || "dev-only-secret-change-in-env"
);

export async function proxy(req: NextRequest) {
    const { pathname } = req.nextUrl;
    const token = req.cookies.get("krikbuzz_token")?.value;

    const isAuthPage = AUTH_PAGES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );

    if (isAuthPage) {
        if (token) {
            try {
                await jwtVerify(token, secret);
                return NextResponse.redirect(new URL("/", req.url));
            } catch {
                // Invalid or expired token: let them view login/signup
                return NextResponse.next();
            }
        }
        return NextResponse.next();
    }

    const isProtected = PROTECTED_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );
    if (!isProtected) {
        return NextResponse.next();
    }

    if (!token) {
        const loginUrl = new URL("/login", req.url);
        loginUrl.searchParams.set("next", pathname);
        return NextResponse.redirect(loginUrl);
    }

    try {
        const { payload } = await jwtVerify(token, secret);
        const isAdminRoute = ADMIN_PREFIXES.some(
            (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
        );
        if (isAdminRoute && payload.role !== "admin") {
            return NextResponse.redirect(new URL("/", req.url));
        }
        return NextResponse.next();
    } catch {
        const loginUrl = new URL("/login", req.url);
        loginUrl.searchParams.set("next", pathname);
        return NextResponse.redirect(loginUrl);
    }
}

export const config = {
    matcher: [
        "/predict/:path*",
        "/chat/:path*",
        "/admin/:path*",
        "/ask",
        "/login",
        "/signup",
    ],
};