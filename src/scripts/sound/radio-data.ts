// Real Space Shuttle air-to-ground calls (NASA, public domain; see
// public/audio/CREDITS.md), cut to radio bandwidth: 8 kHz, mono, 8-bit.
// Inlined like clip-data.ts, and imported only when the walkie-talkie is
// first switched on with sound on.
import houston from '../../assets/audio/radio-houston-discovery.wav?inline';
import houston2 from '../../assets/audio/radio-houston-discovery-2.wav?inline';
import read from '../../assets/audio/radio-how-do-you-read.wav?inline';
import roll from '../../assets/audio/radio-roger-roll.wav?inline';
import lookin from '../../assets/audio/radio-lookin-at-it.wav?inline';
import vector from '../../assets/audio/radio-vector-transfer.wav?inline';

export const calls = [houston, read, roll, houston2, lookin, vector];
