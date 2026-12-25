// Cricket rules for the demo match. Pure functions so the tests can run without a database.

export const BATTERS = [
  'Arjun Mehta', 'Kabir Shah', 'Rohan Das', 'Vivaan Rao', 'Dev Patel',
  'Ishaan Kapoor', 'Neil Joshi', 'Ayaan Khan', 'Reyansh Iyer', 'Aditya Nair', 'Vihaan Reddy',
];

export const BOWLERS = ['Kiran Malhotra', 'Samar Gupta', 'Farhan Ali', 'Omkar Bhat', 'Harsh Verma'];

export const BANDS = ['0-5', '6-10', '11+'];

const OUTCOMES = ['0', '0', '0', '1', '1', '1', '1', '2', '2', '3', '4', '4', '6', 'W', 'wd', 'nb'];

export const randomOutcome = () => OUTCOMES[Math.floor(Math.random() * OUTCOMES.length)];

export const isExtra = (outcome) => outcome === 'wd' || outcome === 'nb';

export function runsFromOutcome(outcome) {
  if (outcome === 'wd' || outcome === 'nb') return 1;
  if (outcome === 'W') return 0;
  return Number(outcome);
}

export const isOver = (score) => !!score && (score.wickets >= 10 || score.legal >= 120);

const freshBatter = (name) => ({ name, runs: 0, balls: 0, fours: 0, sixes: 0, out: false });

export const start = () => ({
  runs: 0,
  wickets: 0,
  legal: 0,
  extras: 0,
  striker: 1,
  nonStriker: 2,
  batters: BATTERS.map(freshBatter),
});

// The over a fan may still predict. The over currently being bowled is locked.
export function openOverNumber(legal) {
  if (legal >= 120) return null;
  const completedOvers = Math.floor(legal / 6);
  const overHasStarted = legal % 6 !== 0;
  const open = completedOvers + 1 + (overHasStarted ? 1 : 0);
  return open <= 20 ? open : null;
}

export function bandForRuns(runs) {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

// 10 for the right band, 3 for a neighbouring band, 0 otherwise.
export function pointsForPrediction(choice, actualBand) {
  const picked = BANDS.indexOf(choice);
  const actual = BANDS.indexOf(actualBand);
  if (picked < 0 || actual < 0) return 0;
  const distance = Math.abs(picked - actual);
  if (distance === 0) return 10;
  if (distance === 1) return 3;
  return 0;
}

export function bowlerForBall(legalBefore) {
  return BOWLERS[Math.floor(legalBefore / 6) % BOWLERS.length];
}

// Old score + one outcome = new score. Extras add a run and are bowled again.
export function applyBall(old, outcome) {
  const score = {
    ...old,
    batters: (old.batters || BATTERS.map(freshBatter)).map((batter) => ({ ...batter })),
  };
  const extra = isExtra(outcome);
  const runs = extra ? 1 : outcome === 'W' ? 0 : Number(outcome);
  score.runs += runs;
  if (extra) score.extras = (score.extras || 0) + runs;

  const batter = score.batters[score.striker - 1];
  if (!extra && batter) {
    batter.balls += 1;
    if (outcome === 'W') batter.out = true;
    else batter.runs += runs;
    if (outcome === '4') batter.fours += 1;
    if (outcome === '6') batter.sixes += 1;
  }

  if (!extra) score.legal += 1;
  if (outcome === 'W') {
    score.wickets += 1;
    score.striker = score.wickets + 2;
  }

  const swap = () => {
    [score.striker, score.nonStriker] = [score.nonStriker, score.striker];
  };
  if (!extra && runs % 2 === 1) swap();
  if (!extra && score.legal % 6 === 0 && score.legal < 120) swap();

  score.overs = `${Math.floor(score.legal / 6)}.${score.legal % 6}`;
  score.runRate = score.legal ? +((score.runs * 6) / score.legal).toFixed(2) : 0;
  return score;
}

export function matchFacts(balls, match = {}) {
  const last = balls.at(-1);
  const score = last?.score || start();
  const bowlers = new Map();
  const overRuns = new Map();
  let fours = 0;
  let sixes = 0;

  for (const ball of balls) {
    const name = ball.bowler || 'Unknown';
    const row = bowlers.get(name) || { name, legalBalls: 0, runs: 0, wickets: 0 };
    row.runs += ball.runs || 0;
    if (!isExtra(ball.outcome)) row.legalBalls += 1;
    if (ball.outcome === 'W') row.wickets += 1;
    bowlers.set(name, row);
    if (ball.overNumber) overRuns.set(ball.overNumber, (overRuns.get(ball.overNumber) || 0) + (ball.runs || 0));
    if (ball.outcome === '4') fours += 1;
    if (ball.outcome === '6') sixes += 1;
  }

  const batters = (score.batters || [])
    .filter((batter) => batter.balls > 0 || batter.out)
    .map((batter) => ({
      name: batter.name,
      runs: batter.runs,
      balls: batter.balls,
      fours: batter.fours || 0,
      sixes: batter.sixes || 0,
      out: !!batter.out,
    }));

  return {
    match: {
      id: match.id || 'demo',
      batting: match.team_a || 'Mumbai Mavericks',
      bowling: match.team_b || 'Delhi Dynamos',
      status: match.status || (isOver(score) ? 'completed' : balls.length ? 'live' : 'upcoming'),
      format: 'T20, Mumbai Mavericks bat first for one innings',
    },
    score: {
      runs: score.runs,
      wickets: score.wickets,
      overs: score.overs || '0.0',
      runRate: score.runRate || 0,
      extras: score.extras || 0,
      legalBalls: score.legal || 0,
    },
    striker: score.batters?.[score.striker - 1]?.name || null,
    nonStriker: score.batters?.[score.nonStriker - 1]?.name || null,
    currentBowler: last?.bowler || null,
    batters,
    bowlers: [...bowlers.values()].map((bowler) => ({
      ...bowler,
      overs: `${Math.floor(bowler.legalBalls / 6)}.${bowler.legalBalls % 6}`,
    })),
    overs: [...overRuns.entries()].map(([over, runs]) => ({ over, runs })),
    boundaries: { fours, sixes },
    recentBalls: balls.slice(-6).map((ball) => ({
      seq: ball.seq,
      over: ball.over,
      outcome: ball.outcome,
      runs: ball.runs,
      batsman: ball.batsman,
      bowler: ball.bowler,
    })),
  };
}

export function buildHighlights(balls) {
  if (!balls.length) return ['The innings has not started'];
  const facts = matchFacts(balls);
  const top = facts.batters.slice().sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0];
  const best = facts.overs.slice().sort((a, b) => b.runs - a.runs)[0];
  const boundaries = facts.boundaries.fours + facts.boundaries.sixes;
  return [
    top ? `${top.name} made ${top.runs} from ${top.balls} balls` : 'No batter faced a ball',
    best ? `Over ${best.over} cost ${best.runs} runs` : 'No over was bowled',
    `${facts.score.wickets} wickets fell and there were ${boundaries} boundaries`,
  ];
}
