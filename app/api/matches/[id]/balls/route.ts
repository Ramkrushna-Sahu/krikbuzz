import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const sinceParam = req.nextUrl.searchParams.get("since");
    const since = sinceParam !== null ? Number(sinceParam) : -1;

    if (Number.isNaN(since)) {
      return NextResponse.json(
        { error: "Invalid since parameter" },
        { status: 400 }
      );
    }

    const balls = await prisma.ball.findMany({
      where: {
        matchId: id,
        ...(since >= 0 ? { seq: { gt: since } } : {}),
      },
      orderBy: { seq: "asc" },
    });

    return NextResponse.json({ balls });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch balls" },
      { status: 500 }
    );
  }
}