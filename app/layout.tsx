import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { AuthProvider } from "@/contexts/AuthContext";
import { Toaster } from 'react-hot-toast';
import type { Viewport } from "next";
import { PwaRegistrar } from "@/components/PwaRegistrar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

// export const metadata: Metadata = {
//   title: "Krikbuzz Live — Real-Time Cricket Match Centre",
//   description: "Sub-second live cricket scoreboard, predictions, moderated chat, and AI Q&A.",
// };



export const metadata: Metadata = {
  title: "Krikbuzz Live",
  description: "Real-time cricket match centre with live scorecard, predictions, and fan chat.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icons/icon.svg?v=2", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/icons/icon.svg?v=2", type: "image/svg+xml" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Krikbuzz Live",
  },
};

export const viewport: Viewport = {
  themeColor: "#059669",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-dvh bg-[#f6f8f7] font-sans text-slate-900 antialiased selection:bg-emerald-100 selection:text-emerald-900 overflow-x-hidden">
        <AuthProvider>
          <PwaRegistrar/>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                background: "#ffffff",
                color: "#0f172a",
                border: "1px solid #e2e8f0",
                borderRadius: "16px",
                padding: "12px 16px",
                fontSize: "14px",
                boxShadow: "0 14px 35px -18px rgba(15, 23, 42, 0.25)",
              },
              success: {
                iconTheme: {
                  primary: "#059669",
                  secondary: "#ecfdf5",
                },
              },
            }}
          />
          <div className="flex min-h-dvh flex-col">
            <Navbar />
            <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 sm:px-6 sm:py-10 min-w-0">
              {children}
            </main>
            <Footer />
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
