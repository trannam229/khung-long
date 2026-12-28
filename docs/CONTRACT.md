# Cưỡi Khủng Long: module contract

First-person browser game (the camera leaves the saddle only while a skill runs, see Mounts and skills). The player rides a saddled Pteranodon and controls it with their body through the webcam (keyboard as fallback).
Visual reference (an Instagram reel): POV from the saddle. Bottom of frame: brown leather saddle with straps and two handles, gripped by the rider's gloved hands; ahead: the mount's scaly neck, head and long crest; left/right: pinkish membrane wings that beat. World: photoreal cinematic daylight, saturated blue sky, wet jungle river, tree ferns, red canyon road, turquoise karst lagoon, limestone cliffs with nest caves, misty valley with herds, savanna with charging Triceratops, banyan forest. When a new species comes near, its name fades in large in the sky area with the Latin name in italics below.

Target: "sống động và realistic". Not low-poly, not cartoon, not plastic.

## Hard rules
- Vite + three 0.188 (WebGLRenderer, WebGL2) + vanilla ES modules. No new npm packages. No React. No TypeScript.
- `three@0.188` removed `PCFSoftShadowMap`; check APIs in `node_modules/three` instead of memory.
- Own only the files listed for your module. Need something from another module: use its interface below; if it is not there yet, stub it in your own `dev/<module>.html` page.
- UI text is English and Vietnamese (full diacritics), side by side: `tr('Jump', 'Nhảy')` from `src/lang.js`. Code comments in English, short.
- Units metres, Y up. The player travels toward **-Z**. All GLB models face **+Z** (glTF forward), origin at ground between the feet, real-world scale.
- Do not download anything. All assets are already in `public/` and `assets-src/`.
- Dev server already runs at http://localhost:5180 (Vite, whole repo is served, so `/dev/x.html` works). Never start another one, never stop it.
- Verify visually: `node tools/shot.mjs /dev/x.html .shots/<module>/name --size 1600x900 --eval "js" ...`, then Read the jpg. The page must set `window.__ready = true` when loaded.
- The machine is an M4 with 16 GB shared by several agents. Run at most one Blender and one shot.mjs at a time each. Blender: `/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P script.py -- args`. Keep every measuring/checking script to about a minute; build one species or asset per command instead of all in one. Kill only processes you started.

## Budgets (M4, 1600x900, MediaPipe running at the same time)
60 fps. Per frame: at most 250 draw calls, 2.0 M triangles including shadow pass, 700 MB GPU textures. JS at most 6 ms. No allocation in per-frame code paths. No shader compile hitch during play (use `renderer.compileAsync` while the transition covers the screen).

## Leg geometry (world module, used by everybody)
A route is a chain of *legs*, one biome each (`src/biomes.js`). Inside a leg `s = -z` in [0, length]; the centre line is `x = leg.cx(s)` with |dcx/ds| <= 0.45. Lateral offset `u = x - leg.cx(s)`.

## Modules

### world: `src/world/**`, `dev/world.html`
```js
export async function createWorld({ renderer, scene, camera, quality })  // quality: 'low'|'medium'|'high'
world.loadLeg(biomeId, seed, onProgress, last) -> Promise<Leg>  // last: no fork at its end;  // built in time slices of <= 8 ms, not visible, shaders compiled
world.activate(leg)             // show it, swap sky, sun, fog, IBL
world.disposeLeg(leg)
world.update(dt, camera)        // wind, water, clouds, sun shadow follow, chunk/LOD visibility
world.render(dt)                // full post-processing chain to screen
world.setFx({ speed, fade, fadeColor, hurt })   // 0..1 values: radial blur + slight FOV-independent streak, fade to colour, red vignette
world.resize(w, h, dpr)
Leg = { id, biome, seed, length, cx(s), groundY(x, z), waterY /* number|null */, corridor(s) -> { half, minY, maxY } /* absolute Y */, group }
```
`corridor(s)` guarantees that the volume |u| < half, minY < y < maxY has no terrain, tree or rock in it: obstacles are added by the game module only. In run sections the ground inside |u| < half is walkable and smooth. A run -> fly boundary has a cliff or ramp drop. The last 120 m of each leg flow into a thick mist/cloud bank (or cave mouth) that hides the swap; the 120 m before it widen so that a fork left/right is readable.
Look: HDRI sky + IBL, directional sun with cascaded or tightly fitted soft shadows, height fog + aerial perspective tinted by the sky, light shafts, GTAO at half resolution if affordable, bloom, ACES, mild grading + vignette, animated reflective/refractive water with foam, wet banks, caustics in shallow water, triplanar cliffs, splat-mapped ground.

### flora: `tools/blender/flora/**`, `public/models/flora/**`, `src/flora/**`, `dev/flora.html`
Optimises the Poly Haven scans in `assets-src/polyhaven/` with Blender (decimate, LODs, atlas) and models what is missing (tree fern, cycad, palm, conifer/araucaria, banyan with aerial roots, umbrella acacia, broadleaf jungle tree with buttress roots, hanging vines) with alpha-tested leaf cards rendered from real geometry.
```js
export async function loadFlora(renderer, onProgress) -> flora
flora.kinds                      // { id: { radius, height, class: 'tree'|'under'|'grass'|'rock'|'wood' } }
flora.scatter(group, kindId, Float32Array /* n * [x,y,z,rotY,scale] */) -> handle   // instanced, chunked every ~80 m, LOD0/LOD1/impostor by distance
flora.update(dt, camera, wind)   // wind sway in vertex shader, LOD switching, no allocation
flora.disposeGroup(group)
flora.obstacleMesh(kindId) -> THREE.Object3D   // single shared-geometry mesh for obstacles
```
Kind ids that must exist: `tree_jungle_a`, `tree_jungle_b`, `banyan`, `palm`, `tree_fern`, `cycad`, `conifer`, `acacia`, `fern`, `broadleaf` (calathea/anthurium/pachira), `shrub`, `shrub_dry`, `grass`, `grass_dry`, `rock_a`..`rock_d` (mossy), `boulder`, `boulder_dry`, `log_a`, `log_b`, `stump`, `root`, `vine`. Foliage needs translucency (back-lit leaves) and correct mip alpha.

### dino: `tools/blender/dino/**`, `public/models/dino/**`, `src/dino/**`, `dev/dino.html`
GLBs `public/models/dino/<species>.glb` (15-30 k tris, 2048 textures: base colour, normal, ORM; WebP or JPEG) and `<species>.lod1.glb` (3-6 k tris, 512 textures, same skeleton and clips). In-place clips: `idle`, `walk`, `run`, `call` (roar/bellow, 2-3 s); pteranodon: `idle`, `fly`, `glide`, `call`; elasmosaurus: `swim`, `call`. Extras on the scene root or a `meta.json`: `walkSpeed`, `runSpeed` in m/s that match foot contact.
`public/models/dino/mount.glb`: the saddled Pteranodon seen from the saddle, with saddle, straps, handles and rider gloves + forearms. Clips `run`, `fly`, `glide`, `jump`, `duck`, `idle`. Empty `POV` = rider's eye. Bones `neck1..`, `head`, `wing_l1..`, `wing_r1..` stay available for procedural additive motion.
```js
export async function loadDinos(renderer, ids, onProgress, { light, tack }) -> dinos   // light: LOD1 files only; tack: false = no saddle, to look at only
dinos.spawn(id) -> d             // pooled SkeletonUtils clone
d.object; d.play(clip, { fade = 0.3, rate = 1 }); d.update(dt, camera) /* LOD + throttled mixer at distance */; d.release(); d.meta
dinos.mount(id = 'mount') -> { object, pov, play(clip, opts), strike(kind, secs), update(dt, { bank, pitch, flap, lean }) }
```
Skin material: baked maps + tiling micro-scale detail normal, soft rim, slight subsurface through wing membranes.

### pose: `src/pose/**`, `test/pose.test.js`, `dev/pose.html`
```js
export async function createPose({ video, onStatus }) -> pose
pose.start() / pose.stop() ; pose.setSeated(bool) ; pose.calibrate() -> Promise
pose.input  // mutated in place at camera rate, read every frame:
{ present, confidence, steer /* -1 left .. 1 right, from the player's view */, lift /* -1 dive .. 1 climb */, jump /* counter, +1 per jump */, duck /* bool */, flap /* counter, +1 per wing beat */, flapPower /* 0..1 decaying */, glide /* bool, arms spread and still */, point /* -1|0|1: arm held out to one side, for menus and forks */, handsUp /* bool, held 0.8 s: start/confirm */ }
pose.landmarks   // last smoothed 33 landmarks or null, for the HUD skeleton
```
MediaPipe PoseLandmarker in a Worker (wasm files copied to `public/pose/wasm/`, model `public/pose/pose_landmarker_lite.task`), video frames never leave the device. The recogniser is a pure module (`src/pose/gestures.js`) tested in node with synthetic landmark sequences. Must work standing (full body or knees up) and seated (upper body only), for adults and children, with one-euro smoothing and < 120 ms added latency. `src/pose/keyboard.js` produces the same input object: arrows/WASD steer + lift, Space jump/flap, Shift or S duck, G glide, Enter confirm. The largest person in frame plays.

### game: `src/main.js`, `src/game/**`, `index.html` (canvas + mounting points), `test/game.test.js`, `dev/game.html`
State machine `boot -> menu -> calibrate -> ride -> fork -> transition -> ... -> results`, player physics (run, jump, duck, take-off, flap, glide, dive, updrafts), chase of the mount rig and camera, obstacles, collisions, coins, food, wind rings, dinosaur spawning/AI, species discovery, scoring, save in localStorage, adaptive resolution. Pure physics/collision/route logic in modules without three imports where possible, tested in node.
Modes (`rules.MODES`): `explore` = Phiêu lưu (three hearts counted in halves, dangers, stars, unlocks regions on arrival) and `endless` = Bất tận (no damage, coins for everything, open regions only). Food, prey, rammed walls and wind rings go through `rules.feed` / `addRing`: half a heart, or coins when nothing is missing. Coins buy mounts and coats (`rules.buy`, `rules.wear`; prices in `src/mounts.js`, `src/skins.js`).
Between rides the state is `menu`: `src/game/garden.js` shows the mounts around the lake of the `garden` leg (`src/world/garden.js`): light packs for all, full detail for the last three that were looked at; the page tells it what to look at with `ui:look`.
Debug hooks for automated checks: URL params `?autostart=1&biome=<id>&s=<metres>&mode=run|fly&bot=1&quality=high&nocam=1&mute=1` and `window.__game = { state, player, leg, stats(), warp(s), setInput(partial) }`; `window.__ready = true` when the first leg is on screen.

### ui: `src/ui/**` , `dev/ui.html`
```js
export function createUI(root) -> ui
ui.show(screen, data)   // 'loading' {progress,label} | 'menu' {save} | 'setup' | 'garden' | 'calibrate' {step} | 'ride' | 'pause' | 'results' {...} | 'map' {save} | 'album' {save}
ui.hud(state)           // per frame, cheap: { score, coins, lives, mode, s, length, speed, altitude, biomeName, combo }
ui.species(id)          // cinematic name card as in the reel
ui.prompt(kind)         // 'jump'|'duck'|'flap'|'glide'|'left'|'right'|null : pictogram + one word
ui.fork(left, right, lean)  // two biome cards, lean -1..1 fills the chosen side
ui.camera(video, input, landmarks) // small mirrored preview with skeleton
ui.toast(text)
```
UI actions are emitted on the bus as `ui:start {mode: 'explore'|'endless', control:'camera'|'keyboard', seated, start: biomeId, mount}`, `ui:look {mount, skin, where: 'menu'|'garden'|'all'}`, `ui:buy {mount, skin}`, `ui:wear {mount, skin}`, `ui:pause`, `ui:resume`, `ui:quit`, `ui:again`, `ui:volume {v}`, `ui:recalibrate`. Readable from 2-3 m away, usable by keyboard, `prefers-reduced-motion` honoured, WCAG AA contrast.

### audio: `src/audio/**`, `public/audio/**`, `dev/audio.html`
Made with the `earshot` skill. `createAudio() -> audio`; `audio.unlock()`, `audio.setBiome(id)`, `audio.update(dt, { speed, airborne, altitude, wingPhase, nearWater })`, `audio.play(name, { pan, gain, rate })`, `audio.setVolume(v)`. Names: `flap`, `footstep`, `jump`, `land`, `hit`, `amber`, `ring`, `discover`, `roar_big`, `roar_small`, `bellow`, `screech`, `splash`, `rockfall`, `ui_move`, `ui_ok`, `fork`, `win`.

### statistics: `src/telemetry.js`, `api/**`, `server/**`, `admin/**`, `src/admin/**`, `tools/stats-dev.js`, `test/stats.test.js`
`src/telemetry.js` listens to `ui:start`, `ui:screen`, `pose:off`, `game:leg`, `game:results` and reads `window.__game` (`run`, `save.biomes|mounts|skins|runs`, `stage.mount`, `stats().fps`): keep these names, or change them there too. `run` must be a new object for every ride and be set before the first `game:leg`. `server/stats.js` defines every number; a new game mode has to be added to `clean()`.

## Events (`src/bus.js`)
`game:hit {kind}`, `game:coin {n}`, `game:fed {kind, got}`, `game:ring`, `game:jump`, `game:land`, `game:flap`, `game:species {id, first}`, `game:leg {id}`, `game:fork {left,right}`, `game:results {...}`, `ui:*` above.

## Route graph
A ride has 4 legs (`LEGS`): the region picked in the menu, then three forks, then the nest. Each fork offers two random regions the ride has not been to (`rules.forkChoices`). Mode `endless` has no nest: forks go on for ever, never back to one of the last four regions. Leaning at the fork chooses. Map and album fill in as the player explores.

## Mounts and skills
`src/mounts.js` is the one table: which region gives which mount, where it can go (`land`, `air`, `sea`), its model (`mount`, `mount_*`, or `ride_<species>` = species + `<species>_gear.glb`), its skill. A region is unlocked once visited; `mountsFor(region)`, `owned(save, id)` and `mountIn(region, want, save)` decide what may be ridden. Bringing both hands together (key `E`) starts the skill; `src/game/skill.js` runs it.

Every mount strikes in its own way: its `move` names one entry of `MOVES` in `src/dino/strikes.js` (`secs`, `hit` = the moment of contact as a share of `secs`, `strike(u, P, side)` = the pose at 0..1, `hold` = the stance between blows). No two mounts share a move. Each blow begins early enough that `hit` falls on the moment the obstacle breaks; a wall in the way is met with the same blow. `mount.strike(kind, { at, side })` plays one, `mount.stance(kind | null)` keeps the stance.

A tail club or a ram cannot be seen from the saddle, so `rig.film(secs, side)` takes the camera outside for the length of a skill, on the side with fewer animals, and `src/dino/rider.js` gives the rider a body for that time. With `prefers-reduced-motion` the camera stays in the saddle. No signs are shown while it films.

## Stages (added after the first integrated run)
Finding: in the real game dinosaurs were mostly invisible: hidden behind trees or 60+ m away, while the name card still appeared. Dinosaurs are the point of the game. Rule: at any moment of a leg outside the mist, at least one dinosaur is clearly readable on screen, and every ~8 s one fills at least a quarter of the screen height.
- `leg.stages = [{ s, side /* -1|1 */, u, y, r, size: 'S'|'M'|'L' }]`, sorted by s, supplied by **world** for each leg, deterministic by seed, about one per 70-90 m, alternating sides, the first at s = 60-90. A stage is a gentle clearing (bank, sand bar, meadow, ledge) whose near edge touches the corridor: 'S' r = 5, 'M' r = 8, 'L' r = 14. In biomes without ground near flight height (karst_lagoon, cliff_caves, cloud_valley) a stage is a rock ledge/perch or island beach close to the corridor height, or open water.
- World guarantees: ground slope < 12 degrees inside r, y above water minus 1.2 m, no tree, rock or plant taller than 0.6 m inside r nor in the sight wedge between the path at s-110..s and the stage; dense backdrop vegetation behind it so that the animal is silhouetted against something lighter or darker than itself.
- **game** places `near` animals and set pieces on stages (animal size matched to stage size), facing or crossing toward the path, and runs herds 2-7 m from the player. The species card appears only when the animal is unobstructed and at least 12 % of the screen height (projected bounding box), so the player always sees what is named.
