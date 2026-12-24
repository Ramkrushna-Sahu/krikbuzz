import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { moderateChatMessage } from "@/lib/ai";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: matchId } = await context.params;
    const { searchParams } = new URL(req.url);

    const limitParam = Number(searchParams.get("limit") || 50);
    const limit = Number.isFinite(limitParam)
      ? Math.min(100, Math.max(1, limitParam))
      : 50;

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { currentCycle: true },
    });

    const cycleParam = searchParams.get("cycle");
    const activeCycle =
      cycleParam !== null && Number.isFinite(Number(cycleParam))
        ? Number(cycleParam)
        : match?.currentCycle ?? 1;

    const messages = (
      await prisma.chatMessage.findMany({
        where: { matchId, cycle: activeCycle },
        orderBy: { createdAt: "desc" },
        take: limit,
        select: {
          id: true,
          author: true,
          text: true,
          cycle: true,
          createdAt: true,
        },
      })
    ).reverse();

    return NextResponse.json(
      { cycle: activeCycle, messages },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET chat failed:", err);
    return NextResponse.json({ error: "Failed to load chat" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: matchId } = await context.params;
    const body = await req.json();
    const text = String(body?.text || "").trim();
    const author = String(body?.author || "Fan").trim().slice(0, 40);

    if (!text) {
      return NextResponse.json({ error: "Message cannot be empty" }, { status: 400 });
    }

    const mod = await moderateChatMessage(text);
    if (!mod.allowed) {
      return NextResponse.json(
        { error: mod.reason || "Message blocked by AI moderation" },
        { status: 400 }
      );
    }
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { currentCycle: true },
    });
    const cycle = match?.currentCycle ?? 1;

    const created = await prisma.chatMessage.create({
      data: { matchId, cycle, author, text },
      select: {
        id: true,
        author: true,
        text: true,
        cycle: true,
        createdAt: true,
      },
    });

    const broadcast = (globalThis as {
      __krikbuzzBroadcast?: (id: string, payload: unknown) => void;
    }).__krikbuzzBroadcast;
    broadcast?.(matchId, { type: "chat", cycle, message: created });

    return NextResponse.json({ message: created }, { status: 201 });
  } catch (err) {
    console.error("POST chat failed:", err);
    return NextResponse.json({ error: "Failed to send message" }, { status: 500 });
  }
}