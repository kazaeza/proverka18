import * as maxBridge from '../bridge/maxBridge.ts';
import {
  computeQuizScore,
  decodeVerdictFromChallengeCode,
  encodeLocalChallengeCode,
  isValidChallengeParam,
  type AnswerRecord,
} from '../data/scoring.ts';
import { resolveVerdict, VERDICT_STAMPS, type VerdictStamp } from '../data/verdicts.ts';

export interface SubmitQuizResponse {
  sessionId: string;
  totalScore: number;
  verdictId: string;
  ticketsTotal: number;
}

export interface CreateChallengeResponse {
  code: string;
  deepLink: string;
}

export interface ChallengeInfo {
  code: string;
  verdictId: string;
  stampLabel: string;
  stampColor: string;
  headlineTop: string;
  headlineBottom: string;
}

export interface StatsResponse {
  attemptsCount: number;
  ticketsTotal: number;
  lastVerdictId: string | null;
}

const API_BASE = (import.meta.env?.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
const BOT_NAME = (import.meta.env?.VITE_MAX_BOT_NAME ?? '').trim();

const STORAGE_KEYS = {
  attempts: 'q18_attempts',
  tickets: 'q18_tickets',
  starterGranted: 'q18_starter_granted',
  lastVerdict: 'q18_last_verdict',
  createdCodes: 'q18_created_codes',
  claimedCodes: 'q18_claimed_codes',
};

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors
  }
}

export function buildDeepLink(code: string): string {
  if (BOT_NAME) {
    return `https://max.ru/${BOT_NAME}?startapp=${code}`;
  }
  if (typeof window !== 'undefined') {
    const url = new URL(window.location.href);
    url.search = `?startapp=${code}`;
    url.hash = '';
    return url.toString();
  }
  return `https://max.ru/proverka18bot?startapp=${code}`;
}

async function fetchJson<T>(path: string, options?: RequestInit): Promise<T> {
  const initData = maxBridge.getInitData();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (initData) {
    headers['X-Max-Init-Data'] = initData;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...headers,
      ...(options?.headers as Record<string, string> | undefined),
    },
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

export async function submitQuiz(payload: {
  answers: AnswerRecord[];
  durationMs: number;
  challengeCode?: string | null;
}): Promise<SubmitQuizResponse> {
  if (API_BASE) {
    try {
      return await fetchJson<SubmitQuizResponse>('/api/quiz/submit', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch {
      // Fall back to deterministic local scoring if API is unreachable
    }
  }

  const totalScore = computeQuizScore(payload.answers);
  const verdict = resolveVerdict(totalScore);
  const attemptsCount = readLocalJson<number>(STORAGE_KEYS.attempts, 0) + 1;
  let ticketsTotal = readLocalJson<number>(STORAGE_KEYS.tickets, 0);
  const starterGranted = readLocalJson<boolean>(STORAGE_KEYS.starterGranted, false);

  const validDuration = payload.durationMs >= 6000;
  if (!starterGranted && validDuration) {
    ticketsTotal += 1;
    writeLocalJson(STORAGE_KEYS.starterGranted, true);
  } else if (!starterGranted) {
    // Still show starter ticket in static preview mode on fast click-through
    ticketsTotal = Math.max(1, ticketsTotal);
  }

  if (payload.challengeCode && isValidChallengeParam(payload.challengeCode) && validDuration) {
    const createdCodes = readLocalJson<string[]>(STORAGE_KEYS.createdCodes, []);
    const claimedCodes = readLocalJson<string[]>(STORAGE_KEYS.claimedCodes, []);
    const isSelfInvite = createdCodes.includes(payload.challengeCode);
    const alreadyClaimed = claimedCodes.includes(payload.challengeCode);
    if (!isSelfInvite && !alreadyClaimed) {
      ticketsTotal += 1;
      claimedCodes.push(payload.challengeCode);
      writeLocalJson(STORAGE_KEYS.claimedCodes, claimedCodes.slice(-30));
    }
  }

  writeLocalJson(STORAGE_KEYS.attempts, attemptsCount);
  writeLocalJson(STORAGE_KEYS.tickets, ticketsTotal);
  writeLocalJson(STORAGE_KEYS.lastVerdict, verdict.id);

  return {
    sessionId: `local-${Date.now().toString(36)}`,
    totalScore,
    verdictId: verdict.id,
    ticketsTotal: Math.max(1, ticketsTotal),
  };
}

export async function createChallenge(payload: {
  sessionId: string;
  verdictId: string;
}): Promise<CreateChallengeResponse> {
  if (API_BASE) {
    try {
      return await fetchJson<CreateChallengeResponse>('/api/challenge/create', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch {
      // Fallback below
    }
  }

  const code = encodeLocalChallengeCode(payload.verdictId);
  const createdCodes = readLocalJson<string[]>(STORAGE_KEYS.createdCodes, []);
  createdCodes.push(code);
  writeLocalJson(STORAGE_KEYS.createdCodes, createdCodes.slice(-30));

  return {
    code,
    deepLink: buildDeepLink(code),
  };
}

export async function getChallenge(code: string): Promise<ChallengeInfo> {
  if (API_BASE && isValidChallengeParam(code)) {
    try {
      const remote = await fetchJson<{
        verdictId: string;
        stampLabel?: string;
        headlineBottom?: string;
      }>(`/api/challenge/${encodeURIComponent(code)}`);
      const matched: VerdictStamp =
        VERDICT_STAMPS.find((v) => v.id === remote.verdictId) ?? decodeVerdictFromChallengeCode(code);
      return {
        code,
        verdictId: matched.id,
        stampLabel: remote.stampLabel ?? matched.stampLabel,
        stampColor: matched.stampColor,
        headlineTop: matched.headlineTop,
        headlineBottom: remote.headlineBottom ?? matched.headlineBottom,
      };
    } catch {
      // Fallback below
    }
  }

  const stamp = decodeVerdictFromChallengeCode(code);
  return {
    code,
    verdictId: stamp.id,
    stampLabel: stamp.stampLabel,
    stampColor: stamp.stampColor,
    headlineTop: stamp.headlineTop,
    headlineBottom: stamp.headlineBottom,
  };
}

export async function getStats(): Promise<StatsResponse> {
  if (API_BASE) {
    try {
      return await fetchJson<StatsResponse>('/api/stats');
    } catch {
      // Fallback below
    }
  }

  return {
    attemptsCount: readLocalJson<number>(STORAGE_KEYS.attempts, 0),
    ticketsTotal: readLocalJson<number>(STORAGE_KEYS.tickets, 0),
    lastVerdictId: readLocalJson<string | null>(STORAGE_KEYS.lastVerdict, null),
  };
}
