# Implementation plan

1. Replace the former outside sluice route with a sealed rock chamber; keep only the maze-side control.
   Verify the Underlake approach, the actual maze solution and absence of a locked-gate bypass.
2. Add procedural opaque doors, Vale's articulated skeleton and dive gear, a living iris,
   an observation diver, containment structure and rotating mechanism. Keep WebGL 1.
3. Add evidence interactions and spoiler-gated journal entries; correct the contradictory escape narrative.
4. Define a data-driven five-ending registry with action labels, captions, timing and scene identifiers.
   Separate pure personal outcome/receipt handling from expedition/world state.
5. Add an accessible cinematic overlay with distinct world animations, skipping, replay and interruption recovery.
6. Add a persistent rebirth count and ending history; implement the approved full expedition reset.
   Archive discoveries and recordings, wipe equipment/credits/objectives, then reload at camp
   using the next cycle's seed before terrain extraction or collectible generation.
7. Regenerate shoreline, lake bed, cave profiles and maze layouts around safe landmark anchors;
   remix fragments, add previous-ending consequences and optional next-cycle difficulty.
8. Cover physical access, opaque concealment, evidence gating, all endings, duplicate completion,
   interrupted saves, replay, mobile/reduced motion and old-save compatibility; build and run browser checks.

## Deliberately deferred

Actual networking, cooperative eligibility/voting implementation, shared world resets,
rebirth combat bonuses and PvP outcomes. The registry/receipt boundary
must allow later server-authoritative handling without encoding a global reset in an ending.

## Additional endings and debug previews

Add a non-destructive F8 selector using the same cinematic playback path but no pending receipt.
Register four new endings in the existing registry. Share detailed plug, lever and reset-console
models between the chamber and cinematic sets. Animate a procedural miniature valley for drainage,
rift/evaporation and black-hole collapse; use a third-person camera reveal for the self-aware reset.
Keep every animation seekable and deterministic, and freeze choreography under reduced motion.
Verify stage-specific rendered pixels on WebGL 1 and 2, all nine actual rebirth outcomes, and
preview save invariance rather than relying only on different text or different screenshot hashes.
