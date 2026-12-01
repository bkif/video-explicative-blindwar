# Custom Voiceover Overrides (`explainer-video/custom-voice/`)

Drop your own real microphone recordings (`.wav` or `.mp3`) into this folder to override any dialogue line for **Alex** or **Maxime** in the **BLIND WAR** two-player tabletop promo video.

## Naming Convention
Name each file after its `DialogueTurn.id` from `explainer-video/storyboard.ts`:

- `01-alex.wav` (or `.mp3`) — Two-shot intro & 9×9 secret setup behind folding screens
- `02-maxime.wav` — OTS Player POV showing hidden physical masks
- `03-alex.wav` — Verbal ability announcement keeping masks closed
- `04-maxime.wav` — Révélateur 3×3 scan lifting 1 enemy mask for 2 turns
- `05-alex.wav` — Builder wall placement & Phantom phasing straight through
- `06-maxime.wav` — Bombardier X-shape blast (center + 4 diagonals)
- `07-alex.wav` — Gardien shield & Bodybuilder throw over wall
- `08-maxime.wav` — Provocateur permanent reveal once per match redirecting attack
- `09-alex.wav` — Victory condition (capturing all opponent pieces) & closing line

## How It Works
- Any turn with a matching `.wav` or `.mp3` here is loaded directly and measured with `ffprobe`.
- Camera cuts, lip-sync RMS envelopes, hand animations, Foley SFX, and subtitles automatically adapt to your recordings.
- Any turn without a custom file is synthesized via `edge-tts` (`fr-FR-HenriNeural` for Alex, `fr-FR-RemyMultilingualNeural` for Maxime). Robotic TTS fallbacks are disabled.
