# ChromaNum — Pixel & Camera Color by Number

Turn any camera photo, internet picture, text idea, or doodle into a relaxing pixel color-by-number puzzle.

## Features
- **5 Sections:** Home, Camera, Images, Create Images, Settings
- **Camera Studio:** Snap photos from laptop/phone/tablet cameras or upload images, with live pixel-grid preview and **Skip Background (Subject Only)**
- **Internet Picks:** Search real photos right from **Home** or **Images → ⭐ Recommended**
- **Create Images:** Type a prompt, build custom pixel grids, sketch doodles, or generate geometric patterns
- **Spec & Color Controls:** Hover-to-color, hold & drag, **Arrow keys / WASD** to move view, **M / N** to zoom in/out, **0** to reset view
- **Extras:** Sound packs + volume slider, Speedrun Timer & Best Times, Daily Mystery Puzzle, Achievement Badges, and 5-second Time-Lapse Replay

## Running Online (GitHub Pages)
Host the repository on GitHub Pages (`Settings → Pages → Deploy from branch: main / (root)`). Camera, Hover-to-Color, Doodle, Pixel Grid, Pattern Generator, and Wikimedia Web Picks all run directly in the browser over HTTPS.

## Running Locally (Full AI Proxy Mode)
Run `start.bat` (or `python server.py`) and open `http://localhost:8080/`.
To enable **Nano Banana** image generation locally, create a `.env` file (ignored by git) with:
```env
GEMINI_API_KEY=your_api_key_here
```
