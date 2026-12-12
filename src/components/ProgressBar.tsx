import React from 'react';

export interface ProgressBarProps {
  currentStep: number; // 1..10
  totalSteps?: number;
  muted: boolean;
  onToggleMute: () => void;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  currentStep,
  totalSteps = 10,
  muted,
  onToggleMute,
}) => {
  return (
    <div className="progress-header">
      <div className="progress-meta">
        <span className="progress-counter tabular-nums">
          ВОПРОС {currentStep} ИЗ {totalSteps}
        </span>

        <button
          type="button"
          className="mute-toggle-btn"
          aria-label={muted ? 'Включить звук' : 'Выключить звук'}
          aria-pressed={!muted}
          onClick={onToggleMute}
        >
          {muted ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <line x1="23" y1="9" x2="17" y2="15" />
              <line x1="17" y1="9" x2="23" y2="15" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </svg>
          )}
          <span>{muted ? 'Без звука' : 'Звук'}</span>
        </button>
      </div>

      <div className="progress-segments" role="progressbar" aria-valuenow={currentStep} aria-valuemin={1} aria-valuemax={totalSteps}>
        {Array.from({ length: totalSteps }, (_, idx) => {
          const stepNumber = idx + 1;
          const isFilled = stepNumber <= currentStep;
          return (
            <span
              key={stepNumber}
              className={`progress-segment ${isFilled ? 'progress-segment--done' : ''}`}
            />
          );
        })}
      </div>
    </div>
  );
};
