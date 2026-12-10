import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, renameSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDemoStore, demoIssue } from './demo-store.mjs';
import { createDialogue, contextualTurn, dialogueView } from './conversation.mjs';
import { createContextModel } from './context-model.mjs';
import { gemini } from './adapters.mjs';
import { geminiJson, geminiSettings } from './gemini-client.mjs';
import { documentVoiceAction } from './document-voice.mjs';
import { spokenNumbers } from './spoken-numbers.mjs';

const request = { sessionId: 'x'.repeat(32), fingerprint: 'a'.repeat(64), revision: 8,
  previousAmount: 400, currentAmount: 2350, amountDelta: 1950, provider: 'APEPDCL' };
const result = data => Response.json({ candidates: [{ finishReason: 'STOP', content: {
  parts: [{ text: JSON.stringify(data) }]
} }] });
const directory = t => {
  const name = mkdtempSync(join(tmpdir(), 'sahaya-rc10-'));
  t.after(() => rmSync(name, { recursive: true, force: true }));
  return name;
};
const clock = () => new Date('2026-12-10T08:00:00Z');

test('two overlapping writers publish exactly one complete receipt and return the winning timestamp', t => {
  const path = directory(t);
  const winner = createDemoStore(path, { clock });
  let first;
  const overlapping = createDemoStore(path, { clock: () => new Date('2026-12-10T09:00:00Z'),
    publish(source, destination) {
      first = winner.submit(request);
      renameSync(source, destination);
    }
  });
  const second = overlapping.submit(request);
  assert.equal(first.duplicate, false);
  assert.equal(second.duplicate, true);
  assert.deepEqual(second.receipt, first.receipt);
  assert.deepEqual(readdirSync(path), [first.receipt.reference]);
  assert.deepEqual(createDemoStore(path).status(second.receipt.reference), first.receipt);
  assert.equal(first.receipt.receivedAt, clock().toISOString());
});

test('failed publication reports a safe operation and reason without a receipt, then retries after recovery', t => {
  const path = directory(t);
  let allowed = false;
  const store = createDemoStore(path, { publish(source, destination) {
    if (!allowed) throw Object.assign(new Error('/private/home must not appear'), { code: 'EPERM' });
    renameSync(source, destination);
  } });
  assert.throws(() => store.submit(request), error => {
    assert.deepEqual(demoIssue(error), { operation: 'publish', code: 'storage_permission' });
    assert.doesNotMatch(error.message, /private/);
    return true;
  });
  assert.deepEqual(readdirSync(path), []);
  allowed = true;
  assert.equal(store.submit(request).receipt.status, 'RECEIVED_IN_DEMO');
  assert.throws(() => store.submit({ ...request, amountDelta: 1951 }), { code: 'invalid_receipt_request' });
});

test('RC9 ledger files remain readable and cannot be shadowed by a new receipt', t => {
  const path = directory(t);
  const old = createDemoStore(path, { clock }).submit(request);
  const filename = join(path, old.receipt.reference, 'receipt.json');
  const legacy = readFileSync(filename, 'utf8');
  rmSync(join(path, old.receipt.reference), { recursive: true });
  writeFileSync(join(path, old.receipt.reference + '.json'), legacy, { mode: 0o600 });
  const reopened = createDemoStore(path);
  assert.deepEqual(reopened.status(old.receipt.reference), old.receipt);
  assert.deepEqual(reopened.submit(request), { receipt: old.receipt, duplicate: true });
  assert.equal(readdirSync(path).length, 1);
  writeFileSync(join(path, old.receipt.reference + '.json'), '{');
  assert.throws(() => reopened.submit(request), { code: 'receipt_corrupt' });
});

test('split Gemini model configuration supports independent fallback and the old shared setting', () => {
  assert.equal(geminiSettings({}, 'vision').model, 'gemini-3.5-flash-lite');
  assert.deepEqual(geminiSettings({ GEMINI_API_KEY: 'fixture', GEMINI_MODEL: 'legacy',
    GEMINI_CONVERSATION_MODEL: 'chat', GEMINI_VISION_FALLBACK_MODEL: 'vision-secondary' }, 'conversation'),
    { key: 'fixture', model: 'chat', fallbackModel: '' });
  assert.deepEqual(geminiSettings({ GEMINI_API_KEY: 'fixture', GEMINI_MODEL: 'legacy',
    GEMINI_CONVERSATION_MODEL: 'chat', GEMINI_VISION_FALLBACK_MODEL: 'vision-secondary' }, 'vision'),
    { key: 'fixture', model: 'legacy', fallbackModel: 'vision-secondary' });
});

test('provider HTTP 503 yields one configurable fallback for each separately configured modality', async () => {
  const contacted = [];
  const plan = { language: 'en-IN', route: 'pension', intent: 'update', topic: 'other', updates: [] };
  const responseFor = output => async (url, options) => {
    const model = url.split('/').at(-1).split(':')[0];
    contacted.push(model);
    assert.ok(options.signal);
    return model.endsWith('primary') ? new Response('private message', { status: 503 }) : result(output);
  };
  const conversation = createContextModel({ key: 'fixture', model: 'chat-primary', fallbackModel: 'chat-secondary',
    fetcher: responseFor(plan) });
  assert.deepEqual(await conversation({ text: 'My pension stopped' }), plan);
  const output = await gemini([{ text: 'synthetic image schema' }], { key: 'fixture', model: 'vision-primary',
    fallbackModel: 'vision-secondary', fetcher: responseFor({ clear: false }) });
  assert.deepEqual(output, { clear: false });
  assert.deepEqual(contacted, ['chat-primary','chat-secondary','vision-primary','vision-secondary']);
});

test('permanent errors, prescribed backoff, and cancellation never cause a second Gemini request', async () => {
  for (const fixture of [
    { status: 401, code: 'provider_auth' }, { status: 413, code: 'provider_input' },
    { status: 429, code: 'provider_rate', headers: { 'retry-after': '60' } }
  ]) {
    let requests = 0;
    await assert.rejects(geminiJson(() => ({}), { key: 'fixture', model: 'first', fallbackModel: 'second',
      fetcher: async () => {
        requests++;
        return new Response('private content', fixture);
      } }), { code: fixture.code });
    assert.equal(requests, 1);
  }
  const controller = new AbortController();
  let requests = 0;
  await assert.rejects(geminiJson(() => ({}), { key: 'fixture', model: 'first', fallbackModel: 'second',
    signal: controller.signal, fetcher: async () => {
      requests++;
      controller.abort();
      return new Response('busy', { status: 503 });
    } }), { name: 'AbortError' });
  assert.equal(requests, 1);
});

test('sustained provider overload is sanitized and preserves the active case', async () => {
  const initial = (await contextualTurn(createDialogue(), { text: 'Electricity bill. Last month 400. This month 1800.' })).dialogue;
  const model = createContextModel({ key: 'fixture', model: 'model', fetcher: async () => new Response('private message', { status: 503 }) });
  const failure = await contextualTurn(initial, { text: 'What is the difference?', model });
  assert.equal(failure.degraded, true);
  assert.equal(failure.modelStage.error, 'provider_overloaded');
  assert.deepEqual(failure.dialogue.caseState, initial.caseState);
  assert.doesNotMatch(failure.reply, /private message/);
});

test('explicit natural language changes preserve case facts and continue in the selected language', async () => {
  let { dialogue } = await contextualTurn(createDialogue(), { text: 'Electricity bill. Last month 400. This month 1800.' });
  const originals = dialogue.caseState;
  assert.equal(dialogue.language, 'en-IN');
  for (const [text, language, expected] of [
    ['Could you speak in Hindi?', 'hi-IN', /हिन्दी/],
    ['తెలుగులో మాట్లాడండి', 'te-IN', /తెలుగు/],
    ['अंग्रेज़ी में बात करें', 'en-IN', /English/]
  ]) {
    const turn = await contextualTurn(dialogue, { text, model: async () => { throw Error('must not call the provider'); } });
    assert.equal(turn.mode, 'local');
    assert.equal(turn.dialogue.language, language);
    assert.match(turn.reply, expected);
    assert.deepEqual(turn.dialogue.caseState, originals);
    dialogue = turn.dialogue;
  }
});

test('ambiguous corrections produce one language and retain the existing amounts', async () => {
  let { dialogue } = await contextualTurn(createDialogue(), { text: 'Electricity bill. Last month 400. This month 1800.' });
  for (const [language, expected, unexpected] of [
    ['en-IN', /this time|number right/i, /[\p{Script=Telugu}\p{Script=Devanagari}]/u],
    ['te-IN', /ఈసారి|సంఖ్య/u, /[\p{Script=Devanagari}A-Za-z]/u],
    ['hi-IN', /बार|रकम/u, /[\p{Script=Telugu}A-Za-z]/u]
  ]) {
    const outcome = await contextualTurn({ ...dialogue, language, preferredLanguage: language },
      { text: 'Actually the current bill may be 1800 or 1850.' });
    assert.match(outcome.reply, expected);
    assert.doesNotMatch(outcome.reply, unexpected);
    assert.equal(dialogueView(outcome.dialogue).facts.currentAmount, 1800);
  }
});

test('document voice requires explicit confirmation and resolves the intended bill period in three languages', () => {
  for (const [command, slot] of [
    ['Confirm the previous bill.', 'previous'], ['ఈ నెల బిల్లు అని నిర్ధారించండి', 'current'], ['पिछला बिल की पुष्टि करें।', 'previous']
  ]) assert.deepEqual(documentVoiceAction(command, true, ''), { slot, confirm: true });
  assert.deepEqual(documentVoiceAction('current bill', true, ''), { slot: 'current', confirm: false });
  assert.equal(documentVoiceAction('yes', true, 'current'), null);
  assert.equal(documentVoiceAction('confirm the bill', true, ''), null);
  assert.deepEqual(documentVoiceAction('confirm the document', false, ''), { confirm: true, slot: '' });
  assert.equal(documentVoiceAction('do not confirm the document', false, ''), null);
});

test('explicit rupees and paise remain one scoped amount in all supported languages', () => {
  for (const text of ['eighteen hundred rupees and seventy-five paise', 'పద్దెనిమిది వందల రూపాయలు డెబ్బై ఐదు పైసలు',
    'अठारह सौ रुपये और पचहत्तर पैसे']) assert.deepEqual(spokenNumbers(text).numbers.map(number => number.value), [1800.75]);
  assert.deepEqual(spokenNumbers('1800 or 75').numbers.map(number => number.value), [1800, 75]);
});

test('contextual language switching handles a natural paraphrase without applying model fact proposals', async () => {
  const initial = (await contextualTurn(createDialogue(), {
    text: 'My electricity bill. Last month 400. This month 1800.'
  })).dialogue;
  const task = await contextualTurn(initial, { text: 'I follow this better in Hindi. Could we carry on that way?',
    model: async () => ({ language: 'hi-IN', route: 'electricity', topic: 'other', intent: 'language_change',
      updates: [{ field: 'currentAmount', value: '50' }] })
  });
  assert.equal(task.dialogue.preferredLanguage, 'hi-IN');
  assert.equal(task.dialogue.caseState.fields.currentAmount, 1800);
  assert.match(task.reply, /हिन्दी/);
});
