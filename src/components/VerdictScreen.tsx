import React, { useEffect, useState } from 'react';
import { soundEngine } from '../audio/soundEngine.ts';
import * as maxBridge from '../bridge/maxBridge.ts';
import type { VerdictStamp } from '../data/verdicts.ts';
import * as api from '../services/api.ts';
import { resolvePublicUrl } from '../utils/assets.ts';
import { generateAndDownloadVerdictCard } from '../utils/verdictCardGenerator.ts';

export interface VerdictScreenProps {
  verdict: VerdictStamp;
  totalScore: number;
  sessionId: string;
  ticketsTotal: number;
  onRestart: () => void;
}

export const VerdictScreen: React.FC<VerdictScreenProps> = ({
  verdict,
  totalScore,
  sessionId,
  ticketsTotal,
  onRestart,
}) => {
  const [recoilActive, setRecoilActive] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [saving, setSaving] = useState(false);

  const maskUrl = `url("${resolvePublicUrl('assets/stamp_grunge_mask.png')}")`;

  useEffect(() => {
    const impactTimer = window.setTimeout(() => {
      setRecoilActive(true);
      soundEngine.play('stamp_slap');
      maxBridge.hapticImpact('heavy');
      maxBridge.hapticNotification('success');
    }, 185);

    const settleTimer = window.setTimeout(() => {
      setRecoilActive(false);
    }, 330);

    return () => {
      window.clearTimeout(impactTimer);
      window.clearTimeout(settleTimer);
    };
  }, [verdict.id, sessionId]);

  const handleShareFriend = async () => {
    if (sharing) return;
    setSharing(true);
    soundEngine.play('tap_tick');
    maxBridge.hapticImpact('light');
    try {
      const challenge = await api.createChallenge({
        sessionId,
        verdictId: verdict.id,
      });
      await maxBridge.shareMaxContent({
        text: `Мне поставили штамп «${verdict.stampLabel}: ${verdict.headlineBottom}» в проверке на 18+! А тебя пропустят?`,
        link: challenge.deepLink,
      });
    } finally {
      setSharing(false);
    }
  };

  const handleSaveCard = async () => {
    if (saving) return;
    setSaving(true);
    soundEngine.play('tap_tick');
    maxBridge.hapticImpact('light');
    try {
      await generateAndDownloadVerdictCard({
        verdict,
        totalScore,
        firstName: maxBridge.getUserFirstName(),
        ticketsTotal,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="verdict-stage" aria-label="Итоговый вердикт">
      <div className={`verdict-card ${recoilActive ? 'verdict-card--recoil' : ''}`}>
        <div
          className="rubber-stamp-outer rubber-stamp-outer--animate"
          style={{
            color: verdict.stampColor,
            maskImage: maskUrl,
            WebkitMaskImage: maskUrl,
          }}
        >
          <div className="rubber-stamp-inner">{verdict.stampLabel}</div>
        </div>

        <h1 className="verdict-headline-top">{verdict.headlineTop}</h1>
        <p className="verdict-headline-bottom">{verdict.headlineBottom}</p>
        <p className="verdict-subtitle">{verdict.subtitle}</p>

        <div className="verdict-summary-pill">{verdict.badgeSummary}</div>

        <div className="verdict-divider" />

        <p className="verdict-bridge-title">Цифровой ID всегда в MAX</p>
        <p className="verdict-bridge-caption">
          В тесте хватит пакета с пакетами · на настоящей кассе выручит Цифровой ID в MAX
        </p>

        <div className="ticket-pill tabular-nums">
          {ticketsTotal > 1
            ? `+1 БИЛЕТ В РОЗЫГРЫШ · ВСЕГО ${ticketsTotal}`
            : '+1 БИЛЕТ В РОЗЫГРЫШ'}
        </div>
      </div>

      <div className="bottom-cta-wrap">
        <button
          type="button"
          className="btn-primary"
          disabled={sharing}
          onClick={handleShareFriend}
        >
          {sharing ? 'ГОТОВИМ ВЫЗОВ...' : 'ПРОВЕРИТЬ ДРУГА В MAX'}
        </button>

        <button
          type="button"
          className="btn-secondary"
          disabled={saving}
          onClick={handleSaveCard}
        >
          {saving ? 'СОБИРАЕМ 9:16...' : 'СОХРАНИТЬ 9:16'}
        </button>

        <button type="button" className="btn-ghost-link" onClick={onRestart}>
          Пройти ещё раз
        </button>
      </div>
    </section>
  );
};
