import { cameraDialog } from './camera-dialog.js';
import { guideCopy } from './guide-copy.js';
import { localizeShell, readableValue, translate } from './locale.js';
import { createDiagnostics, voiceErrorCode } from './diagnostics.js';
import { captureAudio, captureBrowser, looksLikeEcho, normalizeSpeech, playAudio, speakDevice, unlockAudio, VoiceError } from './voice.js';

const $ = id => document.getElementById(id);
const savedKey = 'sahaya-vaani-rc6-saved-case';
const languageKey = 'sahaya-vaani-language';
const supportedLanguages = ['en-IN', 'te-IN', 'hi-IN'];
let preferredLanguage = null;
try {
  const saved = localStorage.getItem(languageKey);
  if (supportedLanguages.includes(saved)) preferredLanguage = saved;
} catch {}
let statusKey = 'start';
let shellLanguage;
let voiceCatalog;
let lookupIssue;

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
let conversationIssue;
let outputProvider = '—';
let inputProvider = '—';
let savedView = null;
let approval = null;
let photoSelection = null;
let resumeAfterRetry = false;
let refreshAfterNetwork = false;
let cachedAudio = null;
let lookedUpReceipt = null;
const diagnostics = createDiagnostics();

const localized = {
  start: ['మొదలుపెట్టడానికి ఒకసారి తాకండి', 'शुरू करने के लिए एक बार दबाएँ', 'Tap once to start'],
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

const language = () => view.language || preferredLanguage || 'en-IN';
const t = key => translate(key, language());
const valueText = value => readableValue(value, language());
const message = key => localized[key][language() === 'te-IN' ? 0 : language() === 'hi-IN' ? 1 : 2];
const open = dialog => {
  if (!dialog.open) dialog.showModal();
  if (dialog === $('consent')) explainSession();
};

// Device speech first. Only an already-approved cloud session may synthesize a
// fixed prompt through Sarvam. This cache contains no citizen utterances.
let cueController;
const cueAudio = new Map();
function hush() {
  cueController?.abort();
  cueController = null;
}
async function guide(id) {
  hush();
  const lang = language();
  const text = guideCopy(id, lang);
  if (!text || document.hidden || active) return;
  const controller = cueController = new AbortController();
  const { signal } = controller;
  try {
    if (await speakDevice(text, lang, signal, false)) return;
    if (signal.aborted || !session || voiceMode !== 'cloud' || !config.sarvam) return;
    const key = lang + '/' + id;
    let audio = cueAudio.get(key);
    if (!audio) {
      const result = await api('tts/guide', { cue: id }, { signal: AbortSignal.any([signal, AbortSignal.timeout(6500)]) });
      signal.throwIfAborted();
      audio = result.audio;
      if (!audio) return;
      if (cueAudio.size >= 10) cueAudio.delete(cueAudio.keys().next().value);
      cueAudio.set(key, audio);
    }
    if (!signal.aborted && !active && !document.hidden) await playAudio(audio, signal);
  } catch {
    // Fixed instructions remain displayed and available to screen readers.
  } finally {
    if (cueController === controller) cueController = null;
  }
}
function explainSession() {
  guide(config.sarvam ? 'voiceStart' : 'limitedStart');
}
$('readConsent').onclick = explainSession;
$('consent').addEventListener('cancel', hush);
try { window.speechSynthesis?.getVoices(); } catch {}


function status(state, key) {
  document.body.dataset.state = state;
  statusKey = key;
  $('status').textContent = message(statusKey);
  $('pause').setAttribute('aria-label', t(active ? 'Pause voice' : 'Resume voice'));
}

function render() {
  if (shellLanguage !== language()) {
    shellLanguage = language();
    localizeShell(document, shellLanguage);
    $('status').textContent = message(statusKey);
    if (!session && !lastReply) {
      $('reply').textContent = message('greet');
      $('reply').lang = shellLanguage.slice(0, 2);
    }
  }
  for (const select of document.querySelectorAll('[data-language-picker]')) select.value = shellLanguage;
  $('pause').setAttribute('aria-label', t(active ? 'Pause voice' : 'Resume voice'));
  $('network').textContent = t(navigator.onLine ? 'Online' : 'Offline');
  const caseName = t(view.workflow === 'electricity' ? 'Electricity billing' : view.workflow === 'pension' ? 'Stopped pension' : 'No active case');
  const currentReceipt = view.demoReceipt && view.receiptRevision === view.revision;
  $('homeReceipt').hidden = !currentReceipt;
  $('homeReference').textContent = currentReceipt ? view.demoReceipt.reference : '';
  $('route').textContent = currentReceipt
    ? caseName + ' · ' + t('Received by the demo service. No official submission.') : view.draft ? caseName + ' · ' + t('Prepared · Not submitted') : caseName;
  $('mode').textContent = t(currentMode === 'contextual' ? 'Contextual model · civic guidance checked by the application'
    : conversationIssue === 'provider_overloaded' ? 'The conversation service is busy. Limited assistance is active.'
      : 'Limited assistance · live contextual model inactive for this turn');
  $('providers').textContent = t('Input') + ' · ' + t(inputProvider) + ' / ' + t('Output') + ' · ' + t(outputProvider);
  renderCase();
  renderDiagnostics();
  $('auditionPlay').disabled = voiceMode !== 'cloud' || !session || !config.sarvam || !$('auditionVoice').value;
  $('auditionUse').hidden = $('auditionLanguage').value !== 'en-IN';
  $('auditionUse').disabled = $('auditionPlay').disabled;
  const photos = view.billEvidence || {};
  $('startBillCamera').hidden = !session || savedView || !config.vision || view.workflow !== 'electricity' ||
    Boolean(photos.previous && photos.current && !view.analysis?.mismatches?.length);
  $('print').disabled = !view.draft;
  $('save').disabled = !view.workflow;
  $('restore').disabled = !readSaved();
  $('restore').textContent = t(savedView ? 'Back to active case' : 'View saved copy');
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
    title.textContent = t(label);
    details.textContent = valueText(value);
    nodes.push(title, details);
  }
  if (savedView) row('View', 'Saved copy');
  for (const [key, title] of Object.entries(caseLabels)) {
    const reported = snapshot.facts?.[key];
    const value = snapshot.assessment?.values[key] ?? reported;
    const currency = /(?:Amount|Arrears|Charges)$/.test(key) ? '₹' : '';
    if (snapshot.assessment?.conflicts.includes(key)) {
      row(t(title) + ' · ' + t('your report'), currency + reported);
      row(t(title) + ' · ' + t('confirmed photo'), currency ? currency + value : valueText(value));
    } else if (value != null) {
      row(title, currency ? currency + value : valueText(value));
    }
  }
  if (snapshot.assessment?.amountDelta != null &&
      !snapshot.analysis?.mismatches.some(key => ['meter_identity','provider','billing_period'].includes(key))) {
    const delta = snapshot.assessment.amountDelta;
    const photoAmountConflict = snapshot.assessment.conflicts.some(key => key.endsWith('Amount'));
    row(photoAmountConflict ? 'Bill difference from confirmed photos' : 'Bill difference',
      delta < 0 ? t('Less by') + ' ₹' + -delta : '₹' + delta);
  }
  row('Provider', snapshot.analysis?.provider);
  if (snapshot.reportedPayment != null) row('Payment · citizen report', '₹' + snapshot.reportedPayment);
  if (snapshot.analysis?.printedPaymentCredit != null) row('Payment credit · current bill',
    '₹' + snapshot.analysis.printedPaymentCredit + (snapshot.analysis.paymentPostedOn ? ' · ' + snapshot.analysis.paymentPostedOn : ''));
  if (snapshot.analysis?.mismatches.includes('provider')) row(t('Provider') + ' · ' + t('your report'), snapshot.reportedProvider);
  for (const [slot, bill] of Object.entries(snapshot.billEvidence || {})) {
    const label = slot === 'previous' ? 'Previous photo' : 'Current photo';
    if (snapshot.analysis?.mismatches.includes('provider')) row(t(label) + ' · ' + t('Provider'), bill.provider);
    if (bill.periodStart && bill.periodEnd) row(t(label) + ' · ' + t('Dates'), `${bill.periodStart} to ${bill.periodEnd}`);
    if (bill.readingStart != null && bill.readingEnd != null) row(t(label) + ' · ' + t('Readings'), `${bill.readingStart} → ${bill.readingEnd}`);
    if (bill.fixedCharge != null) row(t(label) + ' · ' + t('Fixed charges'), '₹' + bill.fixedCharge);
    if (bill.energyCharge != null) row(t(label) + ' · ' + t('Energy charges'), '₹' + bill.energyCharge);
  }
  if (snapshot.analysis?.mismatches.length) {
    const labels = { provider: 'Provider names', billing_period: 'Bill dates or photo order', meter_identity: 'Meter reference' };
    row('Resolve before review', snapshot.analysis.mismatches.map(key => t(caseLabels[key] || labels[key] || key)).join(', '));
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
  $('savedStatus').hidden = !savedReference();
  $('demoButtons').hidden = view.workflow !== 'electricity' || Boolean(savedView);
  $('demoReview').disabled = !view.draft;
  $('demoSend').disabled = !view.demoReview || !view.draft;
  $('demoRefuse').disabled = !view.demoReview;
  $('demoReceipt').hidden = !receipt;
  $('receiptStatus').textContent = receipt ? t('Received by the demo service. No official submission.') : '';
  $('receiptReference').textContent = receipt?.reference || '';
  $('receiptTime').textContent = receipt ? new Date(receipt.receivedAt).toLocaleString(language()) : '';
  const issue = lookupIssue || view.demoIssue;
  $('demoProblem').hidden = !issue;
  if (issue) {
    const action = ({
      storage_permission: 'Use a writable folder inside private Termux storage for the demo ledger.',
      storage_path: 'Use a writable folder inside private Termux storage for the demo ledger.',
      storage_unsupported: 'Use a writable folder inside private Termux storage for the demo ledger.',
      storage_full: 'Free some device storage and retry the reviewed submission.',
      invalid_receipt_request: 'The recorded request needs review. Reopen the draft and review it before retrying.'
    })[issue.code] || 'The ledger could not be read or written. Keep the folder and check the diagnostic code.';
    $('demoProblem').textContent = t(action) + ' (' + issue.operation + '/' + issue.code + ')';
  } else $('demoProblem').textContent = '';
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
      link.textContent = source.authority || t('Verified source');
      item.append(link, ' · ' + t('Verified source') + ' · ' + source.retrievalDate);
    } else item.textContent = t(({
      conflicting: 'Conflicting sources',
      secondary_supported: 'Research reference',
      superseded: 'Historical reference'
    })[source.status] || 'Source verification pending') + (source.authority ? ' · ' + source.authority : '');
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
  if (result.preferredLanguage && result.preferredLanguage !== preferredLanguage) {
    preferredLanguage = result.preferredLanguage;
    try { localStorage.setItem(languageKey, preferredLanguage); } catch {}
  }
  if (result.mode && result.mode !== 'local') {
    currentMode = result.mode;
    conversationIssue = result.modelStage?.error;
  }
  render();
}

function beginWork() {
  hush();
  current?.abort();
  current = new AbortController();
  return current.signal;
}

function stopWork({ keepActive = false } = {}) {
  hush();
  if (!keepActive) {
    if (active) resumeAfterRetry = false;
    active = false;
  }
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
        'X-Sahaya-Consent': 'speech', 'X-Sahaya-Language': 'unknown'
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
    return { text: await captureBrowser(language(), signal) };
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
  if (error.status === 401 && !error.error?.startsWith('provider_')) {
    session = null;
    key = 'expired';
  }
  const busyCopy = error.service === 'vision'
    ? 'The document service is busy. Your approved details are unchanged. Try the photo again shortly.'
    : 'The voice service is busy. Your case is still open. Try again shortly.';
  const errorCopy = {
    provider_overloaded: busyCopy,
    provider_rate: busyCopy,
    provider_config: 'The provider settings need attention. Check the configured model and credentials.',
    provider_auth: 'The provider settings need attention. Check the configured model and credentials.',
    provider_input: 'The provider settings need attention. Check the configured model and credentials.',
    invalid_upload: 'This file could not be read. Choose a JPEG, PNG or WebP image under 8 MB.',
    invalid_photo: 'This file could not be read. Choose a JPEG, PNG or WebP image under 8 MB.',
    session_rate: 'The session is busy. Wait a moment and retry.',
    busy: 'The session is busy. Wait a moment and retry.',
    approval_required: 'Could not complete approval. Reopen the review and try again.'
  }[error.error || error.code];
  const feedback = errorCopy ? t(errorCopy) : message(key);
  try { await speak(feedback, signal, { cue: true }); }
  catch { if (signal.aborted) return; }
  status('paused', key);
  if (errorCopy) $('status').textContent = feedback;
  if (error.service === 'vision' && session && !signal.aborted) {
    $('retryPhoto').hidden = false;
    $('status').textContent = feedback + ' ' + guideCopy('retry', language());
    await guide('retry');
  }
}

const commands = {
  stop: /^(?:stop|pause|stop listening|ఆపు|ఆపండి|చాలు|रुको|रुकिए|बंद करो)$/iu,
  repeat: /^(?:repeat(?: please)?|say that again|మళ్?ళీ చెప్పండి|మళ్ళీ చెప్పండి|దయచేసి మళ్లీ చెప్పండి|फिर से कहिए|दोहराइए)$/iu,
  camera: /^(?:open (?:the )?camera|(?:scan|show) (?:the |my )?(?:bill|document|notice)|take a photo|బిల్లు చూపిస్తాను|బిల్లు ఫోటో|ఫోటో తీయండి|కెమెరా తెరవండి|నోటీసు చూపిస్తాను|बिल की फ़ोटो|बिल दिखाऊँ|कैमरा खोलें|कैमरा खोलो|फ़?ोटो लें|नोटिस दिखाऊँ)$/iu,
  savedStatus: /^(?:check (?:my )?saved demo status|భద్రపరచిన డెమో స్థితి|सहेजे गए डेमो की स्थिति)$/iu,
  save: /^(?:save (?:this |my |the )?case|కేసు భద్రపరచండి|मामला सहेजें)$/iu,
  restore: /^(?:resume (?:my |the )?(?:saved )?pension case|పెన్షన్ కేసు కొనసాగించండి|पेंशन मामला फिर शुरू करें)$/iu,
  resume: /^(?:resume|continue|కొనసాగించండి|जारी रखें)$/iu
};

async function doTurn(text, signal, { trace, speechEnd } = {}) {
  const command = normalizeSpeech(text);
  if (commands.stop.test(command)) {
    resumeAfterRetry = false;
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
  // These shortcuts only open a review. Neither can approve storage or resumption.
  if (commands.savedStatus.test(command)) {
    checkSavedStatus();
    return;
  }
  if (commands.save.test(command) && view.workflow) {
    $('save').click();
    return;
  }
  if (commands.restore.test(command) && readSaved()?.capsule && !view.workflow) {
    $('resumeSavedPension').click();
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
  lookupIssue = null;
  renderDemo();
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
  const result = await api('session', { cloud: mode === 'cloud', language: language(), languageLocked: Boolean(preferredLanguage) }, { id: null });
  session = result.id;
  sequence = 0;
  view = result;
  currentMode = 'limited';
  conversationIssue = undefined;
  lastReply = result.greeting ? { reply: result.greeting, version: result.version, language: result.language } : null;
  $('reply').textContent = result.greeting || message('greet');
  $('reply').lang = language().slice(0, 2);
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

for (const select of document.querySelectorAll('[data-language-picker]')) {
  select.onchange = () => {
    const target = select.value;
    if (!supportedLanguages.includes(target)) return;
    if (!session) {
      preferredLanguage = target;
      try { localStorage.setItem(languageKey, target); } catch {}
      render();
      if ($('consent').open) explainSession();
      return;
    }
    const resumeVoice = active;
    stopWork();
    run(async signal => {
      const result = await mutate('session/language', { language: target }, signal);
      preferredLanguage = target;
      try { localStorage.setItem(languageKey, target); } catch {}
      lastReply = result;
      active = resumeVoice && !document.hidden;
      await speak(result.reply, signal, { version: result.version, lang: result.language });
      if (active && !signal.aborted) await listen(signal);
    });
  };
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
  hush();
  if (mode !== 'text') unlockAudio();
  const choices = ['allowCloud', 'allowBrowser', 'allowText'].map($);
  choices.forEach(button => { button.disabled = true; });
  try { await begin(mode); }
  catch { $('consent').close(); status('paused', 'retry'); guide('sessionFailed'); }
  finally {
    choices.forEach(button => { button.disabled = false; });
    starting = false;
  }
};

$('allowCloud').onclick = buttonStart('cloud');
$('allowBrowser').onclick = buttonStart('browser');
$('allowText').onclick = buttonStart('text');
$('decline').onclick = () => { hush(); $('consent').close(); };
$('orb').onclick = () => active && document.body.dataset.state === 'listening' ? stopWork() : resume();
$('pause').onclick = () => active ? stopWork() : resume();
$('close').onclick = () => { resumeAfterRetry = false; stopWork(); };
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

const documentLabels = {
  provider: 'Provider', amount: 'Amount due', units: 'Units', days: 'Billing days',
  periodStart: 'Period start', periodEnd: 'Period end', readingStart: 'Previous meter reading',
  readingEnd: 'Current meter reading', energyCharge: 'Energy charges', fixedCharge: 'Fixed charges',
  arrears: 'Arrears', otherCharges: 'Other charges', tariffCategory: 'Tariff category',
  paymentCredited: 'Payment credit', paymentPostedOn: 'Payment posted on', meterRef: 'Meter reference',
  register: 'Meter register', meterChanged: 'Meter changed', at: 'Capture date', read: 'Meter reading'
};
const monetaryDocumentFields = new Set(['amount', 'energyCharge', 'fixedCharge', 'arrears', 'otherCharges', 'paymentCredited']);

function requestApproval(kind, label, details, { token = null, slot = false, resumeVoice = false } = {}) {
  approval = { kind, token, resumeVoice };
  $('approvalTitle').textContent = t(label);
  $('approvalDetails').textContent = t(details) + (kind === 'save' ? ' ' + t('Your saved copy replaces any earlier one in this browser.') : '');
  $('billPeriod').hidden = !slot;
  $('billSlot').value = '';
  $('approve').textContent = t(kind === 'upload' ? 'Choose and send an image' : 'Confirm');
  $('guidedStart').hidden = kind !== 'upload';
  $('takePhoto').textContent = t('Phone camera and send');
  $('takePhoto').hidden = kind !== 'upload';
  $('approve').disabled = slot;
  $('approvalVoice').hidden = kind !== 'document' || !(voiceMode === 'browser' || voiceMode === 'cloud' && config.sarvam);
  $('approvalVoiceHint').hidden = $('approvalVoice').hidden;
  $('approvalVoiceHint').textContent = t(slot
    ? 'Say “confirm the previous bill” or “confirm the current bill”.'
    : 'Say “confirm the document” to save these reviewed details to the active case.');
  open($('approval'));
  if (kind === 'save' || kind === 'resume-pension') guide(kind === 'save' ? 'save' : 'resume');
}

function offerPhoto(resumeVoice = active, problem = null) {
  if (!session) return open($('consent'));
  stopWork();
  if (!config.vision || !view.workflow) {
    run(signal => speak(message(config.vision ? 'caseFirst' : 'noVision'), signal, { cue: true }));
    return;
  }
  const choices = guideCopy('choices', language());
  requestApproval('upload', 'Add a sample page',
    problem ? guideCopy(problem, language()) + ' ' + choices : choices, { resumeVoice });
  guide(problem || 'choices');
}
const guided = cameraDialog({
  $, t, language, guide, hush, send: sendPhoto,
  fallback: (reason, selection) => offerPhoto(selection.resumeVoice, reason),
  cancelled: () => guide('cancelled')
});
// Explicit local-preview shortcut. The guided dialog still requires a separate
// send, and a separate server-bound review of the extracted values.
$('startBillCamera').onclick = () => {
  if (!session || !config.vision || view.workflow !== 'electricity' || savedView || approval ||
      $('guided').open || pendingSequence !== null) return;
  unlockAudio();
  const selected = { session, version: view.version, resumeVoice: active || resumeAfterRetry, guided: true };
  stopWork();
  guided.start(selected);
};
$('camera').onclick = () => { unlockAudio(); offerPhoto(); };
$('retryPhoto').onclick = () => offerPhoto(active || resumeAfterRetry);
$('guidedStart').onclick = () => {
  if (approval?.kind !== 'upload') return;
  unlockAudio();
  const selected = { session, version: view.version, resumeVoice: approval.resumeVoice, guided: true };
  approval = null;
  $('approval').close();
  guided.start(selected);
};
$('billSlot').onchange = () => { $('approve').disabled = !$('billPeriod').hidden && !$('billSlot').value; };

function canHear() {
  return voiceMode === 'browser' || voiceMode === 'cloud' && config.sarvam;
}
function documentCue() {
  return (canHear() ? 'voice' : 'tap') + ($('billPeriod').hidden ? 'Doc' : 'Bill');
}
function uploadPhoto(event) {
  const file = event.currentTarget.files[0];
  event.currentTarget.value = '';
  const selection = photoSelection;
  photoSelection = null;
  sendPhoto(file, selection);
}

function sendPhoto(file, selection) {
  if (!file || !selection || selection.session !== session || selection.version !== view.version) return;
  resumeAfterRetry = selection.resumeVoice;
  $('retryPhoto').hidden = true;
  status('processing', 'thinking');
  run(async signal => {
    await sync;
    signal.throwIfAborted();
    if (selection.session !== session || selection.version !== view.version) return;
    const next = ++sequence;
    pendingSequence = next;
    const body = new FormData();
    body.append('file', file, 'document');
    let result;
    try {
      result = await api('vision', body, { signal, headers: {
        'X-Sahaya-Consent': 'photo', 'X-Sahaya-Version': String(view.version), 'X-Sahaya-Sequence': String(next)
      } });
      signal.throwIfAborted();
      adopt(result);
    } catch (error) {
      error.service = 'vision';
      throw error;
    } finally {
      if (pendingSequence === next) pendingSequence = null;
    }
    if (result.approval) requestApproval('document', 'Review the extracted details',
      result.proposal.bill || result.proposal.meter
        ? Object.entries(result.proposal.bill || result.proposal.meter).filter(([, value]) => value != null)
          .map(([key,value]) => t(documentLabels[key] || key) + ' · ' +
            (monetaryDocumentFields.has(key) ? '₹' : '') + valueText(value)).join(' · ')
        : result.proposal.summary || result.reply,
      { token: result.approval, slot: !!result.proposal.bill, resumeVoice: selection.resumeVoice });
    if (result.reply) lastReply = result;
    $('retryPhoto').hidden = Boolean(result.approval);
    await speak(result.reply, signal, { version: result.version, lang: result.language, cue: !!selection.guided });
    if (signal.aborted) return;
    if (result.approval) {
      if (canHear() || selection.guided) await guide(documentCue());
    } else {
      $('status').textContent = guideCopy('retry', language());
      if (canHear() || selection.guided) await guide('retry');
    }
  });
}
for (const picker of [$('photo'), $('photoCapture')]) {
  picker.onchange = uploadPhoto;
  picker.addEventListener('cancel', () => { photoSelection = null; guide('cancelled'); });
}
function choosePhoto(picker, selection) {
  hush();
  photoSelection = { session, version: view.version, resumeVoice: selection.resumeVoice };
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
    requestApproval('save', 'Save a copy on this device?',
    'This stores a case summary in this browser. A pension case also includes an encrypted resume copy. Audio, photos and the conversation transcript are excluded.',
      { token: result.approval });
  });
};

$('hearApproval').onclick = () => {
  const selected = approval;
  if (!selected) return;
  unlockAudio();
  if (selected.kind !== 'document') return guide(({ upload: 'choices', save: 'save', 'resume-pension': 'resume' })[selected.kind]);
  stopWork();
  run(async signal => {
    if (lastReply && lastReply.version === view.version) {
      await speak(lastReply.reply, signal, { version: lastReply.version, lang: lastReply.language, cue: true });
    }
    if (!signal.aborted && approval === selected) await guide(documentCue());
  });
};

$('approve').onclick = () => {
  hush();
  const selected = approval;
  approval = null;
  $('approval').close();
  if (!selected) return;
  if (selected.kind === 'upload') return choosePhoto($('photo'), selected);
  run(async signal => {
    if (selected.kind === 'document') {
      const result = await mutate('document/approve', { approval: selected.token, slot: $('billSlot').value }, signal);
      await finishDocument(result, selected, signal);
    } else if (selected.kind === 'save') {
      const result = await mutate('save/approve', { approval: selected.token }, signal);
      localStorage.setItem(savedKey, JSON.stringify(result.saved));
      render();
      const next = result.saved.capsule ? 'savedPension' : savedReference() ? 'savedDemo' : null;
      if (next) {
        $('reply').textContent = $('drawerReply').textContent = guideCopy(next, language());
        await guide(next);
      } else await speak(message('saved'), signal, { cue: true });
    } else if (selected.kind === 'resume-pension') {
      const result = await mutate('pension/resume/approve', { approval: selected.token }, signal);
      savedView = null;
      render();
      lastReply = result;
      await speak(result.reply, signal, { version: result.version, lang: result.language, cue: true });
    }
  });
};
async function finishDocument(result, selected, signal) {
  if (result.reply) lastReply = result;
  active = selected.resumeVoice && !document.hidden;
  await speak(result.reply || message('documentAdded'), signal, { version: result.version, lang: result.language });
  if (active && !signal.aborted) {
    await new Promise(resolve => setTimeout(resolve, 450));
    if (!signal.aborted) await listen(signal);
  }
}

$('approvalVoice').onclick = () => {
  const selected = approval;
  if (selected?.kind !== 'document' || $('approvalVoice').disabled) return;
  unlockAudio();
  stopWork();
  run(async signal => {
    $('approvalVoice').disabled = true;
    $('approvalVoiceHint').textContent = message('ready');
    let result;
    try {
      // Allow the last syllables of the spoken review to decay before
      // opening the microphone for an explicit document confirmation.
      await new Promise(resolve => setTimeout(resolve, 450));
      signal.throwIfAborted();
      $('approvalVoiceHint').textContent = message('listening');
      const spoken = await hear(signal);
      signal.throwIfAborted();
      result = spoken.text ? await mutate('document/voice', {
        approval: selected.token, slot: $('billSlot').value, text: spoken.text
      }, signal) : { voiceApproval: 'unclear' };
    } catch (error) {
      if (!signal.aborted) $('approvalVoiceHint').textContent = guideCopy(documentCue(), language());
      throw error;
    } finally { $('approvalVoice').disabled = false; }
    signal.throwIfAborted();
    if (approval !== selected) return;
    if (result.voiceApproval) {
      if (result.slot) {
        $('billSlot').value = result.slot;
        $('billSlot').onchange();
      }
      $('approvalVoiceHint').textContent = t($('billPeriod').hidden
        ? 'Say “confirm the document” to save these reviewed details to the active case.'
        : 'Say “confirm the previous bill” or “confirm the current bill”.');
      await guide(documentCue());
      return;
    }
    approval = null;
    $('approval').close();
    await finishDocument(result, selected, signal);
  });
};

function rejectApproval() {
  stopWork();
  const selected = approval;
  approval = null;
  $('approval').close();
  if (selected?.kind === 'document') $('retryPhoto').hidden = false;
  guide('cancelled');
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
function savedReference() {
  const saved = readSaved();
  const reference = saved?.demoReceipt?.reference;
  return saved?.workflow === 'electricity' && typeof reference === 'string' &&
    /^DEMO-[A-F0-9]{32}$/.test(reference) ? reference : null;
}

// Only the approved local snapshot can supply a stored reference. A fresh
// backend lookup is mandatory even if the saved summary contains a receipt.
function checkSavedStatus() {
  if (!session) { $('drawer').close(); return open($('consent')); }
  const resumeVoice = active;
  stopWork();
  run(async signal => {
    const reference = savedReference();
    let cue = 'missingDemo';
    lookupIssue = null;
    lookedUpReceipt = null;
    if (reference) {
      try {
        const { receipt } = await api('demo/status', { reference }, { signal });
        signal.throwIfAborted();
        if (receipt?.reference === reference && receipt.mode === 'DEMO' && receipt.status === 'RECEIVED_IN_DEMO') {
          lookedUpReceipt = receipt;
          cue = 'foundDemo';
        }
      } catch (error) {
        signal.throwIfAborted();
        lookupIssue = error.demoIssue;
        if (error.status !== 404) cue = 'failedDemo';
      }
    }
    signal.throwIfAborted();
    renderDemo();
    const text = guideCopy(cue, language());
    $('reply').textContent = $('drawerReply').textContent = $('demoLookupMessage').textContent = text;
    await guide(cue);
    if (!signal.aborted && resumeVoice && !document.hidden) {
      active = true;
      await listen(signal);
    }
  });
}
$('savedStatus').onclick = checkSavedStatus;
$('demoLookup').onsubmit = event => {
  event.preventDefault();
  if (!session) {
    $('drawer').close();
    open($('consent'));
    return;
  }
  const reference = $('demoLookupReference').value.trim();
  lookupIssue = null;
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
    lookupIssue = error.demoIssue;
    renderDemo();
    $('demoLookupMessage').textContent = t(error.status === 404
      ? 'That demo reference was not found.' : 'Demo status is unavailable. Try again.');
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
      const feedback = t(error.status === 400 ? 'This saved copy cannot be opened by this installation.' : 'Could not resume this case. Try again.');
      await speak(feedback, signal, { cue: true });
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
  lookupIssue = null;
  photoSelection = null;
  guided.close();
  cueAudio.clear();
  $('retryPhoto').hidden = true;
  resumeAfterRetry = false;
  $('demoLookupReference').value = '';
  $('demoLookupMessage').textContent = '';
  view = {};
  lastReply = null;
  $('drawerReply').textContent = '';
  $('reply').textContent = message('greet');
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
    $('reply').textContent = t('Could not reach the server. Any open session expires automatically.');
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
  const contents = [draft.date, ...draft.title, t('Prepared · Not submitted'), '',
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
  guided.close();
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
  const bytes = new Blob([JSON.stringify({ release: 'RC12', ...diagnostics.report() }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(bytes);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Sahaya_Vaani_RC12_voice_timings.json';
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
    $('auditionStatus').textContent = t('Preparing the sample…');
    const started = performance.now();
    try {
      const result = await api('tts/audition', { voice: $('auditionVoice').value,
        pace: Number($('auditionPace').value), preprocess: $('auditionPreprocess').checked }, { signal });
      if (!result.audio) throw new VoiceError('invalid_audio');
      diagnostics.mark(trace, 'tts', result.stage || { state: 'ok', ms: performance.now() - started });
      await playAudio(result.audio, signal, playbackEvents(trace));
      $('auditionStatus').textContent = t('Played') + ' ' + result.speaker + ' · ' + result.model;
    } catch (error) {
      const code = voiceErrorCode(error, signal);
      diagnostics.mark(trace, trace.tts?.state === 'ok' ? 'playback' : 'tts', error.stage || {
        state: code === 'cancelled' ? 'cancelled' : 'failed', error: code
      });
      $('auditionStatus').textContent = t('Sample unavailable') + ' · ' + code;
    } finally {
      render();
    }
  });
};

try { config = await api('config', undefined, { id: null }); } catch { status('paused', 'retry'); }
function showAuditionVoices() {
  if (!voiceCatalog) return;
  const sampleLanguage = $('auditionLanguage').value;
  $('auditionSample').lang = sampleLanguage.slice(0, 2);
  $('auditionSample').textContent = voiceCatalog.samples?.[sampleLanguage] || voiceCatalog.sample;
  const options = Object.entries(voiceCatalog.voices).filter(([, voice]) => (voice.language || 'te-IN') === sampleLanguage)
    .map(([id, voice]) => new Option(voice.label, id));
  $('auditionVoice').replaceChildren(...options);
  render();
}
$('auditionLanguage').onchange = showAuditionVoices;
$('auditionUse').onclick = () => {
  stopWork();
  run(async signal => {
    await api('session/english-voice', { voice: $('auditionVoice').value }, { signal });
    cachedAudio = null;
    cueAudio.clear();
    $('auditionStatus').textContent = t('English voice selected for this session.');
  });
};
api('voice-catalog', undefined, { id: null }).then(catalog => {
  voiceCatalog = catalog;
  $('auditionLanguage').value = language();
  showAuditionVoices();
}).catch(() => {});
$('allowCloud').hidden = !config.contextual && !config.sarvam;
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
