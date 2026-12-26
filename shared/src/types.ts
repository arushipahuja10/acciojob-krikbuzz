export type UserRole = 'fan' | 'admin';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export type MatchStatus = 'live' | 'innings_break' | 'completed';

export interface Match {
  id: string;
  title: string;
  teamA: string;
  teamB: string;
  teamAShort: string;
  teamBShort: string;
  oversLimit: number;
  status: MatchStatus;
  currentInnings: number;
  cycle: number;
}

export type ExtrasType = 'none' | 'wide' | 'no_ball' | 'bye' | 'leg_bye';

export type WicketType =
  | 'bowled'
  | 'caught'
  | 'lbw'
  | 'run_out'
  | 'stumped'
  | null;

export interface Ball {
  id?: string;
  matchId: string;
  seq: number;
  innings: number;
  over: number;
  ballInOver: number;
  legalBall: boolean;
  runsOffBat: number;
  extras: number;
  extrasType: ExtrasType;
  totalBallRuns: number;
  isWicket: boolean;
  wicketType: WicketType;
  batsman: string;
  nonStriker: string;
  bowler: string;
  commentary: string | null;
  createdAt: string;
}

export interface BatterSummary {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
}

export interface BowlerSummary {
  name: string;
  overs: string;
  runsConceded: number;
  wickets: number;
  economy: number;
}

export interface InningsScoreboard {
  innings: number;
  battingTeam: string;
  bowlingTeam: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  target?: number;
  striker: BatterSummary | null;
  nonStriker: BatterSummary | null;
  currentBowler: BowlerSummary | null;
  currentOverBalls: Ball[];
}

export type PredictionBucket = '0-5' | '6-10' | '11+';

export interface Prediction {
  id: string;
  matchId: string;
  userId: string;
  innings: number;
  over: number;
  bucket: PredictionBucket;
  pointsAwarded: number | null;
  status: 'pending' | 'scored';
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  points: number;
  predictionsCount: number;
  exactHits: number;
}

export interface ChatMessage {
  id: string;
  matchId: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
}

export interface InningsSummary {
  matchId: string;
  innings: number;
  highlights: string[];
  createdAt: string;
}

export type WsServerEvent =
  | ({ type: 'ball' } & Ball)
  | { type: 'commentary'; matchId: string; seq: number; commentary: string }
  | { type: 'chat'; message: ChatMessage }
  | {
      type: 'prediction_scored';
      matchId: string;
      innings: number;
      over: number;
      actualRuns: number;
      actualBucket: PredictionBucket;
    }
  | { type: 'leaderboard_update'; matchId: string; leaderboard: LeaderboardEntry[] }
  | { type: 'innings_summary'; summary: InningsSummary }
  | { type: 'match_reset'; matchId: string; cycle: number }
  | { type: 'replay_complete'; matchId: string; lastSeq: number }
  | { type: 'error'; message: string };
