const stageNames = ['stt', 'model', 'tts', 'playback', 'firstAudio'];
const errorCodes = new Set([
  'provider_auth', 'provider_overloaded', 'provider_config', 'provider_rate', 'provider_input', 'provider_unavailable', 'timeout',
  'invalid_response', 'invalid_audio', 'network', 'cancelled', 'audio_decode',
  'autoplay_blocked', 'playback_timeout', 'playback_failed', 'stale_version',
  'session_expired', 'no_reply', 'busy', 'capture_unsupported', 'capture', 'permission', 'no_speech'
]);

export function voiceErrorCode(error, signal) {
  if (signal?.aborted || error?.name === 'AbortError') return 'cancelled';
  if (error?.name === 'TimeoutError') return 'timeout';
  if (error?.name === 'NotAllowedError') return 'permission';
  return errorCodes.has(error?.code || error?.error) ? error.code || error.error : 'provider_unavailable';
}

function stage(value) {
  if (!['ok', 'failed', 'cancelled', 'skipped', 'started'].includes(value?.state)) return null;
  return {
    state: value.state,
    ...(Number.isFinite(value.ms) ? { ms: Math.max(0, Math.round(value.ms)) } : {}),
    ...(errorCodes.has(value.error) ? { error: value.error } : {})
  };
}

export function createDiagnostics(limit = 30) {
  let next = 1;
  let rows = [];
  return {
    begin(kind, endpointMs) {
      if (!['automatic', 'manual', 'audition', 'greeting', 'text'].includes(kind)) return null;
      const row = { id: next++, kind, ...(Number.isFinite(endpointMs) ? { endpointMs } : {}) };
      rows = [...rows, row].slice(-limit);
      return row;
    },
    mark(row, name, value) {
      if (row && stageNames.includes(name)) {
        const sanitized = stage(value);
        if (sanitized) row[name] = sanitized;
      }
    },
    clear() { rows = []; },
    report() {
      const automatic = rows.filter(row => row.kind === 'automatic');
      const summary = Object.fromEntries(stageNames.map(name => {
        const measurements = automatic.filter(row => row[name] && row[name].state !== 'skipped').map(row => row[name]);
        const timings = measurements.filter(x => x.state === 'ok' && Number.isFinite(x.ms)).map(x => x.ms).sort((a,b) => a-b);
        const failed = measurements.filter(x => x.state === 'failed').length;
        const cancelled = measurements.filter(x => x.state === 'cancelled').length;
        const attempted = timings.length + failed;
        const mid = Math.floor(timings.length / 2);
        return [name, { attempted, succeeded: timings.length, failed, cancelled,
          medianMs: !timings.length ? null : timings.length % 2 ? timings[mid] : (timings[mid - 1] + timings[mid]) / 2,
          slowestMs: timings.at(-1) ?? null,
          failureRate: attempted ? failed / attempted : null }];
      }));
      return { automaticTurns: automatic.length, summary, turns: structuredClone(rows) };
    }
  };
}
