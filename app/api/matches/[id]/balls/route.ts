import { NextRequest, NextResponse } from "next/server";
import { getCachedBalls, prisma, setCachedBalls } from "@/lib/prisma";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: matchId } = await context.params;
    const { searchParams } = new URL(req.url);
    const sinceParam = searchParams.get("since");
    const limitParam = Number(searchParams.get("limit") || 60);
    const limit = Number.isFinite(limitParam)
      ? Math.min(200, Math.max(1, limitParam))
      : 60;

    const since = sinceParam !== null ? Number(sinceParam) : null;
    const cacheKey = `${matchId}:since=${since ?? "latest"}:limit=${limit}`;

    const cached = getCachedBalls(cacheKey);
    if (cached) {
      return NextResponse.json(
        { balls: cached, cached: true },
        { headers: { "Cache-Control": "public, max-age=2" } }
      );
    }

    const balls =
      since !== null && Number.isFinite(since)
        ? await prisma.ball.findMany({
            where: { matchId, seq: { gt: since } },
            orderBy: { seq: "asc" },
            take: limit,
          })
        : (
            await prisma.ball.findMany({
              where: { matchId },
              orderBy: { seq: "desc" },
              take: limit,
            })
          ).reverse();

    setCachedBalls(cacheKey, balls, 2500);

    return NextResponse.json(
      { balls, cached: false },
      { headers: { "Cache-Control": "public, max-age=2" } }
    );
  } catch (err) {
    console.error("GET /api/matches/[id]/balls failed:", err);
    return NextResponse.json({ error: "Failed to load balls" }, { status: 500 });
  }
}



// import { NextRequest, NextResponse } from "next/server";
// import { prisma } from "@/lib/prisma";

// export async function GET(
//   req: NextRequest,
//   context: { params: Promise<{ id: string }> }
// ) {
//   try {
//     const { id } = await context.params;
//     const sinceParam = req.nextUrl.searchParams.get("since");
//     const since = sinceParam !== null ? Number(sinceParam) : -1;

//     if (Number.isNaN(since)) {
//       return NextResponse.json(
//         { error: "Invalid since parameter" },
//         { status: 400 }
//       );
//     }

//     const balls = await prisma.ball.findMany({
//       where: {
//         matchId: id,
//         ...(since >= 0 ? { seq: { gt: since } } : {}),
//       },
//       orderBy: { seq: "asc" },
//     });

//     return NextResponse.json({ balls });
//   } catch {
//     return NextResponse.json(
//       { error: "Failed to fetch balls" },
//       { status: 500 }
//     );
//   }
// }