import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
    _req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id: matchId } = await context.params;

        const grouped = await prisma.prediction.groupBy({
            by: ["userId"],
            where: {
                matchId,
                points: { not: null },
            },
            _sum: {
                points: true,
            },
            _count: {
                id: true,
            },
            orderBy: {
                _sum: {
                    points: "desc",
                },
            },
        });

        const userIds = grouped.map((g: any) => g.userId);
        const users = await prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, name: true, email: true },
        });

        const userMap = new Map<string, { id: string; name: string; email: string }>(
            users.map((u:any) => [u.id, u])
        );

        const leaderboard = grouped.map((g:any, idx: any) => ({
            rank: idx + 1,
            userId: g.userId,
            name: userMap.get(g.userId)?.name ?? "Fan",
            points: g._sum.points ?? 0,
            predictionsCount: g._count.id,
        }));

        return NextResponse.json({ leaderboard });
    } catch {
        return NextResponse.json(
            { error: "Failed to fetch leaderboard" },
            { status: 500 }
        );
    }
}