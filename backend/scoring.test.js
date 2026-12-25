import test from 'node:test';
import assert from 'node:assert/strict';
import {
  start, applyBall, isOver, openOverNumber, bandForRuns, pointsForPrediction,
  runsFromOutcome, buildHighlights, bowlerForBall,
} from './scoring.js';
import { takeSlot } from './chatLimit.js';
import { containsAbuse } from './ai.js';

const play = (list) => list.reduce(applyBall, start());

test('extras add a run but not a legal ball', () => {
  const score = play(['wd', 'nb']);
  assert.equal(score.runs, 2);
  assert.equal(score.legal, 0);
  assert.equal(score.extras, 2);
  assert.equal(score.batters[0].balls, 0);
});

test('a single moves the strike and a four stays with the new striker', () => {
  let score = applyBall(start(), '1');
  assert.equal(score.striker, 2);
  assert.equal(score.batters[0].runs, 1);
  score = applyBall(score, '4');
  assert.equal(score.batters[0].runs, 1);
  assert.equal(score.batters[1].runs, 4);
  assert.equal(score.batters[1].fours, 1);
});

test('six legal balls complete an over and change the strike', () => {
  const score = play(['0', '0', '0', '0', '0', '4']);
  assert.equal(score.overs, '1.0');
  assert.equal(score.striker, 2);
  assert.equal(score.runs, 4);
});

test('ten wickets end the innings', () => {
  assert.equal(isOver(play(Array(10).fill('W'))), true);
});

test('the open prediction is the over that has not started', () => {
  assert.equal(openOverNumber(0), 1);
  assert.equal(openOverNumber(1), 2);
  assert.equal(openOverNumber(6), 2);
  assert.equal(openOverNumber(114), 20);
  assert.equal(openOverNumber(115), null);
});

test('prediction points are 10, 3, or 0', () => {
  assert.equal(bandForRuns(5), '0-5');
  assert.equal(bandForRuns(6), '6-10');
  assert.equal(bandForRuns(11), '11+');
  assert.equal(pointsForPrediction('6-10', '6-10'), 10);
  assert.equal(pointsForPrediction('0-5', '6-10'), 3);
  assert.equal(pointsForPrediction('0-5', '11+'), 0);
});

test('bowlers rotate once per over', () => {
  assert.equal(bowlerForBall(0), bowlerForBall(1));
  assert.notEqual(bowlerForBall(0), bowlerForBall(6));
});

test('highlights are calculated from the balls', () => {
  let score = start();
  const balls = [];
  for (const outcome of ['4', '4', '1']) {
    const next = applyBall(score, outcome);
    balls.push({
      seq: balls.length + 1,
      outcome,
      runs: runsFromOutcome(outcome),
      over: next.overs,
      overNumber: 1,
      bowler: 'Kiran Malhotra',
      batsman: 'Arjun Mehta',
      score: next,
    });
    score = next;
  }
  const highlights = buildHighlights(balls);
  assert.equal(highlights.length, 3);
  assert.match(highlights[0], /Arjun Mehta made 9 from 3 balls/);
  assert.match(highlights[1], /Over 1 cost 9 runs/);
});

test('chat allows five messages and blocks the sixth inside the window', () => {
  let times = [];
  for (let i = 0; i < 5; i += 1) {
    const slot = takeSlot(times, 1_000 + i);
    assert.equal(slot.allowed, true);
    times = slot.recent;
  }
  assert.equal(takeSlot(times, 1_500).allowed, false);
  assert.equal(takeSlot(times, 11_001).allowed, true);
});

test('the local chat filter catches obvious abuse', () => {
  assert.equal(containsAbuse('what a shot'), false);
  assert.equal(containsAbuse('this is shit'), true);
});
