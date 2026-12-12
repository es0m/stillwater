# Live specimen research and local challenge zones

## Outcomes

- Extend the direct browser game without breaking WebGL1, continuous terrain,
  old saves, environmental gates, endings or personal rebirths.
- Purchase three non-lethal research tools: a padded stun trident, reusable
  tether harpoon and capture net. Range, aim tolerance, stun strength and
  cooldown differ. Animals are stunned, never killed.
- Small schooling fish, the Hollow fish, sturgeon and all cave residents are
  eligible. Stun, collect, physically return to the station, then submit live
  specimens for research credits. Collection itself awards nothing.
- Carry up to three small specimens, or one large specimen. Large specimens
  require a purchased, charged scooter locally. Cooperative towing is a
  future authoritative multiplayer feature, not simulated teammates.
- Rescue, reload and rebirth cannot deliver cargo or duplicate rewards.
  Collection starts a persisted size-dependent respawn cooldown.
- Purchase fast flippers and a motorized scooter with distinct speeds.
  Scooter charge is consumed by powered underwater travel, especially towing,
  and is purchased at the specimen retrieval station using research credits.
- Lamp batteries last 180, 360 or 720 active seconds. Larger cells are bought;
  changing capacity preserves remaining energy. Recharge at the station.
- Before the first rebirth, retain free surface oxygen refill. After rebirth,
  free refill is restricted to the station. An explicit paid surface
  auto-refill option spends credits; insufficient funds never grant free air.
- Each earned ending projects a permanent named badge. Debug previews and
  archive replays cannot earn badges.
- Display a permanent, deduplicated unique-collection counter with a defined
  denominator: relics, instrument parts, inventory items, specimen types and
  challenge trophies. Credits, purchases and ending badges are not items.
- Add three physical, opt-in, playable solo challenge zones: Kelp Relay,
  Cathedral Resonance and Labyrinth Survey. Countdown, ordered objectives,
  time limits, cancellation, repeat-reward cooldowns and trophies are real.
  They do not block existing quests or invent a multiplayer quorum.
- Remove the floating lantern and its point light from the Cathedral.
- Add two mountain cave systems accessible only through submerged entrances.
  Long dive routes and side chambers lead to sealed dry galleries above the
  lake waterline, with walkable floors, original prehistoric cave paintings
  and archaeological items worth research credits.

## Acceptance

1. Real inputs purchase and select tools, stun a moving fish, collect it,
   swim it back, submit it once and increase credits and unique discoveries.
2. A large resident cannot be collected without a charged scooter; towing
   changes speed and drain, and rescue forfeits cargo without rewards.
3. Respawn clocks survive reload, vary with size and do not create duplicate
   active actors. Storage failure leaves capture/delivery uncommitted.
4. Lamp expiration, recharge costs, energy-preserving upgrades and post-rebirth
   oxygen rules work without draining supplies through menus or previews.
5. Each local zone can be started, completed and failed by physical travel;
   rewards require success and cannot be farmed by restarting/reloading.
6. Old discoveries migrate; the same find is counted once across rebirths.
7. Unit tests, production build and actual WebGL1 browser interactions pass.
8. Both mountain routes are continuously traversable wet-to-dry and back,
   remain enclosed, and allow collecting prehistoric items without shortcuts.
