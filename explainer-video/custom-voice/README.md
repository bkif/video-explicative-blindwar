# Custom Voiceover Overrides (`explainer-video/custom-voice/`)

Drop your own real microphone recordings (`.wav` or `.mp3`) into this folder to automatically override any dialogue line in the **BLIND WAR** comedic explainer video.

## Naming Convention
Name each file after its `DialogueLine.id` from `explainer-video/storyboard.ts`:

| File | Speaker | Script Line |
| --- | --- | --- |
| `01-leo.wav` (or `.mp3`) | Léo | Cold open hook (*"POV : tu crois manger un petit pion gratuit..."*) |
| `02-sam.wav` | Sam | *"Attends, c'est juste des échecs sur un plateau neuf par neuf, facile !"* |
| `03-leo.wav` | Léo | *"Regarde ta vue, chef. Toutes mes pièces sont masquées en pions..."* |
| `04-sam.wav` | Sam | *"Pff, ton petit pion en E5 ? Je le mange avec mon Cavalier !"* |
| `05-leo.wav` | Léo | *"Traquenard ! C'était ma Reine depuis le début !"* |
| `06-sam.wav` | Sam | *"Mais c'est de la triche ! Comment je devine qui est qui ?"* |
| `07-leo.wav` | Léo | *"Colle un de tes pions juste à côté..."* |
| `08-leo.wav` | Léo | *"Tu croyais gagner ? Carte Pouvoir, échange mirage !..."* |
| `09-sam.wav` | Sam | *"C'est bon, ma Tour fonce sur ton Élite ! ... QUOI ?!"* |
| `10-leo.wav` | Léo | *"Bonk ! L'Élite, c'est Roi ou Reine uniquement, chef."* |
| `11-sam.wav` | Sam | *"Revanche immédiate, j'ai compris le délire !"* |
| `12-leo.wav` | Léo | *"Blind War par MHLGames. Tag ton pote qui rage aux échecs !"* |

## How It Works
- Any line with a matching `.wav` or `.mp3` here is loaded directly and measured with `ffprobe`.
- Scene timings, avatar lip-sync/bounce envelopes, SFX triggers, and subtitles automatically adapt to your exact recording lengths.
- Any line without a custom file is synthesized automatically using expressive French neural voices via `edge-tts` (`fr-FR-HenriNeural` & `fr-FR-RemyMultilingualNeural`).
