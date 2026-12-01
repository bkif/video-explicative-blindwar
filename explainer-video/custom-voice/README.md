# Custom Voiceover Overrides (`explainer-video/custom-voice/`)

Drop your own real microphone recordings (`.wav` or `.mp3`) into this folder to automatically override any narration sequence in the **BLIND WAR** tabletop promo video.

## Naming Convention
Name each file after its sequence line ID (`01-line` through `06-line`):

| File | Sequence | Topic |
| --- | --- | --- |
| `01-line.wav` (or `.mp3`) | 01 · Préparation | Secret 16-piece army setup on the first 2 rows of the 9×9 board |
| `02-line.wav` | 02 · Masques | Turn-based actions & verbal ability announcements keeping masks closed |
| `03-line.wav` | 03 · Révélateur | Révélateur 3×3 scan lifting 1 enemy mask for 2 turns |
| `04-line.wav` | 04 · Mur & Croix | Builder wall, Phantom phasing, and Bombardier X-shape blast |
| `05-line.wav` | 05 · Tactiques | Gardien shield, Bodybuilder throw over wall, Provocateur permanent reveal |
| `06-line.wav` | 06 · Victoire | Shield shatter, final capture, victory = all enemy pieces captured |

## How It Works
- Any sequence with a matching `.wav` or `.mp3` here is loaded directly and measured with `ffprobe`.
- Hand animations, camera zooms, Foley SFX, and subtitles automatically adapt to your exact recording durations.
- Any sequence without a custom file is synthesized using expressive French neural narration via `edge-tts` (`fr-FR-HenriNeural`). Robotic TTS fallbacks are disabled.
