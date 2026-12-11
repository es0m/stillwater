# The sealed sluice: endings and rebirths

## Player outcomes

- Reach the final sluice only by entering from the Underlake and traversing the labyrinth.
- Find Dr. Mara Vale's skeletal remains, equipment and final warning in the labyrinth.
- Open opaque sluice doors using the sole maze-side crank socket. No outside tunnel or control exists.
- Discover nine different endings through deliberate actions, not random selection:
  1. Answer the light: the answering voice / living mimic.
  2. Approach the observation glass: the diver behind the glass.
  3. Pull emergency isolation: the lake is a containment vessel.
  4. Engage the ancient mechanism: the mechanism resets the valley.
  5. Transmit the rescue code: the rescue signal is an invitation.
  6. Pull the giant plug: the entire lake drains, sweeping divers down with it.
  7. Pull the second lever marked DO NOT PULL: earthquake, rift and evaporation.
  8. Press RESET: the camera detaches and the diver notices the player controlling them.
  9. Release the black-hole anchor: the environment collapses against white, then a starfield.
- Each ending has a distinct animated sequence with readable captions, a skip action and reduced-motion handling.
- Each newly completed in-world sequence increments personal rebirths exactly once and returns the player to camp.
- Replays from the journal do not award rebirths. Reloading an unfinished sequence must not lose or duplicate its reward.
- Preserve ending discoveries and rebirth count across reloads. Additional endings can be registered without changing the completion rules.
- F8 opens every ending as a debug preview, regardless of progression. Closing or naturally finishing a
  preview returns to the selector without changing saves, position, stats, archive or rebirths.
  Only the development host enables F8 and the settings preview entry; production builds expose neither.
- Add four further playable outcomes: remove a giant drain plug and be swept away with the lake;
  pull a second forbidden lever, split the valley and evaporate with the water; press a reset button
  with the exact small-print warning and watch the diver notice the controlling camera; collapse the
  entire lake and environment into a black hole against white, transition to a starfield, then camp.
- The drain cinematic can depict companion divers. Real co-player forces and synchronized destruction
  require the future authoritative multiplayer encounter; do not pretend local NPCs are networked players.

## Multiplayer boundary

Networking remains a future feature. Record personal ending outcomes separately from world puzzle state.
One diver completing an ending must not reset the shared world, teleport other players, force their cameras,
grant absent players rewards, discard shared quest objects or confer PvP stat advantages.
Future group endings need explicit opt-in participants and server-authoritative completion receipts.
Shared-world reset and personal rebirth are separate operations; shared reset requires an agreed session policy.

## Approved iteration policy

Rebirth resets all expedition equipment, credits, relics, fragments, restored instruments, tools,
opened chests, missions, visited regions and gates. Retain the permanent discovery archive, recovered
recordings, ending history and rebirth count. Return to camp with full health and starter air.

Generate a different seeded lake bed, shoreline, cave profiles and both maze layouts each cycle.
Preserve landmark anchors and critical connections to keep progression solvable. Remix fragment
placements, add a visible consequence of the previous ending, and let permanent story discoveries
survive. Offer an optional challenging mode (more suspended silt and gas consumption), never an
automatic difficulty increase or a PvP advantage.

A future multiplayer rebirth leaves the current world instance intact and returns its participant
to staging. A new expedition uses a new world epoch/seed; friends join it explicitly. Never regenerate
passages around players still in the old instance.
