import { createGuidedCamera } from './guided-camera.js';
import { guideCopy } from './guide-copy.js';

// The image lives only in this dialog closure until explicitly sent.
// Cancelling never reactivates a microphone or reopens the camera.
export function cameraDialog({ $, t, language, guide, hush, send, fallback, cancelled }) {
  const dialog = $('guided');
  const preview = $('cameraPreview');
  const photo = $('selectedFrame');
  let camera, pending, choice, url, cue, muted = false;

  function hint(id) {
    cue = id;
    const text = guideCopy(id, language());
    if ($('cameraHint').textContent !== text) $('cameraHint').textContent = text;
    if (!muted) guide(id);
  }
  function clear() {
    hush();
    camera?.cancel();
    camera = pending = null;
    if (url) URL.revokeObjectURL(url);
    url = null;
    photo.removeAttribute('src');
  }
  function close() {
    clear();
    choice = null;
    dialog.close();
  }
  function cancel() {
    if (!dialog.open) return;
    close();
    cancelled();
  }
  function review(selected) {
    pending = selected;
    const captured = !!pending;
    $('snap').disabled = true;
    $('snap').hidden = preview.hidden = captured;
    $('sendFrame').hidden = $('retake').hidden = photo.hidden = !captured;
    if (captured) {
      url = URL.createObjectURL(selected);
      photo.src = url;
      photo.alt = t('Photo ready for your decision');
      hint('review');
      // Never place focus on the send action automatically.
      $('retake').focus();
    }
  }
  function start(selection) {
    clear();
    choice = selection;
    review(null);
    if (!dialog.open) dialog.showModal();
    $('cancelCamera').focus();
    hint('opening');
    camera = createGuidedCamera({
      video: preview,
      onHint: hint,
      onReady: () => { $('snap').disabled = false; },
      onCapture: review,
      onFailure(reason) {
        const original = choice;
        close();
        fallback(reason, original);
      }
    });
    camera.start();
  }
  $('snap').onclick = () => { camera?.capture(); };
  $('retake').onclick = () => { if (pending) start(choice); };
  $('sendFrame').onclick = () => {
    if (!pending || !choice) return;
    const file = pending, selected = choice;
    close();
    send(file, selected);
  };
  $('cancelCamera').onclick = cancel;
  dialog.addEventListener('cancel', event => { event.preventDefault(); cancel(); });
  $('replayGuide').onclick = () => guide(cue);
  $('quietGuide').onclick = () => {
    muted = !muted;
    hush();
    $('quietGuide').textContent = t(muted ? 'Unmute guidance' : 'Mute guidance');
    if (!muted) guide(cue);
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) close(); });
  window.addEventListener('pagehide', close);
  return { start, close };
}
