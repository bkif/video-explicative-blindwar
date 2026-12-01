# BLIND WAR — Programmatic Real-Life Tabletop Promo & Explainer Video

100% programmatic Canvas 2D + expressive French neural narration + procedural tabletop Foley SFX + FFmpeg promo video pipeline for **BLIND WAR** by **MHLGames**.

## Real-Life Tabletop Direction & Validated Rules
- **Tactile Tabletop World:** Warm walnut wood-grain tabletop, overhead lamp pool, game box lid, ceramic coffee mug, deduction notepad, beveled wood-and-slate **9×9** board (`81` squares), dual-sided physical pieces, and articulated reaching player hands with lift shadows.
- **6 Validated Sequences (~60s):**
  1. **01 · Préparation:** Secret army setup (up to 16 pieces) on the first two rows of the 9×9 board.
  2. **02 · Masques:** Turn-based actions & verbal ability announcements keeping physical masks closed.
  3. **03 · Révélateur:** 3×3 scan lifting 1 enemy physical mask for 2 turns.
  4. **04 · Mur & Croix:** Builder wall placement, Phantom phasing through wall, and Bombardier X-shape blast.
  5. **05 · Tactiques:** Gardien shield token, Bodybuilder throwing a masked ally over a wall, and Provocateur permanently removing its mask (once per match) to redirect an enemy attack.
  6. **06 · Victoire:** Shield shatter, final capture, and victory by capturing all opponent pieces.
- **Custom Real Mic Override (`explainer-video/custom-voice/`):** Drop `01-line.wav` .. `06-line.wav` to use your own voice; otherwise uses `edge-tts` (`fr-FR-HenriNeural`) with zero robotic fallbacks.

## Commands
- `npm run dev` — Launch the audio-synced 60fps player (**Découvrir le jeu / Trailer**)
- `npm run render:promo-video` — Export `public/blind-war-trailer.mp4` (`16:9`, H.264 + AAC + `mov_text`)
- `npm run render:promo-video:vertical` — Export `public/blind-war-trailer-vertical.mp4` (`9:16`, H.264 + AAC + `mov_text`)
- `npm run typecheck && npm run lint && npm test && npm run build` — Verify TypeScript, ESLint, Vitest, and Vite production build