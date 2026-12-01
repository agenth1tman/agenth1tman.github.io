# Audio credits

Every sound on this site is synthesized in the browser with the Web Audio API
(`src/scripts/sound/voices.ts`). No recorded samples or music are used, so
there is nothing to credit or license.

| Sound | Where it plays | How it is made |
|---|---|---|
| Hover tick | Nav, buttons, loadout items (mouse only) | Band-passed noise click, 12ms |
| Blip | Sound toggle | Two square-wave steps, low-passed |
| Typing | Decrypting text, redaction lines | Band-passed noise click, 8ms |
| Static | Channel flick between mission files | High- and low-passed noise, ragged envelope |
| Stamp | Dossier stamps, gold seal | Falling sine thump plus low-passed noise |
| Strike | CLASSIFIED struck out | Band-passed noise sweep |
| Squelch | Copying the email address | Band-passed noise cut off, then a sine pip |
| Power-on | Boot gate opening | Falling sine thump, rising sine whine (below 10 kHz), static |
| Charging handle | Loadout opening | Noise clicks and slide, sine thump, inharmonic sine pings |
| Short burst | Loadout, first opening per visit only | Three low-passed noise hits with sine thumps |
| Room hum | Ambience while sound is on | 50 Hz mains and harmonics, low-passed noise, slow sway |

If a CC0 recording is added later, list it here: file, source URL, author,
licence (CC0 only) and any edits.
