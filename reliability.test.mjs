import test from 'node:test';
import assert from 'node:assert/strict';
import { spokenNumbers } from './spoken-numbers.mjs';
import { contextualTurn, createDialogue } from './conversation.mjs';
import { tts } from './adapters.mjs';
import { auditionVoices, voiceSettings } from './bulbul.mjs';
import { createDiagnostics, voiceErrorCode } from './public/diagnostics.js';

const values = text => spokenNumbers(text).numbers.map(span => span.value);
const plan = (updates = []) => ({ route: 'electricity', language: 'te-IN', intent: 'update', topic: 'other', updates });
const amount = value => ({ field: 'currentAmount', value: String(value) });

test('compounds retain their complete value across languages, digit systems and mixed forms', () => {
  assert.deepEqual(values('మూడు వేల రెండు వందల డెబ్బై ఐదు రూపాయలు'), [3275]);
  assert.deepEqual(values('పద్దెనిమిదొందల యాభై'), [1850]);
  assert.deepEqual(values('तीन हज़ार दो सौ पचहत्तर रुपये'), [3275]);
  assert.deepEqual(values('three thousand two hundred and seventy-five'), [3275]);
  assert.deepEqual(values('మూడు thousand २ hundred seventy five'), [3275]);
  assert.deepEqual(values('₹२,३४,६५० and ౧,౨౫౦.౫'), [234650,1250.5]);
  assert.deepEqual(values('60 and 70 units'), [60,70]);
});

async function billing() {
  return (await contextualTurn(createDialogue(), {
    text: 'గత నెల కరెంట్ బిల్లు 400 వచ్చింది. ఈ నెల 1800 వచ్చింది.'
  })).dialogue;
}

test('the model cannot commit the tail of a spoken compound or change unrelated facts', async () => {
  const before = await billing();
  const disagreed = await contextualTurn(before, {
    text: 'పద్దెనిమిది వందలు కాదు, పద్దెనిమిది వందల యాభై',
    model: async () => plan([amount(50)])
  });
  assert.equal(disagreed.dialogue.caseState.fields.currentAmount, 1800);
  assert.equal(disagreed.dialogue.caseState.fields.previousAmount, 400);
  assert.equal(disagreed.dialogue.caseState.revision, before.caseState.revision);
  assert.equal(disagreed.dialogue.numericPending.field, 'currentAmount');
  const fixed = await contextualTurn(disagreed.dialogue, { text: 'వెయ్యి ఎనిమిది వందల యాభై రూపాయలు' });
  assert.equal(fixed.dialogue.caseState.fields.currentAmount, 1850);
  assert.equal(fixed.dialogue.caseState.fields.previousAmount, 400);
  assert.equal(fixed.dialogue.numericPending, null);
});

test('truncated STT, alternatives and unrelated requested changes require clarification', async () => {
  const before = await billing();
  for (const text of ['1800 కాదు 50', 'Actually, 50', 'The current amount is 1800 or 1850']) {
    const reply = await contextualTurn(before, { text, model: async () => plan([amount(50)]) });
    assert.equal(reply.dialogue.caseState.fields.currentAmount, 1800, text);
    assert.ok(reply.dialogue.numericPending, text);
  }
  const reply = await contextualTurn(before, { text: '1800 కాదు' });
  const acknowledged = await contextualTurn(reply.dialogue, { text: 'సరే' });
  assert.equal(acknowledged.dialogue.caseState.fields.currentAmount, 1800);
  assert.equal(acknowledged.dialogue.numericPending.field, 'currentAmount');
  const explicit = await contextualTurn(before, { text: 'The current bill is 50 rupees.' });
  assert.equal(explicit.dialogue.caseState.fields.currentAmount, 50);
});

test('multilingual full corrections and explicitly scoped partial corrections preserve other fields', async () => {
  const before = await billing();
  for (const [text, expected] of [
    ['अठारह सौ नहीं, एक हज़ार नौ सौ पच्चीस', 1925],
    ['It is not eighteen hundred, it’s two thousand and forty.', 2040],
    ['ఈ నెల bill actually two thousand ఎనిమిది hundred యాభై', 2850],
    ['Add seventy-five to the current bill.', 1875],
    ['इस महीने के बिल में सत्तर रुपये जोड़ दें।', 1870]
  ]) {
    const reply = await contextualTurn(before, { text });
    assert.equal(reply.dialogue.caseState.fields.currentAmount, expected, text);
    assert.equal(reply.dialogue.caseState.fields.previousAmount, 400, text);
  }
  const hypothetic = await contextualTurn(before, { text: 'What would be the difference if the current bill was 900?' });
  assert.equal(hypothetic.dialogue.caseState.fields.currentAmount, 1800);
  const reversed = await contextualTurn(before, {
    text: 'Last month 430 and current 1900.', model: async () => plan([
      { field: 'previousAmount', value: '1900' }, amount(430)
    ])
  });
  assert.equal(reversed.dialogue.caseState.fields.previousAmount, 400);
  assert.equal(reversed.dialogue.caseState.fields.currentAmount, 1800);
});

test('Bulbul v4 audition choices and v3 fallback preserve a single comparable input', async () => {
  assert.equal(auditionVoices.kavitha.speaker, 'kavitha_te_conversation');
  assert.equal(auditionVoices.pooja.speaker, 'pooja_te_conversation');
  const config = voiceSettings({ SARVAM_TTS_MODEL: 'bulbul:v4-flash', SARVAM_TTS_SPEAKER_TE: auditionVoices.kavitha.speaker,
    SARVAM_TTS_PREPROCESS: 'true' }, 'te-IN');
  const requests = [];
  const out = await tts('పెన్షన్ గురించి చూద్దాం.', { ...config, key: 'fixture', fetcher: async (_, request) => {
    requests.push(JSON.parse(request.body));
    return requests.length === 1 ? new Response('', { status: 400 }) :
      Response.json({ audios: ['UklGRg=='] });
  } });
  assert.equal(out.model, 'bulbul:v3');
  assert.equal(out.speaker, 'priya');
  assert.equal(out.fallbackReason, 'provider_input');
  assert.equal(requests[0].speaker, 'kavitha_te_conversation');
  assert.equal(requests[1].text, requests[0].text);
  assert.equal(requests[1].enable_preprocessing, true);
  assert.equal(requests[0].output_audio_codec, 'wav');
});

test('diagnostics are typed, bounded and calculate timing only for automatic attempts', () => {
  const log = createDiagnostics(3);
  const old = log.begin('greeting');
  log.mark(old, 'firstAudio', { state: 'ok', ms: 1 });
  for (const ms of [800, 1200]) log.mark(log.begin('automatic', 1800), 'firstAudio', { state: 'ok', ms, text: 'excluded' });
  log.mark(log.begin('automatic', 500), 'firstAudio', { state: 'failed', error: 'timeout', transcript: 'excluded' });
  const report = log.report();
  assert.equal(report.turns.length, 3);
  assert.equal(report.summary.firstAudio.medianMs, 1000);
  assert.equal(report.summary.firstAudio.slowestMs, 1200);
  assert.equal(report.summary.firstAudio.failureRate, 1/3);
  assert.ok(!JSON.stringify(report).includes('excluded'));
  assert.equal(voiceErrorCode({ error: 'unsanitized provider body' }), 'provider_unavailable');
});

test('an expressed concern is acknowledged once and a question is answered before intake', async () => {
  const before = await billing();
  const ask = { ...plan(), language: 'en-IN', intent: 'question', topic: 'cause', tone: 'concern' };
  const first = await contextualTurn(before, { text: 'I am worried. Does that increase prove the bill is wrong?', model: async () => ask });
  assert.match(first.reply, /worrying/);
  assert.match(first.reply, /Comparing usage/);
  assert.doesNotMatch(first.reply, /previous bill\?/);
  const again = await contextualTurn(first.dialogue, { text: 'I’m still worried. What explains it?', model: async () => ask });
  assert.doesNotMatch(again.reply, /I can see why/);
  assert.equal(again.dialogue.caseState.fields.currentAmount, 1800);
});
