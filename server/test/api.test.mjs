import assert from 'node:assert/strict';
import test from 'node:test';
import { signMaxInitData } from '../dist/hmac.js';
import { createAppServer } from '../dist/index.js';
import { recomputeScoreAuthoritative, resolveVerdictServer } from '../dist/scoring.js';

const BOT_TOKEN = 'test_max_bot_token_18plus';

const MAX_ANSWERS = [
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

test('recomputeScoreAuthoritative & all 5 verdict boundary scores', () => {
  assert.equal(recomputeScoreAuthoritative(MAX_ANSWERS), 50);

  // multi_basket cap at 5 even if 3+ options sent
  const overBasket = MAX_ANSWERS.map((a) =>
    a.questionId === 8 ? { questionId: 8, value: ['8a', '8c', '8d'] } : a,
  );
  assert.equal(recomputeScoreAuthoritative(overBasket), 50);

  assert.equal(resolveVerdictServer(0).id, 'fresh_18');
  assert.equal(resolveVerdictServer(12).id, 'fresh_18');
  assert.equal(resolveVerdictServer(13).id, 'stretch_ok');
  assert.equal(resolveVerdictServer(22).id, 'stretch_ok');
  assert.equal(resolveVerdictServer(23).id, 'zen_vip');
  assert.equal(resolveVerdictServer(32).id, 'zen_vip');
  assert.equal(resolveVerdictServer(33).id, 'very_long_ago');
  assert.equal(resolveVerdictServer(41).id, 'very_long_ago');
  assert.equal(resolveVerdictServer(42).id, 'tin_guardian');
  assert.equal(resolveVerdictServer(50).id, 'tin_guardian');
});

test('HTTP API enforces HMAC, speed limit, challenge codes, and self-invite block', async () => {
  const server = createAppServer({ botToken: BOT_TOKEN, nodeEnv: 'production' });
  await new Promise((resolve) => server.listen(0, resolve));
  const addr = server.address();
  const base = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Unauthenticated submit fails 401
    const unauth = await fetch(`${base}/api/quiz/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers: MAX_ANSWERS, durationMs: 25000 }),
    });
    assert.equal(unauth.status, 401);

    const user1Header = signMaxInitData(1001, BOT_TOKEN);
    const user2Header = signMaxInitData(2002, BOT_TOKEN);

    // 2. Too fast (< 6000ms) fails 400
    const tooFast = await fetch(`${base}/api/quiz/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Max-Init-Data': user1Header,
      },
      body: JSON.stringify({ answers: MAX_ANSWERS, durationMs: 2500 }),
    });
    assert.equal(tooFast.status, 400);

    // 3. Valid submit for user 1 ignores any client-tampered totalScore
    const sub1 = await fetch(`${base}/api/quiz/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Max-Init-Data': user1Header,
      },
      body: JSON.stringify({ answers: MAX_ANSWERS, durationMs: 36000, totalScore: 5 }),
    });
    assert.equal(sub1.status, 200);
    const sub1Json = await sub1.json();
    assert.equal(sub1Json.totalScore, 50);
    assert.equal(sub1Json.verdictId, 'tin_guardian');
    assert.equal(sub1Json.ticketsTotal, 1);

    // 4. Create challenge -> strictly ^c[A-Za-z0-9]{8}$
    const chRes = await fetch(`${base}/api/challenge/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Max-Init-Data': user1Header,
      },
      body: JSON.stringify({ sessionId: sub1Json.sessionId }),
    });
    assert.equal(chRes.status, 200);
    const chJson = await chRes.json();
    assert.match(chJson.code, /^c[A-Za-z0-9]{8}$/);
    assert.ok(chJson.deepLink.includes(`?startapp=${chJson.code}`));

    // 5. Public GET challenge
    const getCh = await fetch(`${base}/api/challenge/${chJson.code}`);
    assert.equal(getCh.status, 200);
    const getChJson = await getCh.json();
    assert.equal(getChJson.verdictId, 'tin_guardian');

    // 6. Self-invite does NOT grant extra ticket to user 1
    await fetch(`${base}/api/quiz/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Max-Init-Data': user1Header,
      },
      body: JSON.stringify({
        answers: MAX_ANSWERS,
        durationMs: 20000,
        challengeCode: chJson.code,
      }),
    });
    const statsSelf = await (
      await fetch(`${base}/api/stats`, { headers: { 'X-Max-Init-Data': user1Header } })
    ).json();
    assert.equal(statsSelf.ticketsTotal, 1);

    // 7. Friend (user 2) completing challenge grants bonus ticket to user 1
    const sub2 = await fetch(`${base}/api/quiz/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Max-Init-Data': user2Header,
      },
      body: JSON.stringify({
        answers: MAX_ANSWERS,
        durationMs: 22000,
        challengeCode: chJson.code,
      }),
    });
    assert.equal(sub2.status, 200);
    const statsAfterFriend = await (
      await fetch(`${base}/api/stats`, { headers: { 'X-Max-Init-Data': user1Header } })
    ).json();
    assert.equal(statsAfterFriend.ticketsTotal, 2);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
