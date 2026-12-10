import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from './server.mjs';

async function host(t, options) {
  const server = createApp(options).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  return async function request(path, data, { id, headers = {} } = {}) {
    if (id) headers.Authorization = 'Bearer ' + id;
    if (data !== undefined && !(data instanceof FormData)) headers['Content-Type'] = 'application/json';
    const response = await fetch(origin + '/api/' + path, {
      method: data === undefined ? 'GET' : 'POST', headers,
      body: data === undefined || data instanceof FormData ? data : JSON.stringify(data)
    });
    return { status: response.status, data: await response.json(), cache: response.headers.get('cache-control') };
  };
}

test('Express key-free flow owns its case and permits only separately approved local retention', async t => {
  const request = await host(t, { env: {} });
  assert.deepEqual((await request('config')).data, { contextual: false, sarvam: false, vision: false, release: 'RC9' });
  assert.equal((await request('converse', { text: 'electricity bill' })).status, 401);
  const session = await request('session', { cloud: false });
  assert.equal(session.cache, 'no-store');
  const id = session.data.id;
  const started = await request('converse', { version: 0, sequence: 1,
    text: 'గత నెల కరెంట్ బిల్లు 400 వచ్చింది. ఈ నెల 1800 వచ్చింది.' }, { id });
  assert.equal(started.status, 200);
  assert.equal(started.data.assessment.amountDelta, 1400);
  const snapshot = await request('save/request', { version: 1, sequence: 2 }, { id });
  assert.equal(snapshot.status, 200);
  assert.equal((await request('save/approve', { version: 2, sequence: 3, approval: 'సరే' }, { id })).status, 409);
  const saved = await request('save/approve', { version: 2, sequence: 3, approval: snapshot.data.approval }, { id });
  assert.equal(saved.status, 200);
  assert.equal(saved.data.saved.facts.currentAmount, 1800);
  assert.equal(Object.hasOwn(saved.data.saved, 'history'), false);
  const correction = await request('converse', { version: 3, sequence: 4, text: '1800 కాదు 1850' }, { id });
  assert.equal(correction.data.assessment.amountDelta, 1450);
  assert.equal((await request('save/approve', { version: 4, sequence: 5, approval: snapshot.data.approval }, { id })).status, 409);
  await request('session/delete', {}, { id });
  assert.equal((await request('session', undefined, { id })).status, 401);
});

test('express passes authorised multilingual inputs to injected provider adapters and accepts a reviewed image', async t => {
  let recorded = 0;
  let spoken = 0;
  let image = 0;
  const request = await host(t, {
    env: { SARVAM_API_KEY: 'fixture', GEMINI_API_KEY: 'fixture', GEMINI_MODEL: 'fixture' },
    model: async () => ({
      route: 'electricity', language: 'hi-IN', intent: 'update', topic: 'other',
      updates: [{ field: 'previousAmount', value: '400' }, { field: 'currentAmount', value: '1800' }]
    }),
    speechToText: async (buffer, mime, { language }) => {
      assert.equal(mime, 'audio/webm');
      assert.equal(language, 'unknown');
      assert.ok(buffer.length);
      recorded++;
      return { available: true, text: 'पिछले महीने का बिजली बिल 400 था, इस महीने का बिल 1800 है' };
    },
    textToSpeech: async (text, { language }) => {
      assert.equal(language, 'hi-IN');
      assert.match(text, /बिल/u);
      spoken++;
      return { available: true, audio: 'Zml4dHVyZQ==' };
    },
    documentVision: async (buffer, mime, { workflow }) => {
      assert.equal(mime, 'image/png');
      assert.equal(workflow, 'electricity');
      assert.ok(buffer.length);
      image++;
      return { available: true, clear: true, document: { type: 'electricity_bill', bill: { amount: 1800 } }, reply: 'Fixture readback.' };
    }
  });
  const local = await request('session', { cloud: false });
  assert.equal((await request('tts', { version: 0 }, { id: local.data.id })).status, 403);
  const { data: { id } } = await request('session', { cloud: true });
  const audio = new FormData();
  audio.append('file', new Blob([Uint8Array.of(0x1a,0x45,0xdf,0xa3,1,2,3)], { type: 'audio/webm' }), 'fixture.webm');
  assert.equal((await request('stt', audio, { id })).status, 403);
  const stt = await request('stt', audio, { id, headers: { 'X-Sahaya-Consent': 'speech' } });
  assert.equal(stt.status, 200);
  assert.equal(recorded, 1);
  const turn = await request('converse', { version: 0, sequence: 1, text: stt.data.text }, { id });
  assert.equal(turn.status, 200);
  assert.equal(turn.data.mode, 'contextual');
  assert.equal(turn.data.assessment.amountDelta, 1400);
  assert.equal((await request('tts', { version: 1 }, { id })).data.available, true);
  assert.equal(spoken, 1);
  const photo = new FormData();
  photo.append('file', new Blob([Uint8Array.of(137,80,78,71,13,10,26,10,0)], { type: 'image/png' }), 'fixture.png');
  const visionHeaders = { 'X-Sahaya-Version': '1', 'X-Sahaya-Sequence': '2' };
  assert.equal((await request('vision', photo, { id, headers: { ...visionHeaders } })).status, 403);
  const proposal = await request('vision', photo, { id, headers: { ...visionHeaders, 'X-Sahaya-Consent': 'photo' } });
  assert.equal(proposal.status, 200);
  assert.equal(image, 1);
  assert.deepEqual(proposal.data.proposal.bill, { amount: 1800 });
  assert.equal(proposal.data.evidence.bill_current, undefined);
  const approved = await request('document/approve', { version: 2, sequence: 3, approval: proposal.data.approval, slot: 'current' }, { id });
  assert.equal(approved.status, 200);
  assert.equal(approved.data.evidence.bill_current.source, 'document_readback_confirmed');
});

test('TTS started for an earlier reply is rejected when the session advances', async t => {
  let release;
  let notice;
  const started = new Promise(resolve => { notice = resolve; });
  const blocked = new Promise(resolve => { release = resolve; });
  const request = await host(t, {
    env: { SARVAM_API_KEY: 'fixture' },
    textToSpeech: async () => {
      notice();
      await blocked;
      return { available: true, audio: 'UklGRg==' };
    }
  });
  const { data: { id } } = await request('session', { cloud: true });
  const stale = request('tts', { version: 0 }, { id });
  await started;
  try {
    const next = await request('converse', { version: 0, sequence: 1, text: 'Electricity bill' }, { id });
    assert.equal(next.status, 200);
  } finally { release(); }
  const response = await stale;
  assert.equal(response.status, 409);
  assert.equal(response.data.error, 'stale_version');
  assert.equal(response.data.audio, undefined);
});

test('audition requires cloud consent and synthesizes a fixed synthetic Telugu phrase', async t => {
  const request = await host(t, {
    env: { SARVAM_API_KEY: 'fixture' },
    textToSpeech: async (text, options) => {
      assert.match(text, /పెన్షన్/);
      assert.equal(options.language, 'te-IN');
      assert.equal(options.model, 'bulbul:v4-flash');
      assert.equal(options.speaker, 'pooja_te_conversation');
      assert.equal(options.fallback, null);
      assert.equal(options.preprocess, true);
      return { available: true, audio: 'UklGRg==' };
    }
  });
  const { data: { id: local } } = await request('session', { cloud: false });
  const choice = { voice: 'pooja', pace: 0.95, preprocess: true };
  assert.equal((await request('tts/audition', choice, { id: local })).status, 403);
  const { data: { id } } = await request('session', { cloud: true });
  const result = await request('tts/audition', choice, { id });
  assert.equal(result.status, 200);
  assert.equal(result.data.stage.state, 'ok');
});

test('RC9 pension upload, document review and local resume keep separate consent boundaries', async t => {
  let imageAttempts = 0;
  const request = await host(t, {
    env: { GEMINI_API_KEY: 'fixture', GEMINI_MODEL: 'fixture' }, model: null,
    documentVision: async (_, mime, options) => {
      assert.equal(mime, 'image/png');
      assert.equal(options.structuredPension, true);
      imageAttempts++;
      if (imageAttempts === 1) throw Error('provider fixture outage');
      if (imageAttempts === 2) return { available: true, clear: false };
      return { available: true, clear: true, document: {
        type: 'pension_notice', subjectName: 'Lakshmi Demo', synthetic: true, reason: 'identity_verification',
        action: 'present_documents', office: 'secretariat', required: ['identity_record']
      } };
    }
  });
  const { data: { id } } = await request('session', { cloud: true });
  const active = await request('converse', { version: 0, sequence: 1, text: 'My pension stopped. I received a notice.' }, { id });
  assert.equal(active.data.pension.paymentStatus, 'missing');
  const photo = new FormData();
  photo.append('file', new Blob([Uint8Array.of(137,80,78,71,13,10,26,10,0)], { type: 'image/png' }), 'upload.png');
  const upload = (version, sequence, consent) => request('vision', photo, { id, headers: {
    'X-Sahaya-Version': String(version), 'X-Sahaya-Sequence': String(sequence), ...(consent ? { 'X-Sahaya-Consent': 'photo' } : {})
  } });
  assert.equal((await upload(1, 2, false)).status, 403);
  assert.equal(imageAttempts, 0);
  assert.equal((await upload(1, 2, true)).status, 502);
  const blur = await upload(1, 3, true);
  assert.equal(blur.data.pension.readiness, 'UNCLEAR');
  assert.equal(blur.data.proposal, undefined);
  const read = await upload(2, 4, true);
  assert.match(read.data.reply, /identity verification/i);
  assert.equal(read.data.pension.reason, 'UNKNOWN');
  assert.equal(read.data.proposal.subject, undefined);
  const accepted = await request('document/approve', { version: 3, sequence: 5, approval: read.data.approval }, { id });
  assert.equal(accepted.data.pension.reason, 'identity_verification');
  assert.equal(accepted.data.pension.readiness, 'MISSING');
  const save = await request('save/request', { version: 4, sequence: 6 }, { id });
  const saved = await request('save/approve', { version: 5, sequence: 7, approval: save.data.approval }, { id });
  const capsule = saved.data.saved.capsule;
  assert.ok(capsule);
  assert.doesNotMatch(JSON.stringify(saved.data.saved), /Lakshmi|subjectName|history/);
  assert.equal((await request('pension/resume/request', { version: 6, sequence: 8, capsule }, { id })).status, 409);
  const { data: { id: second } } = await request('session', { cloud: false });
  const pending = await request('pension/resume/request', { version: 0, sequence: 1, capsule }, { id: second });
  assert.equal(pending.data.workflow, null);
  const blocked = await request('pension/resume/approve', { version: 1, sequence: 2, approval: 'yes' }, { id: second });
  assert.equal(blocked.status, 409);
  const restored = await request('pension/resume/approve', { version: 1, sequence: 2, approval: pending.data.approval }, { id: second });
  assert.equal(restored.data.pension.reason, 'identity_verification');
  assert.equal(restored.data.pension.paymentStatus, 'missing');
  assert.equal(restored.data.draft, null);
});
