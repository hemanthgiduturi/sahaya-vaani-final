import { createHash } from 'node:crypto';
import { closeSync, fsyncSync, mkdirSync, mkdtempSync, openSync, readFileSync, renameSync,
  rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const referencePattern = /^DEMO-[A-F0-9]{32}$/;
const fingerprintPattern = /^[a-f0-9]{64}$/;
const amountValid = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1000000;
const providers = new Set(['APEPDCL', 'APCPDCL', 'APSPDCL']);
const sha = text => createHash('sha256').update(text).digest('hex');

export class DemoStoreError extends Error {
  constructor(code, operation) {
    super(code);
    this.code = code;
    this.operation = operation;
  }
}

export function demoIssue(error, operation) {
  if (error instanceof DemoStoreError) return { code: error.code, operation: error.operation };
  const codes = {
    EACCES: 'storage_permission', EPERM: 'storage_permission', EROFS: 'storage_permission',
    ENOENT: 'storage_path', ENOTDIR: 'storage_path', ENOSPC: 'storage_full', EDQUOT: 'storage_full',
    ENOTSUP: 'storage_unsupported', EOPNOTSUPP: 'storage_unsupported', EXDEV: 'storage_unsupported',
    ENOSYS: 'storage_unsupported', EINVAL: 'storage_unsupported'
  };
  return { code: codes[error?.code] || 'storage_unavailable', operation };
}

export function demoFingerprint(draft, fields) {
  return sha(JSON.stringify({ revision: draft.revision, title: draft.title, complaint: [draft.english, draft.telugu],
    previous: fields.previousAmount, current: fields.currentAmount, provider: fields.provider ?? null }));
}

function checkedRequest(request) {
  if (!Number.isSafeInteger(request?.revision) || request.revision < 0 ||
      !amountValid(request.previousAmount) || !amountValid(request.currentAmount) ||
      (request.provider != null && !providers.has(request.provider)) ||
      !fingerprintPattern.test(request.fingerprint ?? '') ||
      !/^[A-Za-z0-9_-]{32}$/.test(request.sessionId ?? '')) throw new DemoStoreError('invalid_receipt_request', 'validate');
  const delta = (Math.round(request.currentAmount * 100) - Math.round(request.previousAmount * 100)) / 100;
  if (request.amountDelta !== delta) throw new DemoStoreError('invalid_receipt_request', 'validate');
  return delta;
}

function readRecord(filename, reference) {
  try {
    const record = JSON.parse(readFileSync(filename, 'utf8'));
    if (record?.reference !== reference || record.schemaVersion !== 1 ||
        record.status !== 'RECEIVED_IN_DEMO' || record.mode !== 'DEMO' ||
        !Number.isFinite(Date.parse(record.receivedAt)) || !fingerprintPattern.test(record.request?.fingerprint ?? '')) {
      throw new DemoStoreError('receipt_corrupt', 'read');
    }
    return record;
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    if (error instanceof SyntaxError) throw new DemoStoreError('receipt_corrupt', 'read');
    throw error;
  }
}

// Windows rejects opening a directory for fsync on common filesystems.
// Always flush the receipt file. Never suppress file or POSIX directory failures.
export function syncDirectory(path, platform = process.platform) {
  if (platform === 'win32') return;
  const dir = openSync(path, 'r');
  try { fsyncSync(dir); }
  finally { closeSync(dir); }
}

export function createDemoStore(directory, { clock = () => new Date(), publish = renameSync } = {}) {
  const records = directory ? null : new Map();
  const finalPath = reference => join(directory, reference);

  function read(reference) {
    if (!referencePattern.test(reference ?? '')) return null;
    if (!directory) return records.get(reference) ?? null;
    try {
      return readRecord(join(finalPath(reference), 'receipt.json'), reference) ??
        readRecord(join(directory, reference + '.json'), reference);
    } catch (error) {
      const issue = demoIssue(error, 'read');
      throw new DemoStoreError(issue.code, issue.operation);
    }
  }

  function submit(request) {
    const amountDelta = checkedRequest(request);
    const reference = 'DEMO-' + sha('sahaya-demo-v1:' + request.sessionId + ':' + request.fingerprint).slice(0,32).toUpperCase();
    const previous = read(reference);
    if (previous) {
      checkExisting(previous, request);
      if (directory) {
        try { syncDirectory(directory); }
        catch (error) {
          const issue = demoIssue(error, 'sync');
          throw new DemoStoreError(issue.code, issue.operation);
        }
      }
      return { receipt: publicRecord(previous), duplicate: true };
    }
    const record = {
      schemaVersion: 1, reference, mode: 'DEMO', status: 'RECEIVED_IN_DEMO', receivedAt: clock().toISOString(),
      request: {
        service: 'electricity_bill_review', revision: request.revision, fingerprint: request.fingerprint,
        provider: request.provider ?? null, previousAmount: request.previousAmount, currentAmount: request.currentAmount, amountDelta
      }
    };
    if (!directory) {
      records.set(reference, record);
      return { receipt: publicRecord(record), duplicate: false };
    }
    let pending;
    let operation = 'prepare';
    try {
      mkdirSync(directory, { recursive: true, mode: 0o700 });
      pending = mkdtempSync(join(directory, '.receipt-'));
      operation = 'write';
      const file = openSync(join(pending, 'receipt.json'), 'wx', 0o600);
      try { writeFileSync(file, JSON.stringify(record)); fsyncSync(file); }
      finally { closeSync(file); }
      syncDirectory(pending);
      operation = 'publish';
      // POSIX rename publishes the whole directory atomically. It cannot replace the
      // non-empty receipt directory of another writer. Both paths share a filesystem.
      try {
        publish(pending, finalPath(reference));
        pending = undefined;
      } catch (error) {
        // Windows can report access denied when another writer already won.
        // A real permission failure must still fail if there is no matching receipt.
        const possibleRace = process.platform === 'win32' && ['EPERM', 'EACCES'].includes(error.code);
        if (!possibleRace && !['EEXIST', 'ENOTEMPTY'].includes(error.code)) throw error;
        const winner = read(reference);
        if (!winner && possibleRace) throw error;
        if (!winner) throw new DemoStoreError('receipt_corrupt', 'publish');
        checkExisting(winner, request);
        operation = 'sync';
        syncDirectory(directory);
        return { receipt: publicRecord(winner), duplicate: true };
      }
      operation = 'sync';
      syncDirectory(directory);
      return { receipt: publicRecord(record), duplicate: false };
    } catch (error) {
      const issue = demoIssue(error, operation);
      throw new DemoStoreError(issue.code, issue.operation);
    } finally {
      if (pending) {
        // Failure to clean a private staging artifact must not change receipt status.
        try { unlinkSync(join(pending, 'receipt.json')); } catch {}
        try { rmdirSync(pending); } catch {}
      }
    }
  }

  function status(value) {
    const reference = typeof value === 'string' ? value.trim().toUpperCase() : null;
    const record = read(reference);
    return record ? publicRecord(record) : null;
  }
  return { submit, status };
}

function checkExisting(record, request) {
  const previous = record.request;
  if (previous.fingerprint !== request.fingerprint || previous.revision !== request.revision ||
      (previous.provider ?? null) !== (request.provider ?? null) || previous.previousAmount !== request.previousAmount ||
      previous.currentAmount !== request.currentAmount || previous.amountDelta !== request.amountDelta) {
    throw new DemoStoreError('receipt_conflict', 'validate');
  }
}

function publicRecord({ reference, mode, status, receivedAt }) {
  return { reference, mode, status, receivedAt, officialSubmission: false };
}
