import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeGif } from '../src/gif-export.js';
import { playGif } from '../src/gif.js';

function setup(t, frameCount, repetitionCount = 0) {
  const events = [];
  const original = globalThis.ImageDecoder;
  t.after(() => {
    if (original) globalThis.ImageDecoder = original;
    else delete globalThis.ImageDecoder;
  });
  globalThis.ImageDecoder = class {
    tracks = { ready: Promise.resolve(), selectedTrack: { frameCount, repetitionCount } };
    decode({ frameIndex }) {
      events.push('decode ' + frameIndex);
      return { image: {
        displayWidth: 1, displayHeight: 1,
        duration: frameIndex ? 5000 : 75000,
        close() { events.push('release'); }
      } };
    }
    close() { events.push('close'); }
  };
  return events;
}

const file = new Blob([new Uint8Array([71, 73, 70, 56, 57, 97, 0, 2, 0, 2])]);

test('GIF plays sequentially with frame delays in milliseconds and releases resources', async t => {
  const events = setup(t, 2);
  t.mock.method(performance, 'now', () => 0);
  t.mock.method(globalThis, 'setTimeout', (callback, delay) => {
    events.push(delay);
    queueMicrotask(callback);
  });
  await playGif(file, new AbortController().signal, () => events.push('render'));
  assert.deepEqual(events, ['decode 0', 'render', 'release', 75, 'decode 1', 'render', 'release', 20, 'close']);
});

test('long 640 × 360 GIFs play to completion one frame at a time', async t => {
  const events = setup(t, 320);
  const gif = new Blob(['GIF89a', new Uint8Array([128, 2, 104, 1])]);
  t.mock.method(globalThis, 'setTimeout', callback => queueMicrotask(callback));
  await playGif(gif, new AbortController().signal, () => events.push('render'));
  for (let i = 0; i < 320; i++) {
    assert.deepEqual(events.slice(i * 3, i * 3 + 3), ['decode ' + i, 'render', 'release']);
  }
  assert.equal(events.at(-1), 'close');
});

test('GIF playback still limits encoded input and individual frame area', async t => {
  const events = setup(t, 1);
  const signal = new AbortController().signal;
  const oversized = new Blob(['GIF89a', new Uint8Array([0, 8, 0, 8])]);
  await assert.rejects(playGif(oversized, signal, () => {}), /4 megapixels/);
  await assert.rejects(playGif({ size: 64 * 1024 * 1024 + 1 }, signal, () => {}), /64 MiB/);
  assert.deepEqual(events, []);
});

for (const [gifQuality, width, height, maxColors] of [[0, 23, 26, 8], [1, 35, 39, 16], [2, 46, 52, 256]]) {
  test(`GIF quality ${gifQuality} preserves both frames, timing and loops at ${width} × ${height}`, async t => {
    const events = setup(t, 2, 3);
    const glyphs = [];
    const ctx = {
      drawImage() {},
      fillRect() {},
      fillText(char) { glyphs.push(char); },
      getImageData(x, y, width, height) {
        const data = new Uint8ClampedArray(width * height * 4).fill(255);
        if (width > 1) {
          for (let i = 0; i < width * height; i++) {
            data[i * 4] = i % 256;
            data[i * 4 + 1] = Math.floor(i / 32) * 8;
          }
        }
        return { data };
      }
    };
    globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
    t.after(() => { delete globalThis.document; });
    const progress = [];
    const blob = await encodeGif(file, new AbortController().signal,
      { width: 1, charset: 'simple', contrast: 1, invert: true, gifQuality },
      { background: 'rgb(0,0,0)', foreground: 'rgb(255,255,255)' },
      (done, total) => progress.push([done, total]));
    assert.deepEqual(glyphs, ['#', '#']);
    assert.deepEqual(progress, [[1, 2], [2, 2]]);
    assert.equal(events.at(-1), 'close');
    assert.equal(blob.type, 'image/gif');
    const bytes = Buffer.from(await blob.arrayBuffer());
    assert.equal(bytes.toString('ascii', 0, 6), 'GIF89a');
    assert.equal(bytes.readUInt16LE(6), width);
    assert.equal(bytes.readUInt16LE(8), height);
    assert.ok(2 ** ((bytes[10] & 7) + 1) <= maxColors);
    assert.equal(bytes.readUInt16LE(bytes.indexOf('NETSCAPE2.0') + 13), 3);
    const control = Buffer.from([0x21, 0xf9, 4]);
    const first = bytes.indexOf(control);
    const second = bytes.indexOf(control, first + 1);
    assert.ok(first > 0 && second > first);
    assert.equal(bytes.readUInt16LE(first + 4), 8);
    assert.equal(bytes.readUInt16LE(second + 4), 1);
    assert.equal(bytes.at(-1), 0x3b);
  });
}

test('stopping a GIF prevents further frames', async t => {
  const events = setup(t, 2);
  const controller = new AbortController();
  await assert.rejects(playGif(file, controller.signal, () => controller.abort()), { name: 'AbortError' });
  assert.deepEqual(events, ['decode 0', 'close', 'release']);
});
