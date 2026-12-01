# BLIND WAR — Dynamic Two-Player Real-Life Tabletop Promo Pipeline

100% programmatic Canvas 2D + multi-camera cinematography + lip-synced **Alex & Maxime** presenters + procedural tabletop Foley SFX + FFmpeg promo video pipeline for **BLIND WAR** by **MHLGames**.

## Key Features
- **Two Realistic On-Screen Presenters (`explainer-video/presenters.ts`):** Alex (`fr-FR-HenriNeural`) and Maxime (`fr-FR-RemyMultilingualNeural`) seated face-to-face at a walnut table with per-speaker RMS lip-sync, head nods, eye tracking, and expressions.
- **Multi-Camera Cinematography (`explainer-video/camera.ts`):** Smooth transitions between `two-shot`, `ots-near`, `ots-far`, `macro-board`, and `split-reaction` views with subtle handheld micro-motion and impact shake.
- **Validated BLIND WAR Rules:** 9×9 board (`81` squares), secret 16-piece setup behind folding screens on 2 rows, hidden physical masks & verbal announcements, Révélateur 3×3 reveal (1 piece, 2 turns), Builder wall + Phantom phasing, Bombardier X-shape blast, Gardien shield, Bodybuilder throw over wall, Provocateur permanent reveal (once per match), and victory by capturing all opponent pieces.
- **Custom Mic Overrides (`explainer-video/custom-voice/`):** Drop `01-alex.wav`, `02-maxime.wav`, etc. to use real microphone recordings; zero robotic TTS fallbacks.

## Commands
- `npm run dev` — Launch the audio-synced 60fps player (**Découvrir le jeu / Vidéo**)
- `npm run render:promo-video` — Export `public/blind-war-promo.mp4` (`16:9`, H.264 + AAC + `mov_text`)
- `npm run render:promo-video:vertical` — Export `public/blind-war-promo-vertical.mp4` (`9:16`, H.264 + AAC + `mov_text`)
- `npm run typecheck && npm run lint && npm test && npm run build` — Verify TypeScript, ESLint, Vitest, and Vite production build