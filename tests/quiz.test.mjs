import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { QUIZ_QUESTIONS } from '../src/data/questions.ts';
import {
  computeQuizScore,
  decodeVerdictFromChallengeCode,
  encodeLocalChallengeCode,
  isValidChallengeParam,
  isValidStartParam,
} from '../src/data/scoring.ts';
import { resolveVerdict, VERDICT_STAMPS } from '../src/data/verdicts.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('quiz contains 10 questions across 6 mechanics with exact max 50 and min 5 scores', () => {
  assert.equal(QUIZ_QUESTIONS.length, 10);

  const types = new Set(QUIZ_QUESTIONS.map((q) => q.type));
  assert.deepEqual(
    types,
    new Set([
      'photo_mcq',
      'swipe_yesno',
      'finish_line',
      'chat_blank',
      'multi_basket',
      'slider_scale',
    ]),
  );

  const maxAnswers = [
    { questionId: 1, value: '1a' },
    { questionId: 2, value: '2y' },
    { questionId: 3, value: '3a' },
    { questionId: 4, value: '4a' },
    { questionId: 5, value: '5b' },
    { questionId: 6, value: '6y' },
    { questionId: 7, value: '7a' },
    { questionId: 8, value: ['8a', '8c'] },
    { questionId: 9, value: 90 },
    { questionId: 10, value: '10b' },
  ];
  assert.equal(computeQuizScore(maxAnswers), 50);

  const minAnswers = [
    { questionId: 1, value: '1d' },
    { questionId: 2, value: '2n' },
    { questionId: 3, value: '3d' },
    { questionId: 4, value: '4d' },
    { questionId: 5, value: '5a' },
    { questionId: 6, value: '6n' },
    { questionId: 7, value: '7d' },
    { questionId: 8, value: ['8b'] },
    { questionId: 9, value: 15 },
    { questionId: 10, value: '10d' },
  ];
  assert.equal(computeQuizScore(minAnswers), 5);
});

test('multi_basket caps points at 5 regardless of selection count', () => {
  const score = computeQuizScore([{ questionId: 8, value: ['8a', '8c', '8d'] }]);
  assert.equal(score, 5);
});

test('all 5 verdict stamp boundaries map accurately across 0..50', () => {
  assert.equal(resolveVerdict(0).id, 'fresh_18');
  assert.equal(resolveVerdict(12).id, 'fresh_18');
  assert.equal(resolveVerdict(13).id, 'stretch_ok');
  assert.equal(resolveVerdict(22).id, 'stretch_ok');
  assert.equal(resolveVerdict(23).id, 'zen_vip');
  assert.equal(resolveVerdict(32).id, 'zen_vip');
  assert.equal(resolveVerdict(33).id, 'very_long_ago');
  assert.equal(resolveVerdict(41).id, 'very_long_ago');
  assert.equal(resolveVerdict(42).id, 'tin_guardian');
  assert.equal(resolveVerdict(50).id, 'tin_guardian');
});

test('challenge deep link codes obey [A-Za-z0-9] and round-trip all 5 verdicts', () => {
  assert.equal(isValidStartParam('q18'), true);
  assert.equal(isValidStartParam('c7Kx91mP2'), true);
  assert.equal(isValidStartParam('bad-code'), false);
  assert.equal(isValidChallengeParam('c7Kx91mP2'), true);
  assert.equal(isValidChallengeParam('q18'), false);

  for (const stamp of VERDICT_STAMPS) {
    const code = encodeLocalChallengeCode(stamp.id);
    assert.match(code, /^c[A-Za-z0-9]{8}$/);
    const decoded = decodeVerdictFromChallengeCode(code);
    assert.equal(decoded.id, stamp.id);
  }
});

test('asset and audio budgets stay strictly under limits (<=420 KB assets, <=120 KB audio)', () => {
  const assetsDir = path.join(ROOT, 'public', 'assets');
  const audioDir = path.join(ROOT, 'public', 'audio');

  const assetFiles = fs.readdirSync(assetsDir);
  const audioFiles = fs.readdirSync(audioDir);

  assert.deepEqual(
    new Set(assetFiles),
    new Set(['bag_of_bags.webp', 'cookie_tin.webp', 'dish_sponge.webp', 'stamp_grunge_mask.png']),
  );
  assert.deepEqual(
    new Set(audioFiles),
    new Set([
      'tap_tick.wav',
      'card_swipe.wav',
      'bubble_pop.wav',
      'slider_detent.wav',
      'drumroll_tick.wav',
      'stamp_slap.wav',
    ]),
  );

  const assetsBytes = assetFiles.reduce(
    (sum, file) => sum + fs.statSync(path.join(assetsDir, file)).size,
    0,
  );
  const audioBytes = audioFiles.reduce(
    (sum, file) => sum + fs.statSync(path.join(audioDir, file)).size,
    0,
  );

  assert.ok(assetsBytes <= 420 * 1024, `Assets ${assetsBytes} exceed 420 KB`);
  assert.ok(audioBytes <= 120 * 1024, `Audio ${audioBytes} exceed 120 KB`);
  assert.ok(assetsBytes + audioBytes <= 550 * 1024, 'Combined media exceeds 550 KB');
});

test('brand-safety & subpath-asset-safety audit across src/', () => {
  const forbiddenContent = /(алкогол|пиво|водк|вино|сигарет|табак|кальян|госуслуг|отпечаток пальца)/i;
  const srcRoot = path.join(ROOT, 'src');

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(ts|tsx|css)$/.test(entry.name)) {
        const text = fs.readFileSync(full, 'utf8');
        assert.equal(forbiddenContent.test(text), false, `Forbidden copy found in ${full}`);
        assert.equal(
          /['"]\/(assets|audio)\//.test(text),
          false,
          `Hardcoded root-relative media path found in ${full}; use resolvePublicUrl()`,
        );
      }
    }
  }
  walk(srcRoot);
});
