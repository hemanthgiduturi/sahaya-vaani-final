import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createDemoStore } from './demo-store.mjs';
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
  assert.deepEqual((await request('config')).data, { contextual: false, sarvam: false, vision: false, release: 'RC12' });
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

const localizedJourneys = [
  { language: 'en-IN', bill: 'My electricity bill has gone up.', pension: 'My pension stopped. I have a notice.',
    prepare: 'Prepare the draft', review: 'Review demo submission', send: 'Submit to demo service', yes: 'yes',
    previous: 'Confirm the previous bill.', current: 'Confirm the current bill.', document: 'Confirm the document.',
    proof: /energy charges rose by ₹1455.*arrears rose by ₹500.*fell by ₹5/ },
  { language: 'te-IN', bill: 'నా కరెంట్ బిల్లు బాగా పెరిగింది.', pension: 'నా పెన్షన్ రాలేదు. నోటీసు వచ్చింది.',
    prepare: 'ముసాయిదా సిద్ధం చేయండి', review: 'డెమో అభ్యర్థనను సమీక్షించండి', send: 'డెమో సేవకు పంపండి', yes: 'అవును',
    previous: 'గత నెల బిల్లు అని నిర్ధారించండి', current: 'ఈ నెల బిల్లు అని నిర్ధారించండి', document: 'పత్రాన్ని నిర్ధారించండి',
    proof: /1455 రూపాయలు.*500 రూపాయలు.*5 రూపాయలు/ },
  { language: 'hi-IN', bill: 'मेरा बिजली बिल बढ़ गया है।', pension: 'मेरी पेंशन नहीं मिली। मुझे नोटिस मिला।',
    prepare: 'मसौदा तैयार करें', review: 'डेमो शिकायत की समीक्षा करें', send: 'डेमो सेवा में भेजें', yes: 'हाँ',
    previous: 'पिछला बिल की पुष्टि करें।', current: 'इस महीने का बिल की पुष्टि करें।', document: 'दस्तावेज़ की पुष्टि करें।',
    proof: /1455 रुपये.*500 रुपये.*5 रुपये/ }
];

async function journey(t, scenario, workflow, documents) {
  const queue = [...documents];
  const dir = mkdtempSync(join(tmpdir(), 'sahaya-rc10-journey-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const request = await host(t, { demoStore: createDemoStore(dir),
    env: { GEMINI_API_KEY: 'fixture', GEMINI_VISION_MODEL: 'vision-only',
    GEMINI_CONVERSATION_MODEL: 'conversation-only' }, model: async input => {
    if (!input.workflow) return {
      language: scenario.language, route: workflow, topic: 'other', intent: 'update',
      updates: workflow === 'pension' ? [{ field: 'paymentStatus', value: 'missing' }, { field: 'notice', value: 'available' }] : []
    };
    return { language: scenario.language, route: workflow, topic: 'other', intent: 'acknowledge', updates: [] };
  }, documentVision: async (_, __, options) => {
    assert.equal(options.model, 'vision-only');
    assert.equal(options.workflow, workflow);
    const document = queue.shift();
    assert.ok(document);
    return { available: true, clear: true, document };
  } });
  const initial = await request('session', { cloud: true, language: scenario.language, languageLocked: true });
  assert.equal(initial.data.language, scenario.language);
  const id = initial.data.id;
  let version = 0;
  let sequence = 0;
  const emit = async (path, body) => {
    const response = await request(path, { ...body, version, sequence: ++sequence }, { id });
    assert.equal(response.status, 200, JSON.stringify(response.data));
    if (response.data.version != null) version = response.data.version;
    return response.data;
  };
  async function upload(command, checkExplicit = false) {
    const photo = new FormData();
    photo.append('file', new Blob([Uint8Array.of(137,80,78,71,13,10,26,10,0)], { type: 'image/png' }), 'synthetic.png');
    const response = await request('vision', photo, { id, headers: {
      'X-Sahaya-Version': String(version), 'X-Sahaya-Sequence': String(++sequence), 'X-Sahaya-Consent': 'photo'
    } });
    assert.equal(response.status, 200);
    version = response.data.version;
    const { approval } = response.data;
    assert.ok(approval);
    if (checkExplicit) assert.equal((await emit('document/voice', { approval, text: scenario.yes })).voiceApproval, 'unclear');
    const next = await emit('document/voice', { approval, text: command });
    assert.equal(next.language, scenario.language);
    return next;
  }
  return { emit, upload };
}

for (const scenario of localizedJourneys) {
  test('mocked photo and explicit voice approval take electricity through persistent DEMO workflow in ' + scenario.language, async t => {
    const bills = [
      { provider: 'APEPDCL', amount: 400, units: 110, periodStart: '2026-05-01', periodEnd: '2026-06-01',
        energyCharge: 349.5, arrears: 0, fixedCharge: 35.5, otherCharges: 15 },
      { provider: 'APEPDCL', amount: 2350, units: 315, periodStart: '2026-06-01', periodEnd: '2026-07-01',
        energyCharge: 1804.5, arrears: 500, fixedCharge: 35.5, otherCharges: 10 }
    ];
    const { emit, upload } = await journey(t, scenario, 'electricity', bills.map(bill => ({ type: 'electricity_bill', bill })));
    assert.equal((await emit('converse', { text: scenario.bill })).workflow, 'electricity');
    await upload(scenario.previous, true);
    const compared = await upload(scenario.current);
    assert.equal(compared.assessment.amountDelta, 1950);
    assert.match(compared.reply, scenario.proof);
    const draft = await emit('converse', { text: scenario.prepare });
    assert.match(draft.draft.english, /APEPDCL/);
    assert.match(draft.draft.telugu, /[\p{Script=Telugu}]/u);
    await emit('converse', { text: scenario.review });
    assert.equal((await emit('converse', { text: scenario.yes })).demoReceipt, null);
    const submitted = await emit('converse', { text: scenario.send });
    assert.equal(submitted.demoReceipt.officialSubmission, false);
    const lookup = await emit('demo/status', { reference: submitted.demoReceipt.reference });
    assert.deepEqual(lookup.receipt, submitted.demoReceipt);
  });
  test('mocked photo, reviewed evidence and encrypted save complete pension preparation in ' + scenario.language, async t => {
    const subjectName = 'Lakshmi Synthetic';
    const docs = [{ type: 'pension_notice', subjectName, action: 'present_documents', office: 'secretariat',
      reason: 'bank_verification', period: '2026-10', required: ['bank_record'] },
      { type: 'bank_record', subjectName, accountState: 'active' }].map(document => ({ ...document, synthetic: true }));
    const { emit, upload } = await journey(t, scenario, 'pension', docs);
    assert.equal((await emit('converse', { text: scenario.pension })).pension.reason, 'UNKNOWN');
    const notice = await upload(scenario.document, true);
    assert.equal(notice.pension.reason, 'bank_verification');
    assert.equal(notice.pension.readiness, 'MISSING');
    const checked = await upload(scenario.document);
    assert.equal(checked.pension.readiness, 'READY');
    const draft = await emit('converse', { text: scenario.prepare });
    assert.match(draft.draft.english, /Bank details verification/);
    assert.match(draft.draft.telugu, /[\p{Script=Telugu}]/u);
    const saving = await emit('save/request', {});
    const stored = await emit('save/approve', { approval: saving.approval });
    assert.ok(stored.saved.capsule);
  });
}

test('English audition choice applies to subsequent speech and explicit language changes keep the same session', async t => {
  const heard = [];
  const request = await host(t, { env: { SARVAM_API_KEY: 'fixture' }, textToSpeech: async (text, options) => {
    heard.push({ text, speaker: options.speaker, language: options.language });
    return { available: true, audio: 'UklGRg==' };
  } });
  const { data: { id, language } } = await request('session', { cloud: true });
  assert.equal(language, 'en-IN');
  const audition = await request('tts/audition', { voice: 'zarinaEnglish', pace: 1, preprocess: true }, { id });
  assert.equal(audition.status, 200);
  assert.match(heard[0].text, /electricity bill/);
  assert.equal(heard[0].language, 'en-IN');
  assert.equal((await request('session/english-voice', { voice: 'zarinaEnglish' }, { id })).status, 200);
  assert.equal((await request('tts', { version: 0 }, { id })).status, 200);
  assert.equal(heard[1].speaker, 'zarina_en_conversation');
  const switched = await request('session/language', { language: 'te-IN', version: 0, sequence: 1 }, { id });
  assert.equal(switched.data.language, 'te-IN');
  assert.equal((await request('tts', { version: 1 }, { id })).status, 200);
  assert.equal(heard[2].speaker, 'kavitha_te_conversation');
});

test('fixed camera speech uses only a consenting session, its language and a known prompt', async t => {
  const texts = [];
  const request = await host(t, { env: { SARVAM_API_KEY: 'fixture' }, textToSpeech: async (text, settings) => {
    texts.push({ text, language: settings.language });
    return { available: true, audio: 'fixture' };
  } });
  const local = await request('session', { cloud: false });
  assert.equal((await request('tts/guide', { cue: 'dark' }, { id: local.data.id })).status, 403);
  const { data: { id } } = await request('session', { cloud: true, language: 'te-IN' });
  for (const body of [{ cue: 'arbitrary text' }, { cue: 'dark', text: 'override' }, { cue: '__proto__' }]) {
    assert.equal((await request('tts/guide', body, { id })).status, 400);
  }
  assert.equal((await request('tts/guide', { cue: 'dark' }, { id })).status, 200);
  assert.equal(texts.length, 1);
  assert.equal(texts[0].language, 'te-IN');
  assert.match(texts[0].text, /వెలుతురు/);
  assert.equal((await request('session', undefined, { id })).data.version, 0);
});

for (const workflow of ['electricity', 'pension']) {
  test('unreadable replacement and provider failure preserve reviewed ' + workflow + ' evidence', async t => {
    let calls = 0;
    const power = workflow === 'electricity';
    const request = await host(t, { env: { GEMINI_API_KEY: 'fixture' }, model: null, documentVision: async () => {
      calls++;
      if (calls === 2) return { available: true, clear: false, document: { type: 'electricity_bill', bill: { amount: 1 } } };
      if (calls > 2) throw Error('provider failure');
      return { available: true, clear: true, document: power
        ? { type: 'electricity_bill', bill: { amount: 2350, provider: 'APEPDCL' } }
        : { type: 'pension_notice', reason: 'bank_verification', subjectName: 'Sample Person', synthetic: true,
            action: 'present_documents', office: 'secretariat', required: ['bank_record'] } };
    } });
    const { data: { id } } = await request('session', { cloud: false });
    const first = await request('converse', { version: 0, sequence: 1, text: power ?
      'My electricity bill went up' : 'My pension stopped. I received a notice.' }, { id });
    assert.equal(first.data.workflow, workflow);
    const upload = (version, sequence) => {
      const body = new FormData();
      body.append('file', new Blob([Uint8Array.of(255,216,255,0)], { type: 'image/jpeg' }), 'document');
      return request('vision', body, { id, headers: { 'X-Sahaya-Version': String(version),
        'X-Sahaya-Sequence': String(sequence), 'X-Sahaya-Consent': 'photo' } });
    };
    const read = await upload(1, 2);
    assert.ok(read.data.approval);
    const accepted = await request('document/approve', { version: 2, sequence: 3, approval: read.data.approval, slot: 'current' }, { id });
    assert.equal(accepted.status, 200);
    const blur = await upload(3, 4);
    assert.equal(blur.status, 200);
    assert.equal(blur.data.approval, undefined);
    assert.equal(blur.data.proposal, undefined);
    assert.equal((await upload(4, 5)).status, 502);
    const after = await request('session', undefined, { id });
    for (const state of [blur.data, after.data]) {
      assert.deepEqual(state.evidence, accepted.data.evidence);
      if (power) assert.equal(state.billEvidence.current.amount, 2350);
      else assert.equal(state.pension.reason, 'bank_verification');
    }
  });
}
