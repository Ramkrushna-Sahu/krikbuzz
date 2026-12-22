import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { computeScoreboard } from "@/lib/cricket";

export async function GET() {
  try {
    const matches = await prisma.match.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        balls: {
          orderBy: { seq: "asc" },
        },
      },
    });

    const formatted = matches.map((m : any) => ({
      id: m.id,
      title: m.title,
      teamA: m.teamA,
      teamB: m.teamB,
      oversLimit: m.oversLimit,
      status: m.status,
      scoreboard: computeScoreboard(m.balls),
    }));

    return NextResponse.json({ matches: formatted });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch matches" },
      { status: 500 }
    );
  }
}