import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine.ts';
import * as maxBridge from '../bridge/maxBridge.ts';
import type { QuizQuestion } from '../data/questions.ts';
import { resolveSliderZone } from '../data/scoring.ts';

export interface SliderScaleStepProps {
  question: QuizQuestion;
  initialValue?: number;
  onSubmit: (value: number) => void;
}

export const SliderScaleStep: React.FC<SliderScaleStepProps> = ({
  question,
  initialValue,
  onSubmit,
}) => {
  const [value, setValue] = useState<number>(initialValue ?? 50);
  const lastDetentRef = useRef<number>(Math.floor((initialValue ?? 50) / 10));

  useEffect(() => {
    const startVal = initialValue ?? 50;
    setValue(startVal);
    lastDetentRef.current = Math.floor(startVal / 10);
  }, [question.id, initialValue]);

  const activeZone = resolveSliderZone(question, value);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVal = Number(e.target.value);
    setValue(nextVal);
    const nextDetent = Math.floor(nextVal / 10);
    if (nextDetent !== lastDetentRef.current) {
      lastDetentRef.current = nextDetent;
      soundEngine.play('slider_detent');
      maxBridge.hapticSelection();
    }
  };

  return (
    <div className="step-container" key={question.id}>
      <div className="tag-row">
        <span className="tag-pill">{question.tag ?? 'ПОЛЗУНОК 0–100'}</span>
      </div>

      <h1 className="question-heading">{question.prompt}</h1>

      <div className="framed-card slider-card">
        <div className="slider-value-row">
          <span className="slider-big-num tabular-nums">{value}</span>
          <span className="slider-max-label tabular-nums">из 100 дзена</span>
        </div>

        <p className="slider-zone-title">{activeZone?.label ?? ''}</p>
        <p className="slider-zone-reaction">{activeZone?.reaction ?? ''}</p>

        <div className="slider-input-wrap">
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={value}
            onChange={handleChange}
            className="zen-slider"
            aria-label={question.prompt}
            style={{
              background: `linear-gradient(to right, var(--max-cobalt) 0%, var(--max-cobalt) ${value}%, var(--track-idle) ${value}%, var(--track-idle) 100%)`,
            }}
          />
          <div className="slider-ticks tabular-nums" aria-hidden="true">
            <span>0</span>
            <span>25</span>
            <span>50</span>
            <span>75</span>
            <span>100</span>
          </div>
        </div>
      </div>

      <div className="bottom-cta-wrap">
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            soundEngine.play('tap_tick');
            maxBridge.hapticImpact('light');
            onSubmit(value);
          }}
        >
          К ФИНАЛУ
        </button>
      </div>
    </div>
  );
};
