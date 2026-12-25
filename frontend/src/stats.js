export function phaseOf(match, balls) {
  const score = balls.at(-1)?.score;
  if (match?.status === 'completed' || (score && (score.wickets >= 10 || score.legal >= 120))) return 'completed';
  if (balls.length || match?.status === 'live') return 'live';
  return 'upcoming';
}

export function latestOver(balls) {
  if (!balls.length) return { title: 'This over', overNumber: 1, runs: 0, balls: [] };
  const overNumber = balls.at(-1).overNumber;
  const finished = balls.at(-1).score?.legal % 6 === 0 && balls.at(-1).outcome !== 'wd' && balls.at(-1).outcome !== 'nb';
  const overBalls = balls.filter((ball) => ball.overNumber === overNumber);
  const runs = overBalls.reduce((sum, ball) => sum + (ball.runs || 0), 0);
  return {
    title: finished ? `Over ${overNumber} complete` : `Over ${overNumber}`,
    overNumber,
    runs,
    balls: overBalls,
  };
}

export function overTotals(balls) {
  const map = new Map();
  for (const ball of balls) {
    const key = ball.overNumber;
    if (!key) continue;
    const entry = map.get(key) || { over: key, runs: 0, wickets: 0, boundaries: 0 };
    entry.runs += ball.runs || 0;
    if (ball.outcome === 'W') entry.wickets += 1;
    if (ball.outcome === '4' || ball.outcome === '6') entry.boundaries += 1;
    map.set(key, entry);
  }
  return [...map.values()].sort((a, b) => a.over - b.over);
}

export function boundaryCounts(balls) {
  let fours = 0;
  let sixes = 0;
  let dots = 0;
  for (const ball of balls) {
    if (ball.outcome === '4') fours += 1;
    else if (ball.outcome === '6') sixes += 1;
    else if (ball.outcome === '0') dots += 1;
  }
  return { fours, sixes, dots };
}

export function projectedScore(score) {
  if (!score?.legal || score.legal >= 120) return null;
  return Math.round((score.runs * 120) / score.legal);
}

export function battingCard(score) {
  if (!score?.batters) return [];
  return score.batters
    .map((batter, index) => ({ ...batter, n: index + 1 }))
    .filter((batter) => batter.balls > 0 || batter.out || batter.n === score.striker || batter.n === score.nonStriker);
}

export function bowlingCard(balls) {
  const rows = new Map();
  for (const ball of balls) {
    const row = rows.get(ball.bowler) || { name: ball.bowler, runs: 0, balls: 0, wickets: 0 };
    row.runs += ball.runs || 0;
    if (ball.outcome !== 'wd' && ball.outcome !== 'nb') row.balls += 1;
    if (ball.outcome === 'W') row.wickets += 1;
    rows.set(ball.bowler, row);
  }
  return [...rows.values()];
}

export function oversText(legalBalls) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function ballClass(outcome) {
  if (outcome === 'W') return 'bg-rose-600 text-white ring-1 ring-rose-700/20';
  if (outcome === '6') return 'bg-emerald-900 text-emerald-50 ring-1 ring-emerald-950/30';
  if (outcome === '4') return 'bg-emerald-600 text-white ring-1 ring-emerald-700/20';
  if (outcome === 'wd' || outcome === 'nb') return 'bg-amber-100 text-amber-950 ring-1 ring-amber-300/80';
  if (outcome === '0') return 'bg-slate-100 text-slate-600 ring-1 ring-slate-200/80';
  return 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200/80';
}

export function ballText(outcome) {
  if (outcome === 'wd') return 'Wd';
  if (outcome === 'nb') return 'Nb';
  return outcome;
}

export function outcomeLabel(outcome) {
  if (outcome === 'W') return 'Wicket';
  if (outcome === 'wd') return 'Wide';
  if (outcome === 'nb') return 'No-ball';
  if (outcome === '4') return 'Four';
  if (outcome === '6') return 'Six';
  if (outcome === '0') return 'Dot ball';
  return `${outcome} run${outcome === '1' ? '' : 's'}`;
}

export function choiceLabel(choice) {
  if (choice === '0-5') return '0–5 runs';
  if (choice === '6-10') return '6–10 runs';
  return '11+ runs';
}
