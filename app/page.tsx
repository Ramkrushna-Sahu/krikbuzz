"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { computeScoreboard, type BallRecord } from "@/lib/cricket";

type MatchInfo = {
  id: string;
  title: string;
  teamA: string;
  teamB: string;
  oversLimit: number;
  status: string;
};

let inflightInit: Promise<{
  match: MatchInfo | null;
  balls: BallRecord[];
}> | null = null;

export default function HomePage() {
  const [match, setMatch] = useState<MatchInfo | null>(null);
  const [balls, setBalls] = useState<BallRecord[]>([]);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const lastSeqRef = useRef(0);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scoreboard = useMemo(() => computeScoreboard(balls), [balls]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function init() {
      try {
        setLoading(true);
        const [matchesRes, ballsRes] = await Promise.all([
          api.get("/api/matches"),
          api.get("/api/matches/demo/balls?limit=60"),
        ]);

        if (!active) return;

        const list: MatchInfo[] = matchesRes.data.matches || [];
        const demoMatch = list.find((m) => m.id === "demo") || list[0] || null;
        const initialBalls: BallRecord[] = ballsRes.data.balls || [];

        setMatch(demoMatch);
        setBalls(initialBalls);
        const maxSeq =
          initialBalls.length > 0 ? initialBalls[initialBalls.length - 1].seq : 0;
        lastSeqRef.current = maxSeq;

        connectWs(maxSeq);
      } catch (err: unknown) {
        if (!active || controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Failed to load match.");
      } finally {
        if (active) setLoading(false);
      }
    }

    function connectWs(sinceSeq: number) {
      if (wsRef.current) wsRef.current.close();
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const url = `${protocol}//${window.location.host}/ws?matchId=demo&since=${sinceSeq}`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => setConnected(true);
      ws.onclose = () => {
        setConnected(false);
        if (!active) return;
        reconnectTimerRef.current = setTimeout(() => {
          connectWs(lastSeqRef.current);
        }, 1500);
      };
      ws.onerror = () => setConnected(false);

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "reset") {
            lastSeqRef.current = 0;
            setBalls([]);
            return;
          }
          if (msg.type === "ball" && msg.ball) {
            const incoming: BallRecord = msg.ball;
            setBalls((prev) => {
              if (prev.some((b) => b.seq === incoming.seq)) return prev;
              const next = [...prev, incoming].sort((a, b) => a.seq - b.seq);
              lastSeqRef.current = next[next.length - 1].seq;
              return next;
            });
          }
        } catch {
          // ignore malformed frame
        }
      };
    }

    init();

    return () => {
      active = false;
      controller.abort();
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  const recentBalls = useMemo(() => [...balls].reverse().slice(0, 20), [balls]);

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-52 animate-pulse rounded-3xl border border-slate-200/80 bg-white" />
        <div className="h-72 animate-pulse rounded-3xl border border-slate-200/80 bg-white" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-red-800">
        <p className="font-semibold">Match Centre Error</p>
        <p className="mt-1 text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-[0_18px_50px_-28px_rgba(15,23,42,0.16)] sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
              {match?.title || "IND vs AUS — Live Demo T20"} · Inn {scoreboard.innings}
            </p>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {match?.teamA || "India"} vs {match?.teamB || "Australia"}
            </h1>
          </div>
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
              connected
                ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                connected ? "animate-pulse bg-emerald-600" : "bg-amber-500"
              }`}
            />
            {connected ? "Live Feed" : "Reconnecting..."}
          </span>
        </div>

        <div className="mt-7 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/70 bg-[#f8faf9] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Score
            </p>
            <p className="tabular-nums mt-1.5 text-3xl font-bold text-slate-900">
              {scoreboard.runs}/{scoreboard.wickets}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/70 bg-[#f8faf9] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Overs
            </p>
            <p className="tabular-nums mt-1.5 text-3xl font-bold text-slate-900">
              {scoreboard.overs}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/70 bg-[#f8faf9] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Run Rate
            </p>
            <p className="tabular-nums mt-1.5 text-3xl font-bold text-slate-900">
              {scoreboard.runRate.toFixed(2)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/70 bg-[#f8faf9] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Ball Seq
            </p>
            <p className="tabular-nums mt-1.5 text-3xl font-bold text-emerald-700">
              #{scoreboard.lastSeq}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/predict"
            className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700"
          >
            Predictions &amp; Leaderboard
          </Link>
          <Link
            href="/chat"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Join Fan Chat
          </Link>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-[0_14px_40px_-30px_rgba(15,23,42,0.14)] sm:p-8">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              Ball-by-Ball Feed
            </h2>
            <p className="text-xs text-slate-400">
              Sequence-ordered deliveries synced over WebSocket
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            Latest {recentBalls.length}
          </span>
        </div>

        {recentBalls.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">
            Waiting for the first delivery...
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {recentBalls.map((b) => {
              const badge = b.isWicket
                ? "bg-red-100 text-red-700 ring-1 ring-red-200"
                : b.runs === 6
                ? "bg-emerald-600 text-white"
                : b.runs === 4
                ? "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200"
                : "bg-slate-100 text-slate-700";

              return (
                <li
                  key={b.seq}
                  className="flex items-start justify-between gap-4 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
                      <span className="tabular-nums font-semibold text-slate-700">
                        {b.over}.{b.ballInOver}
                      </span>
                      <span>·</span>
                      <span>
                        {b.bowler} to {b.batter}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-800">
                      {b.commentary || `${b.runs} run(s)`}
                    </p>
                  </div>
                  <span
                    className={`tabular-nums shrink-0 rounded-full px-3 py-1 text-xs font-bold ${badge}`}
                  >
                    {b.isWicket ? "W" : b.runs}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}


// "use client";

// import Link from "next/link";
// import { useEffect, useMemo, useRef, useState } from "react";
// import { api } from "@/lib/api";
// import { computeScoreboard, type BallRecord } from "@/lib/cricket";

// type MatchInfo = {
//   id: string;
//   title: string;
//   teamA: string;
//   teamB: string;
//   oversLimit: number;
//   status: string;
// };

// export default function HomePage() {
//   const [match, setMatch] = useState<MatchInfo | null>(null);
//   const [balls, setBalls] = useState<BallRecord[]>([]);
//   const [connected, setConnected] = useState(false);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState<string | null>(null);

//   const lastSeqRef = useRef(0);
//   const wsRef = useRef<WebSocket | null>(null);
//   const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

//   const scoreboard = useMemo(() => computeScoreboard(balls), [balls]);

//   useEffect(() => {
//     let active = true;

//     async function init() {
//       try {
//         setLoading(true);
//         const [matchesRes, ballsRes] = await Promise.all([
//           api.get("/api/matches"),
//           api.get("/api/matches/demo/balls?limit=60"),
//         ]);

//         if (!active) return;

//         const demoMatch =
//           (matchesRes.data.matches || []).find((m: MatchInfo) => m.id === "demo") ||
//           matchesRes.data.matches?.[0] ||
//           null;
//         setMatch(demoMatch);

//         const initialBalls: BallRecord[] = ballsRes.data.balls || [];
//         setBalls(initialBalls);
//         const maxSeq =
//           initialBalls.length > 0 ? initialBalls[initialBalls.length - 1].seq : 0;
//         lastSeqRef.current = maxSeq;

//         connectWs(maxSeq);
//       } catch (err: unknown) {
//         if (active) {
//           setError(err instanceof Error ? err.message : "Failed to load match.");
//         }
//       } finally {
//         if (active) setLoading(false);
//       }
//     }

//     function connectWs(sinceSeq: number) {
//       if (wsRef.current) wsRef.current.close();
//       const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
//       const url = `${protocol}//${window.location.host}/ws?matchId=demo&since=${sinceSeq}`;
//       const ws = new WebSocket(url);
//       wsRef.current = ws;

//       ws.onopen = () => setConnected(true);
//       ws.onclose = () => {
//         setConnected(false);
//         if (!active) return;
//         reconnectTimerRef.current = setTimeout(() => {
//           connectWs(lastSeqRef.current);
//         }, 1500);
//       };
//       ws.onerror = () => setConnected(false);

//       ws.onmessage = (event) => {
//         try {
//           const msg = JSON.parse(event.data);
//           if (msg.type === "reset") {
//             lastSeqRef.current = 0;
//             setBalls([]);
//             return;
//           }
//           if (msg.type === "ball" && msg.ball) {
//             const incoming: BallRecord = msg.ball;
//             setBalls((prev) => {
//               if (prev.some((b) => b.seq === incoming.seq)) return prev;
//               const next = [...prev, incoming].sort((a, b) => a.seq - b.seq);
//               lastSeqRef.current = next[next.length - 1].seq;
//               return next;
//             });
//           }
//         } catch {
//           // ignore malformed frame
//         }
//       };
//     }

//     init();

//     return () => {
//       active = false;
//       if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
//       if (wsRef.current) wsRef.current.close();
//     };
//   }, []);

//   const recentBalls = useMemo(() => [...balls].reverse().slice(0, 20), [balls]);

//   if (loading) {
//     return (
//       <div className="space-y-5">
//         <div className="h-52 animate-pulse rounded-3xl border border-slate-200/80 bg-white" />
//         <div className="h-72 animate-pulse rounded-3xl border border-slate-200/80 bg-white" />
//       </div>
//     );
//   }

//   if (error) {
//     return (
//       <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-red-800">
//         <p className="font-semibold">Match Centre Error</p>
//         <p className="mt-1 text-sm">{error}</p>
//       </div>
//     );
//   }

//   return (
//     <div className="space-y-6">
//       <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-[0_18px_50px_-28px_rgba(15,23,42,0.16)] sm:p-8">
//         <div className="flex flex-wrap items-start justify-between gap-4">
//           <div>
//             <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
//               {match?.title || "IND vs AUS — Live Demo T20"} · Inn {scoreboard.innings}
//             </p>
//             <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
//               {match?.teamA || "India"} vs {match?.teamB || "Australia"}
//             </h1>
//           </div>
//           <span
//             className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold ${connected
//               ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
//               : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
//               }`}
//           >
//             <span
//               className={`h-2 w-2 rounded-full ${connected ? "animate-pulse bg-emerald-600" : "bg-amber-500"
//                 }`}
//             />
//             {connected ? "Live Feed" : "Reconnecting..."}
//           </span>
//         </div>

//         <div className="mt-7 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
//           <div className="rounded-2xl border border-slate-200/70 bg-[#f8faf9] p-4">
//             <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
//               Score
//             </p>
//             <p className="tabular-nums mt-1.5 text-3xl font-bold text-slate-900">
//               {scoreboard.runs}/{scoreboard.wickets}
//             </p>
//           </div>
//           <div className="rounded-2xl border border-slate-200/70 bg-[#f8faf9] p-4">
//             <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
//               Overs
//             </p>
//             <p className="tabular-nums mt-1.5 text-3xl font-bold text-slate-900">
//               {scoreboard.overs}
//             </p>
//           </div>
//           <div className="rounded-2xl border border-slate-200/70 bg-[#f8faf9] p-4">
//             <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
//               Run Rate
//             </p>
//             <p className="tabular-nums mt-1.5 text-3xl font-bold text-slate-900">
//               {scoreboard.runRate.toFixed(2)}
//             </p>
//           </div>
//           <div className="rounded-2xl border border-slate-200/70 bg-[#f8faf9] p-4">
//             <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
//               Ball Seq
//             </p>
//             <p className="tabular-nums mt-1.5 text-3xl font-bold text-emerald-700">
//               #{scoreboard.lastSeq}
//             </p>
//           </div>
//         </div>

//         <div className="mt-6 flex flex-wrap gap-3">
//           <Link
//             href="/predict"
//             className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700"
//           >
//             Predictions &amp; Leaderboard
//           </Link>
//           <Link
//             href="/chat"
//             className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
//           >
//             Join Fan Chat
//           </Link>
//         </div>
//       </section>

//       <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-[0_14px_40px_-30px_rgba(15,23,42,0.14)] sm:p-8">
//         <div className="flex items-center justify-between border-b border-slate-100 pb-4">
//           <div>
//             <h2 className="text-lg font-bold tracking-tight text-slate-900">
//               Ball-by-Ball Feed
//             </h2>
//             <p className="text-xs text-slate-400">
//               Sequence-ordered deliveries synced over WebSocket
//             </p>
//           </div>
//           <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
//             Latest {recentBalls.length}
//           </span>
//         </div>

//         {recentBalls.length === 0 ? (
//           <p className="py-10 text-center text-sm text-slate-400">
//             Waiting for the first delivery...
//           </p>
//         ) : (
//           <ul className="mt-3 divide-y divide-slate-100">
//             {recentBalls.map((b) => {
//               const badge = b.isWicket
//                 ? "bg-red-100 text-red-700 ring-1 ring-red-200"
//                 : b.runs === 6
//                   ? "bg-emerald-600 text-white"
//                   : b.runs === 4
//                     ? "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200"
//                     : "bg-slate-100 text-slate-700";

//               return (
//                 <li
//                   key={b.seq}
//                   className="flex items-start justify-between gap-4 py-3.5"
//                 >
//                   <div className="min-w-0">
//                     <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
//                       <span className="tabular-nums font-semibold text-slate-700">
//                         {b.over}.{b.ballInOver}
//                       </span>
//                       <span>·</span>
//                       <span>
//                         {b.bowler} to {b.batter}
//                       </span>
//                     </div>
//                     <p className="mt-1 text-sm text-slate-800">
//                       {b.commentary || `${b.runs} run(s)`}
//                     </p>
//                   </div>
//                   <span
//                     className={`tabular-nums shrink-0 rounded-full px-3 py-1 text-xs font-bold ${badge}`}
//                   >
//                     {b.isWicket ? "W" : b.runs}
//                   </span>
//                 </li>
//               );
//             })}
//           </ul>
//         )}
//       </section>
//     </div>
//   );
// }