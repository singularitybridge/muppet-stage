# Phase 7: Cleanup

**Goal:** Remove all legacy code and fallbacks.

**Status:** PARTIAL — safe removals done, legacy asset APIs still use public/scenes/

**Depends on:** Phase 5, Phase 6

---

## Tasks

### 7.1 Delete legacy files
- [x] Delete `lib/use-scene-rig.ts` (behavior lives in actor .ts files, no importers)
- [ ] Delete `public/scenes/cat-stage/` — blocked: save-asset/delete-asset/rename-asset APIs still write there

### 7.2 Remove legacy types
- [x] `SceneEmotion` type removed (was in use-scene-director.ts, now uses generic setState)
- [x] `PHONEME_TO_MOUTH` kept in scene-types.ts — shared by director hook for lip sync
- [x] `ScenePuppetState` kept as bridge type with `states` generic store added

### 7.3 Remove fallback paths
- [ ] Remove `public/scenes/` fallback in API routes — blocked: save-asset still uses it
- [ ] Remove monolithic scene.json write path in PUT handler — done (uses disassembler now)

### 7.4 Final audit
- [x] No hardcoded actor/part names in engine code (renderer, assembler, disassembler, prompt generator)
- [x] All animation logic lives in actor behavior files (cat.ts, head.ts)
- [x] Engine code is fully scene-agnostic
- [x] Remaining hardcoded refs are config/data (scene slug, behavior registry, default script) not engine logic

---

## Deferred Items
- Asset mutation APIs (save-asset, delete-asset, rename-asset) need updating for nested folder structure
- Once asset APIs are updated, `public/scenes/cat-stage/` can be deleted
- Behavior registry auto-generation from manifests (currently static imports)

## Verification
- [x] TypeScript compiles clean
- [x] All pages load (200): /, /scene, /scenes
- [x] No runtime errors
