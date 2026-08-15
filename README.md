# SparkForge Worlds AI

A kid-first block-world game maker for building Minecraft-like worlds and Roblox-like quests without writing code.

**Live:** https://samg-coder.github.io/sparkforge-worlds-ai/

Public repo: https://github.com/SamG-Coder/sparkforge-worlds-ai

## Start it

On Windows, double-click **Start SparkForge.bat**. It starts a local web server and opens the editor.

This repo also deploys the editor to GitHub Pages on every push to `main`.

You can also open `SparkForge-Worlds-AI.html` directly for offline demo mode. Google sign-in and real Gemini require the local server or normal web hosting; browsers do not permit a proper Google OAuth flow from `file://`.

## What a child can do

- Stack, smash and repaint isometric blocks.
- Make islands, castles, forests, space bases, dungeons and obbies.
- Add heroes, friends, pets, enemies, treasure, keys, doors, portals, jump pads, checkpoints and signs.
- Create collect quests, rescue quests, timers, hearts and no-code event rules.
- Speak a game idea into AI Magic.
- Generate a whole world, one area, a quest, a character or cover art with Gemini 3.7 Flash and Gemini image models after parent setup.
- Press Play immediately and test movement, jumping, enemies, damage, pets, chests, portals and win conditions.
- Export an editable `.sparkworld` project or one self-contained playable `.html` game.

## Privacy model

- No public chat.
- No stranger discovery or multiplayer.
- No analytics or advertisements.
- Device saves remain in the browser.
- Cloud worlds are stored below the signed-in Firebase user's UID.
- The included Firestore rules only allow a user to access their own worlds.
- Real Gemini calls use Firebase AI Logic. Do not paste a Gemini API key or a Google service-account key into the editor.

## Connect Google and Gemini

Read **SETUP-GOOGLE-GEMINI.md**. The blunt version is that Google sign-in and Gemini access are two separate things. The app joins them through a parent-owned Firebase project:

1. Firebase Authentication handles Google sign-in.
2. Cloud Firestore stores private worlds.
3. Firebase AI Logic calls Gemini without putting a private Gemini key in the browser.
4. Firebase App Check limits abuse from copied or unapproved clients.

## Controls while building

- `1`: stack blocks
- `2`: smash blocks
- `3`: paint blocks
- `4`: grab/select
- Drag: build or paint repeatedly
- Right mouse / middle mouse / Alt-drag: move camera
- Mouse wheel: zoom
- `Ctrl+Z` / `Ctrl+Y`: undo / redo
- `Ctrl+S`: save
- `P`: play

## Controls while playing

- Arrow keys or `WASD`: move
- `Space`: jump
- `E` or `Enter`: talk, read, unlock or open
- `R`: restart
- `P` or `Escape`: return to building
- When "Build while playing" is enabled: `Q` places the selected block and `F` smashes the block ahead.

Touch movement and action buttons appear automatically on touch devices.

## Files

- `index.html`, `styles.css`, `app.js`: editable multi-file project.
- `SparkForge-Worlds-AI.html`: self-contained editor.
- `Start SparkForge.bat`, `Start-SparkForge.ps1`: local Windows launcher.
- `firestore.rules`: private per-user cloud-save rules.
- `firebase.json`: optional Firebase Hosting / Firestore deployment configuration.
- `examples/`: standalone playable games plus matching editable world files.
- `manifest.webmanifest`, `service-worker.js`, `icons/`: installable offline web-app shell.
- `previews/`: screenshots of the editor, AI builder, play mode and tablet layout.
- `TESTING.md`, `TEST-REPORT.json`: final automated browser-test results.

## Browser support

Use a current Chromium-based browser. Voice input depends on browser speech-recognition support. Offline demo AI works without a connection. Real Gemini, cloud saves and cover-art generation require Firebase setup and internet access.
