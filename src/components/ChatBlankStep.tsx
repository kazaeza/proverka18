import React, { useEffect, useState } from 'react';
import { soundEngine } from '../audio/soundEngine.ts';
import * as maxBridge from '../bridge/maxBridge.ts';
import type { QuizQuestion } from '../data/questions.ts';

export interface ChatBlankStepProps {
  question: QuizQuestion;
  initialValue?: string;
  onSubmit: (optionId: string) => void;
}

export const ChatBlankStep: React.FC<ChatBlankStepProps> = ({
  question,
  initialValue,
  onSubmit,
}) => {
  const [selectedId, setSelectedId] = useState<string | undefined>(initialValue);

  useEffect(() => {
    setSelectedId(initialValue);
  }, [question.id, initialValue]);

  const selectedOption = question.options?.find((o) => o.id === selectedId);

  const handleSelectChip = (optId: string) => {
    setSelectedId(optId);
    soundEngine.play('bubble_pop');
    maxBridge.hapticImpact('light');
  };

  return (
    <div className="step-container" key={question.id}>
      <div className="tag-row">
        <span className="tag-pill">{question.tag ?? 'ДОПОЛНИ ПЕРЕПИСКУ'}</span>
      </div>

      <div className="framed-card chat-card" aria-label={question.prompt}>
        <div className="chat-bubble-in">
          {question.chatIncoming ?? 'Погнали в пятницу в 22:30?'}
        </div>

        <div className="chat-bubble-out">
          <span>{question.chatOutgoingPrefix ?? 'В 22:30?! Я уже '}</span>
          <span
            key={selectedOption?.id ?? 'empty'}
            className={`chat-blank-pill ${
              selectedOption ? 'chat-blank-pill--filled' : 'chat-blank-pill--empty'
            }`}
          >
            {selectedOption ? selectedOption.label : 'выбери ответ'}
          </span>
        </div>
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
              onClick={() => handleSelectChip(opt.id)}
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
          disabled={!selectedId}
          onClick={() => {
            if (!selectedId) return;
            soundEngine.play('tap_tick');
            maxBridge.hapticImpact('light');
            onSubmit(selectedId);
          }}
        >
          ДАЛЬШЕ
        </button>
      </div>
    </div>
  );
};
