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
  const runs = balls.reduce((sum, b) => sum + b.runs, 0);
  const wickets = balls.filter((b) => b.isWicket).length;
  const legalBalls = balls.filter((b) => isLegalBall(b.extraType)).length;

  const completedOvers = Math.floor(legalBalls / 6);
  const remainingBalls = legalBalls % 6;
  const oversDisplay = `${completedOvers}.${remainingBalls}`;
  const runRate =
    legalBalls > 0 ? Number(((runs / legalBalls) * 6).toFixed(2)) : 0;

  return {
    runs,
    wickets,
    legalBalls,
    overs: oversDisplay,
    runRate,
    lastSeq: balls.length > 0 ? balls[balls.length - 1].seq : 0,
  };
}