export type AnswerValue = string | string[] | number;

export interface AnswerRecord {
  questionId: number;
  value: AnswerValue;
}

export interface ServerVerdict {
  id: string;
  minScore: number;
  maxScore: number;
  stampLabel: string;
  headlineBottom: string;
}

const QUESTION_OPTION_POINTS: Record<number, Record<string, number>> = {
  1: { '1a': 5, '1b': 3, '1c': 1, '1d': 0 },
  2: { '2y': 5, '2n': 1 },
  3: { '3a': 5, '3b': 4, '3c': 3, '3d': 0 },
  4: { '4a': 5, '4b': 4, '4c': 4, '4d': 0 },
  5: { '5a': 0, '5b': 5, '5c': 4, '5d': 3 },
  6: { '6y': 5, '6n': 0 },
  7: { '7a': 5, '7b': 4, '7c': 3, '7d': 1 },
  8: { '8a': 3, '8b': 1, '8c': 3, '8d': 3 },
  10: { '10a': 4, '10b': 5, '10c': 3, '10d': 1 },
};

const SLIDER_ZONES = [
  { min: 0, max: 30, points: 1 },
  { min: 35, max: 70, points: 3 },
  { min: 75, max: 100, points: 5 },
];

export const VERDICT_STAMPS: ServerVerdict[] = [
  {
    id: 'fresh_18',
    minScore: 0,
    maxScore: 12,
    stampLabel: 'СВЕЖИЕ 18+',
    headlineBottom: 'КТО-ТО ПРИТВОРЯЕТСЯ ВЗРОСЛЫМ',
  },
  {
    id: 'stretch_ok',
    minScore: 13,
    maxScore: 22,
    stampLabel: 'ПРОВЕРИТЬ НА КАССЕ',
    headlineBottom: 'ПАСПОРТ ЛУЧШЕ НЕ ЗАБЫВАТЬ',
  },
  {
    id: 'zen_vip',
    minScore: 23,
    maxScore: 32,
    stampLabel: 'VIP-ОДОБРЕНИЕ',
    headlineBottom: 'ЧИСТОЕ ПОСТЕЛЬНОЕ И ТИШИНА',
  },
  {
    id: 'very_long_ago',
    minScore: 33,
    maxScore: 41,
    stampLabel: 'ОДОБРЕНО 18+',
    headlineBottom: 'УЖЕ ОЧЕНЬ, ОЧЕНЬ ДАВНО',
  },
  {
    id: 'tin_guardian',
    minScore: 42,
    maxScore: 50,
    stampLabel: 'МУДРЕЦ 18+',
    headlineBottom: 'ХРАНИТЕЛЬ БАНКИ С НИТКАМИ',
  },
];

function scoreSlider(rawValue: number): number {
  const clamped = Math.max(0, Math.min(100, Math.round(rawValue)));
  const direct = SLIDER_ZONES.find((z) => clamped >= z.min && clamped <= z.max);
  if (direct) return direct.points;
  let closest = SLIDER_ZONES[0];
  let bestDist = Infinity;
  for (const zone of SLIDER_ZONES) {
    const dist = clamped < zone.min ? zone.min - clamped : clamped - zone.max;
    if (dist < bestDist) {
      bestDist = dist;
      closest = zone;
    }
  }
  return closest.points;
}

export function recomputeScoreAuthoritative(answers: AnswerRecord[]): number {
  const byId = new Map<number, AnswerValue>();
  for (const item of answers) {
    byId.set(item.questionId, item.value);
  }

  let total = 0;
  for (let qId = 1; qId <= 10; qId++) {
    const val = byId.get(qId);
    if (val === undefined) continue;

    if (qId === 8) {
      if (Array.isArray(val)) {
        const unique = Array.from(new Set(val)).slice(0, 2);
        const ptsMap = QUESTION_OPTION_POINTS[8];
        const sum = unique.reduce((acc, optId) => acc + (ptsMap[optId] ?? 0), 0);
        total += Math.min(5, sum);
      }
      continue;
    }

    if (qId === 9) {
      if (typeof val === 'number' && Number.isFinite(val)) {
        total += scoreSlider(val);
      }
      continue;
    }

    if (typeof val === 'string') {
      total += QUESTION_OPTION_POINTS[qId]?.[val] ?? 0;
    }
  }

  return Math.max(0, Math.min(50, total));
}

export function resolveVerdictServer(totalScore: number): ServerVerdict {
  const clamped = Math.max(0, Math.min(50, Math.round(totalScore)));
  return (
    VERDICT_STAMPS.find((v) => clamped >= v.minScore && clamped <= v.maxScore) ??
    VERDICT_STAMPS[3]
  );
}
