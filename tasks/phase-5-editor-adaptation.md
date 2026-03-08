# Phase 5: Editor Adaptation

**Goal:** Editor works with actor folder tree. Save writes back to individual manifests.

**Status:** COMPLETE (5.4 deferred)

**Depends on:** Phase 4

---

## Tasks

### 5.1 Implement scene disassembler
- [x] `disassembleScene()` — takes SceneConfig, writes individual actor.json + part.json files
- [x] Asset de-resolution: scene-relative paths → filenames via `basename()`
- [x] Preserves actor metadata (rig, actions, displayName) from existing manifests
- [x] Recursive: walks actor children matching existing folder structure

### 5.2 Update save flow
- [x] Editor save (PUT /api/scenes/:name) uses disassembler for actor-based scenes
- [x] Falls back to legacy monolithic write for non-actor scenes
- [ ] Only updates changed manifests (diff-based) — deferred, writes all manifests for now

### 5.3 Actor-aware tree view
- [x] Show actor vs part distinction in sidebar tree (Gamepad2 icon + "actor" label)
- [x] API returns `actorNodePaths` (e.g. ["cat", "cat.head"]) from assembler
- [ ] Show actor boundaries visually on canvas (deferred)

### 5.4 Dynamic scene slug (deferred)
- [ ] Remove hardcoded `SCENE_SLUG = 'cat-stage'`
- [ ] Scene selector or route parameter

---

## Verification
- [x] Editor can load, edit, and save scenes in folder format
- [x] Round-trip: load → edit → save → reload produces same result (API verified)
- [x] TypeScript compiles clean
- [x] Pages load (200): /scenes, /scene
