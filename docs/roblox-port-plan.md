# Stillwater: browser experiments to Roblox

## Status and objective

Proposed implementation roadmap, drafted after publishing the local research
and mountain-cave implementation in `a289540`. This is not a published Roblox
place or an assertion that browser multiplayer already exists. Approve a
Roblox-specific specification and task breakdown before implementing the port.

Keep the local browser game as the fast experimentation environment. Promote
proven layouts, procedural recipes, balance and interactions into a separately
implemented Roblox experience, rather than replacing the browser version or
trying to execute Three.js in Roblox.

The reference implementation includes 13 lake regions, two continuous mountain
cave systems, four habitat dens, 40 collectible animal actors, three local
challenges, 251 catalogue entries and ten endings. Its baseline has 121 passing
unit tests, actual keyboard capture/delivery and cave traversals, WebGL 1/2
graphics/ending checks, production-only debug restrictions and touch coverage.
These counts describe this snapshot, not permanent content limits.

## 1. Preserve an explicit cross-engine contract

Do not begin with a wholesale refactor of the working browser game. First add
a read-only data exporter and validation fixtures around its existing modules:

- `world-data.js`, `terrain.js`, `cycle.js`: world recipe, coordinates, density,
  mazes, gates, equipment requirements and deterministic generation.
- `mountain-caves.js`: flooded routes, branches, sealed roofs, dry floors and
  archaeological anchors; `mountain-cave-details.js`: original painting motifs.
- `research.js`: tool specifications, specimen types, prices, energy and cargo
  rules; `challenges.js`: objectives, timing, rewards and cooldowns.
- `catalogue.js`, `expedition.js`, `endings.js`: stable collection identifiers,
  progression, evidence, ending eligibility and permanent history.
- Rendering modules: visual references and exportable geometry, not portable
  engine code or an authoritative multiplayer implementation.

The promoted package should contain `schemaVersion`, `contentVersion`,
`generatorVersion`, catalogue version, units, balance records, world anchors,
routes, maze connectivity, painting polylines, asset references and test vectors.
A world recipe identifies seed, cycle, generation version and world consequence;
an active server additionally has a unique `worldEpoch`.

Retain canonical IDs such as `keeper-sturgeon`, `ochre-mountain-pigment`,
`specimen-ice-octopus-guardian` and `trophy-kelp-relay`. Runtime animal instances
also need an epoch and spawn generation: a respawn is not the previous capture.
Never use Roblox asset IDs, display names or array positions as save identities.

Keep meters, seconds and credits in the shared records. A proposed initial scale
is 3.5 studs per meter, calibrated against avatar size in the first spike.
Convert lengths, speeds, acceleration, light ranges and interaction radii
together; do not accidentally inherit incompatible default gravity.

Port seeded arithmetic deliberately, including JavaScript's 32-bit multiply
and unsigned wrapping. Verify seeds for cycles 0, 1, 3, 9 and 12 against golden
anchors, maze edges, loot IDs and density probes. Do not assume Roblox noise or
random-number generators reproduce the current functions. Topology and IDs must
match exactly; publish explicit geometric tolerances for native terrain.

After export/parity is established, move genuinely shared balance and content
records into one versioned data source. Generate JavaScript/Luau adapters from
it; do not maintain two hand-edited price lists or make the browser import
Roblox-only dependencies.

## 2. Establish the Roblox vertical slice first

Build only the station, starter shore, Azure Eye, one habitat den and a short
wet-to-dry mountain passage initially. Prove these before filling the whole map:

- Continuous walking, surface crossing, depth-rated swimming and dry ramp
  walking using Roblox's actual character and collision systems.
- Native water plus client camera-region effects for depth darkness, turbidity
  and restrained upward sky visibility. Three.js shaders and depth-buffer
  compositing do not transfer directly.
- Above-water views reveal only shallow submerged detail; deep upward views
  cannot expose bright mountains, sunlit silhouettes or a glowing horizon.
  Sealed caves must remain sealed when surrounding content streams.
- One fish can be stunned with a real tool, secured, physically transported and
  submitted exactly once for a server-owned reward.

Use Roblox Terrain for broad land, water and large excavated volumes. Classify
solid, air and water from the same world recipe; filling a rectangular water
block after excavation must not overwrite cave roofs or flood dry galleries.
Use reusable MeshParts for detailed cliffs, weathered outcrops, reefs, crystals
and paintings, with deliberate collision proxies at narrow routes.

A visual concave cave mesh does not prove its imported collision leaves an
opening. Validate actual avatar and large-cargo clearance through every arch,
branch, roof and ramp. Keep underwater-to-dry transitions physical: no teleport
between a submerged entrance and its gallery.

Export large-scale erosion as geometry; rebuild microdetail using appropriate
Roblox material/PBR maps. Unpack the browser's custom packed texture channels
rather than treating a detail PNG as a normal map. Preserve asset provenance and
licenses, including the right to upload each asset to the experience owner.
Convert/import rigs through supported Studio tooling and verify animations.

Prefer a small library of seeded coral/tree/rock mesh variants and batched
decoration over a separate replicated Part for every branch, leaf or polyp.
Runtime EditableMesh is an optional measured enhancement, not a launch
dependency: published experiences require its APIs to be enabled, assets need
appropriate permissions, client memory is budgeted, and collision updates are
separate work. Supply imported-mesh fallbacks. [5][6]

## 3. Divide authority, presentation and simulation

Proposed Roblox source layout, added only when implementation starts:

```text
shared\                  Versioned content, schemas and parity fixtures
tools\                   Browser export and asset preparation
roblox\src\shared\        Generated records and pure Luau rules
roblox\src\server\        Profiles, world epochs, actors, research, zones, endings
roblox\src\client\        Input, camera, HUD, tools, animation, local water effects
roblox\tests\             Rule, persistence, multiplayer and route tests
```

Server services own purchases, equipment, oxygen, battery allowances, stun
accumulation, actor phases, capture reservations, cargo, respawns, delivery,
challenge enrollment/progress, rewards and ending eligibility. Clients own
responsive input, prediction, cosmetic animation, sound and camera effects.
Keep animal limb animation cosmetic; replicate nearby actor state rather than
all tentacle/fin transforms.

Clients send bounded intents: select a known tool, attempt a shot, request a
specific nearby capture, enroll, submit cargo or request a priced recharge.
The server validates types, finite values, identity, ownership, cooldowns,
distance, water state, line of sight, permitted movement and current epoch.
It computes prices, hits and rewards itself, with per-action rate limits.
ProximityPrompt activation alone is not proof of eligibility. [1][2]

Resolve competing captures through one server-side actor reservation. Never
allow two divers to obtain independent ownership of the same spawn. Keep
gameplay-critical creature/tow bodies server-controlled or independently
validated; client network ownership is not economic authority.

Run nearby wildlife at a bounded simulation cadence; simplify distant animals
without losing their respawn deadlines or identities. Limit speculative
requests and visual effects independently. Keep stationary habitat guardians
and moving fish on the same research state machine:
`active -> stunned -> reserved -> carried -> respawning -> active`.

## 4. Make persistence and rewards crash-safe

Use a versioned per-player profile for credits, owned equipment, catalogue,
ending/evidence history, resource balances, cooldowns and applied receipts.
Use guarded profile ownership/session leases to prevent simultaneous writers.
If loading fails, keep the player in a safe retry flow; do not overwrite an
unavailable profile with a fresh one.

Use `UpdateAsync` with pure, non-yielding callbacks and explicit failure/retry
handling. It is not a multi-key transaction or a place to trigger sounds,
spawn animals or award external badges. DataStore calls can fail; isolate
Studio testing from production data. [3]

Purchases, recharges and specimen delivery apply a server-issued receipt once.
Reserve a captured spawn, durably record its capture/cooldown receipt, and only
then finalize hidden/carry state. A failed write must not remove the animal,
spend credits or claim successful delivery. Persist the recipient/reward plan
before acknowledging group delivery, then apply idempotent per-player receipts;
retry missing shares instead of pretending all player keys update atomically.

Cargo remains session-bound. Rescue, departure, disconnect or an unrecoverable
server crash forfeits unsubmitted cargo, with no reward. Preserve capture
cooldowns so reconnecting or rapidly changing servers does not restore the
same player's immediately collectible logical spawn. A carried animal cannot
respawn alongside its cargo representation.

Do not copy the browser's roughly one-second localStorage reservation writes
directly into DataStore calls. Simulate resources in server memory and persist
coalesced checkpoints. For strict no-free-reload energy, pre-debit bounded
energy leases before spending them, reconcile unused allowance on clean saves,
and define the small maximum crash loss in the specification. Start by measuring
a 30-active-second lease; coalesce profile writes and respect current budgets.
Purchases/recharges must reconcile outstanding leases, not double-charge them.

Keep the first-run/free-surface versus post-rebirth/station-or-paid-air policy.
Paid air requires explicit consent and sufficient credits; dry galleries never
qualify as a surface refill. Preserve 180/360/720-second lamp capacities and
distinct scooter cruising/towing drain unless a promoted balance revision says
otherwise.

Never import arbitrary browser localStorage as trusted Roblox currency or
progress. Local experiments and Roblox production use separate save namespaces.
Only controlled test fixtures may seed private test accounts.

## 5. Add cooperative live retrieval

Preserve solo delivery: three small specimens or one large specimen. A charged
scooter can tow a large animal at the prototype's slower tow speed, with real
wide-route clearance and paid recharging.

For multiplayer, propose **two explicitly consenting divers** as the alternative
to a scooter. The server verifies both are close, underwater, available and
within a bounded formation; the cargo has one shared identity and leader.
Use slower coordinated movement, not an unconstrained physics rope that can
launch characters through walls. Check the swept cargo envelope, not only the
leader's position.

Only a charged scooter or a valid helper quorum authorizes continued towing.
If a helper disconnects, leaves the formation or becomes incapacitated, allow a
short recovery/handoff window, then safely release cargo unless the remaining
diver can power the scooter. Nobody receives credits for pickup or release.

At station delivery, eligible contributors must be physically present. Split
the specimen's total credit value deterministically, while granting its unique
catalogue entry to each valid contributor. Record the allocation in the common
delivery receipt; do not multiply a 35-credit animal into 35 credits per helper.
Show this rule before enrollment and make release/handoff behavior explicit.

## 6. Turn local zones into congregation-triggered minigames

Use the familiar intermission/enrollment/countdown/objective/results/cooldown
structure, with original content rather than copying another game's assets.
Proposed initial capacity is 12 divers per lake, subject to device/server
benchmarks, with a two-player minimum for cooperative zone variants.

Arriving in a region advertises an activity, not consent to teleport or reset
progress. Nearby players explicitly opt in at its buoy. Once the quorum is
present, announce a 10-second countdown and lock the participant list at start.
The server checks location, equipment and readiness again at launch. Withdrawals
before launch are free; falling below quorum cancels the countdown.

Keep enrollment and active sessions in the same game server initially.
Ordinary server memory is enough for that ephemeral state; a cross-server
matchmaking service is not required for the first multiplayer release.

Promote the existing zones, then add cooperative variants:

- **Kelp Relay:** ordered shared survey rings, with meaningful contributions
  assigned across swimmers rather than one fast player completing everything.
- **Cathedral Resonance:** the established color sequence, followed by paired
  resonators that require coordinated divers.
- **Labyrinth Survey:** the real seeded maze, shared clues/checkpoints and a
  verified return; never accept a client-reported finish or remove maze walls.

Late arrivals spectate or enroll for the next round, not retroactive rewards.
If enough participants remain after a departure, reassign unfinished roles;
otherwise use a short grace period and cancel without charging entry fees.
Server-side objective events, participation and final presence determine
rewards. Wrong inputs, timeout, abandoning the volume and disconnects have
specified outcomes, and retries cannot bypass persisted reward cooldowns.

Keep the local solo challenges available as the empty-server fallback. Initial
multiplayer trophies remain optional research rewards; do not block core
equipment or endings behind finding a second player. Later trophy-gated
optional side passages need their own approved content specification.

## 7. Separate personal progression from shared-world consequences

A multiplayer server has **one stable world recipe and epoch**, not a different
physical terrain for every player's rebirth count. Joining players accept that
expedition's layout; their owned gear, personal evidence, collection history
and difficulty modifiers remain individual.

Propose shared puzzle-door state within an expedition, with personal suit,
hazard and interaction permissions still enforced by the server. Following
someone through an opened door must not bypass a depth rating or automatically
grant their evidence, mission credit or ending. Confirm this cooperative gate
policy before implementation.

Perform catastrophic endings, including the Cathedral rocket launch, in an
isolated presentation/expedition context. Do not remove live collision or lift
the public lake underneath unrelated divers. Validate eligibility first,
persist an ending receipt, protect the participant during the cinematic, and
commit exactly one rebirth. Interrupted sequences resume from their receipt.
Replays and developer previews never mutate progress.

Rebirth resets that player's run, not the server's lake or other players.
Offer an explicit new-expedition/server handoff for a regenerated recipe;
parties can choose whose recipe to use. The browser continues to rebuild its
single-player world immediately, unchanged.

Map the ten canonical ending IDs to separately configured Roblox badge IDs.
Save earned endings as the source of truth; request `AwardBadgeAsync` on the
server with failure handling and retry/reconciliation. A temporary BadgeService
failure must not erase a legitimately completed ending or create a second
rebirth. Badges must be created/enabled under the intended experience. [4]

Permanent catalogue entries are deduplicated and versioned. Adding content may
increase the denominator; removing content must not silently erase earned
history. Keep retired IDs in history while computing the active checklist from
the current catalogue.

Two multiplayer differences require explicit approval: menus cannot pause a
shared underwater world, and personal rebirth cannot reshape everyone else's
terrain. Recommend continued survival/resource simulation outside safe station
volumes, clear UI warnings, and the isolated expedition policy above. Do not
silently apply either difference to the browser prototype.

## 8. Stream and budget the detailed world

Enable instance streaming in Studio and design chunks around lake regions and
cave routes. It cannot simply be turned on by a runtime script. Keep critical
room enclosures/collision coherent as models stream; clients must tolerate
missing remote instances, and server validation must not depend on a client's
incomplete raycasts. Do not mark the entire lake persistent to hide problems. [7]

Test streaming at submerged entrances, steep reef drops, guardian chambers,
wet/dry ramps and the painted galleries. Arrival must not reveal outside sky
through an unloaded roof or permit swimming through an unready wall. Use
bounded local enclosure/loading safeguards where needed.

Use distance-based detail, limited shadow/light ranges, shared meshes,
cosmetic client-only particles and reduced distant wildlife animation. Preserve
real terminal light sources and readable dangerous silhouettes rather than
replacing every chamber with uniform bright ambient lighting.

Proposed acceptance targets: sustained 30 FPS on a named midrange physical
phone, stable memory across a 30-minute expedition, and 12-player server load
without accumulating simulation/network work. Establish concrete budgets for
visible geometry, instances, lights, memory, replication and generation latency
from the vertical-slice measurements. Studio desktop results or emulation alone
are not a mobile performance verdict.

## 9. Execute in gated milestones

1. **Contracts and exporter:** versioned records, stable IDs, asset/license
   manifest and deterministic fixtures. Exit: exporting changes no browser
   saves or behavior, and JavaScript/Luau rule fixtures agree.
2. **Native visual/locomotion slice:** station, shore, Azure Eye, one den and
   one wet/dry passage. Exit: actual avatars cross every transition; water/sky
   visibility and cave streaming pass on desktop and a physical phone.
3. **Server-owned research/economy:** purchases, tools, specimens, cargo,
   station rewards, batteries, paid air and respawns. Exit: concurrency,
   duplicate requests, reconnects and injected persistence failures cannot
   duplicate currency or animals.
4. **Full procedural expedition:** all regions, both mazes, habitat systems,
   mountain galleries, archaeology, missions and mechanisms. Exit: golden
   seeds preserve required routes, gates, floor support and collectible access
   using native Roblox collision and towing clearance.
5. **Cooperative retrieval and zones:** two-diver transport and regional
   opt-in sessions. Exit: quorum changes, late join, grief attempts, timeout,
   reward allocation and empty-server fallback work with multiple clients.
6. **Endings, badges and rebirth:** isolated catastrophes, receipts, badge
   retries and new-expedition handoff. Exit: all ten endings complete once,
   interrupted endings recover, replays grant nothing, and bystanders are safe.
7. **Private published alpha:** performance, streaming, accessibility, input,
   persistence budgets and content/asset permissions. Exit: the named device
   matrix and multiplayer soak tests pass before public release.

Each milestone produces a playable place plus test evidence. Do not build the
whole asset-heavy lake before proving the water, collision and economy slice.
Use a separate test experience for service/permission tests; a local Studio
session alone cannot validate all published-game behavior.

## 10. Keep promotion reversible and routine

Experiment locally, record the recipe/seed and intended behavior, run the
browser checks, then promote a versioned content package. Implement only its
Roblox adapter changes and compare both engines against the same fixtures.
Tag accepted packages; pin the Roblox release to an accepted version while new
browser experiments continue independently. Keep the previous Roblox package
available for rollback, with forward-compatible profile migrations.

Retain the existing `npm test`, `npm run build`, `npm run test:research`,
`npm run test:browser` and `npm run test:endings` checks. Add Luau rule tests,
native avatar route tests, multi-client concurrency/failure tests, published
service tests, physical-phone measurements and streaming/low-bandwidth soaks.
Test normal gameplay as well as hostile requests; staff previews must remain
restricted to explicitly authorized development environments.

Before milestone 1 implementation, confirm the proposed server capacity,
shared puzzle-door policy, cooperative reward split, non-pausing multiplayer
menus and rebirth/new-expedition policy. The roadmap chooses working defaults;
it does not authorize an unrequested multiplayer backend for the browser.

## Official platform references

These are platform constraints and API references, not claims that this port is
already implemented. Recheck service budgets and asset permissions when building.

1. [Securing the client-server boundary](https://create.roblox.com/docs/scripting/security/client-server-boundary)
2. [Server-side detection and consequencing](https://create.roblox.com/docs/scripting/security/server-side-detection)
3. [Data stores, UpdateAsync and Studio isolation](https://create.roblox.com/docs/cloud-services/data-stores)
4. [Badges and server-side AwardBadgeAsync](https://create.roblox.com/docs/production/publishing/badges)
5. [Terrain Editor and terrain authoring](https://create.roblox.com/docs/studio/terrain-editor)
6. [EditableMesh API](https://create.roblox.com/docs/reference/engine/classes/EditableMesh) and [official permissions, memory and collision notes](https://github.com/Roblox/creator-docs/blob/main/content/en-us/reference/engine/classes/EditableMesh.yaml)
7. [Instance streaming and per-model behavior](https://create.roblox.com/docs/workspace/streaming)
