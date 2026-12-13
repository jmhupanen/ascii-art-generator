import './style.css'
import { convertImage } from './converter.js';
import { renderPreview, scaleAsciiOutput } from './renderer.js';
import { copyGrid, downloadText, downloadPng } from './exporter.js';
import { defaults, loadSettings, saveSettings } from './settings.js';

// State
let pendingUpload = null;
let renderFrame = null;
let currentImage = null;
let currentGrid = null;
let settings = loadSettings();

// DOM Elements
const uploadZone = document.getElementById('uploadZone');
const uploadContent = document.querySelector('.upload-content');
const imagePreview = document.getElementById('imagePreview');
let previewImg = document.getElementById('previewImg');
const previewName = document.getElementById('previewName');
const changeImageBtn = document.getElementById('changeImageBtn');
const fileInput = document.getElementById('fileInput');
const canvas = document.getElementById('canvas');
const asciiOutput = document.getElementById('asciiOutput');
const outputBadge = document.getElementById('outputBadge');

const fields = {
  width: document.getElementById('widthSlider'),
  contrast: document.getElementById('contrastSlider'),
  brightness: document.getElementById('brightnessSlider'),
  charset: document.getElementById('charsetSelect'),
  customCharset: document.getElementById('customCharset'),
  invert: document.getElementById('invertCheckbox'),
  color: document.getElementById('colorCheckbox'),
  foreground: document.getElementById('foreground'),
  background: document.getElementById('background')
};
const outputCard = document.getElementById('outputCard');
const original = document.getElementById('original');
const compareBtn = document.getElementById('compareBtn');
const fullscreenBtn = document.getElementById('fullscreenBtn');

const copyBtn = document.getElementById('copyBtn');
const downloadBtn = document.getElementById('downloadBtn');
const downloadPngBtn = document.getElementById('downloadPngBtn');

const controlsSection = document.getElementById('controlsSection');

// Disable controls until an image is loaded
function setControlsEnabled(enabled) {
  const controls = controlsSection.querySelectorAll('input, select, button');
  controls.forEach(el => el.disabled = !enabled);
  controlsSection.classList.toggle('disabled', !enabled);
  compareBtn.disabled = !enabled;
  fullscreenBtn.disabled = !enabled || !document.fullscreenEnabled;
  updateControls();
}
populateFields();
setControlsEnabled(false);

// Upload Zone Events
uploadZone.addEventListener('click', (event) => {
  if (event.target !== fileInput) fileInput.click();
});

uploadZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  uploadZone.classList.add('drag-over');
});

uploadZone.addEventListener('dragleave', () => {
  uploadZone.classList.remove('drag-over');
});

uploadZone.addEventListener('drop', (e) => {
  e.preventDefault();
  uploadZone.classList.remove('drag-over');

  const file = e.dataTransfer.files[0];
  if (file && file.type.startsWith('image/')) {
    loadImage(file);
  }
});

fileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    loadImage(file);
  }
});

// Paste from clipboard (Ctrl+V)
document.addEventListener('paste', (e) => {
  const items = e.clipboardData?.items;
  if (!items) return;

  for (const item of items) {
    if (item.type.startsWith('image/')) {
      e.preventDefault();
      const file = item.getAsFile();
      if (file) loadImage(file);
      return;
    }
  }
});

function populateFields() {
  for (const [key, field] of Object.entries(fields)) {
    if (field.type === 'checkbox') field.checked = settings[key];
    else field.value = settings[key];
  }
}

function updateControls() {
  document.getElementById('widthValue').textContent = settings.width;
  document.getElementById('contrastValue').textContent = settings.contrast.toFixed(1);
  document.getElementById('brightnessValue').textContent = settings.brightness + '%';
  fields.foreground.disabled = !currentImage || settings.color;

  const custom = settings.charset === 'custom';
  const invalid = custom && !settings.customCharset;
  document.getElementById('customGroup').hidden = !custom;
  document.getElementById('charsetError').hidden = !invalid;
  fields.customCharset.setAttribute('aria-invalid', String(invalid));
  for (const button of [copyBtn, downloadBtn, downloadPngBtn]) {
    button.disabled = !currentImage || invalid;
  }

  compareBtn.setAttribute('aria-pressed', String(settings.compare));
  original.hidden = !currentImage || !settings.compare;
  outputCard.classList.toggle('comparing', !original.hidden);
}

for (const [key, field] of Object.entries(fields)) {
  field.addEventListener('input', () => {
    if (field.type === 'checkbox') settings[key] = field.checked;
    else if (field.type === 'range') settings[key] = field.valueAsNumber;
    else settings[key] = field.value;
    updateControls();
    saveSettings(settings);
    scheduleRender();
  });
}

document.getElementById('resetBtn').addEventListener('click', () => {
  settings = { ...defaults };
  saveSettings(null);
  populateFields();
  updateControls();
  scheduleRender();
});

compareBtn.addEventListener('click', () => {
  settings.compare = !settings.compare;
  updateControls();
  saveSettings(settings);
});

fullscreenBtn.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement === outputCard) await document.exitFullscreen();
    else await outputCard.requestFullscreen();
  } catch {
    showNotification('Fullscreen is unavailable.', 'error');
  }
});

document.addEventListener('fullscreenchange', () => {
  fullscreenBtn.textContent = document.fullscreenElement === outputCard ? 'Exit fullscreen' : 'Fullscreen';
});

// Button Events
copyBtn.addEventListener('click', async () => {
  if (!currentGrid) return;
  try {
    await copyGrid(currentGrid);
    showNotification('Copied to clipboard!');
  } catch (err) {
    console.error('Failed to copy:', err);
    showNotification('Failed to copy', 'error');
  }
});

downloadBtn.addEventListener('click', () => {
  if (!currentGrid) return;
  downloadText(currentGrid);
  showNotification('Downloaded!');
});

downloadPngBtn.addEventListener('click', async () => {
  if (!currentGrid) return;
  try {
    await downloadPng(currentGrid);
    showNotification('PNG downloaded!');
  } catch (err) {
    console.error('Failed to export PNG:', err);
    showNotification('Failed to download PNG', 'error');
  }
});

// Load Image
function loadImage(file) {
  pendingUpload?.cancel();
  fileInput.value = '';
  updateBadge('Processing...', 'processing');

  const img = new Image();
  let url;
  function release() {
    img.onload = img.onerror = null;
    if (url) URL.revokeObjectURL(url);
    pendingUpload = null;
  }

  pendingUpload = { cancel: release };
  img.onerror = () => {
    release();
    updateBadge('Upload failed');
    showNotification('Could not load the image. Try a valid PNG or JPEG.', 'error');
  };
  img.onload = () => {
    // Let the comparison image finish decoding before revoking its URL.
    const source = url;
    original.src = source;
    original.decode().catch(() => {}).finally(() => URL.revokeObjectURL(source));
    url = null;
    release();
    currentImage = img;
    showImagePreview(img, file.name);
    setControlsEnabled(true);
    scheduleRender();
  };

  try {
    url = URL.createObjectURL(file);
    img.src = url;
  } catch {
    img.onerror();
  }
}

// Reuse the decoded image so the preview never needs to reload the URL.
function showImagePreview(img, name) {
  img.id = previewImg.id;
  img.alt = previewImg.alt;
  previewImg.replaceWith(img);
  previewImg = img;
  previewName.textContent = name || 'Pasted image';
  const restoreFocus = document.activeElement === uploadContent;
  uploadContent.classList.add('hidden');
  imagePreview.classList.add('visible');
  if (restoreFocus) changeImageBtn.focus();
}

function scheduleRender() {
  if (!currentImage || renderFrame !== null) return;
  renderFrame = requestAnimationFrame(() => {
    renderFrame = null;
    generateAscii();
  });
}

function generateAscii() {
  if (settings.charset === 'custom' && !settings.customCharset) {
    currentGrid = null;
    asciiOutput.textContent = '';
    updateBadge('Enter characters');
    return;
  }
  asciiOutput.parentElement.style.backgroundColor = settings.background;
  asciiOutput.style.color = settings.foreground;
  const background = getComputedStyle(asciiOutput.parentElement).backgroundColor;
  const foreground = getComputedStyle(asciiOutput).color;
  try {
    currentGrid = convertImage(currentImage, settings, canvas, background, foreground);
  } catch (error) {
    currentGrid = null;
    asciiOutput.textContent = '';
    if (!(error instanceof RangeError)) throw error;
    updateBadge('Output too large');
    showNotification(error.message, 'error');
    return;
  }

  renderPreview(asciiOutput, currentGrid);
  if (!pendingUpload) updateBadge('Generated', 'success');
}

// Update Badge
function updateBadge(text, status = 'ready') {
  outputBadge.textContent = text;
  outputBadge.className = 'output-badge';

  if (status === 'processing') {
    outputBadge.classList.add('processing');
    outputBadge.style.background = 'rgba(245, 158, 11, 0.2)';
    outputBadge.style.color = '#f59e0b';
  } else if (status === 'success') {
    outputBadge.style.background = 'rgba(16, 185, 129, 0.2)';
    outputBadge.style.color = '#10b981';
  } else {
    outputBadge.style.background = 'rgba(102, 126, 234, 0.2)';
    outputBadge.style.color = '#667eea';
  }
}

// Show Notification
function showNotification(message, type = 'success') {
  const notification = document.createElement('div');
  notification.textContent = message;
  notification.className = 'notification';
  if (type === 'error') notification.classList.add('error');
  document.getElementById('notifications').appendChild(notification);

  setTimeout(() => {
    notification.classList.add('leaving');
    setTimeout(() => notification.remove(), 300);
  }, 2000);
}

// The preview also changes size when comparison or fullscreen toggles.
new ResizeObserver(() => {
  if (currentGrid) scaleAsciiOutput(asciiOutput, currentGrid);
}).observe(asciiOutput.parentElement);
