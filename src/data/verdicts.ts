export interface VerdictStamp {
  id: string;
  minScore: number;
  maxScore: number;
  stampLabel: string;
  stampColor: string;
  headlineTop: string;
  headlineBottom: string;
  subtitle: string;
  badgeSummary: string;
}

export const VERDICT_STAMPS: VerdictStamp[] = [
  {
    id: 'fresh_18',
    minScore: 0,
    maxScore: 12,
    stampLabel: 'СВЕЖИЕ 18+',
    stampColor: '#2563EB',
    headlineTop: 'ОДОБРЕНО, НО ПОДОЗРИТЕЛЬНО:',
    headlineBottom: 'КТО-ТО ПРИТВОРЯЕТСЯ ВЗРОСЛЫМ',
    subtitle: 'Верите, что в синей жестяной банке лежит печенье. Берегите себя!',
    badgeSummary: 'Шанс на паспорт · 10 из 10',
  },
  {
    id: 'stretch_ok',
    minScore: 13,
    maxScore: 22,
    stampLabel: 'ПРОВЕРИТЬ НА КАССЕ',
    stampColor: '#D97706',
    headlineTop: 'ОДОБРЕНО С НАТЯЖКОЙ:',
    headlineBottom: 'ПАСПОРТ ЛУЧШЕ НЕ ЗАБЫВАТЬ',
    subtitle: 'Жёлтые ценники уже манят, но мармеладные червячки всё ещё побеждают.',
    badgeSummary: 'Пограничный кейс · 10 из 10',
  },
  {
    id: 'zen_vip',
    minScore: 23,
    maxScore: 32,
    stampLabel: 'VIP-ОДОБРЕНИЕ',
    stampColor: '#16A34A',
    headlineTop: 'АБСОЛЮТНЫЙ ДЗЕН:',
    headlineBottom: 'ЧИСТОЕ ПОСТЕЛЬНОЕ И ТИШИНА',
    subtitle: 'Любимая конфорка — ближняя правая, идеальная пятница — никому не отвечать.',
    badgeSummary: 'Уверенный баланс · 10 из 10',
  },
  {
    id: 'very_long_ago',
    minScore: 33,
    maxScore: 41,
    stampLabel: 'ОДОБРЕНО 18+',
    stampColor: '#16A34A',
    headlineTop: 'ВАМ ТОЧНО ЕСТЬ 18.',
    headlineBottom: 'УЖЕ ОЧЕНЬ, ОЧЕНЬ ДАВНО',
    subtitle: 'Уверенно узнаёте пакет с пакетами и не шутите про жёсткую сторону губки.',
    badgeSummary: 'Пакет с пакетами · 10 из 10',
  },
  {
    id: 'tin_guardian',
    minScore: 42,
    maxScore: 50,
    stampLabel: 'МУДРЕЦ 18+',
    stampColor: '#16A34A',
    headlineTop: 'ОДОБРЕНО БЕЗ ОЧЕРЕДИ:',
    headlineBottom: 'ХРАНИТЕЛЬ БАНКИ С НИТКАМИ',
    subtitle: 'Считаете пылесос топовым подарком, а в 22:30 уже видите третий сон.',
    badgeSummary: 'Эталон взрослости · 10 из 10',
  },
];

export function resolveVerdict(totalScore: number): VerdictStamp {
  const clamped = Math.max(0, Math.min(50, Math.round(totalScore)));
  return (
    VERDICT_STAMPS.find((v) => clamped >= v.minScore && clamped <= v.maxScore) ??
    VERDICT_STAMPS[3]
  );
}
