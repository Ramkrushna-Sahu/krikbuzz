import "dotenv/config";
import { createServer } from "http";
import { parse } from "url";
import next from "next";
import { WebSocketServer, WebSocket } from "ws";
import { PrismaClient } from "@prisma/client";

const dev = process.env.NODE_ENV !== "production";
const hostname = "0.0.0.0";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();
const prisma = new PrismaClient();

// Shared in-memory cache map across server.mjs and Next.js route handlers
const ballsCache =
  globalThis.krikbuzzBallsCache ??
  (globalThis.krikbuzzBallsCache = new Map());

function invalidateBallsCache(matchId) {
  for (const key of ballsCache.keys()) {
    if (key.startsWith(`${matchId}:`)) {
      ballsCache.delete(key);
    }
  }
}

// Track connected WS clients per matchId
/** @type {Map<string, Set<WebSocket>>} */
const matchClients = new Map();

function addClient(matchId, ws) {
  if (!matchClients.has(matchId)) {
    matchClients.set(matchId, new Set());
  }
  matchClients.get(matchId).add(ws);
}

function removeClient(matchId, ws) {
  const set = matchClients.get(matchId);
  if (!set) return;
  set.delete(ws);
  if (set.size === 0) matchClients.delete(matchId);
}

export function broadcastToMatch(matchId, payload) {
  const set = matchClients.get(matchId);
  if (!set || set.size === 0) return;
  const data = JSON.stringify(payload);
  for (const client of set) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  }
}

// Make broadcast reachable from Next.js API routes (for chat & admin /simulate)
globalThis.__krikbuzzBroadcast = broadcastToMatch;

const BATTERS = ["R. Sharma", "V. Kohli", "S. Gill", "S. Yadav", "H. Pandya", "R. Jadeja"];
const BOWLERS = ["M. Starc", "P. Cummins", "J. Hazlewood", "A. Zampa"];

function getBucket(runs) {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

function scoreBucket(predicted, actualRuns) {
  const order = ["0-5", "6-10", "11+"];
  const pIdx = order.indexOf(predicted);
  const aIdx = order.indexOf(getBucket(actualRuns));
  if (pIdx === -1) return 0;
  const diff = Math.abs(pIdx - aIdx);
  return diff === 0 ? 10 : diff === 1 ? 3 : 0;
}

function fallbackCommentary(ball) {
  if (ball.isWicket) return `WICKET! ${ball.bowler} strikes — ${ball.batter} has to walk back.`;
  if (ball.runs === 6) return `SIX! Massive hit from ${ball.batter} off ${ball.bowler}.`;
  if (ball.runs === 4) return `FOUR! Crisp boundary by ${ball.batter} off ${ball.bowler}.`;
  if (ball.runs === 0) return `Dot ball from ${ball.bowler}, tight line to ${ball.batter}.`;
  return `${ball.runs} run${ball.runs > 1 ? "s" : ""} taken by ${ball.batter} off ${ball.bowler}.`;
}

async function ensureMatchExists(matchId) {
  await prisma.match.upsert({
    where: { id: matchId },
    update: {},
    create: {
      id: matchId,
      title: "IND vs AUS — Live Demo T20",
      teamA: "India",
      teamB: "Australia",
      oversLimit: 20,
      status: "LIVE",
      currentCycle: 1,
    },
  });
}

async function scoreCompletedOver(matchId, innings, over) {
  const overBalls = await prisma.ball.findMany({
    where: { matchId, innings, over },
  });
  const totalRuns = overBalls.reduce((s, b) => s + b.runs, 0);

  const pending = await prisma.prediction.findMany({
    where: { matchId, innings, over, points: null },
  });

  for (const p of pending) {
    await prisma.prediction.update({
      where: { id: p.id },
      data: { points: scoreBucket(p.bucket, totalRuns) },
    });
  }
}

async function simulateOneBall(matchId = "demo") {
  await ensureMatchExists(matchId);

  const lastBall = await prisma.ball.findFirst({
    where: { matchId },
    orderBy: { seq: "desc" },
  });

  // Reset demo match after 20 overs of innings 2 so scores and overs don't snowball
  const shouldResetDemo =
    matchId === "demo" &&
    lastBall &&
    lastBall.innings === 2 &&
    lastBall.over >= 20 &&
    lastBall.ballInOver === 6;

  if (shouldResetDemo) {
    const updatedMatch = await prisma.match.update({
      where: { id: matchId },
      data: { currentCycle: { increment: 1 } },
      select: { currentCycle: true },
    });

    await prisma.ball.deleteMany({ where: { matchId } });
    invalidateBallsCache(matchId);
    broadcastToMatch(matchId, {
      type: "reset",
      matchId,
      cycle: updatedMatch.currentCycle,
    });
    return simulateOneBall(matchId);
  }

  const nextSeq = (lastBall?.seq ?? 0) + 1;
  let innings = lastBall?.innings ?? 1;
  let over = lastBall?.over ?? 1;
  let ballInOver = lastBall?.ballInOver ?? 0;

  // Move to next ball / over / loop match after 20 overs
  if (ballInOver >= 6) {
    over += 1;
    ballInOver = 1;
    if (over > 20) {
      over = 1;
      innings = innings === 1 ? 2 : 1;
    }
  } else {
    ballInOver += 1;
  }

  // Random realistic cricket outcome
  const r = Math.random();
  let runs = 0;
  let isWicket = false;
  if (r < 0.06) {
    isWicket = true;
    runs = 0;
  } else if (r < 0.14) {
    runs = 6;
  } else if (r < 0.28) {
    runs = 4;
  } else if (r < 0.48) {
    runs = 2;
  } else if (r < 0.78) {
    runs = 1;
  } else {
    runs = 0;
  }

  const batter = BATTERS[Math.floor(nextSeq / 3) % BATTERS.length];
  const bowler = BOWLERS[(over - 1) % BOWLERS.length];

  const baseBall = {
    matchId,
    seq: nextSeq,
    innings,
    over,
    ballInOver,
    runs,
    isWicket,
    extraType: null,
    batter,
    bowler,
  };

  const commentary = fallbackCommentary(baseBall);

  const created = await prisma.ball.create({
    data: { ...baseBall, commentary },
  });

  invalidateBallsCache(matchId);

  // Broadcast immediately (never blocked by AI)
  broadcastToMatch(matchId, {
    type: "ball",
    seq: created.seq,
    ball: created,
  });

  // If over finished, score pending predictions for that over
  if (created.ballInOver === 6) {
    scoreCompletedOver(matchId, created.innings, created.over).catch((err) =>
      console.error("Prediction scoring error:", err)
    );
  }

  return created;
}

globalThis.__krikbuzzSimulateBall = simulateOneBall;

app.prepare().then(() => {
  const server = createServer((req, res) => {
    const parsedUrl = parse(req.url, true);
    handle(req, res, parsedUrl);
  });

  const wss = new WebSocketServer({ noServer: true });

  const upgradeHandler = app.getUpgradeHandler();

  server.on("upgrade", (req, socket, head) => {
    const { pathname, query } = parse(req.url || "", true);
    if (pathname === "/ws") {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, query);
      });
    } else if (dev && pathname?.startsWith("/_next/")) {
      upgradeHandler(req, socket, head);
    } else {
      socket.destroy();
    }
  });

  wss.on("connection", async (ws, query) => {
    const matchId = String(query.matchId || "demo");
    const rawSince = query.since;
    const since = rawSince === undefined ? -1 : Number(rawSince);

    addClient(matchId, ws);

    try {
      if (Number.isFinite(since) && since >= 0) {
        const missed = await prisma.ball.findMany({
          where: { matchId, seq: { gt: since } },
          orderBy: { seq: "asc" },
          take: 100,
        });
        for (const ball of missed) {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "ball", seq: ball.seq, ball }));
          }
        }
      }
    } catch (err) {
      console.error("WS replay error:", err);
    }

    ws.on("close", () => removeClient(matchId, ws));
    ws.on("error", () => removeClient(matchId, ws));
  });

  // Always-live demo ball simulator every 3 seconds
  let simRunning = false;
  const simTimer = setInterval(async () => {
    if (simRunning) return;
    simRunning = true;
    try {
      await simulateOneBall("demo");
    } catch (err) {
      console.error("Simulator tick error:", err);
    } finally {
      simRunning = false;
    }
  }, 3000);

  const shutdown = async () => {
    clearInterval(simTimer);
    wss.close();
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  server.listen(port, hostname, () => {
    console.log(`> Krikbuzz Live ready on http://${hostname}:${port} (WS at /ws)`);
  });
});




// import "dotenv/config";
// import { createServer } from "http";
// import { parse } from "url";
// import next from "next";
// import { WebSocketServer, WebSocket } from "ws";
// import { PrismaClient } from "@prisma/client";
// import {invalidateBallsCache} from '@lib/prisma';

// const dev = process.env.NODE_ENV !== "production";
// const hostname = "0.0.0.0";
// const port = parseInt(process.env.PORT || "3000", 10);

// const app = next({ dev, hostname, port });
// const handle = app.getRequestHandler();
// const prisma = new PrismaClient();

// // Track connected WS clients per matchId
// /** @type {Map<string, Set<WebSocket>>} */
// const matchClients = new Map();

// function addClient(matchId, ws) {
//   if (!matchClients.has(matchId)) {
//     matchClients.set(matchId, new Set());
//   }
//   matchClients.get(matchId).add(ws);
// }

// function removeClient(matchId, ws) {
//   const set = matchClients.get(matchId);
//   if (!set) return;
//   set.delete(ws);
//   if (set.size === 0) matchClients.delete(matchId);
// }

// export function broadcastToMatch(matchId, payload) {
//   const set = matchClients.get(matchId);
//   if (!set || set.size === 0) return;
//   const data = JSON.stringify(payload);
//   for (const client of set) {
//     if (client.readyState === WebSocket.OPEN) {
//       client.send(data);
//     }
//   }
// }

// // Make broadcast reachable from Next.js API routes (for chat & admin /simulate)
// globalThis.__krikbuzzBroadcast = broadcastToMatch;

// const BATTERS = ["R. Sharma", "V. Kohli", "S. Gill", "S. Yadav", "H. Pandya", "R. Jadeja"];
// const BOWLERS = ["M. Starc", "P. Cummins", "J. Hazlewood", "A. Zampa"];

// function getBucket(runs) {
//   if (runs <= 5) return "0-5";
//   if (runs <= 10) return "6-10";
//   return "11+";
// }

// function scoreBucket(predicted, actualRuns) {
//   const order = ["0-5", "6-10", "11+"];
//   const pIdx = order.indexOf(predicted);
//   const aIdx = order.indexOf(getBucket(actualRuns));
//   if (pIdx === -1) return 0;
//   const diff = Math.abs(pIdx - aIdx);
//   return diff === 0 ? 10 : diff === 1 ? 3 : 0;
// }

// function fallbackCommentary(ball) {
//   if (ball.isWicket) return `WICKET! ${ball.bowler} strikes — ${ball.batter} has to walk back.`;
//   if (ball.runs === 6) return `SIX! Massive hit from ${ball.batter} off ${ball.bowler}.`;
//   if (ball.runs === 4) return `FOUR! Crisp boundary by ${ball.batter} off ${ball.bowler}.`;
//   if (ball.runs === 0) return `Dot ball from ${ball.bowler}, tight line to ${ball.batter}.`;
//   return `${ball.runs} run${ball.runs > 1 ? "s" : ""} taken by ${ball.batter} off ${ball.bowler}.`;
// }

// async function scoreCompletedOver(matchId, innings, over) {
//   const overBalls = await prisma.ball.findMany({
//     where: { matchId, innings, over },
//   });
//   const totalRuns = overBalls.reduce((s, b) => s + b.runs, 0);

//   const pending = await prisma.prediction.findMany({
//     where: { matchId, innings, over, points: null },
//   });

//   for (const p of pending) {
//     await prisma.prediction.update({
//       where: { id: p.id },
//       data: { points: scoreBucket(p.bucket, totalRuns) },
//     });
//   }
// }

// async function simulateOneBall(matchId = "demo") {
//   const lastBall = await prisma.ball.findFirst({
//     where: { matchId },
//     orderBy: { seq: "desc" },
//   });

//   // Reset demo match after 20 overs of innings 2 so scores and overs don't snowball
//   const shouldResetDemo =
//     matchId === "demo" &&
//     lastBall &&
//     lastBall.innings === 2 &&
//     lastBall.over >= 20 &&
//     lastBall.ballInOver === 6;

//   if (shouldResetDemo) {
//     await prisma.ball.deleteMany({ where: { matchId } });
//     broadcastToMatch(matchId, { type: "reset", matchId });
//     return simulateOneBall(matchId);
//   }

//   const nextSeq = (lastBall?.seq ?? 0) + 1;
//   let innings = lastBall?.innings ?? 1;
//   let over = lastBall?.over ?? 1;
//   let ballInOver = lastBall?.ballInOver ?? 0;

//   // Move to next ball / over / loop match after 20 overs
//   if (ballInOver >= 6) {
//     over += 1;
//     ballInOver = 1;
//     if (over > 20) {
//       over = 1;
//       innings = innings === 1 ? 2 : 1;
//     }
//   } else {
//     ballInOver += 1;
//   }

//   // Random realistic cricket outcome
//   const r = Math.random();
//   let runs = 0;
//   let isWicket = false;
//   if (r < 0.06) {
//     isWicket = true;
//     runs = 0;
//   } else if (r < 0.14) {
//     runs = 6;
//   } else if (r < 0.28) {
//     runs = 4;
//   } else if (r < 0.48) {
//     runs = 2;
//   } else if (r < 0.78) {
//     runs = 1;
//   } else {
//     runs = 0;
//   }

//   const batter = BATTERS[Math.floor(nextSeq / 3) % BATTERS.length];
//   const bowler = BOWLERS[(over - 1) % BOWLERS.length];

//   const baseBall = {
//     matchId,
//     seq: nextSeq,
//     innings,
//     over,
//     ballInOver,
//     runs,
//     isWicket,
//     extraType: null,
//     batter,
//     bowler,
//   };

//   const commentary = fallbackCommentary(baseBall);

//   const created = await prisma.ball.create({
//     data: { ...baseBall, commentary },
//   });

//   // Broadcast immediately (never blocked by AI)
//   broadcastToMatch(matchId, {
//     type: "ball",
//     seq: created.seq,
//     ball: created,
//   });

//   // If over finished, score pending predictions for that over
//   if (created.ballInOver === 6) {
//     scoreCompletedOver(matchId, created.innings, created.over).catch((err) =>
//       console.error("Prediction scoring error:", err)
//     );
//   }

//   return created;
// }

// globalThis.__krikbuzzSimulateBall = simulateOneBall;

// app.prepare().then(() => {
//   const server = createServer((req, res) => {
//     const parsedUrl = parse(req.url, true);
//     handle(req, res, parsedUrl);
//   });

//   const wss = new WebSocketServer({ noServer: true });

//   const upgradeHandler = app.getUpgradeHandler();

//   server.on("upgrade", (req, socket, head) => {
//     const { pathname, query } = parse(req.url || "", true);
//     if (pathname === "/ws") {
//       wss.handleUpgrade(req, socket, head, (ws) => {
//         wss.emit("connection", ws, query);
//       });
//     } else if (dev && pathname?.startsWith("/_next/")) {
//       upgradeHandler(req, socket, head);
//     } else {
//       socket.destroy();
//     }
//   });

//   wss.on("connection", async (ws, query) => {
//     const matchId = String(query.matchId || "demo");
//     const rawSince = query.since;
//     const since = rawSince === undefined ? -1 : Number(rawSince);

//     addClient(matchId, ws);

//     try {
//       if (Number.isFinite(since) && since >= 0) {
//         // Inside simulateOneBall after deleteMany:
//         invalidateBallsCache(matchId);

//         // Inside simulateOneBall after ball.create:
//         invalidateBallsCache(matchId);
//         const missed = await prisma.ball.findMany({
//           where: { matchId, seq: { gt: since } },
//           orderBy: { seq: "asc" },
//           take: 100,
//         });
//         for (const ball of missed) {
//           if (ws.readyState === WebSocket.OPEN) {
//             ws.send(JSON.stringify({ type: "ball", seq: ball.seq, ball }));
//           }
//         }
//       }
//     } catch (err) {
//       console.error("WS replay error:", err);
//     }

//     ws.on("close", () => removeClient(matchId, ws));
//     ws.on("error", () => removeClient(matchId, ws));
//   });

//   // Always-live demo ball simulator every 3 seconds
//   let simRunning = false;
//   const simTimer = setInterval(async () => {
//     if (simRunning) return;
//     simRunning = true;
//     try {
//       await simulateOneBall("demo");
//     } catch (err) {
//       console.error("Simulator tick error:", err);
//     } finally {
//       simRunning = false;
//     }
//   }, 3000);

//   const shutdown = async () => {
//     clearInterval(simTimer);
//     wss.close();
//     server.close(async () => {
//       await prisma.$disconnect();
//       process.exit(0);
//     });
//   };
//   process.on("SIGINT", shutdown);
//   process.on("SIGTERM", shutdown);

//   server.listen(port, hostname, () => {
//     console.log(`> Krikbuzz Live ready on http://${hostname}:${port} (WS at /ws)`);
//   });
// });