import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";

const predictionSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(1).max(20),
  bucket: z.enum(["0-5", "6-10", "11+"]),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id: matchId } = await context.params;
    const body = await req.json();
    const parsed = predictionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid prediction payload. bucket must be 0-5, 6-10, or 11+" },
        { status: 400 }
      );
    }

    const { innings, over, bucket } = parsed.data;

    // 1. Check if over has already started (lock check)
    const startedBall = await prisma.ball.findFirst({
      where: { matchId, innings, over },
      select: { id: true },
    });

    if (startedBall) {
      return NextResponse.json(
        { error: `Predictions locked: innings ${innings}, over ${over} already started` },
        { status: 409 }
      );
    }

    // 2. Create prediction (unique constraint prevents double predictions)
    const prediction = await prisma.prediction.create({
      data: {
        matchId,
        userId: user.userId,
        innings,
        over,
        bucket,
      },
    });

    return NextResponse.json({ prediction }, { status: 201 });
  } catch (err: any) {
    if (err?.code === "P2002") {
      return NextResponse.json(
        { error: "You already predicted for this over" },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Failed to save prediction" },
      { status: 500 }
    );
  }
}