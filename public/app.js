import { captureAudio, captureBrowser, looksLikeEcho, normalizeSpeech, playAudio, speakDevice, VoiceError } from './voice.js';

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
let refreshAfterNetwork = false;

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
  $('fields').textContent = JSON.stringify({
    revision: view.revision, facts: view.facts, evidence: view.evidence, assessment: view.assessment,
    route: view.route, ...(savedView ? { savedCopy: savedView } : {})
  }, null, 2);
  $('print').disabled = !view.draft;
  $('save').disabled = !view.workflow;
  $('restore').disabled = !readSaved();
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

async function speak(text, signal, { version, lang = language(), cue = false } = {}) {
  if (!text) return;
  signal.throwIfAborted();
  $('reply').textContent = text;
  $('reply').lang = lang.slice(0, 2);
  $('drawerReply').textContent = text;
  $('drawerReply').lang = lang.slice(0, 2);
  if (voiceMode === 'text' && !cue) return;
  status('speaking', 'speaking');
  outputProvider = 'Unavailable';
  if (voiceMode === 'cloud' && config.sarvam && version !== undefined) {
    try {
      const result = await api('tts', { version }, { signal });
      if (result.audio) {
        await playAudio(result.audio, signal);
        outputProvider = 'Sarvam Bulbul';
      }
    } catch { signal.throwIfAborted(); }
  }
  if (outputProvider === 'Unavailable') {
    const spoken = await speakDevice(text, lang, signal, voiceMode === 'browser');
    if (spoken) outputProvider = voiceMode === 'browser' ? 'Browser speech synthesis' : 'On-device speech synthesis';
  }
  signal.throwIfAborted();
  lastPlayed = text;
  playbackEnded = performance.now();
  render();
  if (outputProvider === 'Unavailable') status('paused', 'noVoice');
}

async function hear(signal) {
  if (voiceMode === 'cloud' && config.sarvam) {
    const sound = await captureAudio(signal);
    if (!sound) return '';
    const body = new FormData();
    body.append('file', sound, 'turn');
    const recognized = await api('stt', body, { signal, headers: {
      'X-Sahaya-Consent': 'speech', 'X-Sahaya-Language': $('language').value
    } });
    if (!recognized.available) throw new VoiceError('stt_unavailable');
    inputProvider = 'Sarvam Saaras';
    return recognized.text || '';
  }
  if (voiceMode === 'browser') {
    inputProvider = 'Browser speech recognition';
    return captureBrowser($('language').value === 'unknown' ? language() : $('language').value, signal);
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
  resume: /^(?:resume|continue|కొనసాగించండి|जारी रखें)$/iu
};

async function doTurn(text, signal) {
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
  if (commands.resume.test(command)) {
    active = voiceMode !== 'text' && (voiceMode !== 'cloud' || config.sarvam);
    return;
  }

  status('processing', 'thinking');
  const result = await mutate('converse', { text }, signal);
  lastReply = result;
  if (result.degraded) {
    $('mode').textContent = message('limited');
    await speak(message('limited'), signal, { cue: true });
  }
  await speak(result.reply, signal, { version: result.version, lang: result.language });
}

async function listen(signal) {
  let silence = 0;
  while (active && !signal.aborted && navigator.onLine && !document.hidden) {
    status('listening', 'listening');
    const text = await hear(signal);
    signal.throwIfAborted();
    if (!text || (lastPlayed && looksLikeEcho(text, lastPlayed, performance.now() - playbackEnded))) {
      if (++silence >= 2) {
        active = false;
        await speak(message('silent'), signal, { cue: true });
        status('paused', 'silent');
        return;
      }
    } else {
      silence = 0;
      await doTurn(text, signal);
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
  await run(async signal => {
    await speak(result.greeting || message('greet'), signal, { version: result.version, lang: result.language });
    await listen(signal);
  });
}

function resume() {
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

const buttonStart = mode => async event => {
  event.currentTarget.disabled = true;
  const button = event.currentTarget;
  try { await begin(mode); }
  catch { $('consent').close(); status('paused', 'retry'); }
  finally { button.disabled = false; }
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
  stopWork();
  if (lastReply) run(signal => speak(lastReply.reply, signal, {
    version: lastReply.version === view.version ? lastReply.version : undefined, lang: lastReply.language
  }));
};

function requestApproval(kind, label, details, token = null, slot = false) {
  approval = { kind, token };
  $('approvalTitle').textContent = label;
  $('approvalDetails').textContent = details;
  $('billPeriod').hidden = !slot;
  open($('approval'));
}

$('camera').onclick = () => {
  if (!session) return open($('consent'));
  stopWork();
  if (!config.vision || !view.workflow) {
    run(signal => speak(message(config.vision ? 'caseFirst' : 'noVision'), signal, { cue: true }));
    return;
  }
  requestApproval('upload', 'పత్రం పంపాలా? · Send a photo for analysis?',
    'With your approval, the next selected photo will be sent to Gemini. Use a synthetic document.');
};

$('photo').onchange = () => {
  const file = $('photo').files[0];
  $('photo').value = '';
  if (!file || !session) return;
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
    await speak(result.reply, signal, { version: result.version, lang: 'te-IN' });
    if (result.approval) requestApproval('document', 'Review the extracted details',
      result.proposal.summary || Object.entries(result.proposal.bill || {}).map(([k,v]) => `${k}: ${v}`).join(' · '),
      result.approval, !!result.proposal.bill);
  });
};

$('save').onclick = () => {
  stopWork();
  run(async signal => {
    const result = await mutate('save/request', {}, signal);
    requestApproval('save', 'ఈ పరికరంలో భద్రపరచాలా? · Save a copy on this device?',
      'This stores case facts, evidence and any draft in this browser. It does not store audio, photos or the conversation transcript.',
      result.approval);
  });
};

$('approve').onclick = () => {
  const selected = approval;
  approval = null;
  $('approval').close();
  if (!selected) return;
  if (selected.kind === 'upload') return $('photo').click();
  run(async signal => {
    if (selected.kind === 'document') {
      await mutate('document/approve', { approval: selected.token, slot: $('billSlot').value }, signal);
      await speak(message('documentAdded'), signal, { cue: true });
    } else if (selected.kind === 'save') {
      const result = await mutate('save/approve', { approval: selected.token }, signal);
      localStorage.setItem(savedKey, JSON.stringify(result.saved));
      render();
      await speak(message('saved'), signal, { cue: true });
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

function readSaved() {
  try { return JSON.parse(localStorage.getItem(savedKey) || 'null'); }
  catch { return null; }
}

$('restore').onclick = () => { savedView = readSaved(); render(); };
async function closeSession() {
  const id = session;
  stopWork();
  await sync;
  session = null;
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
    '', draft.operatorSlip, [draft.officialPortal, draft.channel].filter(Boolean).join(' · ')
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

try { config = await api('config', undefined, { id: null }); } catch { status('paused', 'retry'); }
$('allowCloud').hidden = !config.contextual && !config.sarvam;
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
