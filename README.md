# 🎨 ASCII Art Generator

Transform your images into stunning ASCII art with real-time preview and customization options.

**Live Demo**: [https://jmhupanen.github.io/ascii-art-generator/](https://jmhupanen.github.io/ascii-art-generator/)

## ✨ Features

- **🖼️ Image Upload**: Drop an image, browse for a file, or paste from the clipboard
- **🎨 Multiple Character Sets**: Standard, Extended, Blocks, and Simple
- **⚙️ Customization Options**:
  - Width adjustment (40-200 characters)
  - Contrast control
  - Color mode and character density inversion
  - Dynamic auto-scaling to fit viewport
- **📋 Export Options**: Copy plain text or download TXT, PNG, SVG or animated GIF files
- **📱 Responsive Design**: Works on mobile, tablet, and desktop
- **🌙 Modern UI**: Dark theme with glassmorphism effects and smooth animations

## 🚀 Quick Start

### Local Development

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## 🛠️ Tech Stack

- **Vite** - Fast build tool and dev server
- **Vanilla JavaScript** - No framework dependencies
- **Modern CSS** - Custom properties, Grid, Flexbox
- **HTML5 Canvas** - Image processing
- **Google Fonts** - Inter & JetBrains Mono

## 📖 How It Works

1. **Upload an image** (JPG, PNG, GIF, WebP)
   - Drop a file onto the upload area or click to browse. With a keyboard, press Tab to focus the upload button, then Enter or Space to open the file picker.
   - To paste a screenshot or copied image, press Ctrl+V (Command+V on macOS) while the page is active. The clipboard must contain image data. A copied URL alone won't work.
2. **Customize settings**:
   - Adjust width for more/fewer characters. Tall images automatically use the widest grid that fits within 1,000 rows and 60,000 characters, even below 40 columns. Your preferred width stays saved. The output badge shows columns × rows and the character count including spaces.
   - Select character set for different styles
   - Modify contrast for clarity
   - Toggle **Invert** to reverse the character density mapping.
   - Enable **Use image colors** to draw the characters in the sampled image colors.
   - Try **Floyd–Steinberg dithering** with Simple or Blocks to break up bands in gradients. It spreads tone differences across neighboring characters.
3. **Export your art**
   - Downloads use the original filename with an `-ascii` suffix. For example, `sunset.jpg` becomes `sunset-ascii.png` when exported as PNG.
   - **Copy** puts plain text on the clipboard. **TXT** saves the same text without colors. Use a monospace font to keep the rows aligned.
   - **PNG** redraws the grid at 1×, 2× or 4× with the preview colors. Reduce the scale or width if the image exceeds 16,384 pixels per side or 16,777,216 pixels overall.
   - **SVG** saves scalable text with the same background and character colors. Glyph shapes may vary with the fonts available in the viewer.

### Animated GIF preview and export

Use **Play GIF** to preview one pass in browsers with ImageDecoder support. **Stop GIF** returns to the first frame. Copy, TXT, PNG and SVG capture the current frame. The original image animates independently in Compare.

For GIF uploads, **Export GIF** converts the entire animation in your browser using the settings selected when export starts. It keeps the decoded frame delays and loop count. The button shows progress and lets you cancel. Both playback and export require ImageDecoder support.

Use **GIF quality** to trade detail for smaller downloads. The slider changes the exported pixel dimensions and color palette while keeping the same character grid and all frames. The preview stays at full quality.

| Quality            | Width and height relative to 1× PNG | Max colors in color mode | Max shades in monochrome |
| ------------------ | ----------------------------------- | ------------------------ | ------------------------ |
| Small              | 50%                                 | 16                       | 8                        |
| Balanced (default) | 75%                                 | 64                       | 16                       |
| Full               | 100%                                | 256                      | 256                      |

If the encoded GIF exceeds 64 MiB, lower GIF quality, reduce the character width or shorten the source.

Playback reads each frame's delay with a 20 ms minimum and a 100 ms fallback. Slow conversions can extend playback. Each decoded frame is released after conversion. Playback accepts files up to 64 MiB and 4 million pixels per frame. Frames are decoded sequentially without a fixed frame count limit. The first frame remains available when playback is unsupported or exceeds these limits.

## 🎯 Best Practices

- Use **high-contrast images** for best results (faces, logos, simple graphics)
- Start with **100 width** and adjust as needed
- Use **Extended charset** for detailed images
- Use **Blocks charset** for artistic effect
- Adjust **contrast** if output is too light or dark

## 📝 License

[MIT License](LICENSE)
