# Stillwater

An original, playable browser-first lake-diving prototype. Inspired by the
exploration loop of Scuba Diving at Quill Lake and the procedural techniques of
[Abyssal Garden](https://github.com/Noniv/abyssal-garden).

See the [feature roadmap](docs/FEATURES.md) for endings, rebirths and the multiplayer boundary.

![Stillwater Field Station: timber cabin, dock, researcher, diving suits and oxygen tank rigs](docs/screenshots/field-station.jpg)

## Screenshots

Actual WebGL 1 captures at High detail, with the HUD hidden. Daylight views use
11:30 lighting and 10% suspended silt; sealed caves retain their darkness and
the diver's lamp supplies local illumination. No image retouching.

<details open>
<summary><strong>Surface landmarks, shallows and wrecks</strong></summary>

**Azure Eye**: the Gozo-inspired limestone pool and its submerged swim-through.

<p>
  <img src="docs/screenshots/azure-eye.jpg" width="49%" alt="Azure Eye limestone rim, entry steps and pool viewed from above">
  <img src="docs/screenshots/azure-eye-arch.jpg" width="49%" alt="Underwater passage through the limestone arch beneath Azure Eye">
</p>

**Sunwash Shallows** and **the Kelp Wilds**.

<p>
  <img src="docs/screenshots/sunwash-shallows.jpg" width="49%" alt="Sunlit shallow lakebed with plants and recoverable artifacts">
  <img src="docs/screenshots/kelp-wilds.jpg" width="49%" alt="Dense procedural kelp growing from the deeper lakebed">
</p>

**The wooden wreck** and **the Wayfarer** survey aircraft.

<p>
  <img src="docs/screenshots/wooden-wreck.jpg" width="49%" alt="Breached wooden shipwreck with exposed ribs and planking">
  <img src="docs/screenshots/wayfarer.jpg" width="49%" alt="Sunken twin-engine survey aircraft with wings, cockpit and exposed fuselage">
</p>

**Night at the field station** (00:30).

<img src="docs/screenshots/night-at-camp.jpg" width="100%" alt="Field station and equipment dock after midnight, illuminated by camp lights">

</details>

<details>
<summary><strong>Ancient sites and hazardous basins</strong></summary>

**The First Circle** and **the Marble Sanctuary**.

<p>
  <img src="docs/screenshots/first-circle.jpg" width="49%" alt="Prehistoric standing stones with paired uprights and level lintels">
  <img src="docs/screenshots/marble-sanctuary.jpg" width="49%" alt="Flooded Greek sanctuary with fluted columns, relics and a reliquary">
</p>

**Ember Rift** and **Frostmere Basin**.

<p>
  <img src="docs/screenshots/ember-rift.jpg" width="49%" alt="Deep hot-vent chimneys releasing plumes into the murky water">
  <img src="docs/screenshots/frostmere-basin.jpg" width="49%" alt="Blue ice crystals surrounding a frozen survey cache and artifacts">
</p>

**The Silent Works** and **the Sunken Archive**.

<p>
  <img src="docs/screenshots/silent-works.jpg" width="49%" alt="Contaminated industrial platform, storage tanks and survey equipment">
  <img src="docs/screenshots/sunken-archive.jpg" width="49%" alt="Submerged archive ruins illuminated by the diver's lamp">
</p>

</details>

<details>
<summary><strong>Skylit caves, sealed chambers and mazes</strong></summary>

**The Cathedral** and **Lightless Hollow**.

<p>
  <img src="docs/screenshots/cathedral.jpg" width="49%" alt="Sunlight enters the Cathedral through an actual opening above its stalactites">
  <img src="docs/screenshots/lightless-hollow.jpg" width="49%" alt="Lamp-lit floor and bioluminescent life inside the sealed Lightless Hollow">
</p>

**The Drowned Labyrinth** and **the Spiral Vault**.

<p>
  <img src="docs/screenshots/drowned-labyrinth.jpg" width="49%" alt="Narrow navigable passage between tall stone walls in the Drowned Labyrinth">
  <img src="docs/screenshots/spiral-vault.jpg" width="49%" alt="Lamp-lit branching stone corridors in the deep Spiral Vault">
</p>

**The Underlake**: deep cave floor, bioluminescent growth and expedition finds.

<img src="docs/screenshots/underlake.jpg" width="100%" alt="Large dark Underlake chamber with glowing growth, stalagmites and lamp-lit archaeological finds">

</details>

Regenerate all 19 views with `npm run screenshots` after installing dependencies.
The capture script starts and closes its own temporary server and browser.

## Run

Requires Node.js 20.19+ or 22.12+ and a browser with WebGL 1 or 2.
WebGL 2 is optional. The renderer automatically falls back to WebGL 1;
`?webgl=1` explicitly selects it. WebGL 1 uses an RGBA-packed depth pass and
standard color targets rather than requiring depth-texture or HDR extensions.

```powershell
npm install
npm run dev
```

Open the localhost URL printed by Vite. Production: `npm run build`, then
`npm run preview`. `dist` is a static website; deploy it at the web server root.
Do not open `index.html` directly from disk. Models ship locally; optional Google
Fonts are the only external runtime request. No API keys are needed.

## Play

Click **Begin expedition**, walk off the dock, and follow the buoy line.
Recover named watches, compasses, amphorae, helmets, crowns, pendants, tablets,
shells, fossils and instruments. Get within 4.5 meters and press **E**.
Artifacts are grounded objects with distinct procedural models, not floating diamonds.
Spend credits in **Equipment** to open deeper regions:

1. Current fins (3 credits): Kelp Wilds.
2. Reef survey suit (4): raises the starter suit's 18 m limit to 35 m.
3. Rebreather (5): sunlit Cathedral cave and twice the air.
4. Reinforced deep suit (8): 85 m, including the remote sanctuary floor.
5. Cave lamp (7): Lightless Hollow, an enclosed cave with glowing life.
6. Abyssal exosuit (9): 145 m, including the deepest northern chambers. Recover an archive relic to complete the
   original archive expedition; keep exploring the expanded valley.

The best owned suit is equipped automatically. Actual descent is limited by its
rating; ascending and moving laterally remain possible. Hazard protection is
separate. Existing pressure-suit saves retain their deepest access.

Oxygen tanks are a separate progression: the starter 8 L bottle upgrades to a
**12 L reef tank (4 credits), twin 12 L / 24 L rig (9), and twin 18 L / 36 L
expedition rig (16)**. The largest owned rig equips automatically and persists.
The HUD shows capacity and estimated reserve at the current depth, without
boosting. Pressure and boosting consume gas faster; the rebreather independently
halves usage. Upgrading underwater preserves remaining gas, not its percentage.
Before the first rebirth, surfacing refills freely. After rebirth, return to the
station, or explicitly enable paid open-surface auto-refill in Research.
Distinct cylinder rigs are displayed beside the field station.

The optional **magnetic fragment sensor (6 credits, requires fins)** equips
automatically. Underwater it points toward the nearest uncollected mechanism
piece within 65 m, with distance, signal strength and an above/below cue.
It ignores recovered pieces and retargets as you collect. Signals penetrate
rock, so the arrow is a bearing, not a safe route: caves, depth ratings and
locked mechanisms still apply. The compass needle independently points north;
its numeric heading uses north/east/south/west = 000/090/180/270.

The larger lake now has **13 lake regions, two archaeological mountain systems,
136 relics, 80 mechanism fragments and 11 chests**.
Its asymmetric, domain-warped shoreline spans western basins and an eastern
rift, with broad sloping channels into each remote region. The Greek sanctuary
is around 80 m deep, the hot rift reaches 124 m, and the northern cave system
approaches 140 m. Landmarks, treasure, collision, map and cave dressing share
the relocated anchors; the original starter loop and Azure Eye remain nearby.
Prehistoric standing stones and a Greek sanctuary hold objects for an
inventory-driven expedition. Visit **Azure Eye** on the western shore: a
limestone pool with entry steps, a 28-meter open shaft and an eastward
swim-through arch at 11 meters. The map has a dedicated landmark preview.
It is an original, enlarged adaptation of the
[Blue Hole at Dwejra, Gozo](https://www.padi.com/dive-site/malta/blue-hole-and-remains-of-azure-window/),
not a scale reconstruction.

**The Wayfarer**, a sunken twin-engine survey aircraft, lies east of the buoy
line. Its ribbed, open fuselage has a deck, cockpit seats, engines, propellers
and a navigation-console puzzle. Collect its ten course-computer fragments,
then use the restored computer on the console to unlock the pilot chart case.
The lake map includes a wreck marker and preview.

The station's dock connection, stairs and porch share their rendered support
heights with walking/collision. Each standing-stone pair supports a level lintel,
with individually terrain-embedded feet. Sanctuary finds occupy separate,
grounded slots on the stepped temple platform.

**Ember Rift, Frostmere Basin and the Silent Works** are hot, freezing and
radioactive environments. They drain health without the matching heat suit,
cold liner or radiation shielding. These are separate permanent upgrades,
not mutually exclusive outfits. Depleted health triggers a rescue; safe surface
water restores health. The environment warning shows whether you are protected.

Two seeded branching stone mazes and large cave chambers connect through
metaball-based tunnels. Their walls, roofs and passages share the terrain's
actual collision field. The giant sturgeon near the northern Kelp Wilds is a
non-hostile encounter, not a rescaled low-poly fish.

WASD / arrows move, mouse looks, Space / Q ascends, C / Control descends,
Shift boosts, F toggles the purchased lamp, R returns to camp. B opens equipment,
M the map, J the journal, **I your objects**, **N missions and story**,
P the environment settings, Escape releases the mouse.
**T / left click** uses the selected non-lethal research tool; **1 / 2 / 3**
select net / padded trident / tether harpoon. **E** collects stunned specimens.
**G** opens Research, delivery and charging; **V** toggles the underwater scooter.
Header navigation remains clickable while paused. Drag-to-look works when
pointer lock is unavailable. Coarse-pointer devices get on-screen swim buttons.

The map (**M**) shows your X/Z position and a world-aligned 100 m coordinate
grid. Point or tap the chart to inspect coordinates; positive X is east and
positive Z is south. Pink **R1-R4** markers identify the coral gardens, with
names, coordinates and approximate floor depths below the chart. The nearest,
**Sunwash Reef**, is northwest of the dock at **X -36, Z 54**, about **18 m**
deep. Kelp leaves open windows over the gardens. Seeded L-system antlers and
lace fans, plus recursively layered plate colonies, attach to the actual steep
terrain normals, including the Azure Eye shaft. Instanced meshes provide real
branches and shelf edges; spatial spacing, water-volume probes and puzzle
clearance preserve swim-throughs rather than covering walls with flat decals.
Cyan **C1-C4** markers locate four descending cliff systems: **The Lace Grotto**
(X -145, Z 130, entrance 10 m / final chamber 70 m), **Blueglass Cave**
(X -380, Z -190, 63 m / 120 m), **The Cinder Bloom** (X 380, Z -240,
98 m / 136 m), and **The Leaching Deep** (X 340, Z 42, 58 m / 122 m).
Depths describe chamber centres; their floors can be deeper than your suit rating.
Each has linked passages and intermediate rooms, three small early residents,
and one large terminal guardian: a moray, ice octopus, vent crab or chemical
octopus. Ice crystals, luminous reef/vent growth or leaking industrial remains
physically illuminate the final chamber and its resident. Connecting passages
remain dark: bring a lamp and enough air for the return.
Cold, heat and radiation protection still apply throughout the respective systems.
Residents warn before attacking, stop at their den boundaries, respect rock
occlusion, and recover between strikes. Swim above crab claws or retreat during
a windup; juveniles cause less damage, while guardians have larger collision and
attack envelopes but longer telegraphs. Menus pause encounters.
A highlighted triangle marks the **Drowned Labyrinth's
Underlake approach: X -174, Z -314.5, depth 82 m**. Enter the Underlake through
the sanctuary gate, follow its western tunnel and cross the maze to the sealed
sluice. There is only one crank socket, on the maze side. The chamber behind
the solid doors has no exterior access. Bring an abyssal suit, lamp and ample air.
An amber survey light marks Dr. Mara Vale's remains below a labyrinth passage.

Air refills at the surface. Running out triggers a rescue without losing
discoveries. Gear, research credits, relics, visits and completion save locally
in the browser, not to an account. Reset in environment settings (two clicks).
The environment panel controls time, day/night cycling, silt visibility and
render resolution. A full day takes twelve real minutes.

### Objects, missions and narrative

Press **E** near an instrument fragment, chest, relic or mechanism. Chests award credits and
sometimes objects. Inventory interactions use **Use X on Y**, inspired by
SCUMM-style adventures: you must carry the right object and be within six
meters of the target with an unobstructed path. Wrong combinations consume
nothing; tools remain available after use.

Eighty bronze gears, dial fragments, calendar rings, hands, axles, bridges,
backplates and cranks form **eight ten-part sets**, inspired by ancient geared
astronomical mechanisms such as the Antikythera mechanism. Collect all ten
matching pieces and the instrument **assembles automatically**, awarding its
credits once and becoming an inventory object. Individual fragments are not
currency. **Objects (I)** shows each set's progress and missing parts; restored
3D instruments appear on the station porch bench. There is no manual jigsaw or
assembly bench requirement. Old coin collections migrate to fragment progress.

The lost equipment chest east of the dock starts the chain:

- Rusted crank on the maze-side sluice mechanism opens the sealed chamber after the labyrinth.
- Bronze sun-disc from the standing stones on the temple socket opens the
  reliquary and the temple's Underlake entrance.
- Survey lens from the reliquary on the broken works beacon restores its signal.
- Frost crystal from the freezing cache on the thermal regulator unlocks the
  vent cache. The surrounding water remains hot.

Fifteen missions award **mission points**, separately from equipment credits.
Points automatically reveal six chapters of Dr. Mara Vale's missing-expedition
story at 0, 5, 12, 21, 30 and 40 points. The mission panel supplies the next clues.
The final recording also requires finding Vale and examining the secret chamber.
Rewards cannot be farmed by reopening chests or reusing mechanisms. Objects,
fragments, restored mechanisms, chests, puzzle gates and mission progress save alongside existing
expedition data; previous browser saves remain compatible.

### Endings and rebirths

Recover Vale's recorder, open the sluice and examine the chamber with **E**.
Choose one of ten responses there (also available in **Objects / I** while
nearby): answer the light, approach the glass, pull isolation, engage the ancient
mechanism, transmit the rescue code, pull the giant drain plug, pull the forbidden
second lever, press RESET, release the black-hole anchor, or authorize Cathedral launch.
Each has a different animated finale,
captions, reduced-motion support and a skip control. These are branching endings,
not random rewards.

**Development host only (`npm run dev`): F8** opens every ending, including undiscovered ones, as a safe
preview. F8 during a preview returns to the selector. Natural completion does too.
Previews never save, unlock an ending, award a rebirth or change your run; close the
selector to continue where you were. On touch devices, use **Settings / Ending previews**.
Both debug entry points are absent from production builds, including `npm run preview`.
The RESET console's small print reads "this will reset your stats, your player will
start all over again"; its sequence pulls out of first person as the diver turns
to face the controlling camera.

**The Cathedral was an engine** opens the actual weathered outcrop into eight
rock panels, inverts the enormous engine, and rotates six lake/shore sections
into a ship. Water cascades away before ignition, ascent and departure for the
stars. Reduced motion uses stationary storyboards without omitting those reveals.

Completing or skipping a finale awards **Rebirths +1** and begins a new expedition
at camp. **Equipment, credits, tools, relics, fragments, missions, chests and gates
reset.** Recovered recordings, evidence, catalogued relic IDs and ending history
remain in the permanent archive (**N**). Archived finales can be replayed without
rewards. Pending finales survive reload; a failed browser save does not reset
the expedition or lose its pending reward.

Each cycle regenerates the lake bed, shoreline, cave profiles and branching maze
layouts from a new deterministic seed. Landmark anchors and key connections stay
fixed for progression safety; this is not unconstrained random geography.
Fragments remix, and the previous ending leaves decoy lights, an echo diver,
containment warnings, displaced clockwork, false rescue beacons, a washed-up plug,
broken forbidden lever, remembering console, impossible black lens or shed Cathedral
nozzle petal bearing a star chart. The answering
voice remembers your rebirth count. Settings offer an optional harder next cycle
with extra silt and gas consumption; difficulty does not increase automatically.

Networking is not implemented. Future co-op rebirths must leave the old instance
intact and move only participating divers to staging/new expeditions. They must
not reset other players, force spectator endings or grant PvP stat advantages.
Companion divers in the drainage sequence are cinematic stand-ins, not networked
players. Applying the current to real co-players, synchronizing the rift/black hole
and handling their outcomes require an authoritative shared encounter.

**Take a look around** or any landing-page region card opens an orbitable terrain
preview. Previewing locked regions is intentional: it never changes the diver's
location, credits, oxygen, discoveries or equipment.

## World implementation

- A single seeded signed density field defines the basin, shore, mountains, cave
  masses, tunnel entrances, limestone shaft, maze walls and skylight. Surface
  nets are extracted at startup and partitioned into 96-meter chunks for
  independent frustum and underwater fog-distance culling. Swimming queries the same field with substepped wall-sliding
  collision, avoiding separate, disconnected cave rooms.
- A periodic, seeded height/displacement map adds real relief to the shared
  terrain/collision field, with steeper coastal escarpments and an 80-ring
  mountain mesh carrying gullies, scree and ridges. Azure Eye now joins the
  southern mainland through a shallow limestone platform; its shaft and
  eastern submerged arch remain open.
- Cathedral's shared rock/collision mass has asymmetric eroded shoulders, deep
  joint gullies and repeated bedding ledges, rather than a smooth dome. Its
  chamber, entrance corridor and open skylight retain their original clearance.
- Other steep natural surfaces, including cave and metaball passage walls, carry
  real bedding, cross-joints and erosion gullies in the shared density field.
  World-space cutback is bounded; horizontal supports, thin shells and artificial
  puzzle walls are protected. Fractured boulders, mountain relief and restrained
  filtered mineral finishing complement the geometry rather than replacing it.
- Two-meter terrain sampling with density-gradient normals; smoother cave/bed
  transitions and triplanar silt/limestone blending by surface slope, retaining
  above-water grass colors. Generated image surfaces are layered with seeded
  variation and derivative micro-relief, without stretched cliff-wall UVs.
- Original multi-octave domain warping shapes rock masses and breaks up texture
  repetition. Cellular nearest/second-nearest feature distances cut fracture
  grooves into boulders and eroded masonry, while keeping bearing planes flat.
  Layered mineral beds, surface-oriented underwater growth and distance-filtered
  fine relief add material detail without distant sparkle. Leaves have a small
  directional-light transmission term, not a nighttime emissive glow.
- Independent seeded detail systems: around 75,000 folded, ribbed kelp leaves
  on curved stalks, habitat-selected spruce, pine and alder profiles with
  detailed boughs and alpha-cut foliage, ground-cover blades, eroded
  boulders, gravel and pebbles. Spatial instancing and distance culling keep
  this layered detail out of individual scene-object draw calls.
- Tree trunks, branches and foliage share restrained, root-pinned wind with
  bend-aware normals, padded culling bounds and matching alpha-tested depth
  silhouettes. The tree and kelp motion attributes remain independent.
- Kelp stems and blades share root-pinned, spatially coherent multi-frequency
  currents, with smaller blade ripples and a local diver wake. Bend-aware normals
  and matching animated WebGL 1 depth geometry keep their lighting and water
  occlusion aligned. Filtered veins, wet leaf roughness, oxidized bronze patches
  and warped marble mineral threads add detail without distant shimmer.
- Eight seeded reef forms include dense branching colonies, ridged brain
  mounds, layered scroll/plate corals and reticulated sea fans with actual
  cross-veins and polyp cups. Coherent reef gardens sit on limestone substrate,
  with pore-height textures adding fine corallite relief. Floor and wall colonies
  share garden-biased gold, pink, violet, turquoise, blue and cream patches;
  their richer colours remain light-reactive rather than emissive. These join ribbed
  hollow barrel/tube sponges, folded and layered flowstone formations and
  stemmed bioluminescent caps. Placement preserves
  cave entrances, region viewpoints, relic clearance and landmark silhouettes;
  cached static clearance metadata avoids repeated cave-vector allocation.
- Beveled, grained dock boards with fasteners, ropes and dive equipment; a
  lake-facing sided cabin with shingles, windows, foundation pilings and stairs;
  a curved, breached hull with ribs, planks, rigging and barnacles; fluted ruin
  columns, turned capitals, masonry, an arch and broken stonework.
- Time-of-day lighting, exponential depth attenuation, cave-specific daylight
  reduction, region fog and user-adjustable turbidity. The cathedral roof is
  actually carved open; the dark cave roof is solid.
- Depth-aware surface water absorbs the complete submerged scene, including
  emissive treasures and additive effects. Roughly the first few meters remain
  translucent; five meters of underwater viewing path becomes opaque. Silt
  increases absorption. Submerged cameras retain their separate region fog.
- Upward underwater views restrict above-water detail to the roughly
  48.6-degree Snell window, with depth/path-dependent sky absorption and an
  ambient-water reflection approximation beyond the critical angle. Regional
  haze now colors the surface, sky and distant geometry consistently, while
  radial compositing extinguishes distant silhouettes and emissive objects.
- Seeded fish schools and the Keeper use bounded habitat steering instead of
  circular orbits, with separation, surface/terrain avoidance and swept body
  clearance against the same density field used for diver collision. Fixed
  simulation steps cap large-frame catch-up; regenerated habitats are tested
  across multiple rebirths.
- Sculpted sturgeon with rows of scutes, barbels, fins and an animated
  asymmetric tail; detailed chests, mechanical fragments, standing stones, fluted Greek
  columns, vent chimneys, ice crystals and contaminated industrial equipment.
  Landmark assemblies, treasures and the sturgeon use distance LOD. Area
  culling, terrain chunks and the existing spatial vegetation batches limit
  the expanded world's rendering cost.
- Frostmere has bevel-shouldered hexagonal crystal clusters, smaller satellite
  shards, icy rock ledges and hanging brinicles rather than single cones.
  Seven locally bundled Image Intelligence material sets cover limestone,
  marble, timber, oxidized bronze, weathered painted alloy, silt and blue ice.
  Updated karst, shell/gravel lakebed and frost images provide repeating albedo
  and packed relief/roughness/metalness maps, giving different surfaces distinct
  responses; missing images retain procedural fallback materials. Images use
  power-of-two dimensions and ordinary WebGL 1 texture sampling.
- Procedurally eroded masonry preserves flat bearing planes. The aircraft has
  tapered, cambered airfoils, twisted propeller blades, radial engine cylinders
  and cooling fins, panel seams, rivets and cockpit instruments. Bronze gears
  have shaped teeth, actual spoke windows and axle bores; spiral shells have
  hollow walls and growth ribs. Planked chests have curved, hinged lids.
- Three locally bundled, open-licensed glTF models provide animated camp
  personnel, fish / a larger cave resident, and lanterns. The researcher also
  wears original procedural tanks, harness, valves, hose and a pressure gauge
  attached to the animated torso. See
  [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

**High** is the full-detail world. **Low / battery saver** reduces vegetation and
small-growth instances to one third, shortens detail draw distance and uses a
1x pixel ratio without regenerating the world or changing collisions/progress.
Touch devices and WebGL 1 contexts start on Low. Change quality in the
environment panel (P).

Procedural technique references:
[Abyssal Garden's source](https://github.com/Noniv/abyssal-garden),
[Inigo Quilez's domain-warping article](https://iquilezles.org/articles/warp/),
[procedural filtering article](https://iquilezles.org/articles/filtering/)
and [Shadertoy](https://www.shadertoy.com/) look-development examples. These
are independently implemented techniques, not copied Shadertoy shader code.
Direct Shadertoy shader access returned HTTP 403 during the latest study;
the accessible author articles and Abyssal Garden source informed the implementation.

## Multiplayer direction (not implemented)

Start with private invite-only **2-4 player co-op**, using an authoritative
Node/Colyseus WebSocket server alongside the static client. Extract movement,
survival and progression from the rendering loop into shared simulation rules:
the server runs at 20 Hz and validates inputs, collision, depth, gas, inventory,
reach and rewards. Clients generate the same seeded terrain locally, predict
their own movement and interpolate remote diver snapshots; meshes and foliage
do not travel over the network. Menus cannot pause a shared expedition.

Share campaign tools, gate unlocks, mechanism projects and story milestones;
keep gear, credits and once-per-player treasure claims personal. Persist
campaign/player records with transactional, idempotent reward claims and secret
reconnect tokens. The first playable slice should be two divers joining one room,
moving/rescuing, and sharing the starter-chest/crank/sluice chain across reconnects.
Then add isolated, explicitly opt-in PvP events: survey races, salvage scoring
or nonlethal tagging with equalized kits and a safe camp. No surprise friendly
fire, permanent gear loss or stolen campaign quest objects. Concurrent-claim
tests and two-browser sync/reconnect tests are prerequisites for shipping it.

## Regenerating material files

The ready-to-use textures are already bundled. To reprocess Image Intelligence
outputs, run the following with the original and refined output folders:

```powershell
node scripts\prepare-materials.mjs --source 'C:\path\to\original-materials' --refined 'C:\path\to\refined-materials'
```

`public\textures\manifest.json` identifies the expected generated filenames,
crop regions and packed channels. The processing script uses the existing
Playwright dependency and installed Chrome/Edge (or `CHROME_PATH`), with no
additional image-processing packages. See the asset notices for provenance.

## Live specimen research and optional challenges

Buy a net (4 credits), padded trident (8) or reusable tether harpoon (14).
They differ in reach, aim spread, stun strength and recovery time. All animals
are collected alive: ordinary fish, the Hollow sentinel, sturgeon and the
juvenile/guardian cave wildlife. Partial stun wears off; stunned animals
recover if left behind. Carry three small specimens or one large specimen.
Large animals require the purchased scooter with charge remaining; narrow
rock passages also constrain towing. Group towing is reserved for multiplayer.

Return physically to the **specimen retrieval station at X 3, Z 137** and
submit in Research for credits and permanent specimen discoveries. Collecting
alone pays nothing. Rescue, return-to-dock and reload forfeit unsubmitted cargo.
Captured animals respawn after 45 / 60 / 150 / 240 seconds by size/type;
carried specimens never duplicate themselves while awaiting delivery.

Fast flippers (16 credits) swim at 13 m/s versus standard fins' 10 m/s.
The scooter (35) travels at 16 m/s, or 6 m/s towing; a full charge lasts about
500 powered seconds or 280 towing seconds. Lamp batteries support
180 / 360 / 720 active seconds; the larger cells cost 6 / 12 credits.
Upgrades preserve remaining energy rather than granting a free recharge.
The station charges proportionally for missing energy: up to 6 credits for
the scooter, or 2 / 4 / 8 for a lamp. Menus pause resource consumption.
After rebirth, paid surface oxygen costs 1 credit per missing 25%, rounded up,
and must be explicitly enabled. Dry cave air does not refill the tank.

The **unique collection checklist** counts relics, 80 distinct mechanism
parts, expedition objects, specimen species and three challenge trophies.
It survives rebirth alongside one badge for each genuinely completed ending.
Equipment purchases, duplicate finds and ending previews do not inflate it.

Opt into three physical, single-player minigames at the **Z1-Z3** map buoys:
Kelp Relay's ordered swim rings, Cathedral Resonance's blue/green/amber/violet
sequence, and Labyrinth Survey's real maze round trip. Each has a countdown,
time limit, credits, a permanent trophy and a persisted reward cooldown.
Leaving, timing out or playing the wrong resonator ends the attempt without
a reward. No browser multiplayer quorum or backend is simulated.

**M1: The Ochre Mountain** (X -300, Z 45; 35 m suit) and **M2: The Antler
Archive** (X 306, Z -105; 85 m suit) enter below the lake and extend roughly
304 / 366 m through branching flooded passages. Climb naturally into sealed,
dry galleries with original animal/hand/spiral paintings and four prehistoric
finds worth research credits. Bring charged batteries: lamps work and drain in
the dry interiors too. These are continuous spaces, not teleported interiors.
The unexplained floating lantern in the sunlit Cathedral has been removed.

## Validate

```powershell
npm test
npm run build
npm run test:browser
npm run test:research
npm run test:endings
```

The browser test starts its own temporary Vite server and uses installed Chrome
or Edge on Windows (or `CHROME_PATH`), falling back to Playwright Chromium.
Install that fallback only if needed with `npx playwright install chromium`.
Windows tests use the native D3D11 GPU; `SOFTWARE_WEBGL=1` opts into SwiftShader,
which is much slower with the full-detail world. Screenshots, including close-up
kelp, caves, wreck, ruins and camp views, go in the ignored `test-results` folder.
Browser tests
verify water and generated-material pixels in both WebGL versions, exercise a
failed-image fallback, and run the entire desktop expedition
on a forced WebGL 1 context, plus default-renderer mobile controls. Coverage
includes model loads, movement, collection, survival/protection, inventory
puzzles and physical gates, missions, narrative, environment/quality controls,
map, journal and saved progress. Asset tests check
cave surface attachment, route clearance, flat eroded-stone contacts, volumetric
airfoils, open gear windows, hollow shells, recessed sponge throats, terrain open
edges and density-aligned normals. World tests traverse both actual maze
solutions, the metaball network and the Azure Eye arch.

## Scope / Roblox later

This deliverable is the requested **browser prototype first**, not a published
Roblox place. It is single-player, uses non-lethal stun-and-research encounters
rather than killing, has no multiplayer backend, and uses stylized lighting
rather than physically simulated volumetric scattering.
All regions and collectibles are persistent within one scene. Equipment gating
is a prototype movement rule, not a production anti-cheat system.

`src/world-data.js` isolates layout, seed, density, cave definitions, regions,
gear rules and collectible generation from the Three.js renderer. These are the
starting point for a future Luau / Roblox Terrain port; Three.js shaders and
glTF character rigs require platform-specific replacements or import work.

The [Roblox port roadmap](docs/roblox-port-plan.md) defines versioned browser-to-
Roblox promotion, native terrain/rendering adapters, server-owned research and
persistence, congregation-triggered multiplayer zones, cooperative large-animal
retrieval, isolated endings and phased parity/performance acceptance. The local
browser remains the experimentation platform; the Roblox roadmap is a plan,
not an already implemented multiplayer service.
