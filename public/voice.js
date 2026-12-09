export const normalizeSpeech = text => text.normalize('NFKC').toLowerCase().trim().replace(/[.!?।]+$/u, '').trim();
const echoText = text => normalizeSpeech(text).replace(/[\p{P}\p{S}\s]/gu, '');

export function looksLikeEcho(transcript, spoken, age) {
  const heard = echoText(transcript);
  const played = echoText(spoken);
  return age < 5500 && heard.length >= 16 && played.includes(heard) && heard.length >= played.length * 0.65;
}

export class VoiceError extends Error {
  constructor(code) { super(code); this.code = code; }
}

function collectAudio(stream, signal) {
  return new Promise((resolve, reject) => {
    const context = new AudioContext();
    const recorder = new MediaRecorder(stream);
    const meter = context.createAnalyser();
    context.createMediaStreamSource(stream).connect(meter);
    const samples = new Float32Array(meter.fftSize);
    const pieces = [];
    const started = performance.now();
    let lastVoice = started;
    let voicedFrames = 0;
    let interval;
    let done = false;

    function finish(error, value) {
      if (done) return;
      done = true;
      clearInterval(interval);
      signal.removeEventListener('abort', cancel);
      if (recorder.state !== 'inactive') recorder.stop();
      context.close().catch(() => {});
      if (error) reject(error);
      else resolve(value);
    }
    const cancel = () => finish(signal.reason);
    signal.addEventListener('abort', cancel, { once: true });
    recorder.ondataavailable = event => { if (event.data.size) pieces.push(event.data); };
    recorder.onerror = () => finish(new VoiceError('capture'));
    recorder.onstop = () => finish(null, voicedFrames >= 2
      ? new Blob(pieces, { type: recorder.mimeType.split(';')[0] || 'audio/webm' }) : null);
    try {
      signal.throwIfAborted();
      recorder.start();
      context.resume().catch(() => finish(new VoiceError('capture')));
      interval = setInterval(() => {
        const time = performance.now();
        meter.getFloatTimeDomainData(samples);
        const rms = Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
        if (rms > 0.015) { lastVoice = time; voicedFrames++; }
        if (time - started >= 15000 || (voicedFrames >= 2 && time - lastVoice >= 1800) ||
            (voicedFrames < 2 && time - started >= 10000)) recorder.stop();
        if (recorder.state === 'inactive') clearInterval(interval);
      }, 100);
    } catch (error) { finish(error); }
  });
}

export async function captureAudio(signal) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder || !window.AudioContext) {
    throw new VoiceError('capture_unsupported');
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
  });
  try {
    signal.throwIfAborted();
    return await collectAudio(stream, signal);
  } finally {
    stream.getTracks().forEach(track => track.stop());
  }
}

export function captureBrowser(language, signal) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) throw new VoiceError('capture_unsupported');
  return new Promise((resolve, reject) => {
    const recognition = new SpeechRecognition();
    recognition.lang = language;
    recognition.continuous = false;
    let timer;
    let result = '';
    let done = false;
    function finish(error) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      recognition.onend = recognition.onerror = recognition.onresult = null;
      try { recognition.abort(); } catch {}
      if (error) reject(error);
      else resolve(result);
    }
    const cancel = () => finish(signal.reason);
    signal.addEventListener('abort', cancel, { once: true });
    recognition.onresult = event => { result = event.results[0][0].transcript; };
    recognition.onerror = event => finish(event.error === 'no-speech' ? null : new VoiceError(event.error));
    recognition.onend = () => finish();
    timer = setTimeout(() => finish(), 15000);
    try { signal.throwIfAborted(); recognition.start(); }
    catch (error) { finish(error); }
  });
}

export function playAudio(data, signal) {
  return new Promise((resolve, reject) => {
    const audio = new Audio('data:audio/wav;base64,' + data);
    const timer = setTimeout(() => finish(new VoiceError('playback')), 30000);
    function finish(error) {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      audio.onended = audio.onerror = null;
      audio.pause();
      if (error) reject(error);
      else resolve();
    }
    const cancel = () => finish(signal.reason);
    signal.addEventListener('abort', cancel, { once: true });
    audio.onended = () => finish();
    audio.onerror = () => finish(new VoiceError('playback'));
    if (signal.aborted) return cancel();
    audio.play().catch(finish);
  });
}

export function speakDevice(text, language, signal, allowBrowser) {
  const synth = window.speechSynthesis;
  if (!synth || !window.SpeechSynthesisUtterance) return Promise.resolve(false);
  const voices = synth.getVoices();
  const voice = voices.find(item => item.lang.toLowerCase().startsWith(language.slice(0, 2)) &&
    (allowBrowser || item.localService));
  if (!voice && !allowBrowser) return Promise.resolve(false);
  return new Promise((resolve, reject) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language;
    if (voice) utterance.voice = voice;
    const timer = setTimeout(() => finish(false, true), 30000);
    function finish(success, cancelSpeech = false) {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      utterance.onend = utterance.onerror = null;
      if (cancelSpeech) synth.cancel();
      resolve(success);
    }
    const cancel = () => {
      finish(false, true);
      reject(signal.reason);
    };
    signal.addEventListener('abort', cancel, { once: true });
    if (signal.aborted) return cancel();
    utterance.onend = () => finish(true);
    utterance.onerror = () => finish(false);
    synth.speak(utterance);
  });
}
