import { defaultLanguage, languageChanged } from './interaction-language.mjs';
import { guideCopy } from './public/guide-copy.js';
import { documentVoiceAction } from './document-voice.mjs';
import { geminiSettings } from './gemini-client.mjs';
import { createDemoStore, demoIssue } from './demo-store.mjs';
import { randomBytes } from 'node:crypto';
import { pensionExtraction, publicPensionDocument } from './pension-evidence.mjs';
import { openPension, pensionKey, sealPension } from './pension-snapshot.mjs';
import { guidePension, pensionReadback } from './pension.mjs';
import { billExtraction, meterExtraction } from './electricity-evidence.mjs';
import { evidenceReadback } from './electricity-guide.mjs';
import { formatForSpeech } from './voice-text.mjs';
import { auditionSamples, auditionText, auditionVoices, voiceSettings } from './bulbul.mjs';
import { providerFailure, stageResult } from './provider-status.mjs';
import express from 'express';
import multer from 'multer';
import QRCode from 'qrcode';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { redact } from './engine.mjs';
import { vision } from './router.mjs';
import { stt, tts } from './adapters.mjs';
import { acceptDocument, contextualTurn, documentFollowUp } from './conversation.mjs';
import { createContextModel, languages } from './context-model.mjs';
import { createSessions, SessionError } from './sessions.mjs';

const audioTypes = ['audio/webm', 'audio/ogg', 'audio/wav', 'audio/x-wav', 'audio/mpeg', 'audio/mp4'];
const photoTypes = ['image/jpeg', 'image/png', 'image/webp'];
const deny = (status, code) => { throw new SessionError(status, code); };
const object = value => !!value && typeof value === 'object' && !Array.isArray(value);

function validPhoto({ buffer, mimetype }) {
  if (mimetype === 'image/png') return buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if (mimetype === 'image/jpeg') return buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
  return buffer.subarray(0,4).toString() === 'RIFF' && buffer.subarray(8,12).toString() === 'WEBP';
}

function uploadAudioMatches({ buffer, mimetype }) {
  if (mimetype === 'audio/webm') return buffer.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3]));
  if (mimetype === 'audio/ogg') return buffer.subarray(0,4).toString() === 'OggS';
  if (mimetype === 'audio/mp4') return buffer.subarray(4,8).toString() === 'ftyp';
  if (mimetype === 'audio/mpeg') return buffer.subarray(0,3).toString() === 'ID3' ||
    (buffer[0] === 255 && (buffer[1] & 0xe0) === 0xe0);
  return buffer.subarray(0,4).toString() === 'RIFF' && buffer.subarray(8,12).toString() === 'WAVE';
}

function capturedSignal(response) {
  const controller = new AbortController();
  response.once('close', () => { if (!response.writableEnded) controller.abort(); });
  return controller.signal;
}

export function createApp({
  env = process.env, model = createContextModel(geminiSettings(env, 'conversation')),
  speechToText = stt, textToSpeech = tts, documentVision = vision, sessions = createSessions(), demoStore = createDemoStore(),
  resumeKey = randomBytes(32)
} = {}) {
  const app = express();
  const gemini = geminiSettings(env, 'vision');
  const configuration = { contextual: !!model, sarvam: !!env.SARVAM_API_KEY, vision: !!gemini.key, release: 'RC12' };
  let activeUploads = 0;
  let activeProviderCalls = 0;

  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'camera=(self), microphone=(self)',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; media-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
    });
    next();
  });
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const host = req.get('host');
    const origin = req.get('origin');
    if ((configuration.contextual || configuration.sarvam || configuration.vision) &&
        !/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i.test(host || '')) {
      return next(new SessionError(403, 'host_rejected'));
    }
    if (origin && origin !== `${req.protocol}://${host}`) return next(new SessionError(403, 'origin_rejected'));
    next();
  });
  app.use('/api', express.json({ limit: '16kb' }));
  app.get('/api/config', (_, res) => res.json(configuration));
  app.get('/api/voice-catalog', (_, res) => res.json({ voices: auditionVoices, sample: auditionText, samples: auditionSamples }));
  app.post('/api/session', (req, res) => {
    if (!object(req.body) || typeof req.body.cloud !== 'boolean') deny(400, 'invalid_consent');
    const language = languages.includes(req.body.language) ? req.body.language : defaultLanguage;
    const greeting = {
      'te-IN': 'నమస్కారం! మీకు ఏం సహాయం కావాలి?',
      'hi-IN': 'नमस्कार! मैं आपकी क्या मदद करूँ?',
      'en-IN': 'Hello! How can I help?'
    }[language];
    const session = sessions.create(req.body.cloud);
    session.dialogue.language = language;
    if (req.body.languageLocked === true) session.dialogue.preferredLanguage = language;
    session.reply = { version: 0, language, text: greeting };
    res.json({ id: session.id, greeting, ...sessions.view(session) });
  });
  app.use('/api', (req, res, next) => {
    const header = req.get('authorization') || '';
    if (!/^Bearer [A-Za-z0-9_-]{32}$/.test(header)) return next(new SessionError(401, 'session_required'));
    req.session = sessions.get(header.slice(7));
    if (req.path !== '/session/cancel' && req.path !== '/session/delete') sessions.meter(req.session);
    next();
  });

  function boundedProvider(fn) {
    return async (...args) => {
      if (activeProviderCalls >= 4) deny(429, 'busy');
      activeProviderCalls++;
      try { return await fn(...args); }
      finally { activeProviderCalls--; }
    };
  }

  async function mediaStage(res, signal, work) {
    const started = performance.now();
    try {
      const result = await work();
      signal.throwIfAborted();
      res.json({ ...result, stage: stageResult(started, result.available ? 'ok' : 'failed',
        result.available ? undefined : 'invalid_response') });
    } catch (error) {
      if (signal.aborted || error instanceof SessionError) throw error;
      const code = providerFailure(error, signal).code;
      res.status(502).json({ error: code, stage: stageResult(started, 'failed', code) });
    }
  }

  function upload(types, maxBytes, consent) {
    const parse = multer({ storage: multer.memoryStorage(), limits: {
      fileSize: maxBytes, files: 1, fields: 1, fieldSize: 64, parts: 3, headerPairs: 24
    }, fileFilter: (req, file, done) => done(null, types.includes(file.mimetype)) }).single('file');
    return (req, res, next) => {
      if (req.get('X-Sahaya-Consent') !== consent) return next(new SessionError(403, 'media_consent_required'));
      if (activeUploads >= 3) return next(new SessionError(429, 'busy'));
      activeUploads++;
      res.once('close', () => { activeUploads--; req.file?.buffer.fill(0); });
      parse(req, res, next);
    };
  }

  const metadata = (req, res) => ({ version: req.body?.version, sequence: req.body?.sequence, signal: capturedSignal(res) });

  app.get('/api/session', (req, res) => res.json(sessions.view(req.session)));
  app.post('/api/session/cancel', (req, res) => {
    sessions.cancel(req.session, req.body?.sequence);
    res.json(sessions.view(req.session));
  });
  app.post('/api/session/delete', (req, res) => {
    sessions.remove(req.session);
    res.json({ deleted: true });
  });
  app.post('/api/session/language', async (req, res) => {
    const language = req.body?.language;
    if (!languages.includes(language)) deny(400, 'invalid_language');
    const result = await sessions.run(req.session, metadata(req, res), dialogue => {
      dialogue.language = language;
      dialogue.preferredLanguage = language;
      return { dialogue, language, reply: languageChanged(language) };
    });
    res.json(result);
  });

  app.post('/api/session/english-voice', (req, res) => {
    if (!req.session.cloud || !configuration.sarvam) deny(403, 'speech_consent_required');
    const choice = Object.hasOwn(auditionVoices, req.body?.voice ?? '') ? auditionVoices[req.body.voice] : null;
    if (choice?.language !== 'en-IN') deny(400, 'invalid_audition');
    req.session.englishVoice = choice;
    res.json({ selected: req.body.voice });
  });

  app.post('/api/converse', async (req, res) => {
    if (!object(req.body) || typeof req.body.text !== 'string' || !redact(req.body.text).trim() || req.body.text.length > 1500) {
      deny(400, 'invalid_text');
    }
    const result = await sessions.run(req.session, metadata(req, res), (dialogue, signal) =>
      contextualTurn(dialogue, {
        text: req.body.text, signal, sequence: req.body.sequence,
        model: req.session.cloud && model ? boundedProvider(model) : null,
        g2: { store: demoStore, sessionId: req.session.id, vision: configuration.vision },
        g3: { vision: configuration.vision }
      }));
    res.json(result);
  });

  app.post('/api/stt', (req, res, next) => {
    if (!req.session.cloud) return next(new SessionError(403, 'speech_consent_required'));
    if (!configuration.sarvam) return res.json({ available: false });
    next();
  }, upload(audioTypes, 3 * 1024 * 1024, 'speech'), async (req, res) => {
    if (!req.file || !uploadAudioMatches(req.file)) deny(400, 'invalid_audio');
    const signal = AbortSignal.any([capturedSignal(res), req.session.media.signal]);
    const requested = req.get('X-Sahaya-Language');
    const language = languages.includes(requested) ? requested : 'unknown';
    await mediaStage(res, signal, () => boundedProvider(speechToText)(req.file.buffer, req.file.mimetype,
      { key: env.SARVAM_API_KEY, language, signal }));
  });

  app.post('/api/tts', async (req, res) => {
    if (!req.session.cloud) deny(403, 'speech_consent_required');
    if (!configuration.sarvam) return res.json({ available: false });
    sessions.checkVersion(req.session, req.body?.version);
    const reply = req.session.reply;
    if (!reply || reply.version !== req.session.version) deny(409, 'no_reply');
    const signal = AbortSignal.any([capturedSignal(res), req.session.media.signal]);
    await mediaStage(res, signal, async () => {
      const settings = voiceSettings(env, reply.language);
      const choice = reply.language === 'en-IN' && req.session.englishVoice;
      if (choice) Object.assign(settings, { speaker: choice.speaker, model: choice.model });
      const result = await boundedProvider(textToSpeech)(formatForSpeech(reply.text, reply.language),
        { key: env.SARVAM_API_KEY, language: reply.language, signal, ...settings });
      if (reply !== req.session.reply || reply.version !== req.session.version) deny(409, 'stale_version');
      return result;
    });
  });

  // The only input to instruction synthesis is a fixed cue ID. The session owns the language.
  app.post('/api/tts/guide', async (req, res) => {
    if (!req.session.cloud || !configuration.sarvam) deny(403, 'speech_consent_required');
    const language = req.session.dialogue.language;
    const id = req.body?.cue;
    const text = typeof id === 'string' && guideCopy(id, language);
    if (!text || Object.keys(req.body).length !== 1) deny(400, 'invalid_cue');
    const signal = AbortSignal.any([capturedSignal(res), req.session.media.signal]);
    const settings = voiceSettings(env, language);
    if (language === 'en-IN' && req.session.englishVoice) {
      const { speaker, model } = req.session.englishVoice;
      Object.assign(settings, { speaker, model });
    }
    await mediaStage(res, signal, () => boundedProvider(textToSpeech)(text,
      { key: env.SARVAM_API_KEY, language, signal, ...settings }));
  });

  app.post('/api/tts/audition', async (req, res) => {
    if (!req.session.cloud) deny(403, 'speech_consent_required');
    if (!configuration.sarvam) return res.json({ available: false });
    const { voice, pace, preprocess } = req.body ?? {};
    if (typeof voice !== 'string' || !Object.hasOwn(auditionVoices, voice) || ![0.9, 0.95, 1].includes(pace) ||
        typeof preprocess !== 'boolean') deny(400, 'invalid_audition');
    const choice = auditionVoices[voice];
    const signal = AbortSignal.any([capturedSignal(res), req.session.media.signal]);
    const language = choice.language || 'te-IN';
    await mediaStage(res, signal, () => boundedProvider(textToSpeech)(auditionSamples[language],
      { key: env.SARVAM_API_KEY, signal, ...choice, language, pace, preprocess, fallback: null }));
  });

  app.post('/api/vision', (req, res, next) => {
    if (!configuration.vision) return next(new SessionError(503, 'vision_unavailable'));
    if (!req.session.dialogue.workflow) return next(new SessionError(400, 'case_required'));
    next();
  }, upload(photoTypes, 8 * 1024 * 1024, 'photo'), async (req, res) => {
    if (!req.file || !validPhoto(req.file)) deny(400, 'invalid_photo');
    const result = await sessions.run(req.session, {
      version: Number(req.get('X-Sahaya-Version')), sequence: Number(req.get('X-Sahaya-Sequence')), signal: capturedSignal(res)
    }, async (dialogue, signal) => {
      let extracted;
      try {
        extracted = await boundedProvider(documentVision)(req.file.buffer, req.file.mimetype,
          { ...gemini, signal, timeout: 15000, workflow: dialogue.workflow, structuredPension: Boolean(dialogue.pension) });
      } catch (error) {
        if (error instanceof SessionError || signal.aborted) throw error;
        deny(502, providerFailure(error, signal).code);
      }
      let proposal = extracted.clear && extracted.document ? extracted.document : null;
      let reply = extracted.reply;
      let language = dialogue.language;
      if (dialogue.workflow === 'electricity') {
        proposal = proposal ? billExtraction({ clear: true, ...proposal }) ?? meterExtraction({ clear: true, ...proposal }) : null;
        language = dialogue.language;
        reply = proposal?.bill ? evidenceReadback(proposal.bill, language) : proposal?.meter ? ({
          'te-IN': 'మీటర్ ఫోటోలో ' + proposal.meter.read + ' కనిపిస్తోంది. వివరాలు సరిచూడండి.',
          'hi-IN': 'फ़ोटो में ' + proposal.meter.read + ' की रीडिंग दिख रही है। एक बार जाँच लें।',
          'en-IN': 'The photo shows ' + proposal.meter.read + ' on the meter. Please check the details.'
        })[language] : ({
          'te-IN': 'బిల్లు స్పష్టంగా కనిపించలేదు. వెలుతురులో పేజీ మొత్తం మరోసారి తీయండి.',
          'hi-IN': 'बिल साफ़ नहीं दिखा। अच्छी रोशनी में पूरा पन्ना फिर से दिखाएँ।',
          'en-IN': 'I couldn’t read the bill clearly. Try the full page again in good light.'
        })[language];
      }
      if (dialogue.pension) {
        language = dialogue.language;
        const document = proposal ? pensionExtraction({ ...proposal, clear: true }, resumeKey) : null;
        if (document) return { available: true, language, reply: pensionReadback(document, language),
          proposal: publicPensionDocument(document), pending: { kind: 'document', document } };
        if (extracted.available && !dialogue.pension.unclear) {
          dialogue.pension.unclear = true;
          dialogue.caseState.revision++;
          dialogue.caseState.confirmedRevision = null;
          dialogue.draft = null;
          dialogue.offeredDraft = null;
        }
        return { dialogue, available: extracted.available, language, reply: ({
          'te-IN': extracted.available ? 'పత్రం స్పష్టంగా కనిపించలేదు. వెలుతురులో పేజీ మొత్తం చూపించండి.' : 'పత్రం చదివే సేవ ఇప్పుడు అందుబాటులో లేదు.',
          'hi-IN': extracted.available ? 'कागज़ साफ़ नहीं दिखा। रोशनी में पूरा पन्ना फिर दिखाएँ।' : 'दस्तावेज़ पढ़ने की सेवा अभी उपलब्ध नहीं है।',
          'en-IN': extracted.available ? 'I couldn’t read that document. Try the full page again in good light.' : 'Document reading is unavailable right now.'
        })[language] };
      }
      return { available: extracted.available, reply, language,
        ...(proposal ? { proposal, pending: { kind: 'document', document: proposal } } : {}) };

    });
    res.json(result);
  });
  app.post(['/api/document/approve', '/api/document/voice'], async (req, res) => {
    const pending = sessions.approve(req.session, req.body ?? {}, 'document');
    const needsSlot = pending.document.type === 'electricity_bill';
    let slot = req.body?.slot;
    if (req.path === '/api/document/voice') {
      const action = documentVoiceAction(req.body?.text, needsSlot, slot);
      if (!action) return res.json({ voiceApproval: 'unclear' });
      if (!action.confirm) return res.json({ voiceApproval: 'selected', slot: action.slot });
      slot = action.slot;
    }
    if (needsSlot && !['previous','current'].includes(slot)) {
      deny(400, 'invalid_bill_period');
    }
    const result = await sessions.run(req.session, metadata(req, res), dialogue => {
      const updated = acceptDocument(dialogue, pending.document, slot);
      return { dialogue: updated, reply: documentFollowUp(updated), language: updated.language };
    });
    res.json(result);
  });

  app.post('/api/demo/status', (req, res) => {
    let receipt;
    try { receipt = demoStore.status(req.body?.reference ?? req.session.dialogue.demoReceipt?.reference); }
    catch (error) { return res.status(503).json({ error: 'demo_unavailable', demoIssue: demoIssue(error, 'read') }); }
    if (!receipt) deny(404, 'demo_reference_unknown');
    res.json({ receipt });
  });

  app.post('/api/save/request', async (req, res) => {
    if (!req.session.dialogue.workflow) deny(400, 'case_required');
    const result = await sessions.run(req.session, metadata(req, res), () => ({ pending: { kind: 'save' } }));
    res.json(result);
  });
  app.post('/api/save/approve', async (req, res) => {
    sessions.approve(req.session, req.body ?? {}, 'save');
    const result = await sessions.run(req.session, metadata(req, res), () => ({}));
    const capsule = sealPension(req.session.dialogue, resumeKey);
    res.json({ ...result, saved: capsule ? { ...result, capsule } : result });
  });

  app.post('/api/pension/resume/request', async (req, res) => {
    if (req.session.dialogue.workflow) deny(409, 'active_case');
    let saved;
    try { saved = openPension(req.body?.capsule, resumeKey); }
    catch { deny(400, 'invalid_saved_case'); }
    const result = await sessions.run(req.session, metadata(req, res), () => ({ pending: { kind: 'resume', saved } }));
    res.json(result);
  });
  app.post('/api/pension/resume/approve', async (req, res) => {
    const { saved } = sessions.approve(req.session, req.body ?? {}, 'resume');
    if (req.session.dialogue.workflow) deny(409, 'active_case');
    const result = await sessions.run(req.session, metadata(req, res), dialogue => {
      const updated = { ...dialogue, workflow: 'pension', language: dialogue.preferredLanguage || dialogue.language, caseState: saved.caseState,
        pension: saved.pension, evidence: saved.evidence };
      const guidance = guidePension('next_steps', updated);
      updated.guidanceSources = guidance.records;
      return { dialogue: updated, reply: guidance.text, language: updated.language };
    });
    res.json(result);
  });

  app.post('/api/approval/reject', (req, res) => {
    sessions.checkVersion(req.session, req.body?.version);
    if (req.session.pending?.token === req.body?.approval) req.session.pending = null;
    res.json({ rejected: true });
  });

  app.post('/api/qr', async (req, res) => {
    const draft = req.session.dialogue.draft;
    if (!draft) deny(409, 'no_draft');
    res.json({ image: await QRCode.toDataURL(redact(`Sahaya Vaani | Prepared only | ${draft.title[0]}`),
      { errorCorrectionLevel: 'M', width: 240 }) });
  });

  app.use('/api', (_, res) => res.status(404).json({ error: 'unknown_api' }));
  app.use(express.static(fileURLToPath(new URL('./public/', import.meta.url))));
  app.use((err, req, res, next) => {
    req.file?.buffer.fill(0);
    if (res.headersSent || res.destroyed) return next(err);
    if (err instanceof SessionError) return res.status(err.status).json({
      error: err.code, ...(err.status === 409 && req.session ? { current: sessions.view(req.session) } : {})
    });
    if (err instanceof multer.MulterError || err.type === 'entity.too.large') {
      return res.status(400).json({ error: 'invalid_upload' });
    }
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'invalid_body' });
    res.status(502).json({ error: 'service_unavailable' });
  });
  return app;
}

export function start(env = process.env) {
  const host = env.HOST || '127.0.0.1';
  const port = Number(env.PORT || 8080);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid port');
  const keyed = !!(env.SARVAM_API_KEY || env.GEMINI_API_KEY);
  if (keyed && !['localhost', '127.0.0.1', '::1'].includes(host)) {
    throw Error('RC12 keyed testing requires loopback');
  }
  const dataDirectory = resolve(env.SAHAYA_DEMO_DIR || './.sahaya-vaani-data');
  const demoStore = createDemoStore(dataDirectory);
  let resumeKey;
  try { resumeKey = pensionKey(dataDirectory); }
  catch (error) {
    throw Error('Private data directory unavailable (' + demoIssue(error, 'startup').code +
      '). Set SAHAYA_DEMO_DIR to a writable folder in your private user folder.');
  }
  return createApp({ env, demoStore, resumeKey })
    .listen(port, host, () => console.log(`Sahaya Vaani RC12 ready on ${host}:${port}`));
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) start();
