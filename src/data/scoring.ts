import { QUIZ_QUESTIONS, type QuizQuestion, type SliderZone } from './questions.ts';
import { VERDICT_STAMPS, resolveVerdict, type VerdictStamp } from './verdicts.ts';

export type AnswerValue = string | string[] | number;

export interface AnswerRecord {
  questionId: number;
  value: AnswerValue;
}

const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

export function resolveSliderZone(question: QuizQuestion, rawValue: number): SliderZone | null {
  const zones = question.sliderZones;
  if (!zones || zones.length === 0) return null;
  const clamped = Math.max(0, Math.min(100, Math.round(rawValue)));
  const direct = zones.find((z) => clamped >= z.min && clamped <= z.max);
  if (direct) return direct;

  let closest = zones[0];
  let bestDist = Infinity;
  for (const zone of zones) {
    const dist = clamped < zone.min ? zone.min - clamped : clamped - zone.max;
    if (dist < bestDist) {
      bestDist = dist;
      closest = zone;
    }
  }
  return closest;
}

export function scoreQuestion(question: QuizQuestion, value: AnswerValue | undefined): number {
  if (value === undefined) return 0;

  switch (question.type) {
    case 'photo_mcq':
    case 'finish_line':
    case 'chat_blank': {
      if (typeof value !== 'string') return 0;
      return question.options?.find((o) => o.id === value)?.points ?? 0;
    }
    case 'swipe_yesno': {
      if (typeof value !== 'string') return 0;
      if (value === question.yesOption?.id || value === 'yes') {
        return question.yesOption?.points ?? 0;
      }
      if (value === question.noOption?.id || value === 'no') {
        return question.noOption?.points ?? 0;
      }
      return 0;
    }
    case 'multi_basket': {
      if (!Array.isArray(value)) return 0;
      const maxSelect = question.maxSelect ?? 2;
      const uniqueIds = Array.from(new Set(value)).slice(0, maxSelect);
      const sum = uniqueIds.reduce((acc, optId) => {
        const pts = question.options?.find((o) => o.id === optId)?.points ?? 0;
        return acc + pts;
      }, 0);
      return Math.min(5, sum);
    }
    case 'slider_scale': {
      if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
      return resolveSliderZone(question, value)?.points ?? 0;
    }
    default:
      return 0;
  }
}

export function computeQuizScore(answers: AnswerRecord[]): number {
  const byId = new Map<number, AnswerValue>();
  for (const item of answers) {
    byId.set(item.questionId, item.value);
  }
  let total = 0;
  for (const q of QUIZ_QUESTIONS) {
    total += scoreQuestion(q, byId.get(q.id));
  }
  return Math.max(0, Math.min(50, total));
}

export function isValidStartParam(param: string | null | undefined): boolean {
  if (!param) return false;
  return /^[A-Za-z0-9]+$/.test(param);
}

export function isValidChallengeParam(param: string | null | undefined): boolean {
  if (!param) return false;
  return /^c[A-Za-z0-9]{8}$/.test(param);
}

/**
 * Generates a strictly [A-Za-z0-9] code formatted as c<8 chars>.
 * The first character after 'c' encodes the VerdictStamp index mod 5 so
 * recipients opening a static deep link without a backend still see the sender's verdict.
 */
export function encodeLocalChallengeCode(verdictId: string): string {
  const idx = Math.max(
    0,
    VERDICT_STAMPS.findIndex((v) => v.id === verdictId),
  );
  // Bucket offset mod 5 + random 0..11 multiple of 5 stays within base62 (0..61)
  const bucket = idx + Math.floor(Math.random() * 12) * 5;
  let code = `c${BASE62[bucket]}`;
  for (let i = 0; i < 7; i++) {
    code += BASE62[Math.floor(Math.random() * BASE62.length)];
  }
  return code;
}

export function decodeVerdictFromChallengeCode(code: string): VerdictStamp {
  if (isValidChallengeParam(code)) {
    const ch = code.charAt(1);
    const val = BASE62.indexOf(ch);
    if (val >= 0) {
      const idx = val % VERDICT_STAMPS.length;
      return VERDICT_STAMPS[idx] ?? VERDICT_STAMPS[3];
    }
  }
  return resolveVerdict(37);
}
