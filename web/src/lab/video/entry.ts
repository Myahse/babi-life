import { loadLang } from '../../lib/i18n'

// The videos' lab (video.html, dev only: never in the players' build): the game's scenes staged shot by shot for
// the promo films (web/scripts/video). The catalogue first, as main.tsx does.
void loadLang().then(() => import('./videoLab'))
