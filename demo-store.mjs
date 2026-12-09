import { createHash, randomUUID } from 'node:crypto';
import { closeSync, fsyncSync, linkSync, mkdirSync, openSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const referencePattern = /^DEMO-[A-F0-9]{32}$/;
const amountValid = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1000000;
const providers = new Set(['APEPDCL', 'APCPDCL', 'APSPDCL']);
const sha = text => createHash('sha256').update(text).digest('hex');

export function demoFingerprint(draft, fields) {
  return sha(JSON.stringify({ revision: draft.revision, title: draft.title, complaint: [draft.english, draft.telugu],
    previous: fields.previousAmount, current: fields.currentAmount, provider: fields.provider ?? null }));
}

function checkedRequest(request) {
  if (!Number.isSafeInteger(request.revision) || request.revision < 0 ||
      !amountValid(request.previousAmount) || !amountValid(request.currentAmount) ||
      (request.provider != null && !providers.has(request.provider)) ||
      !/^[a-f0-9]{64}$/.test(request.fingerprint ?? '') ||
      !/^[A-Za-z0-9_-]{32}$/.test(request.sessionId ?? '')) throw Error('Invalid demo request');
  const delta = (Math.round(request.currentAmount * 100) - Math.round(request.previousAmount * 100)) / 100;
  if (request.amountDelta !== delta) throw Error('Unverified demo total');
  return delta;
}

export function createDemoStore(directory, { clock = () => new Date() } = {}) {
  const records = directory ? null : new Map();

  function read(reference) {
    if (!referencePattern.test(reference ?? '')) return null;
    if (!directory) return records.get(reference) ?? null;
    try {
      const record = JSON.parse(readFileSync(join(directory, reference + '.json'), 'utf8'));
      if (record.reference !== reference || record.schemaVersion !== 1 ||
          record.status !== 'RECEIVED_IN_DEMO' || record.mode !== 'DEMO') throw Error('Invalid demo record');
      return record;
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      throw error;
    }
  }

  function submit(request) {
    const amountDelta = checkedRequest(request);
    const reference = 'DEMO-' + sha('sahaya-demo-v1:' + request.sessionId + ':' + request.fingerprint).slice(0,32).toUpperCase();
    const previous = read(reference);
    if (previous) return { receipt: publicRecord(previous), duplicate: true };
    const receivedAt = clock().toISOString();
    const record = {
      schemaVersion: 1, reference, mode: 'DEMO', status: 'RECEIVED_IN_DEMO', receivedAt,
      request: {
        service: 'electricity_bill_review', revision: request.revision, fingerprint: request.fingerprint,
        provider: request.provider ?? null, previousAmount: request.previousAmount, currentAmount: request.currentAmount, amountDelta
      }
    };
    if (!directory) {
      records.set(reference, record);
      return { receipt: publicRecord(record), duplicate: false };
    }
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    const pending = join(directory, '.' + randomUUID() + '.tmp');
    try {
      const file = openSync(pending, 'wx', 0o600);
      try { writeFileSync(file, JSON.stringify(record)); fsyncSync(file); }
      finally { closeSync(file); }
      try {
        linkSync(pending, join(directory, reference + '.json'));
      } catch (error) {
        if (error.code === 'EEXIST') return { receipt: publicRecord(read(reference)), duplicate: true };
        throw error;
      }
      return { receipt: publicRecord(record), duplicate: false };
    } finally {
      try { unlinkSync(pending); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
  }

  function status(value) {
    const reference = typeof value === 'string' ? value.trim().toUpperCase() : null;
    const record = read(reference);
    return record ? publicRecord(record) : null;
  }
  return { submit, status };
}

function publicRecord({ reference, mode, status, receivedAt }) {
  return { reference, mode, status, receivedAt, officialSubmission: false };
}
