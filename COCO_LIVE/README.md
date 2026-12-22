# Coco live

Coco, animated from his own artwork. Nothing is redrawn: every pixel comes from the supplied sheet, cut into layers and moved by a small player.

| File | What it is |
|---|---|
| `coco.js` (42 KB) + `coco.webp` (156 KB) | All your app needs. No dependencies. |
| `coco.d.ts` | TypeScript types |
| `index.html` | Try-out page. Serve the folder, e.g. `python3 -m http.server`, and open it. |
| `test.mjs` | `node test.mjs -v` checks timings, loops, controls and calm mode (needs Playwright) |
| `coco.src.js`, `coco.json`, `build.py` | Edit `coco.src.js`, then run `python3 build.py` |
| `tools/` | The scripts that cut the sheet into layers |

## Use it

```html
<div id="coco"></div>
<script src="coco.js"></script>
<script>
  Coco.create(document.getElementById('coco'), { size: 160 }).then(coco => {
    coco.trigger('hello');
  });
</script>
```

`size` is Coco's height in pixels. The transparent canvas is larger (about 1.5 times), to leave room for wings and jumps.

### Moods: `coco.mood = 'listening'`

`idle` `listening` `thinking` `happy` `oops` `sleepy`, plus `reading` and `flying`. They loop until you change them.

### Actions: `await coco.trigger('correct')`

| Trigger | Animation |
|---|---|
| `correct` `combo` `wrong` | right answer, three in a row, wrong answer |
| `hello` `stamp` `finish` `tapped` | hello, new stamp, lesson finished, tapped |
| `point` | `{ side: 'left' }` or `'right'`; holds until `coco.release()`, or pass `seconds` |
| `fly` | take-off, flight, landing; `{ seconds: 4 }`, or `{ hold: true }` until `trigger('land')` |
| `tilt` `look` `ruffle` `scratch` | the idle extras; they also play by themselves every 6 to 12 s |

The promise gives `'done'`, or `'stopped'` if another action took over. Tapping Coco plays `tapped`; when he is `sleepy` it wakes him and sets the mood to `idle`. In `sleepy` or any other mood, actions return to that mood; in `idle` they end in the idle pose.

### Voice

```js
coco.talking = true;      // works on top of every mood
coco.mouthOpen = 60;      // 0 to 100, set it as often as you like; null = his own rhythm

// or let him follow a sound by himself:
const ctx = new AudioContext(), voice = ctx.createMediaElementSource(audioElement);
voice.connect(ctx.destination);
const stop = coco.follow(voice);
```

### Eyes, props, calm

```js
coco.lookX = -40; coco.lookY = 80;        // -100 to 100; up is positive
coco.wear('backpack'); coco.wear('sunglasses', false);
coco.calm = true;                          // only blinking and talking
```

Calm turns on by itself when the device asks for reduced motion. In calm mode triggers finish at once without moving, so your app logic still runs.

## Good to know

- Coco is about 185 px tall on the sheet. He was enlarged with an image upscaler (ESRGAN), which sharpens edges but keeps the drawing. He is meant for up to about 200 px on a phone. For bigger, supply larger art.
- Areas hidden in the drawing (belly behind the wing, skin behind the eye, tail root, the page under his foot) are filled with the neighbouring colours.
- He is drawn in three-quarter view with one visible eye, so there is one eye layer, not two. The spin mirrors him, because the sheet has no back view.
- `COCO_ANIMATION_SYSTEM/` in this repository is the earlier, redrawn Coco. It is not used here.

### Rebuilding the layers

The original sheet is not in the repository. Save it as `src.png` in a work folder with the scripts from `tools/`, make `bleed.png`/`alpha3.png` with `prep.py`, enlarge both with `sr.py` (needs `@upscalerjs/esrgan-thick` from npm under `up/`), join them with `comb.py`, save the bottom-right figure (sheet area 1356,792 to 1484,994) as `calm4.png`, then run `pack.py`. The sparkle images (`fx*.png`) are plain crops of the sheet.
