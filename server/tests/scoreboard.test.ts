import assert from 'node:assert/strict';
import test from 'node:test';
import type { Ball, Match } from '@krikbuzz/shared';
import { computeMatchScoreboard } from '../src/modules/matches/scoreboard.js';

const mockMatch: Match = {
  id: 'demo',
  title: 'Test Match',
  teamA: 'Royal Challengers',
  teamB: 'Mumbai Mavericks',
  teamAShort: 'RCB',
  teamBShort: 'MMV',
  oversLimit: 20,
  status: 'live',
  currentInnings: 1,
  cycle: 1,
};

function makeBall(overrides: Partial<Ball>): Ball {
  return {
    matchId: 'demo',
    seq: 1,
    innings: 1,
    over: 1,
    ballInOver: 1,
    legalBall: true,
    runsOffBat: 0,
    extras: 0,
    extrasType: 'none',
    totalBallRuns: 0,
    isWicket: false,
    wicketType: null,
    batsman: 'Virat Kohli',
    nonStriker: 'Phil Salt',
    bowler: 'Jasprit Bumrah',
    commentary: null,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

test('computeMatchScoreboard counts legal balls only for overs and calculates CRR', () => {
  const balls: Ball[] = [
    makeBall({ seq: 1, ballInOver: 1, runsOffBat: 4, totalBallRuns: 4 }),
    makeBall({
      seq: 2,
      ballInOver: 2,
      legalBall: false,
      extras: 1,
      extrasType: 'wide',
      totalBallRuns: 1,
    }),
    makeBall({ seq: 3, ballInOver: 2, runsOffBat: 6, totalBallRuns: 6 }),
    makeBall({
      seq: 4,
      ballInOver: 3,
      isWicket: true,
      wicketType: 'bowled',
      totalBallRuns: 0,
    }),
  ];

  const state = computeMatchScoreboard(mockMatch, balls);
  assert.equal(state.current.runs, 11);
  assert.equal(state.current.wickets, 1);
  assert.equal(state.current.legalBalls, 3);
  assert.equal(state.current.overs, '0.3');
  assert.equal(state.current.runRate, 22);
  assert.equal(state.current.striker?.runs, 10);
  assert.equal(state.current.striker?.balls, 3); // 3 legal balls faced; wide excluded
  assert.equal(state.current.currentBowler?.wickets, 1);
});
