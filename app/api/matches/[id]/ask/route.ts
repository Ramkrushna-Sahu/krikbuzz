import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { computeScoreboard } from "@/lib/cricket";
import { askTheMatchLLM } from "@/lib/ai";

const askSchema = z.object({
  question: z.string().min(1).max(300),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: matchId } = await context.params;
    const body = await req.json();
    const parsed = askSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid question payload" },
        { status: 400 }
      );
    }

    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }

    const balls = await prisma.ball.findMany({
      where: { matchId },
      orderBy: { seq: "asc" },
    });

    const scoreboard = computeScoreboard(balls);

    // Aggregate batter runs & bowler wickets from stored balls only
    const batterRuns: Record<string, number> = {};
    const bowlerWickets: Record<string, number> = {};

    for (const b of balls) {
      batterRuns[b.batter] = (batterRuns[b.batter] || 0) + b.runs;
      if (b.isWicket) {
        bowlerWickets[b.bowler] = (bowlerWickets[b.bowler] || 0) + 1;
      }
    }

    const topScorerEntry = Object.entries(batterRuns).sort((a, b) => b[1] - a[1])[0];
    const topBowlerEntry = Object.entries(bowlerWickets).sort((a, b) => b[1] - a[1])[0];

    const contextData = {
      matchTitle: match.title,
      teams: [match.teamA, match.teamB],
      totalBallsRecorded: balls.length,
      scoreboard,
      batterRuns,
      topScorer: topScorerEntry
        ? { batter: topScorerEntry[0], runs: topScorerEntry[1] }
        : null,
      bowlerWickets,
      topBowler: topBowlerEntry
        ? { bowler: topBowlerEntry[0], wickets: topBowlerEntry[1] }
        : null,
      last5Balls: balls.slice(-5).map((b : any) => ({
        seq: b.seq,
        over: `${b.over - 1}.${b.ballInOver}`,
        batter: b.batter,
        bowler: b.bowler,
        runs: b.runs,
        isWicket: b.isWicket,
      })),
    };

    const answer = await askTheMatchLLM(
      parsed.data.question.trim(),
      JSON.stringify(contextData)
    );

    return NextResponse.json({ answer });
  } catch {
    return NextResponse.json(
      { error: "Failed to answer question" },
      { status: 500 }
    );
  }
}