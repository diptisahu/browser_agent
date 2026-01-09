# Browser Agent Assistant

🤖 **A Chrome extension that performs web actions through natural language commands**

Transform your browsing experience with an AI-powered assistant that understands what you want to do and does it for you!

## ✨ What It Does

Simply tell the extension what you want in plain English:

- **"search for latest news"** → Opens Google search automatically
- **"go to github.com"** → Navigates to any website  
- **"click search button"** → Finds and clicks page elements
- **"fill email with test@example.com"** → Fills forms automatically
- **"scroll down"** → Controls page navigation

## 🚀 Quick Start

1. **Install Extension**
   - Open Chrome → `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked" → Select this root folder

2. **Start Using**
   - Click the extension icon in your toolbar
   - Type: `search for cute cats`
   - Press Enter and watch it work!

3. **Keyboard Shortcut**
   - Press `Ctrl+Shift+A` (or `Cmd+Shift+A` on Mac) anytime

## 🎯 Core Features

### 🔍 Smart Search
- `search for python tutorials`
- `google latest news`
- `find restaurants near me`
- `look up weather forecast`

### 🌐 Navigation
- `go to github.com`
- `visit youtube.com`
- `navigate to stackoverflow.com`
- `open google.com`

### ⚡ Page Actions
- `click search button`
- `click "Sign in"`
- `fill username with myemail@test.com`
- `scroll down`
- `submit form`
- `refresh page`

### 💬 Natural Language
- Understands conversational commands
- No complex syntax to learn
- Context-aware responses
- Visual feedback with element highlighting

## 🏗️ How It Works

1. **User Input**: Type commands in natural language through the popup
2. **Command Processing**: Background service worker parses and categorizes commands
3. **Action Execution**: 
   - **Search** → Opens new Google search tab
   - **Navigation** → Creates/updates browser tabs
   - **Page Actions** → Content script manipulates DOM elements
4. **Visual Feedback**: Highlights elements and shows notifications

## 🛡️ Privacy & Security

- ✅ **No Data Collection**: Commands are processed locally in your browser
- ✅ **No External Servers**: All processing happens client-side
- ✅ **Minimal Permissions**: Only requests necessary browser permissions
- ✅ **Open Source**: Code is transparent and auditable

## 🔧 Technical Details

### Architecture
- **Manifest V3**: Latest Chrome extension standard
- **Service Worker**: Background processing for command handling
- **Content Scripts**: Injected for DOM manipulation
- **Pure JavaScript**: No external dependencies or build process

### Permissions Required
- **activeTab**: Access current tab for page actions
- **tabs**: Create/manage tabs for navigation
- **storage**: Save command history and preferences
- **scripting**: Inject content scripts for page manipulation
- **webNavigation**: Monitor navigation events

### Browser Compatibility
- Chrome/Chromium browsers (Manifest V3)
- Edge (Chromium-based)

## 🧪 Testing Your Extension

### Search Commands
```bash
search for cats
google latest AI news  
find python tutorials
look up weather today
```

### Navigation Commands
```bash
go to github.com
visit youtube.com
navigate to stackoverflow.com
open reddit.com
```

### Page Actions (try on interactive sites)
```bash
click search button
fill search with "javascript"
scroll down
submit form
```

## 🔧 Troubleshooting

### Extension Not Loading
- Check that Developer Mode is enabled in `chrome://extensions/`
- Make sure you selected the root folder containing manifest.json
- Reload the extension if needed

### Commands Not Working
- Make sure you're on a regular webpage (not chrome:// pages)
- Try more specific element descriptions for page actions
- Check browser console for JavaScript errors
- Some websites may block content scripts

### Performance Tips
- Extension uses minimal memory and CPU
- Commands typically execute in under 3 seconds
- Tab management is optimized to reuse existing tabs

## 🚗 Roadmap

- [ ] Firefox support (Manifest V2/V3)
- [ ] More sophisticated natural language processing
- [ ] Visual element selection interface
- [ ] Macro recording and playback
- [ ] Voice command support
- [ ] Integration with popular websites
- [ ] Chrome Web Store publication

## 🏗️ For Developers

### File Structure
```
├── manifest.json          # Extension configuration
├── popup.html             # User interface
├── popup.css              # Interface styling  
├── popup.js               # UI logic
├── background.js          # Service worker (command processing)
├── content.js             # Content script (DOM manipulation)
├── icons/                 # Extension icons (PNG format)
├── README.md              # This documentation
└── INSTALLATION.md        # Setup guide
```

### Development Setup
1. Clone/download the repository
2. No build process required - pure JavaScript
3. Load unpacked extension in Chrome for testing
4. Check browser DevTools for debugging

### Contributing
- Code follows modern ES6+ patterns
- Comprehensive error handling included
- Well-commented for maintainability
- Test on various websites before submitting changes

## 📄 License

MIT License - Feel free to modify and distribute

---

## 💡 Example Usage Session

1. **Open Extension**: Click icon or press `Ctrl+Shift+A`
2. **Search**: Type `search for machine learning tutorials`
   - ✅ Opens Google search in new tab
3. **Navigate**: Type `go to github.com`
   - ✅ Switches to GitHub (reuses tab if already open)
4. **Interact**: Type `click search button`
   - ✅ Highlights and clicks GitHub's search button
5. **Fill Form**: Type `fill search with "javascript projects"`
   - ✅ Fills the search field automatically
6. **Submit**: Type `submit form`
   - ✅ Submits the search and shows results

## 🎉 Ready to Start?

Your AI-powered browser assistant is ready to transform how you browse the web!

**Install now and start commanding your browser with natural language!** 🚀

---

*For installation help, see INSTALLATION.md*