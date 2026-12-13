// All preview analysis stays in memory. No DOM or provider dependency in the measurements.
function quantile(values, fraction) {
  values.sort((a, b) => a - b);
  return values[Math.floor((values.length - 1) * fraction)];
}

// Conservative support for a light, nearly axis-aligned page on a darker surface.
// Require multiple scan lines to agree on all four edges and visible margins.
function pageBounds(pixels, w, h, light) {
  const edges = [];
  for (let x = 0; x < w; x++) edges.push(pixels[x], pixels[(h - 1) * w + x]);
  for (let y = 0; y < h; y++) edges.push(pixels[y * w], pixels[y * w + w - 1]);
  const background = quantile(edges, .9);
  if (light - background < 48 || light < 120) return null;
  const threshold = (background + light) / 2;
  function axis(size, across, pixel) {
    const starts = [], ends = [];
    for (let n = 0; n < 15; n++) {
      const line = Math.floor(across * (.3 + n * .4 / 14));
      let start = 0, end = size - 1;
      // Reject isolated glints or light lettering in a dark header.
      const band = (p, step) => {
        for (let j = 0; j < 5; j++) if (pixel(p + j * step, line) < threshold) return false;
        return true;
      };
      while (start < size - 4 && !band(start, 1)) start++;
      while (end >= 4 && !band(end, -1)) end--;
      starts.push(start);
      ends.push(end);
    }
    const a = quantile(starts, .5), b = quantile(ends, .5);
    const consistent = (values, center) => values.filter(p => Math.abs(p - center) <= .025 * size).length >= 12;
    if (a < size * .025 || b >= size * .975 || b - a < size * .45 ||
        !consistent(starts, a) || !consistent(ends, b)) return null;
    return [a, b];
  }
  const horizontal = axis(w, h, (x, y) => pixels[y * w + x]);
  const vertical = axis(h, w, (y, x) => pixels[y * w + x]);
  if (!horizontal || !vertical) return null;
  const [x0, x1] = horizontal, [y0, y1] = vertical;
  const width = x1 - x0, height = y1 - y0;
  if (width * height < w * h * .3 || Math.min(width, height) / Math.max(width, height) < .46) return null;
  for (const x of [x0 + 3, x1 - 3]) {
    for (const y of [y0 + 3, y1 - 3]) {
      if (pixels[y * w + x] < threshold) return null;
    }
  }
  return [x0, x1, y0, y1];
}

// RGBA preview, longest dimension 240px. Heuristics are hints, never OCR confidence.
export function measureFrame({ data, width: w, height: h }, previous) {
  const pixels = new Uint8Array(w * h);
  const center = [];
  let difference = 0, changed = 0;
  const comparable = previous?.w === w && previous?.h === h;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x, k = i * 4;
      const luma = pixels[i] = (77 * data[k] + 150 * data[k + 1] + 29 * data[k + 2]) >> 8;
      if (x > w * .27 && x < w * .73 && y > h * .27 && y < h * .73) center.push(luma);
      if (comparable) {
        const delta = Math.abs(luma - previous.pixels[i]);
        difference += delta;
        if (delta > 30) changed++;
      }
    }
  }
  const light = quantile(center, .7);
  const bounds = pageBounds(pixels, w, h, light);
  const [left, right, top, bottom] = bounds || [w * .15, w * .85, h * .15, h * .85].map(Math.floor);
  let samples = 0, detail = 0, laplace = 0, rows = 0, bright = 0;
  // Look for detail in the body. A sharp letterhead or footer alone can
  // survive a damaged scan whose actual fields are unreadable.
  const trim = Math.max(4, Math.round((bottom - top) * .19));
  for (let y = top + trim; y < bottom - trim; y++) {
    let row = 0;
    for (let x = left + 4; x < right - 4; x++) {
      const i = y * w + x;
      const edge = 4 * pixels[i] - pixels[i - 1] - pixels[i + 1] - pixels[i - w] - pixels[i + w];
      laplace += edge * edge;
      if (Math.abs(edge) > 48) { detail++; row++; }
      if (pixels[i] >= light * .74) bright++;
      samples++;
    }
    if (row >= 3) rows++;
  }
  const moving = comparable && (difference / pixels.length > 7 || changed / pixels.length > .055);
  const soft = !samples || laplace / samples < 190 || detail / samples < .009 || rows < 6;
  const cue = light < 80 ? 'dark' : moving ? 'moving' : soft ? 'soft' :
    !bounds || bright / samples < .62 ? 'frame' : 'steady';
  return { pixels, w, h, bounds, cue };
}

export function createCaptureGate() {
  let previous, anchor, lastTime, since, count = 0, taken = false;
  let lastCue, lastSpoken = -Infinity, issue, issueSince;
  return (frame, now, allowAuto = true) => {
    if (taken) return { capture: false };
    const sample = measureFrame(frame, previous);
    previous = sample;
    let cue = !allowAuto && sample.cue === 'steady' ? 'manual' : sample.cue;
    if (anchor && sample.bounds?.some((p, i) => Math.abs(p - anchor[i]) > 3)) cue = 'moving';
    if (cue !== 'steady' || now - lastTime > 700) { anchor = null; count = 0; }
    lastTime = now;
    if (cue === 'steady') {
      if (!anchor) { anchor = sample.bounds; since = now; }
      count++;
      taken = count >= 7 && now - since >= 1800;
    }
    if (cue !== issue) { issue = cue; issueSince = now; }
    // Wait out momentary transitions. Repeat an unchanged instruction only sparingly.
    const announce = now - issueSince >= 450 && now - lastSpoken >= (cue === lastCue ? 12000 : 4000);
    if (announce) { lastSpoken = now; lastCue = cue; }
    return { cue, announce, capture: taken };
  };
}

export function cameraProblem(error) {
  return ['NotAllowedError', 'SecurityError'].includes(error?.name) ? 'denied' : 'unavailable';
}

function stopTracks(stream) {
  for (const track of stream?.getTracks() || []) track.stop();
}

// Single use. The caller owns the pre-permission dialog and post-capture consent.
export function createGuidedCamera({ video, onHint, onReady, onCapture, onFailure,
  media = navigator.mediaDevices, canvas = () => document.createElement('canvas') }) {
  let stream, timer, deadline, lastFrame, lastSeen, started = false, closed = false, exposing = false;
  const gate = createCaptureGate();

  function release() {
    clearInterval(timer);
    clearTimeout(deadline);
    stopTracks(stream);
    stream = null;
    video.srcObject = null;
  }
  function cancel() {
    closed = true;
    release();
  }
  function fail(reason) {
    if (closed) return;
    cancel();
    onFailure(reason);
  }
  function capture() {
    if (!stream || closed || exposing || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;
    exposing = true;
    try {
      const output = canvas();
      const scale = Math.min(1, 2048 / Math.max(video.videoWidth, video.videoHeight));
      output.width = Math.round(video.videoWidth * scale);
      output.height = Math.round(video.videoHeight * scale);
      output.getContext('2d').drawImage(video, 0, 0, output.width, output.height);
      release();
      deadline = setTimeout(() => fail('unavailable'), 8000);
      output.toBlob(blob => {
        output.width = 0;
        if (closed) return;
        if (!blob?.size || blob.size >= 8 * 1024 * 1024) return fail('unavailable');
        cancel();
        onCapture(blob);
      }, 'image/jpeg', .92);
    } catch { fail('unavailable'); }
  }
  async function start() {
    if (started || closed) return;
    started = true;
    if (!media?.getUserMedia) return fail('unavailable');
    deadline = setTimeout(() => fail('timeout'), 30000);
    try {
      const source = await media.getUserMedia({ audio: false, video: {
        facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 }
      } });
      if (closed) return stopTracks(source);
      stream = source;
      for (const track of stream.getTracks()) {
        track.addEventListener('ended', () => { if (!exposing) fail('unavailable'); }, { once: true });
      }
      video.srcObject = stream;
      await video.play();
      if (closed) return;
      clearTimeout(deadline);
      deadline = setTimeout(() => fail('timeout'), 90000);
      const preview = canvas();
      const context = preview.getContext('2d', { willReadFrequently: true });
      lastSeen = performance.now();
      let ready = false;
      timer = setInterval(() => {
        if (closed || exposing) return;
        try {
          const now = performance.now();
          const stamp = video.getVideoPlaybackQuality?.().totalVideoFrames || video.currentTime;
          if (video.readyState < 2 || !video.videoWidth || !video.videoHeight || stamp === lastFrame) {
            if (now - lastSeen > 6000) fail('timeout');
            return;
          }
          lastSeen = now;
          lastFrame = stamp;
          const scale = 240 / Math.max(video.videoWidth, video.videoHeight);
          const width = Math.round(video.videoWidth * scale), height = Math.round(video.videoHeight * scale);
          if (preview.width !== width || preview.height !== height) {
            preview.width = width;
            preview.height = height;
          }
          context.drawImage(video, 0, 0, width, height);
          const canAuto = Math.min(video.videoWidth, video.videoHeight) >= 480;
          const result = gate(context.getImageData(0, 0, width, height), now, canAuto);
          if (!ready) { ready = true; onReady(); }
          if (result.capture) return capture();
          if (result.announce) onHint(result.cue);
        } catch { fail('unavailable'); }
      }, 250);
    } catch (error) { fail(cameraProblem(error)); }
  }
  return { start, capture, cancel };
}
