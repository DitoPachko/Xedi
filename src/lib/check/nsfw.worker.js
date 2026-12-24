// Runs in a worker so the page stays smooth: loads the small nudity model once, then scores
// each 224×224 picture it is sent. Anything going wrong answers "not flagged".
import * as tf from '@tensorflow/tfjs';
import { load } from 'nsfwjs/core';
import { MobileNetV2Model } from 'nsfwjs/models/mobilenet_v2';

let model = null;
const ready = () => (model ??= tf.ready().then(() => load('MobileNetV2', { modelDefinitions: [MobileNetV2Model] })).catch(e => { model = null; throw e; }));

self.onmessage = async ({ data: { id, pixels, size } }) => {
  try {
    const m = await ready();
    const img = tf.tidy(() => tf.tensor3d(new Uint8Array(pixels), [size, size, 4], 'int32').slice([0, 0, 0], [size, size, 3]));
    const preds = await m.classify(img);
    img.dispose();
    const p = Object.fromEntries(preds.map(x => [x.className, x.probability]));
    const flag = (p.Porn ?? 0) + (p.Hentai ?? 0) > 0.5 || (p.Sexy ?? 0) > 0.7;
    self.postMessage({ id, flag });
  } catch {
    self.postMessage({ id, flag: false });
  }
};
