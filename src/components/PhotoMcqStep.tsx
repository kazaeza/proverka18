import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine.ts';
import * as maxBridge from '../bridge/maxBridge.ts';
import type { QuizQuestion } from '../data/questions.ts';
import { resolvePublicUrl } from '../utils/assets.ts';

export interface PhotoMcqStepProps {
  question: QuizQuestion;
  initialValue?: string;
  onToast: (message: string) => void;
  onSubmit: (optionId: string) => void;
}

const CheckoutPhoneSticker: React.FC = () => (
  <svg
    viewBox="0 0 360 240"
    width="100%"
    height="100%"
    role="img"
    aria-label="Иллюстрация кассы самообслуживания и телефона"
  >
    <rect width="360" height="240" fill="#EFECE6" />
    {/* Checkout counter belt */}
    <rect x="34" y="168" width="292" height="26" rx="8" fill="#181A1F" />
    <rect x="44" y="174" width="272" height="6" rx="3" fill="#323640" />
    {/* Checkout divider bar */}
    <rect x="52" y="152" width="112" height="12" rx="6" fill="#FFFFFF" stroke="#181A1F" strokeWidth="2.5" />
    <rect x="64" y="156" width="38" height="4" rx="2" fill="#2563EB" />
    {/* Shopping basket silhouette */}
    <path
      d="M72 114h62l-8 34H80l-8-34z"
      fill="#FFFFFF"
      stroke="#181A1F"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <path d="M88 114l10-16M118 114l-10-16" stroke="#181A1F" strokeWidth="2.5" strokeLinecap="round" />
    {/* Minimalist phone with MAX 18+ badge */}
    <rect x="202" y="34" width="96" height="156" rx="20" fill="#FFFFFF" stroke="#181A1F" strokeWidth="3" />
    <rect x="234" y="44" width="32" height="5" rx="2.5" fill="#181A1F" />
    <rect x="214" y="60" width="72" height="94" rx="12" fill="#EFF6FF" stroke="#2563EB" strokeWidth="2" />
    {/* Cobalt 18+ verified check pill */}
    <circle cx="250" cy="96" r="21" fill="#2563EB" />
    <text
      x="250"
      y="102"
      textAnchor="middle"
      fill="#FFFFFF"
      fontSize="15"
      fontWeight="800"
      fontFamily="Golos Text, system-ui, sans-serif"
    >
      18+
    </text>
    <rect x="226" y="128" width="48" height="10" rx="5" fill="#16A34A" />
    <circle cx="250" cy="172" r="6" fill="#E6E2D8" />
  </svg>
);

export const PhotoMcqStep: React.FC<PhotoMcqStepProps> = ({
  question,
  initialValue,
  onToast,
  onSubmit,
}) => {
  const [selectedId, setSelectedId] = useState<string | undefined>(initialValue);
  const timerRef = useRef<number | null>(null);
  const committedRef = useRef(false);

  useEffect(() => {
    setSelectedId(initialValue);
    committedRef.current = false;
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, [question.id, initialValue]);

  const handleSelect = (optId: string) => {
    if (committedRef.current) return;
    const option = question.options?.find((o) => o.id === optId);
    if (!option) return;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }

    setSelectedId(optId);
    soundEngine.play('tap_tick');
    maxBridge.hapticImpact('light');
    if (option.reaction) {
      onToast(option.reaction);
    }

    timerRef.current = window.setTimeout(() => {
      if (committedRef.current) return;
      committedRef.current = true;
      onSubmit(optId);
    }, 650);
  };

  return (
    <div className="step-container" key={question.id}>
      <div className="framed-card photo-card">
        <div className="photo-frame">
          {question.image ? (
            <img
              src={resolvePublicUrl(question.image)}
              alt={question.prompt}
              width={768}
              height={512}
              decoding="async"
            />
          ) : (
            <CheckoutPhoneSticker />
          )}
        </div>
      </div>

      <h1 className="question-heading">{question.prompt}</h1>

      <div className="options-stack" role="radiogroup" aria-label={question.prompt}>
        {question.options?.map((opt) => {
          const isSelected = selectedId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              className={`option-btn ${isSelected ? 'option-btn--selected' : ''}`}
              onClick={() => handleSelect(opt.id)}
            >
              <span>{opt.label}</span>
              {isSelected ? (
                <span className="option-check" aria-hidden="true">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </span>
              ) : (
                <span className="option-circle-idle" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
