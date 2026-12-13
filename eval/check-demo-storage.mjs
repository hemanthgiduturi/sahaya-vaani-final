// Probe capabilities without opening or modifying any real receipt.
import { pensionKey } from '../pension-snapshot.mjs';
import { linkSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createDemoStore, demoIssue } from '../demo-store.mjs';

const base = resolve(process.env.SAHAYA_DEMO_DIR || './.sahaya-vaani-data');
let probe;
try {
  mkdirSync(base, { recursive: true, mode: 0o700 });
  probe = mkdtempSync(join(base, '.probe-'));
  const linkSource = join(probe, 'capability');
  writeFileSync(linkSource, 'synthetic storage probe', { mode: 0o600 });
  try {
    linkSync(linkSource, join(probe, 'linked'));
    console.log('RC9 hard link: supported at the tested location');
  } catch (error) {
    console.log('RC9 hard link:', demoIssue(error, 'hard_link').code);
  }
  const request = { sessionId: 'p'.repeat(32), fingerprint: 'c'.repeat(64), revision: 1, provider: 'APEPDCL',
    previousAmount: 400, currentAmount: 2350, amountDelta: 1950 };
  const directory = join(probe, 'rc12');
  const initial = createDemoStore(directory).submit(request);
  const retry = createDemoStore(directory).submit(request);
  if (!retry.duplicate || retry.receipt.reference !== initial.receipt.reference || retry.receipt.receivedAt !== initial.receipt.receivedAt) {
    throw Error('Duplicate probe differed');
  }
  console.log('RC12 atomic receipt publication and reload: passed');
  if (process.platform === 'win32') console.log('Windows: receipt file flushed, directory sync unavailable.');
  if (!pensionKey(directory).equals(pensionKey(directory))) throw Error('Pension key reload failed');
  console.log('RC12 disposable pension key reload: passed');
} catch (error) {
  const issue = demoIssue(error, 'probe');
  console.error('Storage probe:', issue.operation + '/' + issue.code);
  process.exitCode = 1;
} finally {
  if (probe) rmSync(probe, { recursive: true, force: true });
}
