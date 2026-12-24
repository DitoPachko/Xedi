/**
 * A first look at a photo before upload: does it look sexual? The model runs in the browser,
 * in a worker, and is only downloaded the first time someone uploads. A flagged photo is still
 * uploaded, but waits for an admin before it shows on the site. If the check can't run (old
 * browser, no memory, slow network), the photo is not flagged: the admin can still hide it.
 */
const SIZE = 224;
const TIMEOUT = 45000;
let worker = null;
let seq = 0;
const waiting = new Map();

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./nsfw.worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => { waiting.get(data.id)?.(!!data.flag); waiting.delete(data.id); };
  worker.onerror = () => { for (const done of waiting.values()) done(false); waiting.clear(); worker?.terminate(); worker = null; };
  return worker;
}

/** true when the photo should wait for review. Never throws. */
export async function looksSexual(file) {
  try {
    if (typeof Worker === 'undefined' || typeof createImageBitmap === 'undefined') return false;
    const bmp = await createImageBitmap(file);
    const c = document.createElement('canvas');
    c.width = SIZE; c.height = SIZE;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bmp, 0, 0, SIZE, SIZE);
    bmp.close?.();
    const pixels = ctx.getImageData(0, 0, SIZE, SIZE).data.buffer;
    const id = ++seq;
    return await new Promise(resolve => {
      const timer = setTimeout(() => { waiting.delete(id); resolve(false); }, TIMEOUT);
      waiting.set(id, flag => { clearTimeout(timer); resolve(flag); });
      getWorker().postMessage({ id, pixels, size: SIZE }, [pixels]);
    });
  } catch {
    return false;
  }
}
