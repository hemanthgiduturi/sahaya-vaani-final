export class ProviderFailure extends Error {
  constructor(code = 'provider_unavailable') {
    super(code);
    this.code = code;
  }
}

export function httpFailure(status) {
  if (status === 401 || status === 403) return new ProviderFailure('provider_auth');
  if (status === 503) return new ProviderFailure('provider_overloaded');
  if (status === 408) return new ProviderFailure('timeout');
  if (status === 429) return new ProviderFailure('provider_rate');
  if (status === 400 || status === 404 || status === 413 || status === 422) return new ProviderFailure('provider_input');
  return new ProviderFailure();
}

export function providerFailure(error, signal) {
  if (signal?.aborted) return new ProviderFailure('cancelled');
  if (error instanceof ProviderFailure) return error;
  if (error?.name === 'TimeoutError') return new ProviderFailure('timeout');
  if (error instanceof SyntaxError) return new ProviderFailure('invalid_response');
  if (error instanceof TypeError) return new ProviderFailure('network');
  return new ProviderFailure();
}

export function stageResult(start, state, error) {
  return { state, ms: Math.max(0, Math.round(performance.now() - start)), ...(error ? { error } : {}) };
}
