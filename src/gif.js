// Limit the encoded input and individual frames. Decode sequentially so the
// app never holds a full animation's worth of decoded pixels.
export function playGif(file, signal, render) {
  return processGif(file, signal, render, { realtime: true });
}

export async function processGif(file, signal, render, { realtime = false } = {}) {
  signal.throwIfAborted();
  if (file.size > 64 * 1024 * 1024) throw new RangeError('GIF input supports files up to 64 MiB.');
  const data = await file.arrayBuffer();
  signal.throwIfAborted();
  const header = new DataView(data);
  const pixels = header.getUint16(6, true) * header.getUint16(8, true);
  if (!pixels || pixels > 4_000_000) throw new RangeError('GIF frames must be at most 4 megapixels.');

  const decoder = new ImageDecoder({ data, type: 'image/gif', transfer: [data] });
  const cancel = () => decoder.close();
  signal.addEventListener('abort', cancel);
  try {
    await decoder.tracks.ready;
    const { frameCount, repetitionCount } = decoder.tracks.selectedTrack;
    const repeat = repetitionCount === Infinity ? 0 : repetitionCount || -1;
    for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
      const { image } = await decoder.decode({ frameIndex });
      let delay;
      try {
        signal.throwIfAborted();
        const start = performance.now();
        const duration = (image.duration || 100_000) / 1000;
        render(image, { duration, repeat, frameIndex, frameCount });
        // Yield between export frames for progress and cancellation, without
        // waiting for the playback duration.
        delay = realtime ? Math.max(20, duration) - (performance.now() - start) : 0;
      } finally {
        image.close();
      }
      signal.throwIfAborted();
      await waitForFrame(delay, signal);
    }
  } finally {
    signal.removeEventListener('abort', cancel);
    if (!signal.aborted) decoder.close();
  }
}

function waitForFrame(delay, signal) {
  return new Promise((resolve, reject) => {
    const cancel = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel);
      resolve();
    }, delay);
    signal.addEventListener('abort', cancel);
  });
}
