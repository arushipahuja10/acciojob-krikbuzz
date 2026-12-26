import assert from 'node:assert/strict';
import test from 'node:test';
import type { Ball, Match } from '@krikbuzz/shared';
import {
  answerFromFactSheetFallback,
  buildMatchFactSheet,
  REFUSAL_MESSAGE,
} from '../src/modules/ai/ask.service.js';

const mockMatch: Match = {
  id: 'demo',
  title: 'RCB vs MMV',
  teamA: 'Royal Challengers',
  teamB: 'Mumbai Mavericks',
  teamAShort: 'RCB',
  teamBShort: 'MMV',
  oversLimit: 20,
  status: 'live',
  currentInnings: 1,
  cycle: 1,
};

const sampleBalls: Ball[] = [
  {
    matchId: 'demo',
    seq: 1,
    innings: 1,
    over: 1,
    ballInOver: 1,
    legalBall: true,
    runsOffBat: 6,
    extras: 0,
    extrasType: 'none',
    totalBallRuns: 6,
    isWicket: false,
    wicketType: null,
    batsman: 'Virat Kohli',
    nonStriker: 'Phil Salt',
    bowler: 'Jasprit Bumrah',
    commentary: null,
    createdAt: new Date().toISOString(),
  },
  {
    matchId: 'demo',
    seq: 2,
    innings: 1,
    over: 1,
    ballInOver: 2,
    legalBall: true,
    runsOffBat: 0,
    extras: 0,
    extrasType: 'none',
    totalBallRuns: 0,
    isWicket: true,
    wicketType: 'bowled',
    batsman: 'Virat Kohli',
    nonStriker: 'Phil Salt',
    bowler: 'Jasprit Bumrah',
    commentary: null,
    createdAt: new Date().toISOString(),
  },
];

test('ask grounding answers exact match stats and refuses unanswerable questions', () => {
  const facts = buildMatchFactSheet(mockMatch, sampleBalls);

  const topScorerAnswer = answerFromFactSheetFallback('Who is the top scorer?', facts);
  assert.match(topScorerAnswer, /Virat Kohli/);
  assert.match(topScorerAnswer, /6 runs/);

  const bowlerAnswer = answerFromFactSheetFallback('Who is the best bowler?', facts);
  assert.match(bowlerAnswer, /Jasprit Bumrah/);
  assert.match(bowlerAnswer, /1 wicket/);

  const predictionRefusal = answerFromFactSheetFallback('Who will win the match?', facts);
  assert.equal(predictionRefusal, REFUSAL_MESSAGE);

  const weatherRefusal = answerFromFactSheetFallback('What is the weather in Bengaluru?', facts);
  assert.equal(weatherRefusal, REFUSAL_MESSAGE);
});
