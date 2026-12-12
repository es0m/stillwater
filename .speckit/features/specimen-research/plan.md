# Implementation plan

Constitution: `../../memory/constitution.md`. Spec: `spec.md`.

## Design

1. Add a pure research registry for tool, mobility, battery and specimen
   definitions. Keep the existing shop, credit currency and equipment gates.
2. Add a research lifecycle/controller: active, stunned, carried, respawning.
   Register existing animal bodies instead of duplicating populations.
   World collision and line-of-sight remain authoritative locally.
3. Commit capture cooldowns, delivery receipts and credit transactions before
   changing actors. Cargo is ephemeral; delivery is station-only. Persist
   battery state and cooldown timestamps. Clear cargo on rescue/rebirth.
4. Build a physical retrieval/recharge station at the dock, held tool/scooter
   models, stun/tether feedback and visible live cargo. Add research UI,
   keyboard/touch actions and accessible HUD status.
5. Extend movement and energy conservatively. Existing fins remain 10 m/s;
   fast fins are 13 m/s. Scooter is 16 m/s, 6 m/s towing; normal/tow charge
   lasts approximately 500/280 active seconds. Small cargo adds drag.
6. Initial balance: net 4 credits, trident 8, harpoon 14, fast fins 16,
   scooter 35; lamp cells 6/12. Small/large respawns are 45/240 seconds;
   sturgeon and Hollow fish respawn after 150 seconds. Delivery pays by type
   and size. Scooter full recharge costs 6 credits. Lamp full charges cost
   2/4/8 credits. Paid surface oxygen costs 1 credit per 25% missing.
7. Add three local challenge state machines with physical markers and map
   guidance. Solo enrollment is explicit. Rewards have persisted cooldowns;
   success adds a permanent trophy. Keep network ownership out of this build.
8. Add a canonical collectible registry and permanent profile catalogue.
   Project ending badges from earned endings rather than separate counters.
9. Remove the Cathedral lantern. Update feature documentation, tests and
   controls; validate and commit/push this feature separately.
   Add two sealed mountain systems with long submerged approaches, side
   chambers, real dry-floor walking, original painted galleries and
   prehistoric relics. Use one bounded cave specialist in parallel if approved;
   reserve its geometry/terrain/history files and keep research/UI work separate.
10. After implementation, draft a separate Roblox parity plan: shared data
    contracts, procedural terrain/asset adapters, Luau services, authoritative
    captures and rewards, consensual group zones/towing, badges/persistence,
    and a local-first experiment-to-port workflow.

## Checks

- Focused pure tests: aiming/LOS, stun/collection/delivery, cargo restrictions,
  cooldowns, save failure, batteries, oxygen, catalogue and zone state machines.
- Actual WebGL1 browser: purchase, aiming and capture, keyboard station return,
  single delivery/recharge, rescue forfeiture, challenge completion, HUD and
  mobile controls. Existing movement, cave, optical and ending tests remain.
- Production build and whitespace checks; only then commit and push.
