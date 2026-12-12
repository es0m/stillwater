# Feature roadmap

## Sealed sluice, ten endings and rebirths - implemented

Specification and implementation plan:
[spec](../.speckit/features/endings-rebirths/spec.md) /
[plan](../.speckit/features/endings-rebirths/plan.md).

- Maze-only approach; no exterior access to the chamber and no exterior crank socket.
- Solid sealed doors, Dr. Mara Vale's remains and a consistent missing-expedition mystery.
- Ten action-driven animated finales: answering voice, reflected diver, containment vessel,
  reversing mechanism, false rescue signal, giant drain plug, forbidden earthquake lever,
  self-aware reset, a black-hole collapse from a white void into a starfield, and
  the Cathedral outcrop revealing a rocket engine as lake sections rotate into a ship
  and launch into space.
- The Cathedral's eroded rock panels come from the same density field as its weathered
  gameplay outcrop. The launch has water reactions, ignition, ascent and reduced-motion
  storyboards; the next expedition leaves a shed nozzle petal and unknown star chart.
- F8 previews every ending without changing live or saved progress; F8 returns to the selector.
  Settings expose the same selector on touch devices. Both entry points require the development
  host (`npm run dev`); production/static builds have neither shortcut nor debug menu.
- Detailed plug, forbidden lever, RESET console and anchor in the sealed chamber.
  The plug sweeps cinematic companion divers into its current. The reset camera leaves first
  person and the diver turns to face the player before fading to black.
- Persistent personal rebirth count, discovered-ending archive, unscored replays and exactly-once completion.
- An extensible ending registry, captions, skipping, reduced motion and interrupted-sequence recovery.
- Full expedition reset: equipment and credits are reset too; the discovery/recording archive survives.
- Seeded regeneration of shorelines, lake beds, cave profiles and mazes, with stable landmark anchors
  for progression safety. Fragment placements remix and the previous ending leaves visible echoes.
- Optional next-expedition challenge mode adds silt and gas consumption without combat bonuses.

To add another ending, register its action, captions, duration, scene key and consequence in
`src/endings.js`, then add its visual scene to `src/finale-scene.js`. Completion receipts,
rebirth reset, interruption recovery and archive replay use the same common path.

## Weathered terrain and descending habitat caves - implemented

- Shared mesh/collision erosion on steep natural cliffs, chambers and metaball
  passages, with bedding shelves, cross-joints and gullies; supports and puzzle
  walls remain intact.
- Four continuous reef, ice, geothermal and chemical/radioactive cave systems,
  with intermediate chambers and final chambers at 70, 120, 136 and 122 meters.
- Three small early residents and one large territorial guardian per system;
  body clearance, attack reach and damage scale with size.
- Physical glowing formations or leaking remains illuminate each final guardian
  chamber. Dark connecting passages, environmental protection and depth/air
  planning remain part of the expedition.
- Cyan C1-C4 map markers, entrance/final-chamber depth guidance, warnings, retreat
  limits and menu-paused encounters. No new weapon, combat reward or mandatory
  guardian defeat is introduced.

## Multiplayer - design only

- Start with private authoritative cooperative expeditions; keep PvP opt-in and separate.
- Personal ending/rebirth results must not reset or teleport other divers.
- Group finales require explicit participation; spectators do not receive automatic credit.
- Server-owned encounter receipts and world epochs must prevent duplicate rewards after reconnect.
- A rebirthing diver leaves the old instance for staging. The next expedition is a new world epoch;
  friends opt in, and players remaining in the old world are unaffected.
- Shared inventory disposition, disconnect/late-join behavior and group consent remain separate
  design decisions. Personal equipment resets must not delete shared or other players' equipment.
- No rebirth combat-stat advantage in PvP.
- Drainage/rift/singularity/launch sequences describe shared expedition catastrophes. Their current local
  cinematics do not exert forces on real co-players. A future server must synchronize enrolled
  participants, environmental changes and individual completion receipts for the shared encounter.
