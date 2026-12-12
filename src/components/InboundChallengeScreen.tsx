import React from 'react';
import type { ChallengeInfo } from '../services/api.ts';
import { resolvePublicUrl } from '../utils/assets.ts';

export interface InboundChallengeScreenProps {
  challenge: ChallengeInfo;
  onStartQuiz: () => void;
}

export const InboundChallengeScreen: React.FC<InboundChallengeScreenProps> = ({
  challenge,
  onStartQuiz,
}) => {
  const maskUrl = `url("${resolvePublicUrl('assets/stamp_grunge_mask.png')}")`;

  return (
    <section className="inbound-stage step-container" aria-label="Входящий челлендж">
      <div className="inbound-card">
        <p className="inbound-eyebrow">ВЫЗОВ В ЧАТЕ MAX</p>

        <div
          className="rubber-stamp-outer"
          style={{
            color: challenge.stampColor,
            maskImage: maskUrl,
            WebkitMaskImage: maskUrl,
          }}
        >
          <div className="rubber-stamp-inner">{challenge.stampLabel}</div>
        </div>

        <h1 className="inbound-lead">
          Друг прошёл проверку на 18+
        </h1>
        <p className="verdict-headline-bottom" style={{ fontSize: 18, marginTop: 0, marginBottom: 10 }}>
          {challenge.headlineBottom}
        </p>

        <p className="inbound-desc">
          10 коротких вопросов про пакет с пакетами, синюю банку и сон в 22:30. Посмотрим, какой штамп поставят тебе?
        </p>

        <div className="verdict-divider" />
        <p className="verdict-bridge-title">40 секунд · 0 личных данных</p>
        <p className="verdict-bridge-caption" style={{ marginBottom: 0 }}>
          Только народные бытовые маркеры взрослости
        </p>
      </div>

      <div className="bottom-cta-wrap">
        <button type="button" className="btn-primary" onClick={onStartQuiz}>
          ПРОВЕРИТЬ СЕБЯ
        </button>
      </div>
    </section>
  );
};
