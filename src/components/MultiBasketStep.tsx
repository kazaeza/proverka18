import React, { useEffect, useState } from 'react';
import { soundEngine } from '../audio/soundEngine.ts';
import * as maxBridge from '../bridge/maxBridge.ts';
import type { QuizQuestion } from '../data/questions.ts';

export interface MultiBasketStepProps {
  question: QuizQuestion;
  initialValue?: string[];
  onSubmit: (optionIds: string[]) => void;
}

export const MultiBasketStep: React.FC<MultiBasketStepProps> = ({
  question,
  initialValue,
  onSubmit,
}) => {
  const maxSelect = question.maxSelect ?? 2;
  const [selectedIds, setSelectedIds] = useState<string[]>(initialValue ?? []);

  useEffect(() => {
    setSelectedIds(initialValue ?? []);
  }, [question.id, initialValue]);

  const toggleItem = (optId: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(optId)) {
        soundEngine.play('tap_tick');
        maxBridge.hapticSelection();
        return prev.filter((id) => id !== optId);
      }
      if (prev.length >= maxSelect) {
        // FIFO swap: replace earliest choice so interaction feels effortless
        soundEngine.play('tap_tick');
        maxBridge.hapticSelection();
        return [...prev.slice(1), optId];
      }
      soundEngine.play('tap_tick');
      maxBridge.hapticImpact('light');
      return [...prev, optId];
    });
  };

  return (
    <div className="step-container" key={question.id}>
      <div className="tag-row">
        <span className="tag-pill">{question.tag ?? `ВЫБЕРИ ДО ${maxSelect} ВЕЩЕЙ`}</span>
        <span className="basket-counter tabular-nums">
          ВЫБРАНО {selectedIds.length} ИЗ {maxSelect}
        </span>
      </div>

      <h1 className="question-heading">{question.prompt}</h1>

      <div className="options-stack" role="group" aria-label={question.prompt}>
        {question.options?.map((opt) => {
          const isSelected = selectedIds.includes(opt.id);
          return (
            <button
              key={opt.id}
              type="button"
              role="checkbox"
              aria-checked={isSelected}
              className={`option-btn ${isSelected ? 'option-btn--selected' : ''}`}
              onClick={() => toggleItem(opt.id)}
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

      <div className="bottom-cta-wrap">
        <button
          type="button"
          className="btn-primary"
          disabled={selectedIds.length === 0}
          onClick={() => {
            if (selectedIds.length === 0) return;
            soundEngine.play('tap_tick');
            maxBridge.hapticImpact('light');
            onSubmit(selectedIds);
          }}
        >
          ДАЛЬШЕ
        </button>
      </div>
    </div>
  );
};
