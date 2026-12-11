# Stillwater implementation principles

- Preserve continuous terrain, shared render/collision geometry and actual WebGL 1 support.
- Extend existing browser saves without erasing discoveries, equipment or credits.
- Keep original procedural models and licensed assets; do not copy game maps or unlicensed shaders.
- Test physical routes and real browser interactions, not only teleported destinations.
- Keep personal progression distinct from future shared-world state. No player may silently reset another player's expedition.
- Verify new behavior with focused unit tests, real GPU/browser checks and the production build.
