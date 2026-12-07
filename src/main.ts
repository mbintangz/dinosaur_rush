// Pilih mode: ?mode=free = mode bebas 360 (S12, masih uji coba), selain itu mode lane (default).
const free = new URLSearchParams(location.search).get('mode') === 'free';
void (free ? import('./freeMain') : import('./laneMain'));
