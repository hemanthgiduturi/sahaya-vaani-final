import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCase, updateCase } from './engine.mjs';

const fields = ['pensionType', 'missedMonths', 'previousPayment', 'notice', 'noticeInstruction', 'instructionOffice', 'preference'];
const version = 'sahaya-pension-v1';

export function pensionKey(directory) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const filename = join(directory, '.pension-key');
  try { writeFileSync(filename, randomBytes(32), { flag: 'wx', mode: 0o600, flush: true }); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
  const secret = readFileSync(filename);
  if (secret.length !== 32) throw Error('Invalid local pension key');
  return secret;
}

function derive(key) {
  return createHmac('sha256', key).update(version).digest();
}

export function sealPension(dialogue, key) {
  if (!dialogue.pension || !dialogue.caseState) return null;
  const facts = Object.fromEntries(fields.filter(field => dialogue.caseState.fields[field] !== null)
    .map(field => [field, dialogue.caseState.fields[field]]));
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', derive(key), iv);
  cipher.setAAD(Buffer.from(version));
  const payload = JSON.stringify({ language: dialogue.language, facts, pension: dialogue.pension, evidence: dialogue.evidence });
  const body = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
}

export function openPension(capsule, key) {
  if (typeof capsule !== 'string' || !/^[A-Za-z0-9_-]{40,11000}$/.test(capsule)) throw Error('Invalid saved copy');
  const data = Buffer.from(capsule, 'base64url');
  const decipher = createDecipheriv('aes-256-gcm', derive(key), data.subarray(0, 12));
  decipher.setAAD(Buffer.from(version));
  decipher.setAuthTag(data.subarray(12, 28));
  const payload = JSON.parse(Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString('utf8'));
  return { ...payload, caseState: updateCase(createCase(), payload.facts) };
}
