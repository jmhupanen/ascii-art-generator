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
- **📋 Export Options**: Copy plain text or download a TXT or PNG file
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
   - Adjust width for more/fewer characters
   - Select character set for different styles
   - Modify contrast for clarity
   - Toggle **Invert** to reverse the character density mapping.
   - Enable **Color** to draw the characters in the sampled image colors.
3. **Export your art**:
   - **Copy** puts plain text on the clipboard. **TXT** saves the same text without colors. Use a monospace font to keep the rows aligned.
   - **PNG** saves an image of the generated characters with the preview background and colors. Enable **Color** before exporting to preserve the image colors.

## 🎯 Best Practices

- Use **high-contrast images** for best results (faces, logos, simple graphics)
- Start with **100 width** and adjust as needed
- Use **Extended charset** for detailed images
- Use **Blocks charset** for artistic effect
- Adjust **contrast** if output is too light or dark

## 📝 License

[MIT License](LICENSE)

## 🙏 Acknowledgments

Built with modern web technologies and best practices in mind.
