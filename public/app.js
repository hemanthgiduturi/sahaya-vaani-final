import { createDiagnostics, voiceErrorCode } from './diagnostics.js';
import { captureAudio, captureBrowser, looksLikeEcho, normalizeSpeech, playAudio, speakDevice, unlockAudio, VoiceError } from './voice.js';

const $ = id => document.getElementById(id);
const savedKey = 'sahaya-vaani-rc6-saved-case';
let config = {};
let session = null;
let view = {};
let voiceMode = null;
let active = false;
let current = null;
let pendingSequence = null;
let sequence = 0;
let sync = Promise.resolve();
let lastReply = null;
let lastPlayed = null;
let playbackEnded = 0;
let currentMode = 'limited';
let outputProvider = '—';
let inputProvider = '—';
let savedView = null;
let approval = null;
let photoSelection = null;
let refreshAfterNetwork = false;
let cachedAudio = null;
let lookedUpReceipt = null;
const diagnostics = createDiagnostics();

const localized = {
  greet: ['నమస్కారం! మీకు ఏం సహాయం కావాలి?', 'नमस्कार! मैं आपकी क्या मदद करूँ?', 'Hello! How can I help?'],
  listening: ['వింటున్నాను…', 'सुन रहा हूँ…', 'Listening…'],
  thinking: ['అర్థం చేసుకుంటున్నాను…', 'समझ रहा हूँ…', 'Thinking…'],
  speaking: ['చెబుతున్నాను…', 'जवाब दे रहा हूँ…', 'Speaking…'],
  paused: ['ఆపాము. మళ్లీ తాకి కొనసాగించండి.', 'रुक गया। जारी रखने के लिए फिर दबाएँ।', 'Paused. Tap to continue.'],
  ready: ['సిద్ధంగా ఉంది.', 'तैयार है।', 'Ready.'],
  silent: ['మీ మాట వినిపించలేదు. సిద్ధంగా ఉన్నప్పుడు తాకండి.', 'कुछ सुनाई नहीं दिया। तैयार होने पर दबाएँ।', 'I didn’t hear you. Tap when you’re ready.'],
  offline: ['ఇంటర్నెట్ కనెక్షన్ లేదు. తిరిగి వచ్చినప్పుడు కొనసాగించండి.', 'इंटरनेट नहीं है। कनेक्शन मिलने पर जारी रखें।', 'There’s no internet connection. Continue when it returns.'],
  connected: ['ఇంటర్నెట్ తిరిగి వచ్చింది. కొనసాగించడానికి తాకండి.', 'इंटरनेट लौट आया। जारी रखने के लिए दबाएँ।', 'Connection restored. Tap to continue.'],
  permission: ['మైక్ అనుమతిని తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.', 'माइक की अनुमति जाँचकर फिर कोशिश करें।', 'Check microphone permission and try again.'],
  noMic: ['మైక్ అందుబాటులో లేదు. టెక్స్ట్ ద్వారా కొనసాగించవచ్చు.', 'माइक उपलब्ध नहीं है। आप लिखकर आगे बढ़ सकते हैं।', 'The microphone is unavailable. You can continue with assisted text.'],
  noVoice: ['వాయిస్ వినిపించలేదు. సమాధానం తెరపై ఉంది.', 'आवाज़ नहीं चली। जवाब स्क्रीन पर है।', 'Audio did not play. The reply is on screen.'],
  retry: ['సేవ అందుబాటులో లేదు. ముందు చెప్పిన వివరాలు అలాగే ఉన్నాయి. మళ్లీ ప్రయత్నించండి.', 'सेवा उपलब्ध नहीं है। पहले की जानकारी सुरक्षित है। फिर कोशिश करें।', 'That service is unavailable. You can retry with the case still open.'],
  expired: ['ఈ సెషన్ ముగిసింది. కొత్త సెషన్ ప్రారంభించండి.', 'यह सत्र समाप्त हो गया। नया सत्र शुरू करें।', 'This session expired. Start a new session to continue.'],
  limited: ['సంభాషణ సేవ అందుబాటులో లేదు. ఇప్పుడు పరిమిత సహాయం మాత్రమే.', 'बातचीत की सेवा उपलब्ध नहीं है। अभी सीमित सहायता है।', 'The conversation service is unavailable. I’m using limited assistance.'],
  noVision: ['పత్రం చదివే సేవ అందుబాటులో లేదు. మీకు తెలిసిన వివరాలు చెప్పవచ్చు.', 'दस्तावेज़ पढ़ने की सेवा उपलब्ध नहीं है। आप जानकारी बता सकते हैं।', 'Document analysis is unavailable. You can tell me the details you know.'],
  caseFirst: ['ముందుగా మీ సమస్య చెప్పండి.', 'पहले अपनी समस्या बताइए।', 'Tell me what happened first.'],
  documentAdded: ['పత్రం వివరాలను జోడించాను.', 'दस्तावेज़ की जानकारी जोड़ दी।', 'I added the document details you reviewed.'],
  saved: ['ఈ పరికరంలో కేసు కాపీ భద్రపరిచాను.', 'इस डिवाइस पर केस की कॉपी सहेज दी।', 'I saved a case copy on this device.'],
  deleted: ['స్థానిక కేసు కాపీ తొలగించాను.', 'इस डिवाइस पर केस की कॉपी हटा दी।', 'I removed the saved copy from this device.']
};

const language = () => view.language || ($('language').value !== 'unknown' ? $('language').value : 'te-IN');
const message = key => localized[key][language() === 'te-IN' ? 0 : language() === 'hi-IN' ? 1 : 2];
const open = dialog => { if (!dialog.open) dialog.showModal(); };

function status(state, key) {
  document.body.dataset.state = state;
  $('status').textContent = message(key);
  $('pause').setAttribute('aria-label', active ? 'ఆపండి · Pause voice' : 'కొనసాగించండి · Resume voice');
}

function render() {
  $('network').textContent = navigator.onLine ? 'Online' : 'Offline';
  $('route').textContent = view.draft ? view.draft.title.join(' / ') + ' · Prepared · Not submitted'
    : view.workflow === 'electricity' ? 'Electricity billing' : view.workflow === 'pension' ? 'Stopped pension' : 'No active case';
  $('mode').textContent = currentMode === 'contextual' ? 'Contextual model · civic guidance checked by the application'
    : 'Limited assistance · live contextual model inactive for this turn';
  $('providers').textContent = `Input: ${inputProvider} · Output: ${outputProvider}`;
  renderCase();
  renderDiagnostics();
  $('auditionPlay').disabled = voiceMode !== 'cloud' || !session || !config.sarvam;
  $('print').disabled = !view.draft;
  $('save').disabled = !view.workflow;
  $('restore').disabled = !readSaved();
  $('restore').textContent = savedView ? 'Back to active case' : 'View saved copy';
  $('resumeSavedPension').hidden = !readSaved()?.capsule || Boolean(view.workflow);
  renderDemo();
  renderSources();
}

const caseLabels = {
  previousAmount: 'Previous bill', currentAmount: 'Current bill', previousUnits: 'Previous units',
  currentUnits: 'Current units', previousDays: 'Previous billing days', currentDays: 'Current billing days',
  previousArrears: 'Previous arrears', currentArrears: 'Current arrears', previousOtherCharges: 'Previous other charges',
  currentOtherCharges: 'Current other charges', pensionType: 'Pension type', missedMonths: 'Months missed',
  previousPayment: 'Previous payment', notice: 'Notice', noticeInstruction: 'Notice instruction',
  instructionOffice: 'Office · citizen report', preference: 'Preferred next step', documentSummary: 'Notice details'
};

function renderCase() {
  const snapshot = savedView || view;
  const nodes = [];
  function row(label, value) {
    if (value == null) return;
    const title = document.createElement('dt');
    const details = document.createElement('dd');
    title.textContent = label;
    details.textContent = String(value).replaceAll('_',' ');
    nodes.push(title, details);
  }
  if (savedView) row('View', 'Saved copy');
  for (const [key, title] of Object.entries(caseLabels)) {
    const reported = snapshot.facts?.[key];
    const value = snapshot.assessment?.values[key] ?? reported;
    const currency = /(?:Amount|Arrears|Charges)$/.test(key) ? '₹' : '';
    if (snapshot.assessment?.conflicts.includes(key)) {
      row(title + ' · your report', currency + reported);
      row(title + ' · confirmed photo', currency + value);
    } else if (value != null) {
      row(title, currency + value);
    }
  }
  if (snapshot.assessment?.amountDelta != null) {
    const delta = snapshot.assessment.amountDelta;
    const photoAmountConflict = snapshot.assessment.conflicts.some(key => key.endsWith('Amount'));
    row(photoAmountConflict ? 'Bill difference from confirmed photos' : 'Bill difference',
      delta < 0 ? '₹' + -delta + ' less' : '₹' + delta);
  }
  row('Provider', snapshot.analysis?.provider);
  if (snapshot.reportedPayment != null) row('Payment · citizen report', '₹' + snapshot.reportedPayment);
  if (snapshot.analysis?.printedPaymentCredit != null) row('Payment credit · current bill',
    '₹' + snapshot.analysis.printedPaymentCredit + (snapshot.analysis.paymentPostedOn ? ' · ' + snapshot.analysis.paymentPostedOn : ''));
  if (snapshot.analysis?.mismatches.includes('provider')) row('Provider · your report', snapshot.reportedProvider);
  for (const [slot, bill] of Object.entries(snapshot.billEvidence || {})) {
    const label = slot === 'previous' ? 'Previous photo' : 'Current photo';
    if (snapshot.analysis?.mismatches.includes('provider')) row(label + ' provider', bill.provider);
    if (bill.periodStart && bill.periodEnd) row(label + ' dates', `${bill.periodStart} to ${bill.periodEnd}`);
    if (bill.readingStart != null && bill.readingEnd != null) row(label + ' readings', `${bill.readingStart} → ${bill.readingEnd}`);
    if (bill.fixedCharge != null) row(label + ' fixed charge', '₹' + bill.fixedCharge);
    if (bill.energyCharge != null) row(label + ' energy charge', '₹' + bill.energyCharge);
  }
  if (snapshot.analysis?.mismatches.length) {
    const labels = { provider: 'Provider names', billing_period: 'Bill dates or photo order' };
    row('Resolve before review', snapshot.analysis.mismatches.map(key => caseLabels[key] || labels[key] || key).join(', '));
  }
  if (snapshot.meterEvidence) {
    row('Meter photo · display', snapshot.meterEvidence.read);
    row('Meter photo · date', snapshot.meterEvidence.at);
    const meterFinding = { possible_discrepancy: 'Possible discrepancy', needs_verification: 'Verify the meter and reading details',
      comparable: 'Comparable readings' };
    row('Meter comparison', meterFinding[snapshot.analysis?.meterComparison]);
  }
  const energyReference = snapshot.analysis?.tariff?.current;
  if (energyReference && !snapshot.analysis.mismatches.length && !snapshot.analysis.issues.includes('check_period')) {
    row('Current energy-only tariff reference · source review pending', '₹' + energyReference.rupees.toFixed(2));
  }
  if (snapshot.pension) {
    const pension = snapshot.pension;
    const stateNames = { READY: 'Ready', MISSING: 'Missing', UNCLEAR: 'Unclear', NEEDS_VERIFICATION: 'Needs verification' };
    row('Payment · citizen report', pension.paymentStatus);
    row('Payment month · citizen report', pension.paymentPeriod);
    row('Payment month · reviewed notice', pension.noticePeriod);
    row('Reason · reviewed notice', pension.reason === 'UNKNOWN' ? 'Unknown' : pension.reason);
    row('Office · reviewed notice', pension.office);
    row('Role · reviewed notice', pension.role);
    if (pension.synthetic) row('Evidence', 'Synthetic demo notice');
    for (const check of pension.checks) row(check.type, stateNames[check.state]);
    row('Paperwork readiness', stateNames[pension.readiness]);
    if (pension.conflict) row('Evidence conflict', 'Check your reported period, notice availability or office against the reviewed notice.');
    if (pension.unclear) row('Recent photo', 'Could not read the document. Try again in good light.');
  }
  if (snapshot.route && snapshot.route !== 'collect_information') row('Next step', snapshot.route);
  $('fields').replaceChildren(...nodes);
}

function renderDemo() {
  const receipt = lookedUpReceipt || (savedView || view).demoReceipt;
  $('demoButtons').hidden = view.workflow !== 'electricity' || Boolean(savedView);
  $('demoReview').disabled = !view.draft;
  $('demoSend').disabled = !view.demoReview || !view.draft;
  $('demoRefuse').disabled = !view.demoReview;
  $('demoReceipt').hidden = !receipt;
  $('receiptStatus').textContent = receipt ? 'Received by the demo service. No official submission.' : '';
  $('receiptReference').textContent = receipt?.reference || '';
  $('receiptTime').textContent = receipt ? new Date(receipt.receivedAt).toLocaleString() : '';
}

function renderSources() {
  const links = (savedView || view).guidanceSources || [];
  $('guidanceSources').replaceChildren(...links.map(source => {
    const item = document.createElement('li');
    if (['verified', 'primary_verified'].includes(source.status) && source.sourceUrl?.startsWith('https://')) {
      const link = document.createElement('a');
      link.href = source.sourceUrl;
      link.rel = 'noreferrer';
      link.target = '_blank';
      link.textContent = source.applicability;
      item.append(link, ' · verified ' + source.retrievalDate);
    } else item.textContent = ({
      conflicting: 'Conflicting sources',
      secondary_supported: 'Research reference',
      superseded: 'Historical reference'
    })[source.status] + ' · ' + source.limitation;
    if (source.status === 'unverified') item.textContent = 'Source verification pending · ' + source.limitation;
    return item;
  }));
}

function renderDiagnostics() {
  const report = diagnostics.report();
  const summary = Object.entries(report.summary).map(([name, stage]) =>
    `${name}: ${stage.succeeded}/${stage.attempted} timed successes, ${stage.failed} failed, ${stage.cancelled} cancelled · median ${stage.medianMs ?? '—'} ms · slowest ${stage.slowestMs ?? '—'} ms`);
  const recent = report.turns.slice(-5).reverse().map(turn => {
    const status = ['stt','model','tts','playback','firstAudio'].flatMap(name => {
      const stage = turn[name];
      return stage ? [`${name} ${stage.state}${stage.error ? ' (' + stage.error + ')' : ''}${stage.ms === undefined ? '' : ' ' + stage.ms + ' ms'}`] : [];
    });
    return `#${turn.id} ${turn.kind}: ${status.join(' · ')}`;
  });
  $('voiceTiming').textContent = [...summary, '', ...recent].join('\n');
}

function playbackEvents(trace, speechEnd) {
  let started;
  return {
    onStart() {
      started = performance.now();
      diagnostics.mark(trace, 'playback', { state: 'started' });
      if (speechEnd != null) diagnostics.mark(trace, 'firstAudio', { state: 'ok', ms: started - speechEnd });
      renderDiagnostics();
    },
    onEnd() {
      diagnostics.mark(trace, 'playback', { state: 'ok', ms: performance.now() - started });
      renderDiagnostics();
    }
  };
}

async function api(path, data, { signal, headers = {}, id = session } = {}) {
  const requestHeaders = { ...headers };
  if (id) requestHeaders.Authorization = 'Bearer ' + id;
  if (data !== undefined && !(data instanceof FormData)) requestHeaders['Content-Type'] = 'application/json';
  const timeout = AbortSignal.timeout(22000);
  const res = await fetch('/api/' + path, {
    method: data === undefined ? 'GET' : 'POST', headers: requestHeaders,
    body: data instanceof FormData || data === undefined ? data : JSON.stringify(data),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout
  });
  const value = await res.json();
  if (!res.ok) throw Object.assign(new Error(value.error), value, { status: res.status });
  return value;
}

function adopt(result) {
  if (Number.isInteger(result.version) && result.version >= (view.version || 0)) view = result;
  if (result.mode && result.mode !== 'local') currentMode = result.mode;
  render();
}

function beginWork() {
  current?.abort();
  current = new AbortController();
  return current.signal;
}

function stopWork({ keepActive = false } = {}) {
  if (!keepActive) active = false;
  const id = session;
  const cancelSequence = pendingSequence;
  current?.abort();
  current = null;
  if (id && cancelSequence !== null) {
    sync = sync.catch(() => {}).then(async () => {
      try {
        const result = await api('session/cancel', { sequence: cancelSequence }, { id });
        if (session === id) adopt(result);
      } catch (error) {
        if (session === id && error.current) adopt(error.current);
      }
    });
  }
  status('paused', 'paused');
}

async function mutate(path, data, signal) {
  await sync;
  signal.throwIfAborted();
  const next = ++sequence;
  const id = session;
  pendingSequence = next;
  try {
    const result = await api(path, { ...data, sequence: next, version: view.version }, { signal, id });
    signal.throwIfAborted();
    if (id === session) adopt(result);
    return result;
  } catch (error) {
    if (id === session && !signal.aborted && error.current) adopt(error.current);
    throw error;
  } finally {
    if (pendingSequence === next) pendingSequence = null;
  }
}

async function speak(text, signal, { version, lang = language(), cue = false, trace, speechEnd } = {}) {
  if (!text) return;
  signal.throwIfAborted();
  $('reply').textContent = text;
  $('reply').lang = lang.slice(0, 2);
  $('drawerReply').textContent = text;
  $('drawerReply').lang = lang.slice(0, 2);
  if (voiceMode === 'text' && !cue) return;
  status('speaking', 'speaking');
  outputProvider = 'Unavailable';
  const events = playbackEvents(trace, speechEnd);
  if (voiceMode === 'cloud' && config.sarvam && version !== undefined) {
    const started = performance.now();
    const previous = cachedAudio?.session === session && cachedAudio.version === version ? cachedAudio.result : null;
    let result;
    try {
      result = previous || await api('tts', { version }, { signal });
      signal.throwIfAborted();
      if (!result.audio) throw new VoiceError('invalid_audio');
      if (!previous) cachedAudio = { session, version, result };
      diagnostics.mark(trace, 'tts', previous ? { state: 'skipped' } : {
        ...(result.stage || { state: 'ok', ms: performance.now() - started }),
        ...(result.fallbackReason ? { error: result.fallbackReason } : {})
      });
    } catch (error) {
      const code = voiceErrorCode(error, signal);
      diagnostics.mark(trace, 'tts', error.stage || {
        state: code === 'cancelled' ? 'cancelled' : 'failed', error: code, ms: performance.now() - started
      });
      if (signal.aborted) diagnostics.mark(trace, 'firstAudio', { state: 'cancelled', error: code });
      renderDiagnostics();
      signal.throwIfAborted();
      if (code === 'stale_version' || code === 'no_reply') {
        diagnostics.mark(trace, 'firstAudio', { state: 'cancelled', error: code });
        status('paused', 'ready');
        renderDiagnostics();
        return;
      }
    }
    if (result?.audio) {
      try {
        await playAudio(result.audio, signal, events);
        outputProvider = 'Sarvam Bulbul' + (result.model ? ' · ' + result.model : '') +
          (result.fallbackFrom ? ' (fallback)' : '');
      } catch (error) {
        const code = voiceErrorCode(error, signal);
        diagnostics.mark(trace, 'playback', { state: code === 'cancelled' ? 'cancelled' : 'failed', error: code });
        if (signal.aborted && trace?.firstAudio?.state !== 'ok') {
          diagnostics.mark(trace, 'firstAudio', { state: 'cancelled', error: code });
        }
        renderDiagnostics();
        signal.throwIfAborted();
      }
    }
  }
  if (outputProvider === 'Unavailable') {
    const spoken = await speakDevice(text, lang, signal, voiceMode === 'browser', events);
    if (spoken) outputProvider = voiceMode === 'browser' ? 'Browser speech synthesis' : 'On-device speech synthesis';
  }
  signal.throwIfAborted();
  if (outputProvider !== 'Unavailable') {
    lastPlayed = text;
    playbackEnded = performance.now();
  } else {
    if (!trace?.playback) diagnostics.mark(trace, 'playback', { state: 'failed', error: 'playback_failed' });
    if (speechEnd != null && trace?.firstAudio?.state !== 'ok') {
      diagnostics.mark(trace, 'firstAudio', { state: 'failed', error: trace?.playback?.error || trace?.tts?.error || 'playback_failed' });
    }
    if (trace?.kind === 'automatic') active = false;
    status('paused', 'noVoice');
  }
  render();
}

async function hear(signal) {
  if (voiceMode === 'cloud' && config.sarvam) {
    const endpoint = Number($('endpoint').value);
    const capture = await captureAudio(signal, endpoint);
    if (!capture) return {};
    const trace = diagnostics.begin('automatic', endpoint);
    const started = performance.now();
    try {
      const body = new FormData();
      body.append('file', capture.blob, 'turn');
      const recognized = await api('stt', body, { signal, headers: {
        'X-Sahaya-Consent': 'speech', 'X-Sahaya-Language': $('language').value
      } });
      signal.throwIfAborted();
      if (!recognized.text?.trim()) {
        diagnostics.mark(trace, 'stt', { state: 'failed', error: 'no_speech', ms: performance.now() - started });
        diagnostics.mark(trace, 'firstAudio', { state: 'failed', error: 'no_speech' });
        renderDiagnostics();
        return {};
      }
      diagnostics.mark(trace, 'stt', recognized.stage || { state: 'ok', ms: performance.now() - started });
      inputProvider = 'Sarvam Saaras';
      return { text: recognized.text, trace, speechEnd: capture.speechEnd };
    } catch (error) {
      const code = voiceErrorCode(error, signal);
      const state = code === 'cancelled' ? 'cancelled' : 'failed';
      diagnostics.mark(trace, 'stt', error.stage || { state, error: code, ms: performance.now() - started });
      diagnostics.mark(trace, 'firstAudio', { state, error: code });
      renderDiagnostics();
      throw error;
    }
  }
  if (voiceMode === 'browser') {
    inputProvider = 'Browser speech recognition';
    return { text: await captureBrowser($('language').value === 'unknown' ? language() : $('language').value, signal) };
  }
  throw new VoiceError('capture_unsupported');
}

async function recover(error, signal) {
  if (signal.aborted) return;
  active = false;
  let key = !navigator.onLine ? 'offline' : 'retry';
  if (['NotAllowedError', 'SecurityError'].includes(error.name) ||
      ['not-allowed', 'service-not-allowed'].includes(error.code)) key = 'permission';
  if (['NotFoundError', 'NotReadableError'].includes(error.name) ||
      ['audio-capture', 'capture_unsupported'].includes(error.code)) key = 'noMic';
  if (error.status === 401) {
    session = null;
    key = 'expired';
  }
  try { await speak(message(key), signal, { cue: true }); }
  catch { if (signal.aborted) return; }
  if (outputProvider !== 'Unavailable') status('paused', key);
}

const commands = {
  stop: /^(?:stop|pause|stop listening|ఆపు|ఆపండి|చాలు|रुको|रुकिए|बंद करो)$/iu,
  repeat: /^(?:repeat(?: please)?|say that again|మళ్?ళీ చెప్పండి|మళ్ళీ చెప్పండి|దయచేసి మళ్లీ చెప్పండి|फिर से कहिए|दोहराइए)$/iu,
  camera: /^(?:scan (?:the )?bill|show (?:the )?bill|take a photo|బిల్లు చూపిస్తాను|బిల్లు ఫోటో|बिल की फ़ोटो|बिल दिखाऊँ)$/iu,
  resume: /^(?:resume|continue|కొనసాగించండి|जारी रखें)$/iu
};

async function doTurn(text, signal, { trace, speechEnd } = {}) {
  const command = normalizeSpeech(text);
  if (commands.stop.test(command)) {
    active = false;
    status('paused', 'paused');
    return;
  }
  if (commands.repeat.test(command)) {
    if (lastReply) await speak(lastReply.reply, signal, {
      version: lastReply.version === view.version ? lastReply.version : undefined, lang: lastReply.language
    });
    return;
  }
  if (commands.camera.test(command)) {
    diagnostics.mark(trace, 'firstAudio', { state: 'skipped' });
    offerPhoto();
    return;
  }
  if (commands.resume.test(command)) {
    active = voiceMode !== 'text' && (voiceMode !== 'cloud' || config.sarvam);
    return;
  }

  status('processing', 'thinking');
  let result;
  try { result = await mutate('converse', { text }, signal); }
  catch (error) {
    const code = voiceErrorCode(error, signal);
    const state = code === 'cancelled' ? 'cancelled' : 'failed';
    diagnostics.mark(trace, 'model', { state, error: code });
    diagnostics.mark(trace, 'firstAudio', { state, error: code });
    renderDiagnostics();
    throw error;
  }
  diagnostics.mark(trace, 'model', result.modelStage || { state: 'skipped' });
  if (!result.reply) diagnostics.mark(trace, 'firstAudio', { state: 'skipped' });
  if (result.reply) lastReply = result;
  if (result.demoReceipt?.reference !== lookedUpReceipt?.reference) lookedUpReceipt = null;
  renderDemo();
  if (result.degraded) {
    $('mode').textContent = message('limited');
    await speak(message('limited'), signal, { cue: true });
  }
  await speak(result.reply, signal, { version: result.version, lang: result.language, trace, speechEnd });
}

async function listen(signal) {
  let silence = 0;
  while (active && !signal.aborted && navigator.onLine && !document.hidden) {
    status('listening', 'listening');
    const captured = await hear(signal);
    const { text, trace } = captured;
    signal.throwIfAborted();
    if (!text || (lastPlayed && looksLikeEcho(text, lastPlayed, performance.now() - playbackEnded))) {
      if (trace) diagnostics.mark(trace, 'firstAudio', { state: 'skipped' });
      if (++silence >= 2) {
        active = false;
        await speak(message('silent'), signal, { cue: true });
        status('paused', 'silent');
        return;
      }
    } else {
      silence = 0;
      await doTurn(text, signal, captured);
    }
    if (active && !signal.aborted) {
      await new Promise(resolve => {
        const finish = () => { clearTimeout(timer); signal.removeEventListener('abort', finish); resolve(); };
        const timer = setTimeout(finish, 600);
        signal.addEventListener('abort', finish, { once: true });
      });
    }
  }
  if (!signal.aborted && outputProvider !== 'Unavailable' && !navigator.onLine) status('paused', 'offline');
}

function run(work) {
  const signal = beginWork();
  return work(signal).catch(error => recover(error, signal));
}

async function begin(mode) {
  voiceMode = mode;
  const result = await api('session', { cloud: mode === 'cloud', language: $('language').value }, { id: null });
  session = result.id;
  sequence = 0;
  view = result;
  currentMode = 'limited';
  lastReply = null;
  $('consent').close();
  render();
  if (mode === 'text' || (mode === 'cloud' && !config.sarvam)) {
    open($('drawer'));
    $('typed').focus();
    return;
  }
  active = true;
  run(async signal => {
    await speak(result.greeting || message('greet'), signal, { version: result.version, lang: result.language, trace: diagnostics.begin('greeting') });
    await listen(signal);
  });
}

function resume() {
  unlockAudio();
  if (!session) return open($('consent'));
  if (voiceMode === 'text' || (voiceMode === 'cloud' && !config.sarvam)) {
    open($('drawer'));
    $('typed').focus();
    return;
  }
  stopWork();
  active = true;
  run(async signal => { await sync; await listen(signal); });
}

let starting = false;
const buttonStart = mode => async () => {
  if (starting) return;
  starting = true;
  if (mode !== 'text') unlockAudio();
  const choices = ['allowCloud', 'allowBrowser', 'allowText'].map($);
  choices.forEach(button => { button.disabled = true; });
  try { await begin(mode); }
  catch { $('consent').close(); status('paused', 'retry'); }
  finally {
    choices.forEach(button => { button.disabled = false; });
    starting = false;
  }
};

$('allowCloud').onclick = buttonStart('cloud');
$('allowBrowser').onclick = buttonStart('browser');
$('allowText').onclick = buttonStart('text');
$('decline').onclick = () => $('consent').close();
$('orb').onclick = () => active && document.body.dataset.state === 'listening' ? stopWork() : resume();
$('pause').onclick = () => active ? stopWork() : resume();
$('close').onclick = () => stopWork();
$('handle').onclick = () => { stopWork(); open($('drawer')); };
$('hide').onclick = () => $('drawer').close();

$('assist').onsubmit = event => {
  event.preventDefault();
  const text = $('typed').value.trim();
  if (!text) return;
  if (!session) { $('drawer').close(); open($('consent')); return; }
  $('typed').value = '';
  stopWork();
  run(async signal => {
    await doTurn(text, signal);
    if (active) await listen(signal);
    else if (voiceMode === 'text') status('paused', 'ready');
  });
};
$('review').onclick = () => {
  unlockAudio();
  stopWork();
  if (lastReply) run(signal => speak(lastReply.reply, signal, {
    version: lastReply.version === view.version ? lastReply.version : undefined, lang: lastReply.language, trace: diagnostics.begin('manual')
  }));
};

function requestApproval(kind, label, details, { token = null, slot = false, resumeVoice = false } = {}) {
  approval = { kind, token, resumeVoice };
  $('approvalTitle').textContent = label;
  $('approvalDetails').textContent = details;
  $('billPeriod').hidden = !slot;
  $('billSlot').value = '';
  $('approve').textContent = kind === 'upload' ? 'Choose an image' : 'Confirm';
  $('takePhoto').hidden = kind !== 'upload';
  $('approve').disabled = slot;
  open($('approval'));
}

function offerPhoto() {
  if (!session) return open($('consent'));
  const resumeVoice = active;
  stopWork();
  if (!config.vision || !view.workflow) {
    run(signal => speak(message(config.vision ? 'caseFirst' : 'noVision'), signal, { cue: true }));
    return;
  }
  requestApproval('upload', 'పత్రం పంపాలా? · Send a photo for analysis?',
    'With your approval, the next photo will be sent to Gemini. Place the page flat in good light, include all corners, and use a synthetic document.',
    { resumeVoice });
}
$('camera').onclick = offerPhoto;
$('billSlot').onchange = () => { $('approve').disabled = !$('billPeriod').hidden && !$('billSlot').value; };

function uploadPhoto(event) {
  const file = event.currentTarget.files[0];
  event.currentTarget.value = '';
  const selection = photoSelection;
  photoSelection = null;
  if (!file || !selection || selection.session !== session) return;
  run(async signal => {
    await sync;
    signal.throwIfAborted();
    const next = ++sequence;
    pendingSequence = next;
    const body = new FormData();
    body.append('file', file);
    let result;
    try {
      result = await api('vision', body, { signal, headers: {
        'X-Sahaya-Consent': 'photo', 'X-Sahaya-Version': String(view.version), 'X-Sahaya-Sequence': String(next)
      } });
      signal.throwIfAborted();
      adopt(result);
    } finally {
      if (pendingSequence === next) pendingSequence = null;
    }
    if (result.approval) requestApproval('document', 'Review the extracted details',
      result.proposal.bill || result.proposal.meter
        ? Object.entries(result.proposal.bill || result.proposal.meter).filter(([, value]) => value != null)
          .map(([key,value]) => `${key}: ${value}`).join(' · ')
        : result.proposal.summary || result.reply,
      { token: result.approval, slot: !!result.proposal.bill, resumeVoice: selection.resumeVoice });
    if (result.reply) lastReply = result;
    await speak(result.reply, signal, { version: result.version, lang: result.language });
  });
}
for (const picker of [$('photo'), $('photoCapture')]) {
  picker.onchange = uploadPhoto;
  picker.addEventListener('cancel', () => { photoSelection = null; });
}
function choosePhoto(picker, selection) {
  photoSelection = { session, resumeVoice: selection.resumeVoice };
  picker.click();
}
$('takePhoto').onclick = () => {
  if (approval?.kind !== 'upload') return;
  const selected = approval;
  approval = null;
  $('approval').close();
  choosePhoto($('photoCapture'), selected);
};

$('save').onclick = () => {
  stopWork();
  run(async signal => {
    const result = await mutate('save/request', {}, signal);
    requestApproval('save', 'ఈ పరికరంలో భద్రపరచాలా? · Save a copy on this device?',
    'This stores a case summary in this browser. A pension case also includes an encrypted resume copy. Audio, photos and the conversation transcript are excluded.',
      { token: result.approval });
  });
};

$('approve').onclick = () => {
  const selected = approval;
  approval = null;
  $('approval').close();
  if (!selected) return;
  if (selected.kind === 'upload') return choosePhoto($('photo'), selected);
  run(async signal => {
    if (selected.kind === 'document') {
      const result = await mutate('document/approve', { approval: selected.token, slot: $('billSlot').value }, signal);
      if (result.reply) lastReply = result;
      active = selected.resumeVoice && !document.hidden;
      await speak(result.reply || message('documentAdded'), signal, { version: result.version, lang: result.language });
      if (active && !signal.aborted) await listen(signal);
    } else if (selected.kind === 'save') {
      const result = await mutate('save/approve', { approval: selected.token }, signal);
      localStorage.setItem(savedKey, JSON.stringify(result.saved));
      render();
      await speak(message('saved'), signal, { cue: true });
    } else if (selected.kind === 'resume-pension') {
      const result = await mutate('pension/resume/approve', { approval: selected.token }, signal);
      savedView = null;
      render();
      lastReply = result;
      await speak(result.reply, signal, { version: result.version, lang: result.language, cue: true });
    }
  });
};
function rejectApproval() {
  const selected = approval;
  approval = null;
  $('approval').close();
  if (selected?.token && session) api('approval/reject', { approval: selected.token, version: view.version }).catch(() => {});
}
$('reject').onclick = rejectApproval;
$('approval').addEventListener('cancel', rejectApproval);

function demoButton(te, hi, en) {
  const currentLanguage = language();
  const text = currentLanguage === 'te-IN' ? te : currentLanguage === 'hi-IN' ? hi : en;
  unlockAudio();
  stopWork();
  run(signal => doTurn(text, signal));
}
$('demoReview').onclick = () => demoButton('డెమో అభ్యర్థనను సమీక్షించండి', 'डेमो शिकायत की समीक्षा करें', 'review demo submission');
$('demoSend').onclick = () => demoButton('డెమో సేవకు పంపండి', 'डेमो सेवा में भेजें', 'submit to demo service');
$('demoRefuse').onclick = () => demoButton('డెమోకు పంపవద్దు', 'डेमो में मत भेजें', 'cancel demo submission');
$('demoLookup').onsubmit = event => {
  event.preventDefault();
  if (!session) {
    $('drawer').close();
    open($('consent'));
    return;
  }
  const reference = $('demoLookupReference').value.trim();
  $('demoLookupMessage').textContent = '';
  lookedUpReceipt = null;
  renderDemo();
  const id = session;
  api('demo/status', reference ? { reference } : {}, { id }).then(result => {
    if (session !== id) return;
    lookedUpReceipt = result.receipt;
    $('demoLookupReference').value = '';
    renderDemo();
  }).catch(error => {
    if (session !== id) return;
    $('demoLookupMessage').textContent = error.status === 404
      ? 'That demo reference was not found.' : 'Demo status is unavailable. Try again.';
  });
};

function readSaved() {
  try { return JSON.parse(localStorage.getItem(savedKey) || 'null'); }
  catch { return null; }
}

$('restore').onclick = () => { savedView = savedView ? null : readSaved(); render(); };
$('resumeSavedPension').onclick = () => {
  if (!session) return open($('consent'));
  const capsule = readSaved()?.capsule;
  if (!capsule || view.workflow) return;
  stopWork();
  run(async signal => {
    try {
      const result = await mutate('pension/resume/request', { capsule }, signal);
      requestApproval('resume-pension', 'Resume the saved pension case?',
        'Bring the approved facts and document checks into this session. Drafts and earlier approvals stay inactive.',
        { token: result.approval });
    } catch (error) {
      if (signal.aborted) throw error;
      $('reply').textContent = error.status === 400 ? 'This saved copy cannot be opened by this installation.' : 'Could not resume this case. Try again.';
    }
  });
};
async function closeSession() {
  const id = session;
  stopWork();
  await sync;
  session = null;
  cachedAudio = null;
  lookedUpReceipt = null;
  photoSelection = null;
  $('demoLookupReference').value = '';
  $('demoLookupMessage').textContent = '';
  view = {};
  lastReply = null;
  $('drawerReply').textContent = '';
  render();
  if (id) await api('session/delete', {}, { id });
}
$('erase').onclick = async () => {
  try {
    localStorage.removeItem(savedKey);
    savedView = null;
    await closeSession();
    $('reply').textContent = message('deleted');
  } catch {
    $('reply').textContent = 'Could not reach the server. Any open session expires automatically.';
  }
};
$('newCase').onclick = async () => {
  try { await closeSession(); }
  catch { status('paused', 'retry'); }
  $('drawer').close();
  open($('consent'));
};

$('print').onclick = () => {
  if (!view.draft) return;
  const draft = view.draft;
  const paper = $('paper');
  const contents = [draft.date, ...draft.title, 'Prepared · Not submitted', '',
    draft.english, draft.telugu, '', draft.details, '',
    ...draft.checklist.map(item => item.join('\n')), draft.qualifier, draft.qualifierTe,
    '', draft.operatorSlip, draft.routeGuidance, [draft.officialPortal, draft.channel].filter(Boolean).join(' · ')
  ].filter(x => x !== undefined).join('\n');
  const sheet = document.createElement('article');
  sheet.className = 'sheet';
  sheet.textContent = contents;
  paper.replaceChildren(sheet);
  window.print();
};

window.addEventListener('offline', () => {
  refreshAfterNetwork = Boolean(session);
  stopWork();
  render();
  run(signal => speak(message('offline'), signal, { cue: true }));
});
window.addEventListener('online', () => {
  render();
  if (!refreshAfterNetwork) return;
  refreshAfterNetwork = false;
  run(async signal => {
    if (session) adopt(await api('session', undefined, { signal }));
    await speak(message('connected'), signal, { cue: true });
  });
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stopWork(); });

$('clearTiming').onclick = () => { diagnostics.clear(); renderDiagnostics(); };
$('exportTiming').onclick = () => {
  const bytes = new Blob([JSON.stringify({ release: 'RC8', ...diagnostics.report() }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(bytes);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Sahaya_Vaani_RC8_voice_timings.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('auditionPlay').onclick = () => {
  unlockAudio();
  stopWork();
  run(async signal => {
    const trace = diagnostics.begin('audition');
    const button = $('auditionPlay');
    button.disabled = true;
    $('auditionStatus').textContent = 'Preparing the sample…';
    const started = performance.now();
    try {
      const result = await api('tts/audition', { voice: $('auditionVoice').value,
        pace: Number($('auditionPace').value), preprocess: $('auditionPreprocess').checked }, { signal });
      if (!result.audio) throw new VoiceError('invalid_audio');
      diagnostics.mark(trace, 'tts', result.stage || { state: 'ok', ms: performance.now() - started });
      await playAudio(result.audio, signal, playbackEvents(trace));
      $('auditionStatus').textContent = 'Played ' + result.speaker + ' · ' + result.model;
    } catch (error) {
      const code = voiceErrorCode(error, signal);
      diagnostics.mark(trace, trace.tts?.state === 'ok' ? 'playback' : 'tts', error.stage || {
        state: code === 'cancelled' ? 'cancelled' : 'failed', error: code
      });
      $('auditionStatus').textContent = 'Sample unavailable · ' + code.replaceAll('_', ' ');
    } finally {
      render();
    }
  });
};

try { config = await api('config', undefined, { id: null }); } catch { status('paused', 'retry'); }
api('voice-catalog', undefined, { id: null }).then(catalog => {
  $('auditionSample').textContent = catalog.sample;
  for (const [id, voice] of Object.entries(catalog.voices)) {
    const option = document.createElement('option');
    option.value = id;
    option.textContent = voice.label;
    $('auditionVoice').append(option);
  }
}).catch(() => {});
$('allowCloud').hidden = !config.contextual && !config.sarvam;
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
