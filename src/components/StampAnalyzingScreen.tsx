import React, { useEffect, useState } from 'react';
import { soundEngine } from '../audio/soundEngine.ts';
import * as maxBridge from '../bridge/maxBridge.ts';

const STATUS_LINES = [
  'Сверяем запасы пакетов...',
  'Проверяем банку с нитками...',
  'Выносим вердикт...',
];

export const StampAnalyzingScreen: React.FC = () => {
  const [lineIndex, setLineIndex] = useState(0);

  useEffect(() => {
    const t1 = window.setTimeout(() => setLineIndex(1), 300);
    const t2 = window.setTimeout(() => setLineIndex(2), 600);

    // 5 crisp drumroll ticks across 900ms suspense pause
    const tickTimers: number[] = [];
    for (let i = 0; i < 5; i++) {
      tickTimers.push(
        window.setTimeout(() => {
          soundEngine.play('drumroll_tick');
          maxBridge.hapticSelection();
        }, i * 180),
      );
    }

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      tickTimers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  return (
    <section className="analyzing-stage step-container" aria-live="polite">
      <div className="analyzing-stamp-ghost" aria-hidden="true">
        18+
      </div>
      <p className="analyzing-status">{STATUS_LINES[lineIndex]}</p>
      <p className="analyzing-sub">Готовим именной оттиск</p>
    </section>
  );
};
