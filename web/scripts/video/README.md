# Les vidéos des nouveautés

Short promo films (TikTok, Reels, Shorts, plus a YouTube cut) made **from the game itself**, frame by frame,
with a French voice-over, captions, a self-made sound bed, a title card and an end card « Babi Life — lifeinbabi.com ».

The machine draws 3D in software (a few images a second), so nothing is screen-recorded in real time: each
shot's page runs on a **virtual clock** (`clock.mjs`: `performance.now`, `Date`, `requestAnimationFrame`, timers
and CSS animations replaced in the page by Playwright, before the game's own scripts) that moves on exactly
1/30 s per image; each image is screenshotted and piped into ffmpeg. Nothing of this is in the players' build:
the clock exists only in the page Playwright opens, and the lab page `web/video.html` is dev only (Vite builds
`index.html` alone).

## Make a film

```sh
cd web && npm ci                     # once
node scripts/video/make.mjs scripts/video/films/espace.json --out /tmp/claude-0/land/videos
```

Options: `--formats vertical,landscape` (default: the film's `formats`), `--only id1,id2` (film those shots
again), `--all` (film every shot again), `--jobs 2` (shots filmed side by side), `--no-voice`, `--base
http://127.0.0.1:5711` (a Vite dev server already running; otherwise one is started). The voice needs
`ELEVEN_LAB_KEY` in the environment (sent only as the `xi-api-key` header to api.elevenlabs.io, never written
anywhere). `node scripts/video/make.mjs --voices` lists the account's French voices.

Out: `<out>/<name>-1080x1920.mp4` (30 fps, H.264 + AAC), `<out>/<name>-1920x1080.mp4`, `<out>/<name>-planche.png`
(one image per shot). Work files in `<out>/.work/<name>/` (`plan.json`: each shot's start, length, line), the
voice clips cached in `<out>/.cache/voix/`. A shot unchanged since the last run is not filmed again. What a
shot's images depend on is what is drawn (its page, its caption, its length to the millisecond, the filming code),
not the voice: a new voice whose lines still fit their shots (each shot's `duration` set to its length so far,
from `plan.json`) only makes the sound again. `--adopt` marks the segments already in `.work` as filmed from the
script as it is (when they have its number of images), films nothing and makes nothing. About
4 images a second: a 50 s film is ~6 minutes per format with two jobs.

Look before filming (stills at chosen seconds of a shot, same clock):

```sh
node scripts/video/peek.mjs "/video.html?scene=launch&t=100,200" --dur 4 --at 0,2,4 --out /tmp/peek --base http://127.0.0.1:5711
```

## The script (`films/<film>.json`)

```jsonc
{
  "name": "babi-life-espace",           // the files' name
  "badge": "NOUVEAU · L'ESPACE",        // the chip top left (the game's mark in it)
  "fps": 30,
  "formats": ["vertical", "landscape"],
  "voice": { "id": "KSyQzmsYhFbuOhqj1Xxv", "model": "eleven_multilingual_v2", "settings": { "speed": 1.1 } },
  "tail": 0.25,                          // seconds kept after each line
  "music": { "bpm": 96, "pulse": 0.4, "bedGain": 0.55, "chords": [[57, 64, 69, 72], [53, 60, 65, 69]] },
  "game": null,                          // or a local API to film the real game (below)
  "shots": [
    {
      "id": "aube",
      "url": "/video.html?scene=pad&t=-90,-12&cam=150,40,150,0,30,0;90,22,120,0,36,0",
      "voice": "À *Sassandra*, le jour se lève.",   // said; *word* = in orange in the caption
      "caption": "…",                    // default: the voice line; false: none
      "duration": 3,                     // minimum seconds (the line's length + tail wins if longer)
      "speed": 1,                        // page seconds per film second (5: the docking five times faster)
      "warmup": 0.5,                     // seconds stepped before the first image (cameras settle)
      "wait": 6000,                      // real ms to load before the clock stops
      "epoch": "2026-12-03T02:00:40Z",   // the page's date (sun, night side, ground track)
      "push": [1, 1.12],                 // zoom in (or out) over the shot
      "badge": false,                    // no chip on this shot (the game's own card is there)
      "fadeIn": 0.3, "fadeOut": 0.5,
      "sfx": [{ "at": 0.2, "kind": "rumble", "d": 7 }, { "share": 0.4, "kind": "splash" }],  // rumble | splash | whoosh
      "before": [{ "click": "Pas maintenant" }],              // actions after loading (click | tap | eval | wait)
      "actions": [{ "at": 1.5, "click": "css=button.btn" }],  // actions during the shot, at film seconds
      "setup": [{ "post": "/sims/{sim}/tester", "body": { "action": "espace-pad" } }],  // API calls first (game films)
      "landscape": { "url": "…" }        // overrides for the 1920×1080 cut
    }
  ]
}
```

`url` is any page of the dev server: the videos' lab `video.html?scene=…` (below), another lab (`city.html?view=…`,
`gestes.html?g=…`), or the game itself (`/jeu`).

### The videos' lab (`web/video.html`, `web/src/lab/video/`)

The game's own components staged on the shot's clock (`shot.ts`): `t=a,b` is the scene's time from `a` to `b`
over the shot (`ease=linear|in|out|inout`), `cam=x,y,z,lx,ly,lz;…` camera keyframes (position, look-at) for the
scenes whose camera is the lab's. Scenes so far:

- `scene=card&kind=title&title=…&chip=…&sub=…` and `kind=end&line=…&url=lifeinbabi.com`: the cards.
- Space (`espace.tsx`): `pad` (the Calao at Sassandra at dawn, `&night=1`, `&hud=1` the game's flight card;
  t from the ignition), `launch` (the game's LaunchView, t from the ignition: boosters 120, tower 150,
  stage 190, orbit 440), `retour` (the way back: drogues 200, mains 260, sea 468), `descent&to=lune|mars`,
  `dock` (the « amarrage » game flown by an autopilot, `&z=`), `space&city=…&commune=…&kind=…&doing=…&storm=1`
  (the station, the cupola, the Moon base and the Margouillat, Mars and its storm).
- The world (`monde.tsx`, films `monde.json` « Le tour du monde » and `gens.json` « Les gens du monde »): `lm&ids=a,b,c`
  (landmarks one after the other, each framed by its own size and turned round, its city on a chip), `plateau` (the
  Pyramide, the Tour F and the cathedral; `&night=1`), `decollage&t=36,47` (Air Lagune taking off at Félix-Houphouët-Boigny,
  a chase camera), `aeroports&ids=new-york,sao-paulo,madrid` (GenericAirport, signs in the language there), `hall&city=`
  (AirportInside), `carte` (the OfflineMap and the lines out of Abidjan), `train&kind=velora|lumio`, `teints`,
  `coiffures(&only=hijab,turban)`, `visages`, `foule&cities=tokyo,paris,…` (each country's people), `creer` (the game's
  creator, its world and updates stood in for). The people's scenes answer the updates' question themselves: all open.

- Farm (`ferme.tsx`, film `ferme.json`): `ferme-champ` (a village plot, FermeLandmark: `&id=`, the Sim's field `&stage=&crop=&g=a,b`
  growing over the shot, `&act=` the work row by row `&rows=a,b`, the Sim in the act's pose with its tool, `&at=` or `&path=`,
  `&lead=boeufs:4` the herd led, `&sky=aube|jour|pluie`), `ferme-appli` (the « Ferme » app on `fermeVue.json`, dumped from the
  server's `fermeView`; `&scroll=a,b&to=Le grenier`, a sale tapped answered there), `ferme-semis` (the sowing game, autopilot).

A new film's scenes: a new file next to `espace.tsx`, its scenes added in `videoLab.tsx`.

### Filming the real game (`"game"`)

With a local API (`NEXT_AGENT.md`: Postgres, `DEV_LOGIN=1 GAME_OPEN=1 ADMIN_KEY=cle-test`), give
`"game": { "api": "http://127.0.0.1:8099/api/v1", "features": ["espace", "espace-station"] }`: the updates are
opened, a test player and Sim are made and logged in the pages (tutorials done, updates already seen), each
shot's `setup` calls are made first (`{sim}` is the Sim's id: tester shortcuts `/sims/{sim}/tester`), and the
started dev server points at that API. Shots then use `"url": "/jeu"` with a longer `wait` (~30 s for the street).

## Sound

`audio.mjs` makes the bed from nothing (a chord progression of soft sines, a bass, a light pulse, a twinkle, a
breath of noise; no sample, no one else's music), adds the effects, lays each voice clip at its shot's start
(+0.15 s), ducks the bed under the voice and brings it all to -14 LUFS.
