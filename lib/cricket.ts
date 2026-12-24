export type BallRecord = {
  seq: number;
  innings: number;
  over: number;
  ballInOver: number;
  runs: number;
  isWicket: boolean;
  extraType: string | null;
  batter: string;
  bowler: string;
  commentary?: string | null;
};

export function isLegalBall(extraType: string | null | undefined): boolean {
  return extraType !== "wide" && extraType !== "noball";
}

export function getBucketForRuns(runs: number): "0-5" | "6-10" | "11+" {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

export function scorePredictionBucket(
  predicted: string,
  actualRuns: number
): number {
  const order = ["0-5", "6-10", "11+"];
  const actual = getBucketForRuns(actualRuns);
  const pIdx = order.indexOf(predicted);
  const aIdx = order.indexOf(actual);
  if (pIdx === -1) return 0;
  const diff = Math.abs(pIdx - aIdx);
  if (diff === 0) return 10;
  if (diff === 1) return 3;
  return 0;
}

export function computeScoreboard(balls: BallRecord[]) {
  const lastSeq = balls.length > 0 ? balls[balls.length - 1].seq : 0;
  const currentInnings = balls.length > 0 ? balls[balls.length - 1].innings : 1;
  const inningsBalls = balls.filter((b) => b.innings === currentInnings);

  const runs = inningsBalls.reduce((sum, b) => sum + b.runs, 0);
  const wickets = inningsBalls.filter((b) => b.isWicket).length;
  const legalBalls = inningsBalls.filter((b) => !b.extraType).length;

  const completedOvers = Math.floor(legalBalls / 6);
  const ballsInCurrentOver = legalBalls % 6;
  const overs = `${completedOvers}.${ballsInCurrentOver}`;
  const oversDecimal = legalBalls / 6;
  const runRate = oversDecimal > 0 ? runs / oversDecimal : 0;

  return {
    innings: currentInnings,
    runs,
    wickets,
    overs,
    runRate,
    lastSeq,
    totalBalls: balls.length,
  };
}