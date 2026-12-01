# BLIND WAR — Viral Comedic Explainer Video & Interactive Player

100% programmatic, deterministic Canvas 2D + expressive French neural dialogue + procedural comedy SFX + FFmpeg explainer pipeline for **BLIND WAR** by **MHLGames**.

## Format: Léo vs. Sam Live Animated Match
- **Anti-Scroll 2-Second Cold Open:** Instant comedic disaster on the `9×9` board (*"POV : tu crois manger un petit pion gratuit…"*).
- **Reactive Anime/Cartoon Avatars:** Léo (smug chaos teacher, `fr-FR-HenriNeural`) and Sam (overconfident chess purist, `fr-FR-RemyMultilingualNeural`) with live RMS-driven mouth/bounce animation and emotion states (`smug`, `shocked`, `sweating`, `shades`, `rage`).
- **Custom Real Mic Override (`explainer-video/custom-voice/`):** Drop `01-leo.wav`, `02-sam.wav`, etc. to override any line with real microphone recordings—zero robotic TTS fallbacks.
- **Procedural Comedy SFX & Voice Ducking:** Record scratch + sub-bass drop, chess clacks, stalker-pawn radar hum, card-slam whoosh, cartoon metallic *BONK* bounce, and cosine voice-ducking.
- **TikTok-Style Subtitles:** Speaker-color-coded pop-in captions in `16:9` and `9:16` safe zones + embedded `.srt` (`mov_text`).

## Commands
- `npm run dev` — Launch the audio-synced 60fps interactive player (**Comment jouer / How to Play**)
- `npm run render:tutorial-video` — Export `public/blind-war-how-to-play.mp4` (`16:9`, H.264 + AAC + `mov_text`)
- `npm run render:tutorial-video:vertical` — Export `public/blind-war-tiktok.mp4` (`9:16`, H.264 + AAC + `mov_text`)
- `npm run typecheck && npm run lint && npm test && npm run build` — Verify TypeScript, ESLint, Vitest, and Vite production build