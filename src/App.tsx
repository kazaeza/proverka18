import React, { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine.ts';
import * as maxBridge from './bridge/maxBridge.ts';
import { ChatBlankStep } from './components/ChatBlankStep.tsx';
import { FinishLineStep } from './components/FinishLineStep.tsx';
import { InboundChallengeScreen } from './components/InboundChallengeScreen.tsx';
import { MultiBasketStep } from './components/MultiBasketStep.tsx';
import { PhotoMcqStep } from './components/PhotoMcqStep.tsx';
import { ProgressBar } from './components/ProgressBar.tsx';
import { SliderScaleStep } from './components/SliderScaleStep.tsx';
import { StampAnalyzingScreen } from './components/StampAnalyzingScreen.tsx';
import { SwipeYesNoStep } from './components/SwipeYesNoStep.tsx';
import { TopChrome } from './components/TopChrome.tsx';
import { VerdictScreen } from './components/VerdictScreen.tsx';
import { QUIZ_QUESTIONS } from './data/questions.ts';
import {
  computeQuizScore,
  isValidChallengeParam,
  type AnswerRecord,
  type AnswerValue,
} from './data/scoring.ts';
import { resolveVerdict, type VerdictStamp } from './data/verdicts.ts';
import * as api from './services/api.ts';
import { preloadQuizAssets } from './utils/assets.ts';

type AppPhase = 'INBOUND_CHALLENGE' | 'QUIZ_STEP' | 'STAMP_ANALYZING' | 'STAMP_REVEAL';

export const App: React.FC = () => {
  const [phase, setPhase] = useState<AppPhase>('QUIZ_STEP');
  const [stepIndex, setStepIndex] = useState<number>(0); // 0..9
  const [answers, setAnswers] = useState<Record<number, AnswerValue>>({});
  const [muted, setMuted] = useState<boolean>(false);
  const [toastText, setToastText] = useState<string | null>(null);
  const [inboundChallenge, setInboundChallenge] = useState<api.ChallengeInfo | null>(null);
  const [activeChallengeCode, setActiveChallengeCode] = useState<string | null>(null);

  const [finalResult, setFinalResult] = useState<{
    sessionId: string;
    totalScore: number;
    verdict: VerdictStamp;
    ticketsTotal: number;
  } | null>(null);

  const startedAtRef = useRef<number>(Date.now());
  const toastTimerRef = useRef<number | null>(null);
  const analyzeTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, durationMs = 1350) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastText(message);
    toastTimerRef.current = window.setTimeout(() => {
      setToastText(null);
      toastTimerRef.current = null;
    }, durationMs);
  }, []);

  useEffect(() => {
    maxBridge.ready();
    maxBridge.registerToastHandler((msg) => showToast(msg, 1800));
    preloadQuizAssets();

    void soundEngine.init().then(() => {
      setMuted(soundEngine.isMuted());
    });

    const startParam = maxBridge.getStartParam();
    if (isValidChallengeParam(startParam) && startParam) {
      setActiveChallengeCode(startParam);
      void api.getChallenge(startParam).then((info) => {
        setInboundChallenge(info);
        setPhase('INBOUND_CHALLENGE');
      });
    }

    return () => {
      maxBridge.registerToastHandler(null);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (analyzeTimerRef.current !== null) window.clearTimeout(analyzeTimerRef.current);
    };
  }, [showToast]);

  const handleToggleMute = useCallback(async () => {
    const nextMuted = await soundEngine.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleRestart = useCallback(() => {
    if (analyzeTimerRef.current !== null) {
      window.clearTimeout(analyzeTimerRef.current);
      analyzeTimerRef.current = null;
    }
    setAnswers({});
    setFinalResult(null);
    setStepIndex(0);
    setPhase('QUIZ_STEP');
    startedAtRef.current = Date.now();
  }, []);

  const handleLeftAction = useCallback(() => {
    if (phase === 'QUIZ_STEP' && stepIndex > 0) {
      soundEngine.play('tap_tick');
      maxBridge.hapticSelection();
      setStepIndex((prev) => Math.max(0, prev - 1));
      return;
    }
    if (phase === 'STAMP_REVEAL') {
      handleRestart();
      return;
    }
    if (phase === 'INBOUND_CHALLENGE') {
      handleRestart();
      return;
    }
    if (maxBridge.isInsideMax()) {
      maxBridge.closeApp();
    } else {
      handleRestart();
    }
  }, [phase, stepIndex, handleRestart]);

  useEffect(() => {
    const showBack =
      (phase === 'QUIZ_STEP' && stepIndex > 0) || phase === 'STAMP_REVEAL';
    return maxBridge.setBackButton(showBack, handleLeftAction);
  }, [phase, stepIndex, handleLeftAction]);

  const handleAnswerSubmit = useCallback(
    (questionId: number, value: AnswerValue) => {
      const updated: Record<number, AnswerValue> = {
        ...answers,
        [questionId]: value,
      };
      setAnswers(updated);

      if (stepIndex < QUIZ_QUESTIONS.length - 1) {
        setStepIndex((prev) => prev + 1);
        return;
      }

      // Question 10 completed -> enter 900ms STAMP_ANALYZING phase
      setPhase('STAMP_ANALYZING');
      const answerRecords: AnswerRecord[] = QUIZ_QUESTIONS.map((q) => ({
        questionId: q.id,
        value: updated[q.id] ?? '',
      }));
      const durationMs = Math.max(0, Date.now() - startedAtRef.current);

      const minSuspensePromise = new Promise<void>((resolve) => {
        analyzeTimerRef.current = window.setTimeout(() => {
          analyzeTimerRef.current = null;
          resolve();
        }, 900);
      });

      const submitPromise = api
        .submitQuiz({
          answers: answerRecords,
          durationMs,
          challengeCode: activeChallengeCode,
        })
        .catch(() => {
          const fallbackScore = computeQuizScore(answerRecords);
          const fallbackVerdict = resolveVerdict(fallbackScore);
          return {
            sessionId: `local-${Date.now().toString(36)}`,
            totalScore: fallbackScore,
            verdictId: fallbackVerdict.id,
            ticketsTotal: 1,
          };
        });

      void Promise.all([minSuspensePromise, submitPromise]).then(([, res]) => {
        setFinalResult({
          sessionId: res.sessionId,
          totalScore: res.totalScore,
          verdict: resolveVerdict(res.totalScore),
          ticketsTotal: res.ticketsTotal,
        });
        setPhase('STAMP_REVEAL');
      });
    },
    [answers, stepIndex, activeChallengeCode],
  );

  const handlePreviewInbound = useCallback(() => {
    const demoCode = 'c3Kx91mP2';
    setActiveChallengeCode(demoCode);
    void api.getChallenge(demoCode).then((info) => {
      setInboundChallenge(info);
      setPhase('INBOUND_CHALLENGE');
    });
  }, []);

  const currentQuestion = QUIZ_QUESTIONS[stepIndex];
  const canGoBack =
    (phase === 'QUIZ_STEP' && stepIndex > 0) || phase === 'STAMP_REVEAL';

  const renderQuestion = () => {
    if (!currentQuestion) return null;
    const saved = answers[currentQuestion.id];

    switch (currentQuestion.type) {
      case 'photo_mcq':
        return (
          <PhotoMcqStep
            question={currentQuestion}
            initialValue={typeof saved === 'string' ? saved : undefined}
            onToast={(msg) => showToast(msg, 1200)}
            onSubmit={(val) => handleAnswerSubmit(currentQuestion.id, val)}
          />
        );
      case 'swipe_yesno':
        return (
          <SwipeYesNoStep
            question={currentQuestion}
            onToast={(msg) => showToast(msg, 1250)}
            onSubmit={(val) => handleAnswerSubmit(currentQuestion.id, val)}
          />
        );
      case 'finish_line':
        return (
          <FinishLineStep
            question={currentQuestion}
            initialValue={typeof saved === 'string' ? saved : undefined}
            onToast={(msg) => showToast(msg, 1250)}
            onSubmit={(val) => handleAnswerSubmit(currentQuestion.id, val)}
          />
        );
      case 'chat_blank':
        return (
          <ChatBlankStep
            question={currentQuestion}
            initialValue={typeof saved === 'string' ? saved : undefined}
            onSubmit={(val) => handleAnswerSubmit(currentQuestion.id, val)}
          />
        );
      case 'multi_basket':
        return (
          <MultiBasketStep
            question={currentQuestion}
            initialValue={Array.isArray(saved) ? saved : undefined}
            onSubmit={(val) => handleAnswerSubmit(currentQuestion.id, val)}
          />
        );
      case 'slider_scale':
        return (
          <SliderScaleStep
            question={currentQuestion}
            initialValue={typeof saved === 'number' ? saved : undefined}
            onSubmit={(val) => handleAnswerSubmit(currentQuestion.id, val)}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="app-viewport">
      <div
        className={`app-column ${phase === 'STAMP_REVEAL' ? 'app-column--verdict' : ''}`}
      >
        <TopChrome
          canGoBack={canGoBack}
          muted={muted}
          onLeftAction={handleLeftAction}
          onToggleMute={handleToggleMute}
          onRestart={handleRestart}
          onPreviewInbound={handlePreviewInbound}
        />

        {phase === 'QUIZ_STEP' && (
          <ProgressBar
            currentStep={stepIndex + 1}
            totalSteps={QUIZ_QUESTIONS.length}
            muted={muted}
            onToggleMute={handleToggleMute}
          />
        )}

        <main className="stage-main">
          {phase === 'INBOUND_CHALLENGE' && inboundChallenge && (
            <InboundChallengeScreen
              challenge={inboundChallenge}
              onStartQuiz={() => {
                soundEngine.play('tap_tick');
                maxBridge.hapticImpact('light');
                handleRestart();
              }}
            />
          )}

          {phase === 'QUIZ_STEP' && renderQuestion()}

          {phase === 'STAMP_ANALYZING' && <StampAnalyzingScreen />}

          {phase === 'STAMP_REVEAL' && finalResult && (
            <VerdictScreen
              verdict={finalResult.verdict}
              totalScore={finalResult.totalScore}
              sessionId={finalResult.sessionId}
              ticketsTotal={finalResult.ticketsTotal}
              onRestart={() => {
                soundEngine.play('tap_tick');
                maxBridge.hapticImpact('light');
                handleRestart();
              }}
            />
          )}
        </main>

        {toastText && (
          <div className="reaction-toast" role="status" aria-live="polite">
            {toastText}
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
