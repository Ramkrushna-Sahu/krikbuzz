import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: admin only" }, { status: 403 });
  }

  try {
    const { id: matchId } = await context.params;
    const simulateBall = (globalThis as any).__krikbuzzSimulateBall;

    if (typeof simulateBall !== "function") {
      return NextResponse.json(
        { error: "Simulator not initialized" },
        { status: 500 }
      );
    }

    const ball = await simulateBall(matchId);
    return NextResponse.json({ ball }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to simulate ball" },
      { status: 500 }
    );
  }
}