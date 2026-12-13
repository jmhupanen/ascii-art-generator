import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARSETS } from '../src/charsets.js';
import { convertImage, dimensions } from '../src/converter.js';
import { renderPreview } from '../src/renderer.js';
import { copyGrid, downloadText, downloadPng } from '../src/exporter.js';

const background = 'rgb(20, 40, 60)';
const foreground = 'rgb(228, 231, 245)';
const gray = value => [value, value, value, 255];

function sample(rows, settings = {}) {
  const width = rows[0].length;
  const height = rows.length;
  const image = { width, height: height * 2 };
  const ctx = {
    drawImage(...args) {
      assert.deepEqual(args, [image, 0, 0, width, height]);
    },
    getImageData(...args) {
      assert.deepEqual(args, [0, 0, width, height]);
      return { data: new Uint8ClampedArray(rows.flat(2)) };
    }
  };
  const canvas = { getContext: () => ctx };
  const grid = convertImage(image, { width, charset: 'standard', contrast: 1, ...settings },
    canvas, background, foreground);
  assert.equal(canvas.width, width);
  assert.equal(canvas.height, height);
  return grid;
}

// Black, mid-gray and white at normal and low contrast, each with inversion.
const expected = {
  standard: ['@+ ', ' +@', '#+-', '-+#'],
  extended: ['$n ', ' n$', 'qn-', '-nq'],
  blocks: ['\u2588\u2592 ', ' \u2593\u2588', '\u2593\u2592\u2591', '\u2591\u2593\u2593'],
  simple: ['#. ', ' ##', '#..', '.##']
};

for (const charset of Object.keys(CHARSETS)) {
  test(charset + ' maps black, gray and white across contrast and inversion', () => {
    for (const contrast of [0.5, 1, 2]) {
      for (const invert of [false, true]) {
        const grid = sample([[0, 128, 255].map(gray)], { charset, contrast, invert });
        const index = (contrast === 0.5 ? 2 : 0) + Number(invert);
        assert.deepEqual(grid.lines, [expected[charset][index]]);
      }
    }
  });
}

test('high contrast clips shadows and highlights', () => {
  assert.deepEqual(sample([[60, 195].map(gray)], { contrast: 2 }).lines, ['@ ']);
});

test('transparent pixels stay blank and partial alpha blends before mapping', () => {
  const row = [[255, 255, 255, 0], [220, 100, 40, 128]];
  const grid = sample([row], { color: true, invert: true });
  assert.equal(grid.colors[1], 'rgb(120,70,50)');
  assert.deepEqual(grid.lines, [' -']);
  assert.deepEqual(sample([row]).lines, [' #']);
});

test('extreme aspect ratios and inclusive row and character limits', () => {
  assert.deepEqual(dimensions({ width: 4000, height: 50 }, 100), { width: 100, height: 1 });
  assert.equal(dimensions({ width: 1, height: 50 }, 40).height, 1000);
  assert.equal(dimensions({ width: 1, height: 3 }, 200).height, 300);
  assert.equal(dimensions({ width: 100, height: 101 }, 101).height, 51);
});

test('rejects oversized grids before touching the canvas', () => {
  for (const [width, image] of [
    [40, { width: 20, height: 1001 }],
    [200, { width: 100, height: 301 }],
    [100, { width: 0, height: 1 }]
  ]) {
    const canvas = {};
    assert.throws(() => convertImage(image, { width }, canvas), /1,000 rows and 60,000 characters/);
    assert.deepEqual(canvas, {});
  }
});

for (const color of [false, true]) {
  test((color ? 'color' : 'monochrome') + ' exports match the preview', async t => {
    const grid = sample([[0, 128, 255].map(gray), [[220, 100, 40, 128], gray(255), gray(0)]],
      { color, charset: 'blocks' });
    const nodes = [];
    const draws = [];
    const downloads = {};
    const ctx = {
      fillRect(...args) {
        assert.equal(this.fillStyle, background);
        assert.deepEqual(args, [0, 0, 58, 64]);
      },
      fillText(text, x, y) {
        draws.push([text, this.fillStyle, x, y]);
      }
    };
    const png = new Blob([], { type: 'image/png' });
    const document = {
      createDocumentFragment: () => ({ appendChild: node => nodes.push(node) }),
      createTextNode: textContent => ({ textContent }),
      createElement(tag) {
        if (tag === 'span') return { style: {} };
        if (tag === 'canvas') return { getContext: () => ctx, toBlob: done => done(png) };
        assert.equal(tag, 'a');
        return { click() { downloads[this.download] = this.href; } };
      }
    };
    let copied;
    t.after(() => {
      delete globalThis.document;
      delete navigator.clipboard;
    });
    globalThis.document = document;
    navigator.clipboard = { writeText(text) { copied = text; } };
    t.mock.method(URL, 'createObjectURL', blob => blob);
    t.mock.method(URL, 'revokeObjectURL', () => {});
    const output = {
      parentElement: { clientWidth: 400, clientHeight: 400 },
      style: {},
      replaceChildren() { this.textContent = nodes.map(node => node.textContent).join(''); }
    };
    renderPreview(output, grid);
    assert.equal(output.textContent, '\u2588\u2592 \n\u2593 \u2588\n');
    await copyGrid(grid);
    downloadText(grid);
    await downloadPng(grid);
    assert.equal(copied, output.textContent);
    assert.equal(await downloads['ascii-art.txt'].text(), output.textContent);
    assert.equal(downloads['ascii-art.png'], png);
    if (color) {
      const spans = nodes.filter(node => node.style);
      assert.equal(spans.length, 6);
      assert.deepEqual(draws, spans.map((span, i) => [
        span.textContent, span.style.color, 20 + i % 3 * 6, 20 + Math.floor(i / 3) * 12
      ]));
    } else {
      assert.deepEqual(draws, grid.lines.map((line, i) => [line, foreground, 20, 20 + i * 12]));
    }
  });
}
