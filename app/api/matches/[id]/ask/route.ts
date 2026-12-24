import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { askTheMatchLLM } from "@/lib/ai";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: matchId } = await context.params;
    const body = await req.json();
    const question = String(body?.question || "").trim();

    if (!question) {
      return NextResponse.json(
        { error: "Please enter a question" },
        { status: 400 }
      );
    }

    const [match, balls] = await Promise.all([
      prisma.match.findUnique({
        where: { id: matchId },
        select: { title: true, teamA: true, teamB: true, status: true, oversLimit: true },
      }),
      prisma.ball.findMany({
        where: { matchId },
        orderBy: { seq: "desc" },
        take: 25,
        select: {
          seq: true,
          innings: true,
          over: true,
          ballInOver: true,
          runs: true,
          isWicket: true,
          batter: true,
          bowler: true,
          commentary: true,
        },
      }),
    ]);

    const recentBalls = balls.reverse();
    const innings1 = recentBalls.filter((b) => b.innings === 1);
    const innings2 = recentBalls.filter((b) => b.innings === 2);

    const summarize = (list: typeof recentBalls) => ({
      runs: list.reduce((s, b) => s + b.runs, 0),
      wickets: list.filter((b) => b.isWicket).length,
      latestOver: list.length ? `${list[list.length - 1].over}.${list[list.length - 1].ballInOver}` : "0.0",
    });

    const matchContext = JSON.stringify({
      match,
      recentSampleNote: "Stats below are computed from the latest 25 balls in DB.",
      innings1Recent: summarize(innings1),
      innings2Recent: summarize(innings2),
      recentBalls,
    });

    const answer = await askTheMatchLLM(question, matchContext);
    return NextResponse.json({ answer });
  } catch (err) {
    console.error("POST /api/matches/[id]/ask failed:", err);
    return NextResponse.json(
      { error: "Failed to answer question" },
      { status: 500 }
    );
  }
}