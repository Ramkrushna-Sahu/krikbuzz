"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { getWsBaseUrl } from "@/lib/ws";

type BallEvent = {
  id: string;
  seq: number;
  innings: number;
  over: number;
  ballInOver: number;
  runs: number;
  isWicket: boolean;
  batter: string;
  bowler: string;
  commentary: string;
};

type LeaderRow = {
  userId: string;
  name: string;
  points: number;
  correct: number;
};

const MATCH_ID = "demo";

export default function HomePage() {
  const [balls, setBalls] = useState<BallEvent[]>([]);
  const [cycle, setCycle] = useState(1);
  const [leaderboard, setLeaderboard] = useState<LeaderRow[]>([]);
  const [wsConnected, setWsConnected] = useState(false);

  const lastSeqRef = useRef(0);
  const cycleRef = useRef(1);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    let active = true;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    async function loadInitial() {
      try {
        const [ballsRes, lbRes] = await Promise.all([
          api.get(`/api/matches/${MATCH_ID}/balls?limit=30`),
          api.get(`/api/matches/${MATCH_ID}/leaderboard`),
        ]);
        if (!active) return;

        const list: BallEvent[] = ballsRes.data?.balls || [];
        setBalls(list);
        if (ballsRes.data?.cycle) {
          setCycle(Number(ballsRes.data.cycle));
          cycleRef.current = Number(ballsRes.data.cycle);
        }
        if (list.length > 0) {
          lastSeqRef.current = list[list.length - 1].seq;
        }
        setLeaderboard((lbRes.data?.leaderboard || []).slice(0, 5));
      } catch {
        // Keep UI usable while WS connects
      }
    }

    function connectWs() {
      if (!active) return;
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const since = lastSeqRef.current;
      const wsBase = getWsBaseUrl();
      const ws = new WebSocket(`${wsBase}/ws?matchId=${MATCH_ID}&since=${since}`);
      wsRef.current = ws;

      ws.onopen = () => active && setWsConnected(true);
      ws.onclose = () => {
        if (!active) return;
        setWsConnected(false);
        reconnectTimer = setTimeout(connectWs, 2000);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "reset") {
            const nextCycle = Number(msg.cycle ?? cycleRef.current + 1);
            cycleRef.current = nextCycle;
            lastSeqRef.current = 0;
            setCycle(nextCycle);
            setBalls([]);
            return;
          }
          if (msg.type === "ball" && msg.ball) {
            const incoming: BallEvent = msg.ball;
            lastSeqRef.current = Math.max(lastSeqRef.current, incoming.seq);
            setBalls((prev) => {
              if (prev.some((b) => b.id === incoming.id || b.seq === incoming.seq)) {
                return prev;
              }
              return [...prev, incoming].slice(-30);
            });
          }
        } catch {
          // Ignore malformed frame
        }
      };
    }

    loadInitial();
    connectWs();

    return () => {
      active = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, []);

  const latest = balls[balls.length - 1];
  const currentInnings = latest?.innings ?? 1;
  const inningsBalls = balls.filter((b) => b.innings === currentInnings);
  const totalRuns = inningsBalls.reduce((s, b) => s + b.runs, 0);
  const wickets = inningsBalls.filter((b) => b.isWicket).length;
  const overLabel = latest ? `${latest.over}.${latest.ballInOver}` : "0.0";
  const recentSix = balls.slice(-6);

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      {/* Live Scoreboard Hero */}
      <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-300/30">
              <span
                className={`h-2 w-2 rounded-full ${wsConnected ? "bg-emerald-400" : "bg-amber-400"
                  }`}
              />
              {wsConnected ? "LIVE · WS Connected" : "Reconnecting..."}
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-emerald-100">
              Match #{cycle}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/predict"
              className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              Predict Over
            </Link>
            <Link
              href="/ask"
              className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
            >
              Ask the Match
            </Link>
            <Link
              href="/chat"
              className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
            >
              Fan Chat
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-[1.4fr_1fr] md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
              IND vs AUS · T20 Demo · Innings {currentInnings}
            </p>
            <div className="mt-2 flex items-baseline gap-4">
              <h1 className="text-4xl font-extrabold tracking-tight tabular-nums sm:text-5xl">
                {totalRuns}/{wickets}
              </h1>
              <span className="text-base font-medium text-emerald-100/90 tabular-nums">
                ({overLabel} / 20.0 ov)
              </span>
            </div>
            {latest ? (
              <p className="mt-2 text-sm text-emerald-50/90">
                <span className="font-semibold text-white">{latest.batter}</span>{" "}
                facing{" "}
                <span className="font-semibold text-white">{latest.bowler}</span>{" "}
                — {latest.commentary}
              </p>
            ) : (
              <p className="mt-2 text-sm text-emerald-100/80">
                Waiting for the next delivery from the simulator...
              </p>
            )}
          </div>

          {/* Last 6 balls strip */}
          <div className="rounded-2xl border border-white/15 bg-black/20 p-4">
            <p className="text-xs font-semibold text-emerald-200">
              Recent Deliveries
            </p>
            <div className="mt-3 flex items-center gap-2">
              {recentSix.length === 0 ? (
                <span className="text-xs text-emerald-100/70">No balls yet</span>
              ) : (
                recentSix.map((b) => (
                  <span
                    key={b.id}
                    className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold tabular-nums ${b.isWicket
                      ? "bg-rose-500 text-white"
                      : b.runs === 6
                        ? "bg-amber-400 text-slate-950"
                        : b.runs === 4
                          ? "bg-emerald-400 text-slate-950"
                          : "bg-white/15 text-white"
                      }`}
                  >
                    {b.isWicket ? "W" : b.runs}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Feed + Leaderboard */}
      <section className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        {/* Ball-by-ball Feed */}
        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Ball-by-Ball Commentary
              </h2>
              <p className="text-xs text-slate-500">
                Streaming every 3 seconds via WebSockets
              </p>
            </div>
            <Link
              href="/about"
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              Architecture
            </Link>
          </div>

          <div className="mt-4 max-h-[28rem] space-y-2.5 overflow-y-auto pr-1">
            {balls.length === 0 ? (
              <div className="h-36 animate-pulse rounded-2xl bg-slate-100" />
            ) : (
              [...balls]
                .reverse()
                .map((b) => (
                  <div
                    key={b.id}
                    className="flex items-start gap-3 rounded-2xl border border-slate-200/70 bg-[#f5f8f7] px-4 py-3"
                  >
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold tabular-nums ${b.isWicket
                        ? "bg-rose-100 text-rose-700"
                        : b.runs >= 4
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-white text-slate-700 ring-1 ring-slate-200"
                        }`}
                    >
                      {b.isWicket ? "W" : b.runs}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
                        <span className="font-semibold text-slate-700">
                          Inn {b.innings} · {b.over}.{b.ballInOver}
                        </span>
                        <span>
                          {b.batter} vs {b.bowler}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm text-slate-800">
                        {b.commentary}
                      </p>
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>

        {/* Side Column: Leaderboard + Quick Actions */}
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Top Predictors
                </h2>
                <p className="text-xs text-slate-500">
                  Scored on completed overs
                </p>
              </div>
              <Link
                href="/predict"
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Play
              </Link>
            </div>

            <div className="mt-4 divide-y divide-slate-100">
              {leaderboard.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-400">
                  No scored predictions yet.
                </p>
              ) : (
                leaderboard.map((row, idx) => (
                  <div
                    key={row.userId}
                    className="flex items-center justify-between py-3 text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-50 text-xs font-bold text-emerald-700 tabular-nums">
                        {idx + 1}
                      </span>
                      <span className="font-medium text-slate-800">
                        {row.name}
                      </span>
                    </div>
                    <span className="rounded-xl bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-900 tabular-nums">
                      {row.points} pts
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <Link
              href="/ask"
              className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm transition hover:border-emerald-400"
            >
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                Gemini Q&amp;A
              </span>
              <h3 className="mt-2.5 text-base font-bold text-slate-900">
                Ask the Match
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Persistent chat thread grounded in recent deliveries and wickets.
              </p>
            </Link>

            <Link
              href="/chat"
              className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm transition hover:border-emerald-400"
            >
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                AI Moderated
              </span>
              <h3 className="mt-2.5 text-base font-bold text-slate-900">
                Cycle-Isolated Fan Chat
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Live room tied to Match #{cycle} with rate limits and auto-clear errors.
              </p>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}