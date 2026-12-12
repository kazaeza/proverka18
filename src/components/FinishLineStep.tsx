import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine.ts';
import * as maxBridge from '../bridge/maxBridge.ts';
import type { QuizQuestion } from '../data/questions.ts';

export interface FinishLineStepProps {
  question: QuizQuestion;
  initialValue?: string;
  onToast: (message: string) => void;
  onSubmit: (optionId: string) => void;
}

export const FinishLineStep: React.FC<FinishLineStepProps> = ({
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

  const selectedOption = question.options?.find((o) => o.id === selectedId);
  const prefixClean = (question.promptPrefix ?? 'Надень шапку, а то...').replace(/\.\.\.$/, '');
  const tailClean = selectedOption?.label.replace(/^\.\.\./, '');

  const handleSelect = (optId: string) => {
    if (committedRef.current) return;
    const opt = question.options?.find((o) => o.id === optId);
    if (!opt) return;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }

    setSelectedId(optId);
    soundEngine.play('tap_tick');
    maxBridge.hapticImpact('light');
    if (opt.reaction) {
      onToast(opt.reaction);
    }

    timerRef.current = window.setTimeout(() => {
      if (committedRef.current) return;
      committedRef.current = true;
      onSubmit(optId);
    }, 700);
  };

  return (
    <div className="step-container" key={question.id}>
      <div className="tag-row">
        <span className="tag-pill">{question.tag ?? 'ПРОДОЛЖИ НА АВТОМАТЕ'}</span>
      </div>

      <h1 className="question-heading">{question.prompt}</h1>

      <div className="framed-card finish-card">
        <span>«{prefixClean} </span>
        <span
          className={`finish-slot ${tailClean ? 'finish-slot--filled' : 'finish-slot--empty'}`}
        >
          {tailClean ?? '…'}
        </span>
        <span>»</span>
      </div>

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
