// The recordings, inlined as data URLs so they ship inside a script chunk
// instead of as .mp3 requests (download managers grab those). This module is
// imported only once sound is switched on.
import rack from '../../assets/audio/mp5-reload.mp3?inline';
import burst from '../../assets/audio/mp5-burst.mp3?inline';

export const data: Record<string, string> = { rack, burst };
