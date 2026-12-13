import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtempSync, rmSync } from 'node:fs';
import { createApp } from './server.mjs';
import { syncDirectory } from './demo-store.mjs';
import { pensionKey } from './pension-snapshot.mjs';
import { measureFrame, createCaptureGate, createGuidedCamera } from './public/guided-camera.js';
import { guideCopy } from './public/guide-copy.js';

function sheet({ light = 225, paper = true, ink = true, dx = 0, soften = 0, crop = false } = {}) {
  const width = 180, height = 240;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = x - dx;
    const inside = (crop || p > 22) && p < 158 && y > 23 && y < 217;
    const printed = ink && y > 40 && y < 190 && y % 12 < 3 && p > 36 && p < 135 && p % 13 < 10;
    const gray = (paper && !inside) || printed ? 35 : light;
    const i = 4 * (y * width + x);
    data.set([gray, gray, gray, 255], i);
  }
  for (let n = 0; n < soften; n++) {
    const original = data.slice();
    for (let i = width + 1; i < width * (height - 1) - 1; i++) {
      let total = 0;
      for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) total += original[(i + j * width + k) * 4] || 0;
      data.fill(total / 25, i * 4, i * 4 + 3);
    }
  }
  return { data, width, height };
}

test('dark preview, featureless paper and defocused printed lines do not trigger capture', () => {
  for (const [options, expected] of [[{ light: 50 }, 'dark'], [{ ink: false }, 'soft'], [{ soften: 2 }, 'soft']]) {
    const gate = createCaptureGate();
    const frame = sheet(options);
    for (let i = 0; i < 14; i++) {
      const sample = gate(frame, i * 250);
      assert.equal(sample.cue, expected);
      assert.equal(sample.capture, false);
    }
  }
});

test('low contrast background or a cropped edge disables automatic framing and avoids directions', () => {
  for (const frame of [sheet({ paper: false }), sheet({ crop: true })]) {
    assert.equal(measureFrame(frame).cue, 'frame');
    assert.equal(measureFrame(frame).bounds, null);
  }
  assert.doesNotMatch(guideCopy('frame', 'en-IN'), /move|higher|lower|closer/i);
});

test('instability and long pauses reset the exposure window, stable paper triggers only once', () => {
  const gate = createCaptureGate(), page = sheet(), shifted = sheet({ dx: 10 });
  for (let i = 0; i < 16; i++) {
    const step = gate(i % 2 ? shifted : page, i * 250);
    if (i) assert.equal(step.cue, 'moving');
    assert.equal(step.capture, false);
  }
  for (let i = 0; i < 6; i++) assert.equal(gate(page, 4000 + 250 * i).capture, false);
  for (let i = 0; i < 8; i++) assert.equal(gate(page, 7000 + 250 * i).capture, false);
  assert.equal(gate(page, 9000).capture, true);
  assert.equal(gate(page, 9250).capture, false);
});

test('low resolution requires manual capture even with clean edge measurements', () => {
  const gate = createCaptureGate(), page = sheet();
  for (let i = 0; i < 14; i++) {
    const step = gate(page, i * 250, false);
    assert.equal(step.cue, 'manual');
    assert.equal(step.capture, false);
  }
});

test('slow drift across frames prevents the shutter even when adjacent motion is subtle', () => {
  const gate = createCaptureGate();
  for (let i = 0; i < 15; i++) assert.equal(gate(sheet({ dx: i }), i * 250).capture, false);
});

test('one repeated cue in twelve seconds and three distinct localized instructions per issue', () => {
  const frame = sheet({ light: 32 });
  const gate = createCaptureGate();
  const announcements = [];
  for (let i = 0; i <= 52; i++) if (gate(frame, i * 250).announce) announcements.push(i * 250);
  assert.deepEqual(announcements, [500, 12500]);
  for (const cue of ['dark','moving','soft','frame','steady','denied','unavailable','timeout','review','retry','voiceBill','voiceDoc']) {
    assert.match(guideCopy(cue, 'te-IN'), /[అ-హ]/u);
    assert.match(guideCopy(cue, 'hi-IN'), /[अ-ह]/u);
    assert.match(guideCopy(cue, 'en-IN'), /[a-z]/i);
  }
  assert.equal(guideCopy('__proto__', 'en-IN'), null);
});

test('permission denial and missing camera support return usable fallback reasons', async () => {
  const failures = [];
  for (const media of [{}, { getUserMedia: async options => {
    assert.equal(options.audio, false);
    assert.equal(options.video.facingMode.ideal, 'environment');
    throw new DOMException('private details', 'NotAllowedError');
  } }]) {
    const camera = createGuidedCamera({ media, video: {}, onFailure: issue => failures.push(issue) });
    await camera.start();
    await camera.start();
    camera.cancel();
  }
  assert.deepEqual(failures, ['unavailable', 'denied']);
});

test('late permission after cancellation releases tracks without playing, exposing or sending', async () => {
  let resolve, stopped = 0, events = 0;
  const media = { getUserMedia: () => new Promise(done => { resolve = done; }) };
  const video = { play: () => events++ };
  const camera = createGuidedCamera({ media, video, onCapture: () => events++, onFailure: () => events++ });
  const pending = camera.start();
  camera.cancel();
  resolve({ getTracks: () => [{ stop: () => stopped++ }] });
  await pending;
  camera.capture();
  assert.equal(stopped, 1);
  assert.equal(events, 0);
  assert.equal(video.srcObject, null);
});

test('manual double tap exposes one still, releases camera before encoding and respects cancellation', async () => {
  for (const abort of [false, true]) {
    let encode, stopped = 0, count = 0, photos = 0;
    const media = { getUserMedia: async () => ({ getTracks: () => [{ stop: () => stopped++, addEventListener() {} }] }) };
    const canvas = () => ({ getContext: () => ({ drawImage() {} }), toBlob(done) { count++; encode = done; } });
    const video = { videoWidth: 1920, videoHeight: 1080, readyState: 3, play() {} };
    const camera = createGuidedCamera({ media, video, canvas, onCapture: () => photos++, onFailure: assert.fail });
    await camera.start();
    camera.capture();
    camera.capture();
    assert.equal(count, 1);
    assert.equal(stopped, 1);
    assert.equal(video.srcObject, null);
    if (abort) camera.cancel();
    encode({ size: 50 });
    assert.equal(photos, abort ? 0 : 1);
  }
});

test('only Windows skips directory sync and pension key survives reopening in a path with spaces', t => {
  const path = mkdtempSync(join(tmpdir(), 'sahaya rc11 '));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  const absent = join(path, 'absent');
  assert.doesNotThrow(() => syncDirectory(absent, 'win32'));
  for (const platform of ['android', 'linux']) assert.throws(() => syncDirectory(absent, platform), { code: 'ENOENT' });
  const key = pensionKey(path);
  assert.equal(key.length, 32);
  assert.deepEqual(pensionKey(path), key);
});

test('app shell and camera modules are available from the platform filesystem', async t => {
  const server = createApp({ env: {} }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  for (const [path, expected] of [['/', 'guidedStart'], ['/guided-camera.js', 'measureFrame'], ['/camera-dialog.js', 'cameraDialog'],
    ['/guide-copy.js', 'guideCopy'], ['/sw.js', 'sv4-shell-12']]) {
    const result = await fetch('http://127.0.0.1:' + server.address().port + path);
    assert.equal(result.status, 200);
    assert.ok((await result.text()).includes(expected));
  }
});
