import { randomBytes } from 'node:crypto';
import { createDialogue, dialogueView } from './conversation.mjs';

export class SessionError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

const token = () => randomBytes(24).toString('base64url');
const integer = value => Number.isSafeInteger(value) && value >= 0;

export function createSessions({ clock = Date.now, limit = 32, idleMs = 25 * 60_000 } = {}) {
  const records = new Map();

  function remove(session) {
    session.active?.controller.abort();
    session.media.abort();
    records.delete(session.id);
  }

  function prune() {
    const time = clock();
    for (const session of records.values()) {
      if (session.expires <= time) remove(session);
    }
  }

  function create(cloud = false) {
    prune();
    if (records.size >= limit) throw new SessionError(429, 'session_limit');
    const session = {
      id: token(), cloud, version: 0, lastSequence: 0, dialogue: createDialogue(),
      expires: clock() + idleMs, active: null, pending: null, reply: null, media: new AbortController(),
      count: 0, windowStart: clock()
    };
    records.set(session.id, session);
    return session;
  }

  function get(id) {
    prune();
    const session = records.get(id);
    if (!session) throw new SessionError(401, 'session_expired');
    session.expires = clock() + idleMs;
    return session;
  }

  function meter(session) {
    if (clock() - session.windowStart >= 60_000) {
      session.windowStart = clock();
      session.count = 0;
    }
    if (++session.count > 36) throw new SessionError(429, 'session_rate');
  }

  function checkVersion(session, version) {
    if (!integer(version)) throw new SessionError(400, 'invalid_version');
    if (version !== session.version) throw new SessionError(409, 'stale_version');
  }

  function view(session) {
    return { version: session.version, ...dialogueView(session.dialogue) };
  }

  async function run(session, { sequence, version, signal }, realize) {
    checkVersion(session, version);
    if (!integer(sequence) || sequence === 0) throw new SessionError(400, 'invalid_sequence');
    if (sequence <= session.lastSequence || session.active) throw new SessionError(409, 'stale_request');
    const controller = new AbortController();
    session.active = { sequence, controller };
    session.lastSequence = sequence;
    const combined = signal ? AbortSignal.any([controller.signal, signal]) : controller.signal;
    try {
      const outcome = await realize(structuredClone(session.dialogue), combined);
      if (combined.aborted || session.active?.controller !== controller || !records.has(session.id)) {
        throw new SessionError(409, 'cancelled');
      }
      if (outcome.dialogue) session.dialogue = outcome.dialogue;
      session.version++;
      session.pending = outcome.pending ? {
        ...outcome.pending, token: token(), version: session.version,
        revision: session.dialogue.caseState?.revision ?? 0, expires: clock() + 2 * 60_000
      } : null;
      if (outcome.reply) session.reply = { version: session.version, text: outcome.reply,
        language: outcome.language ?? session.dialogue.language };
      const { dialogue, pending, ...client } = outcome;
      return { ...view(session), ...client, ...(session.pending ? { approval: session.pending.token } : {}) };
    } catch (error) {
      if (combined.aborted) throw new SessionError(409, 'cancelled');
      throw error;
    } finally {
      if (session.active?.controller === controller) session.active = null;
    }
  }

  function cancel(session, sequence) {
    if (!integer(sequence) || sequence < 1 || sequence > session.lastSequence + 1) {
      throw new SessionError(400, 'invalid_sequence');
    }
    if (sequence < session.lastSequence) return;
    session.lastSequence = sequence;
    session.active?.controller.abort();
    session.active = null;
    session.pending = null;
    session.media.abort();
    session.media = new AbortController();
  }

  function approve(session, { approval, version }, kind) {
    checkVersion(session, version);
    const pending = session.pending;
    if (session.active || !pending || pending.kind !== kind || pending.version !== version ||
        pending.revision !== (session.dialogue.caseState?.revision ?? 0) ||
        pending.expires <= clock() || typeof approval !== 'string' || pending.token !== approval) {
      throw new SessionError(409, 'approval_required');
    }
    return pending;
  }

  return { create, get, meter, run, view, cancel, approve, remove, checkVersion };
}
