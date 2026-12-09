import test from 'node:test';
import assert from 'node:assert/strict';
import { createContextModel } from './context-model.mjs';
import { contextualTurn, createDialogue, dialogueView, acceptDocument } from './conversation.mjs';
import { createSessions } from './sessions.mjs';
import { looksLikeEcho } from './public/voice.js';

const plan = (extra = {}) => ({
  language: 'te-IN', route: 'electricity', intent: 'update', topic: 'other', updates: [], ...extra
});
const previousAndCurrent = [
  { field: 'previousAmount', value: '400' }, { field: 'currentAmount', value: '1800' }
];
const pensionFacts = [
  { field: 'pensionType', value: 'old_age' }, { field: 'missedMonths', value: '2' },
  { field: 'previousPayment', value: 'received' }, { field: 'notice', value: 'unavailable' },
  { field: 'preference', value: 'remote' }
];

async function turn(dialogue, text, parsed, sequence = 1) {
  return contextualTurn(dialogue, { text, sequence, model: parsed ? async () => parsed : null });
}

test('key-free Hindi-only electricity concern selects billing; English outage does not', async () => {
  const hindi = await turn(createDialogue(), 'इस महीने बिजली का बिल बहुत ज़्यादा आया है');
  assert.equal(hindi.dialogue.workflow, 'electricity');
  assert.equal(hindi.dialogue.language, 'hi-IN');
  assert.match(hindi.reply, /बिल/);
  const outage = await turn(createDialogue(), 'My power meter went blank and the power is off');
  assert.equal(outage.dialogue.workflow, null);
  assert.match(outage.reply, /power cut/);
  assert.equal(outage.mode, 'limited');
});

test('mocked model receives a bounded recent context and preserves facts across multilingual turns', async () => {
  const first = await turn(createDialogue(), 'కిందటి నెల 400, ఈ నెల 1800, చాలా ఎక్కువ కరెంట్ బిల్లు వచ్చింది',
    plan({ updates: previousAndCurrent }));
  assert.equal(dialogueView(first.dialogue).assessment.amountDelta, 1400);

  const followup = await contextualTurn(first.dialogue, {
    text: 'इस बार कितना ज़्यादा आया?', sequence: 2, model: async input => {
      assert.equal(input.workflow, 'electricity');
      assert.equal(input.facts.previousAmount, 400);
      assert.equal(input.recent.length, 1);
      assert.match(input.recent[0].citizen, /1800/u);
      assert.equal(input.pendingField, 'previousUnits');
      return plan({ language: 'hi-IN', intent: 'question', topic: 'difference' });
    }
  });
  assert.match(followup.reply, /1400 रुपये/u);
  assert.equal(followup.dialogue.language, 'hi-IN');
  const correction = await turn(followup.dialogue, 'Actually, इस महीने it is 1850.', plan({
    language: 'en-IN', updates: [{ field: 'currentAmount', value: '1850' }]
  }), 3);
  const view = dialogueView(correction.dialogue);
  assert.equal(view.facts.previousAmount, 400);
  assert.equal(view.assessment.amountDelta, 1450);
  assert.equal(view.evidence.previousAmount.sequence, 1);
  assert.equal(view.evidence.currentAmount.sequence, 3);
  assert.ok(Date.parse(view.evidence.currentAmount.time));
});

test('factory uses structured JSON at Gemini REST endpoint, with one retry on transient HTTP failure', async () => {
  let count = 0;
  const model = createContextModel({
    key: 'fixture', model: 'gemini-fixture', fetcher: async (url, request) => {
      assert.match(url, /\/models\/gemini-fixture:generateContent$/);
      const body = JSON.parse(request.body);
      assert.equal(body.generationConfig.responseMimeType, 'application/json');
      assert.deepEqual(body.generationConfig.responseJsonSchema.required, ['language', 'route', 'intent', 'topic', 'updates']);
      assert.ok(body.systemInstruction.parts[0].text.includes('approval'));
      assert.ok(!body.contents[0].parts[0].text.includes('987654321'));
      return ++count === 1 ? new Response('', { status: 503 }) :
        Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(plan()) }] } }] });
    }
  });
  assert.equal((await model({ text: 'A fixture 987654321' })).route, 'electricity');
  assert.equal(count, 2);
});

test('no provider output can authorise a draft or inject evidence, and provider failures are visible', async () => {
  const started = await turn(createDialogue(), 'previous 400 current 1800', plan({ updates: previousAndCurrent }));
  let result = await turn(started.dialogue, 'Please draft it', {
    ...plan({ intent: 'draft_request' }), approved: true
  });
  assert.equal(result.dialogue.draft, null);
  result = await turn(result.dialogue, 'okay', plan({
    intent: 'draft_request', updates: [{ field: 'currentAmount', value: '900' }]
  }));
  assert.equal(result.dialogue.draft, null);
  assert.equal(result.dialogue.caseState.fields.currentAmount, 1800);
  const out = await contextualTurn(result.dialogue, { text: 'What is the difference?', model: async () => {
    throw Error('private provider detail');
  } });
  assert.equal(out.mode, 'limited');
  assert.equal(out.degraded, true);
  assert.match(out.reply, /1400/);
  assert.doesNotMatch(out.reply, /private provider detail/);
});

test('unknown skips the relevant unit question without skipping the next known field', async () => {
  const first = await turn(createDialogue(), 'My electricity bill was 400 last month. This month 1800.', plan({
    language: 'en-IN', updates: previousAndCurrent
  }));
  const unknown = await turn(first.dialogue, 'I don’t know', plan({
    language: 'en-IN', updates: [{ field: 'previousUnits', value: 'unknown' }]
  }));
  assert.equal(unknown.dialogue.caseState.skipped[0], 'previousUnits');
  assert.match(unknown.reply, /this bill/);
  assert.doesNotMatch(unknown.reply, /previous bill/);
});

test('genuine utterance authorizes the reviewed draft, but a pension acknowledgment does not reissue it', async () => {
  const first = await turn(createDialogue(), 'My old age pension stopped', plan({
    route: 'pension', language: 'en-IN', updates: pensionFacts
  }));
  assert.equal(first.dialogue.draft, null);
  const draft = await turn(first.dialogue, 'Prepare the draft.');
  assert.ok(draft.dialogue.draft);
  const acknowledged = await turn(draft.dialogue, 'సరే', plan({ route: 'pension', intent: 'acknowledge' }));
  assert.deepEqual(acknowledged.dialogue.draft, draft.dialogue.draft);
  assert.match(acknowledged.reply, /సరేనండి/u);
  assert.doesNotMatch(acknowledged.reply, /ముసాయిదా సిద్ధమైంది/u);
  const next = await turn(acknowledged.dialogue, 'What has actually been sent?', plan({
    route: 'pension', language: 'en-IN', intent: 'question', topic: 'status'
  }));
  assert.match(next.reply, /Nothing has been sent/);
  assert.equal(next.dialogue.draft.status, 'draft_not_submitted');
});

test('electricity facts, corrections, and document conflicts revoke drafts and retain evidence', async () => {
  let result = await turn(createDialogue(), 'ఈ నెల కరెంట్ బిల్లు పద్దెనిమిది వందలు వచ్చింది, ముందు నెల నాలుగు వందలు వచ్చింది');
  assert.equal(dialogueView(result.dialogue).assessment.amountDelta, 1400);
  result = await turn(result.dialogue, 'Prepare the draft.');
  assert.equal(result.dialogue.draft, null);
  result = await turn(result.dialogue, 'Prepare the draft.');
  assert.ok(result.dialogue.draft);
  result = await turn(result.dialogue, '1800 కాదు 1850');
  assert.equal(dialogueView(result.dialogue).assessment.amountDelta, 1450);
  assert.equal(result.dialogue.draft, null);
  const withBill = acceptDocument(result.dialogue, { type: 'electricity_bill', bill: { amount: 1800 } }, 'current');
  assert.deepEqual(dialogueView(withBill).assessment.conflicts, ['currentAmount']);
  assert.equal(withBill.evidence.bill_current.source, 'document_readback_confirmed');
  assert.equal(withBill.evidence.currentAmount.source, 'citizen_reported');
  result = await turn(withBill, 'Prepare the draft.');
  assert.equal(result.dialogue.draft, null);
});

test('cancelled stale work cannot commit even when the model ignores its abort signal', async () => {
  const sessions = createSessions();
  const session = sessions.create(true);
  let release;
  const delayed = new Promise(resolve => { release = resolve; });
  const old = sessions.run(session, { version: 0, sequence: 1 }, async dialogue => {
    await delayed;
    return { dialogue, reply: 'old answer' };
  });
  sessions.cancel(session, 1);
  const fresh = await sessions.run(session, { version: 0, sequence: 2 },
    dialogue => contextualTurn(dialogue, { text: 'electricity bill', sequence: 2 }));
  release();
  await assert.rejects(old, { code: 'cancelled' });
  assert.equal(fresh.workflow, 'electricity');
  assert.equal(sessions.view(session).version, 1);
  assert.notEqual(session.reply.text, 'old answer');
  await assert.rejects(sessions.run(session, { version: 0, sequence: 3 }, () => ({})), { code: 'stale_version' });
});

test('save approval is scoped, revision-bound, single-use, and expires', async () => {
  let now = 0;
  const sessions = createSessions({ clock: () => now });
  const session = sessions.create();
  const save = () => ({ pending: { kind: 'save' } });
  const request = await sessions.run(session, { version: 0, sequence: 1 }, save);
  assert.throws(() => sessions.approve(session, { version: 1, approval: 'yes' }, 'save'), { code: 'approval_required' });
  assert.throws(() => sessions.approve(session, { version: 1, approval: request.approval }, 'document'), { code: 'approval_required' });
  await sessions.run(session, { version: 1, sequence: 2 },
    dialogue => contextualTurn(dialogue, { text: 'electricity bill', sequence: 2 }));
  assert.throws(() => sessions.approve(session, { version: 2, approval: request.approval }, 'save'), { code: 'approval_required' });

  const fresh = await sessions.run(session, { version: 2, sequence: 3 }, save);
  sessions.approve(session, { version: 3, approval: fresh.approval }, 'save');
  await sessions.run(session, { version: 3, sequence: 4 }, () => ({}));
  assert.throws(() => sessions.approve(session, { version: 4, approval: fresh.approval }, 'save'), { code: 'approval_required' });

  const expired = await sessions.run(session, { version: 4, sequence: 5 }, save);
  now = 120001;
  assert.throws(() => sessions.approve(session, { version: 5, approval: expired.approval }, 'save'), { code: 'approval_required' });
});

test('echo guard drops recent playback but allows brief commands and later repeated input', () => {
  const spoken = 'The previous electricity bill amount was four hundred rupees.';
  assert.equal(looksLikeEcho(spoken, spoken, 300), true);
  assert.equal(looksLikeEcho('stop', spoken, 300), false);
  assert.equal(looksLikeEcho(spoken, spoken, 8000), false);
});
