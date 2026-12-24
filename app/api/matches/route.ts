import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const matches = await prisma.match.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        teamA: true,
        teamB: true,
        oversLimit: true,
        status: true,
      },
    });

    return NextResponse.json(
      { matches },
      {
        headers: {
          "Cache-Control": "public, s-maxage=5, stale-while-revalidate=15",
        },
      }
    );
  } catch (err) {
    console.error("GET /api/matches failed:", err);
    return NextResponse.json({ error: "Failed to load matches" }, { status: 500 });
  }
}

// import { NextResponse } from "next/server";
// import { prisma } from "@/lib/prisma";
// import { computeScoreboard } from "@/lib/cricket";

// export async function GET() {
//   try {
//     const matches = await prisma.match.findMany({
//       orderBy: { createdAt: "asc" },
//       include: {
//         balls: {
//           orderBy: { seq: "asc" },
//         },
//       },
//     });

//     const formatted = matches.map((m : any) => ({
//       id: m.id,
//       title: m.title,
//       teamA: m.teamA,
//       teamB: m.teamB,
//       oversLimit: m.oversLimit,
//       status: m.status,
//       scoreboard: computeScoreboard(m.balls),
//     }));

//     return NextResponse.json({ matches: formatted });
//   } catch {
//     return NextResponse.json(
//       { error: "Failed to fetch matches" },
//       { status: 500 }
//     );
//   }
// }