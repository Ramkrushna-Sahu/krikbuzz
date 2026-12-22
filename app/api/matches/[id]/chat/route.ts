import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { moderateChatMessage } from "@/lib/ai";

const chatSchema = z.object({
  text: z.string().min(1).max(300),
});

// In-memory sliding window: userId -> timestamps (ms)
const rateLimitMap = new Map<string, number[]>();
const WINDOW_MS = 10_000;
const MAX_MESSAGES = 5;

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const timestamps = (rateLimitMap.get(userId) || []).filter(
    (t) => now - t < WINDOW_MS
  );
  if (timestamps.length >= MAX_MESSAGES) {
    rateLimitMap.set(userId, timestamps);
    return false;
  }
  timestamps.push(now);
  rateLimitMap.set(userId, timestamps);
  return true;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: matchId } = await context.params;
    const messages = await prisma.chatMessage.findMany({
      where: { matchId },
      orderBy: { createdAt: "asc" },
      take: 50,
      include: {
        user: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({
      messages: messages.map((m :any) => ({
        id: m.id,
        matchId: m.matchId,
        userId: m.userId,
        userName: m.user.name,
        text: m.text,
        createdAt: m.createdAt,
      })),
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch chat messages" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!checkRateLimit(user.userId)) {
    return NextResponse.json(
      { error: "Rate limit exceeded: max 5 messages per 10 seconds" },
      { status: 429 }
    );
  }

  try {
    const { id: matchId } = await context.params;
    const body = await req.json();
    const parsed = chatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid message text" },
        { status: 400 }
      );
    }

    const text = parsed.data.text.trim();

    // AI moderation (blocks abuse with HTTP 422)
    const moderation = await moderateChatMessage(text);
    if (!moderation.allowed) {
      return NextResponse.json(
        { error: moderation.reason || "Message blocked by moderation" },
        { status: 422 }
      );
    }

    const saved = await prisma.chatMessage.create({
      data: {
        matchId,
        userId: user.userId,
        text,
      },
    });

    const payload = {
      id: saved.id,
      matchId: saved.matchId,
      userId: saved.userId,
      userName: user.name,
      text: saved.text,
      createdAt: saved.createdAt,
    };

    const broadcast = (globalThis as any).__krikbuzzBroadcast;
    if (typeof broadcast === "function") {
      broadcast(matchId, { type: "chat", message: payload });
    }

    return NextResponse.json({ message: payload }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to post chat message" },
      { status: 500 }
    );
  }
}