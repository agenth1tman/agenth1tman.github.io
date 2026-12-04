# Audio credits

Most sounds on this site are synthesized in the browser with the Web Audio API
(`src/scripts/sound/voices.ts`). The Loadout's MP5 sounds are recordings
released under Creative Commons 0, and the walkie-talkie plays real Space
Shuttle air-to-ground calls from NASA (public domain). No music is used.

## Recordings

| File | Used for | Source | Author | Licence | Edits |
|---|---|---|---|---|---|
| `mp5-reload.mp3` | Loadout: chambering a round | [MP5A3 Reload](https://freesound.org/people/oneshotofficial/sounds/616757/) | oneshotofficial | CC0 1.0 | Freesound HQ preview. Played from 0.45s to the end (magazine seated, charging handle pulled and slapped home). |

NASA radio calls, all from [NASA Historical Sounds](https://www.nasa.gov/historical-sounds/)
(Space Shuttle Discovery), NASA, public domain (NASA audio is not copyrighted;
see NASA's Media Usage Guidelines; no endorsement implied). Used by the
walkie-talkie on the TV cart. Edits for all six: decoded, high-passed at
280 Hz, resampled to 8 kHz mono 8-bit, leading and trailing silence trimmed,
peak-normalised (`radio-*.wav`).

| File | Original |
|---|---|
| `radio-houston-discovery.wav` | `639898main_Houston_Discovery.mp3` |
| `radio-houston-discovery-2.wav` | `639896main_Houston_Discovery_2.mp3` |
| `radio-how-do-you-read.wav` | `639900main_How_do_you_Read.mp3` |
| `radio-roger-roll.wav` | `640170main_Roger20Roll.mp3` |
| `radio-lookin-at-it.wav` | `640165main_Lookin20At20It.mp3` |
| `radio-vector-transfer.wav` | `640173main_Vector20Transfer.mp3` |

The files live in `src/assets/audio/` and are built into script chunks that
load only when needed: the MP5 clips once sound is switched on, the radio
calls the first time the walkie-talkie is switched on with sound on. The trims happen at playback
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
| Room hum | Ambience while sound is on | 50 Hz mains and harmonics, low-passed noise, a soft 100 Hz mains buzz kept under ~600 Hz (so phone and laptop speakers play it without ringing), slow sway |
| Radio | The walkie-talkie by the TV, while hovered or tapped | Band-passed carrier hiss, squelch tails and Quindar tones (2525 Hz in, 2475 Hz out, 250 ms) around the recorded NASA calls above, played through a 300 Hz–3 kHz lightly overdriven "speaker" |
| Rack fallback | Loadout, only if the recording fails to load | Noise clicks, sine thumps and pings |
| Drawer | Opening a drawer in the archive (/ops/) | A click, low-passed noise with a 38 Hz flutter (the rollers), a falling sine knock and a short steel ping |
| Shut | Closing a drawer in the archive | A short noise roll, then a sine thump, low-passed noise hit and ping |
| Rattle | Tugging a locked drawer | Two sine thumps with band-passed noise and pings, then three small high clicks |
| Paper | Lifting a file out of a drawer | Band-passed noise brush, 0.1s |

## Voice

| File | Used for | Made from | Licence |
|---|---|---|---|
| `src/assets/audio/deployed.wav` | The location readout's call: the handler says "Agent deployed in…" and a field voice answers "Lahore." | The handler: rendered with [Piper](https://github.com/OHF-Voice/piper1-gpl) using the `en_GB-northern_english_male` voice, trained on [OpenSLR 83](http://www.openslr.org/83/) (crowdsourced UK and Ireland English). The reply: Windows' built-in Microsoft David text-to-speech voice (Piper's voice cannot pronounce "Lahore") | The Piper part's dataset is CC BY-SA 4.0, so this clip is shared under CC BY-SA 4.0. Edits: the reply put through a narrow radio band with drive and squelch, joined after a 260 ms beat; then the whole clip through an earpiece band (210 Hz–5.6 kHz), light saturation, a small room and a faint line hiss. |

Any further recording must be CC0 and listed here: file, source URL, author,
licence and edits.
