import { randomBytes, randomUUID } from 'node:crypto';
import {
  recomputeScoreAuthoritative,
  resolveVerdictServer,
  VERDICT_STAMPS,
  type AnswerRecord,
} from './scoring.js';

export class StoreError extends Error {
  readonly code: string;
  readonly statusCode: number;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.name = 'StoreError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

interface UserTicketRow {
  attemptsCount: number;
  starterGranted: boolean;
  ticketsTotal: number;
  lastVerdictId: string | null;
}

interface QuizSessionRow {
  sessionId: string;
  userId: number;
  totalScore: number;
  verdictId: string;
  durationMs: number;
  createdAt: number;
}

interface ChallengeRow {
  code: string;
  senderUserId: number;
  sessionId: string;
  verdictId: string;
  expiresAt: number;
  claimedBy: Set<number>;
}

const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const CHALLENGE_CODE_RE = /^c[A-Za-z0-9]{8}$/;
const MIN_DURATION_MS = 6000;
const CHALLENGE_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export class QuizStore {
  private readonly users = new Map<number, UserTicketRow>();
  private readonly sessions = new Map<string, QuizSessionRow>();
  private readonly challenges = new Map<string, ChallengeRow>();
  private readonly botName: string;

  constructor(botName = 'proverka18bot') {
    this.botName = botName;
  }

  private getOrCreateUser(userId: number): UserTicketRow {
    let row = this.users.get(userId);
    if (!row) {
      row = {
        attemptsCount: 0,
        starterGranted: false,
        ticketsTotal: 0,
        lastVerdictId: null,
      };
      this.users.set(userId, row);
    }
    return row;
  }

  private generateChallengeCode(): string {
    const bytes = randomBytes(8);
    let suffix = '';
    for (let i = 0; i < 8; i++) {
      suffix += BASE62[bytes[i] % BASE62.length];
    }
    return `c${suffix}`;
  }

  submitQuiz(
    userId: number,
    payload: {
      answers: AnswerRecord[];
      durationMs: number;
      challengeCode?: string;
    },
    now = Date.now(),
  ): {
    sessionId: string;
    totalScore: number;
    verdictId: string;
    ticketsTotal: number;
  } {
    if (!Array.isArray(payload.answers)) {
      throw new StoreError('INVALID_ANSWERS', 'answers array is required', 400);
    }
    if (typeof payload.durationMs !== 'number' || !Number.isFinite(payload.durationMs)) {
      throw new StoreError('INVALID_DURATION', 'Numeric durationMs is required', 400);
    }
    if (payload.durationMs < MIN_DURATION_MS) {
      throw new StoreError(
        'TOO_FAST',
        `Quiz completed too quickly (${payload.durationMs}ms < ${MIN_DURATION_MS}ms)`,
        400,
      );
    }

    const totalScore = recomputeScoreAuthoritative(payload.answers);
    const verdict = resolveVerdictServer(totalScore);
    const sessionId = randomUUID();

    this.sessions.set(sessionId, {
      sessionId,
      userId,
      totalScore,
      verdictId: verdict.id,
      durationMs: payload.durationMs,
      createdAt: now,
    });

    const userRow = this.getOrCreateUser(userId);
    userRow.attemptsCount += 1;
    userRow.lastVerdictId = verdict.id;

    // Anti-abuse: at most 1 starter ticket per max_user_id
    if (!userRow.starterGranted) {
      userRow.starterGranted = true;
      userRow.ticketsTotal += 1;
    }

    // Inbound challenge credit: only if claimerId !== senderId and not yet claimed
    if (payload.challengeCode && CHALLENGE_CODE_RE.test(payload.challengeCode)) {
      const challenge = this.challenges.get(payload.challengeCode);
      if (
        challenge &&
        challenge.expiresAt > now &&
        challenge.senderUserId !== userId &&
        !challenge.claimedBy.has(userId)
      ) {
        challenge.claimedBy.add(userId);
        const senderRow = this.getOrCreateUser(challenge.senderUserId);
        senderRow.ticketsTotal += 1;
      }
    }

    return {
      sessionId,
      totalScore,
      verdictId: verdict.id,
      ticketsTotal: userRow.ticketsTotal,
    };
  }

  createChallenge(
    userId: number,
    payload: { sessionId: string },
    now = Date.now(),
  ): { code: string; deepLink: string } {
    const session = this.sessions.get(payload.sessionId);
    if (!session || session.userId !== userId) {
      throw new StoreError('SESSION_NOT_FOUND', 'Quiz session not found for user', 404);
    }

    let code = this.generateChallengeCode();
    while (this.challenges.has(code)) {
      code = this.generateChallengeCode();
    }

    this.challenges.set(code, {
      code,
      senderUserId: userId,
      sessionId: session.sessionId,
      verdictId: session.verdictId,
      expiresAt: now + CHALLENGE_TTL_MS,
      claimedBy: new Set(),
    });

    return {
      code,
      deepLink: `https://max.ru/${this.botName}?startapp=${code}`,
    };
  }

  getChallenge(
    code: string,
    now = Date.now(),
  ): { verdictId: string; stampLabel: string; headlineBottom: string } {
    if (!CHALLENGE_CODE_RE.test(code)) {
      throw new StoreError('INVALID_CODE', 'Challenge code must match c[A-Za-z0-9]{8}', 400);
    }
    const row = this.challenges.get(code);
    if (!row || row.expiresAt <= now) {
      throw new StoreError('CHALLENGE_NOT_FOUND', 'Challenge expired or not found', 404);
    }
    const stamp = VERDICT_STAMPS.find((v) => v.id === row.verdictId) ?? VERDICT_STAMPS[3];
    return {
      verdictId: stamp.id,
      stampLabel: stamp.stampLabel,
      headlineBottom: stamp.headlineBottom,
    };
  }

  getStats(userId: number): {
    attemptsCount: number;
    ticketsTotal: number;
    lastVerdictId: string | null;
  } {
    const row = this.users.get(userId);
    if (!row) {
      return { attemptsCount: 0, ticketsTotal: 0, lastVerdictId: null };
    }
    return {
      attemptsCount: row.attemptsCount,
      ticketsTotal: row.ticketsTotal,
      lastVerdictId: row.lastVerdictId,
    };
  }
}
