import { httpFailure, ProviderFailure, providerFailure } from './provider-status.mjs';

const validModel = model => typeof model === 'string' && /^[a-zA-Z0-9._-]{1,80}$/.test(model);
const combine = (a, b) => a ? AbortSignal.any([a, b]) : b;
const transientHttp = new Set([408, 429, 500, 502, 503, 504]);
const transient = new Set(['provider_overloaded', 'provider_rate', 'provider_unavailable', 'timeout', 'network']);
export const initialGeminiModel = 'gemini-3.5-flash-lite';

export function geminiSettings(env, purpose) {
  const vision = purpose === 'vision';
  return {
    key: env.GEMINI_API_KEY || '',
    model: (vision ? env.GEMINI_VISION_MODEL : env.GEMINI_CONVERSATION_MODEL) || env.GEMINI_MODEL || initialGeminiModel,
    fallbackModel: (vision ? env.GEMINI_VISION_FALLBACK_MODEL : env.GEMINI_CONVERSATION_FALLBACK_MODEL) || ''
  };
}

export async function geminiJson(bodyFor, { key, model, fallbackModel, fetcher = fetch, signal,
  timeout = 12000, attemptTimeout = Math.ceil(timeout * 0.65) } = {}) {
  if (!key || !validModel(model) || (fallbackModel && !validModel(fallbackModel))) {
    throw new ProviderFailure('provider_config');
  }
  const budget = combine(signal, AbortSignal.timeout(timeout));
  const models = [model, fallbackModel || model];
  for (const [index, candidateModel] of models.entries()) {
    budget.throwIfAborted();
    const deadline = combine(budget, AbortSignal.timeout(attemptTimeout));
    try {
      const response = await fetcher('https://generativelanguage.googleapis.com/v1beta/models/' + candidateModel + ':generateContent', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(bodyFor(candidateModel)), signal: deadline
      });
      if (!response.ok) {
        const error = httpFailure(response.status);
        error.retryable = transientHttp.has(response.status);
        // Respect a provider-provided backoff, including for a configured fallback.
        if (Number(response.headers?.get('Retry-After')) > 0 ||
            Date.parse(response.headers?.get('Retry-After')) > Date.now()) error.backoff = true;
        await response.body?.cancel();
        throw error;
      }
      const envelope = await response.json();
      deadline.throwIfAborted();
      const candidate = envelope?.candidates?.[0];
      if (candidate?.finishReason && candidate.finishReason !== 'STOP') throw new ProviderFailure('invalid_response');
      const parts = candidate?.content?.parts;
      const output = Array.isArray(parts) ? parts.filter(part => part && !part.thought).map(part => part.text || '').join('') : '';
      if (!output || output.length > 12000) throw new ProviderFailure('invalid_response');
      const value = JSON.parse(output);
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ProviderFailure('invalid_response');
      return value;
    } catch (error) {
      signal?.throwIfAborted();
      const failure = providerFailure(error, signal);
      if (index || budget.aborted || error.backoff || error.retryable === false || !transient.has(failure.code)) throw failure;
    }
  }
}
