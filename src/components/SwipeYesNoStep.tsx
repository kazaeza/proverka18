import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine.ts';
import * as maxBridge from '../bridge/maxBridge.ts';
import type { QuizQuestion } from '../data/questions.ts';

export interface SwipeYesNoStepProps {
  question: QuizQuestion;
  onToast: (message: string) => void;
  onSubmit: (optionId: string) => void;
}

const StoveVisual: React.FC = () => (
  <svg width="42" height="42" viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <rect x="6" y="6" width="36" height="36" rx="8" stroke="#181A1F" strokeWidth="2.4" fill="#FFFFFF" />
    <circle cx="16.5" cy="16.5" r="5" stroke="#9C988E" strokeWidth="2" />
    <circle cx="31.5" cy="16.5" r="5" stroke="#9C988E" strokeWidth="2" />
    <circle cx="16.5" cy="31.5" r="5" stroke="#9C988E" strokeWidth="2" />
    <circle cx="31.5" cy="31.5" r="6" stroke="#2563EB" strokeWidth="2.8" fill="#EFF6FF" />
    <circle cx="31.5" cy="31.5" r="2.2" fill="#E53935" />
  </svg>
);

const PanVacuumVisual: React.FC = () => (
  <svg width="42" height="42" viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <circle cx="20" cy="24" r="11" fill="#FFFFFF" stroke="#181A1F" strokeWidth="2.4" />
    <circle cx="20" cy="24" r="6" stroke="#2563EB" strokeWidth="2" strokeDasharray="3 2" />
    <path d="M29 31l10 10" stroke="#181A1F" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M36 9l3 3m-5 2l5-5" stroke="#16A34A" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const SwipeYesNoStep: React.FC<SwipeYesNoStepProps> = ({
  question,
  onToast,
  onSubmit,
}) => {
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [flyDir, setFlyDir] = useState<'left' | 'right' | null>(null);

  const startXRef = useRef(0);
  const lastXRef = useRef(0);
  const lastTimeRef = useRef(0);
  const velocityRef = useRef(0);
  const committedRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setDragX(0);
    setIsDragging(false);
    setFlyDir(null);
    committedRef.current = false;
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, [question.id]);

  const commitChoice = (direction: 'left' | 'right') => {
    if (committedRef.current) return;
    const option = direction === 'right' ? question.yesOption : question.noOption;
    if (!option) return;

    committedRef.current = true;
    setIsDragging(false);
    setFlyDir(direction);
    soundEngine.play('card_swipe');
    maxBridge.hapticImpact('medium');
    if (option.reaction) {
      onToast(option.reaction);
    }

    timerRef.current = window.setTimeout(() => {
      onSubmit(option.id);
    }, 220);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        commitChoice('left');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        commitChoice('right');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (committedRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    startXRef.current = e.clientX;
    lastXRef.current = e.clientX;
    lastTimeRef.current = performance.now();
    velocityRef.current = 0;
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || committedRef.current) return;
    const now = performance.now();
    const dt = Math.max(8, now - lastTimeRef.current);
    velocityRef.current = ((e.clientX - lastXRef.current) / dt) * 1000;
    lastXRef.current = e.clientX;
    lastTimeRef.current = now;
    setDragX(e.clientX - startXRef.current);
  };

  const finishDrag = () => {
    if (!isDragging || committedRef.current) return;
    setIsDragging(false);
    const vx = velocityRef.current;
    if (dragX > 70 || vx > 420) {
      commitChoice('right');
    } else if (dragX < -70 || vx < -420) {
      commitChoice('left');
    } else {
      setDragX(0);
    }
  };

  const yesOpacity = flyDir === 'right' ? 1 : dragX > 40 ? Math.min(1, (dragX - 40) / 55) : 0;
  const noOpacity = flyDir === 'left' ? 1 : dragX < -40 ? Math.min(1, (-dragX - 40) / 55) : 0;

  const translateX =
    flyDir === 'right' ? 420 : flyDir === 'left' ? -420 : dragX;
  const rotateDeg =
    flyDir === 'right' ? 16 : flyDir === 'left' ? -16 : dragX * 0.04;

  const noSublabel = question.noOption?.label.replace(/^НЕТ,\s*/i, '') ?? 'НЕ ПРО МЕНЯ';
  const yesSublabel = question.yesOption?.label.replace(/^ДА,\s*/i, '') ?? 'ЖИЗНЕННО';

  return (
    <div className="step-container" key={question.id}>
      <div className="tag-row">
        <span className="tag-pill">{question.tag ?? 'СВАЙП ДА / НЕТ'}</span>
      </div>

      <div className="swipe-stage">
        <div
          className="framed-card swipe-card"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          style={{
            transform: `translate3d(${translateX}px, 0, 0) rotate(${rotateDeg}deg)`,
            opacity: flyDir ? 0 : 1,
            transition: isDragging
              ? 'none'
              : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
          }}
        >
          <span className="swipe-badge swipe-badge--yes" style={{ opacity: yesOpacity }}>
            ДА
          </span>
          <span className="swipe-badge swipe-badge--no" style={{ opacity: noOpacity }}>
            НЕТ
          </span>

          <div>
            <div className="swipe-visual">
              {question.id === 2 ? <StoveVisual /> : <PanVacuumVisual />}
            </div>
            <h1 className="swipe-prompt">{question.prompt}</h1>
          </div>

          <div className="swipe-hint-row" aria-hidden="true">
            <span>← СМАХНИ ВЛЕВО: НЕТ</span>
            <span>ВПРАВО: ДА →</span>
          </div>
        </div>
      </div>

      <div className="swipe-buttons-grid">
        <button
          type="button"
          className="swipe-fallback-btn swipe-fallback-btn--no"
          onClick={() => commitChoice('left')}
        >
          <span className="swipe-fallback-title swipe-fallback-title--no">НЕТ</span>
          <span className="swipe-fallback-sub">{noSublabel}</span>
        </button>

        <button
          type="button"
          className="swipe-fallback-btn swipe-fallback-btn--yes"
          onClick={() => commitChoice('right')}
        >
          <span className="swipe-fallback-title swipe-fallback-title--yes">ДА</span>
          <span className="swipe-fallback-sub">{yesSublabel}</span>
        </button>
      </div>
    </div>
  );
};
