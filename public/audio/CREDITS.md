# Audio credits

Most sounds on this site are synthesized in the browser with the Web Audio API
(`src/scripts/sound/voices.ts`). The Loadout's MP5 sounds are recordings,
both released under Creative Commons 0 (public domain). No music is used.

## Recordings

| File | Used for | Source | Author | Licence | Edits |
|---|---|---|---|---|---|
| `mp5-reload.mp3` | Loadout: chambering a round | [MP5A3 Reload](https://freesound.org/people/oneshotofficial/sounds/616757/) | oneshotofficial | CC0 1.0 | Freesound HQ preview. Played from 0.45s to the end (magazine seated, charging handle pulled and slapped home). |
| `mp5-burst.mp3` | Loadout: one short burst, first opening per visit | [MP5 submachine gun down the street](https://freesound.org/people/Franki-01234/sounds/201671/) | Franki-01234 | CC0 1.0 | Freesound HQ preview. Three rounds: 0–0.2s joined to 1.69s–end, with 5ms fades at the join. |

The files live in `src/assets/audio/` and are built into a script chunk that
loads only when sound is switched on. The trims happen at playback
(`src/scripts/sound/clips.ts`); the files are the unedited previews.

## Synthesized

| Sound | Where it plays | How it is made |
|---|---|---|
| Hover tick | Nav, buttons, loadout items (mouse only) | Band-passed noise click, 12ms |
| Blip | Sound toggle | Two square-wave steps, low-passed |
| Typing | Decrypting text, redaction lines | Band-passed noise click, 8ms |
| Static | Channel flick between mission files | High- and low-passed noise, ragged envelope |
| Stamp | Dossier stamps, gold seal | Falling sine thump plus low-passed noise |
| Strike | CLASSIFIED struck out | Band-passed noise sweep |
| Squelch | Copying the email address | Band-passed noise cut off, then a sine pip |
| Power-on | The TV switching on after the boot gate | Falling sine thump, rising sine whine (below 10 kHz), static |
| Room hum | Ambience while sound is on | 50 Hz mains and harmonics, low-passed noise, a 100 Hz mains buzz (harmonics to ~1 kHz, so phone and laptop speakers play it) and a faint tube hiss, slow sway |
| Radio chatter | The walkie-talkie by the TV, while hovered or tapped | Band-passed carrier hiss and squelch pips, and two synthetic voices taking turns: a sawtooth buzz through two formant filters jumping between vowel shapes, through a 300 Hz–3 kHz overdriven "speaker". No words, no recordings |
| Rack and burst fallback | Loadout, only if the recordings fail to load | Noise clicks, sine thumps and pings |

Any further recording must be CC0 and listed here: file, source URL, author,
licence and edits.
