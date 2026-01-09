# Quick Installation Guide

## 1. Load Extension in Chrome

1. Open Chrome and go to: `chrome://extensions/`

2. Enable **Developer mode** (toggle in top right)

3. Click **"Load unpacked"**

4. Select this root folder (containing manifest.json)

5. The extension should appear in your extensions list

6. Pin it to toolbar by clicking the puzzle piece icon

## 2. Test the Extension

1. Click the extension icon in your toolbar
2. Try a command: `search for cute cats`
3. Press Enter and watch it open Google search!

## Common Issues

**"Manifest file is missing or unreadable"**
- Make sure you selected the root folder containing manifest.json

**"Could not load icon"**
- The icons are already included! Make sure you're loading the complete root folder

**Extension not working**
- Check the Chrome DevTools console for errors
- Make sure you're on a regular webpage (not chrome:// pages)
- Try refreshing the page if content script features aren't working

## Quick Test Commands

Once installed, try these:

```
search for weather
go to github.com
click search button
scroll down
```

The extension will open tabs, search Google, and interact with pages based on your commands!

## Next Steps

- Try different websites and commands
- Use `Ctrl+Shift+A` (or `Cmd+Shift+A`) as a keyboard shortcut
- Check the history in the popup to see past commands

**You now have a fully functional browser agent extension!** 🎉