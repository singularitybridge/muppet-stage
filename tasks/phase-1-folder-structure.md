# Phase 1: Folder Structure Migration

**Goal:** Split monolithic `scene.json` into per-actor/part folders with colocated assets. Old `public/scenes/` stays as fallback.

**Status:** COMPLETE

**Depends on:** Phase 0

---

## Tasks

### 1.1 Create scene root manifest
- [x] Create `scenes/cat-stage/scene.json` with canvas dimensions + assembly list
- [x] Assembly entries: `{ type: "part", path: "background" }`, `{ type: "actor", path: "actors/cat" }`

### 1.2 Create background part
- [x] Create `scenes/cat-stage/background/part.json` from the background node
- [x] Include scene states (default, lights-off) in part.json
- [x] Create `scenes/cat-stage/background/assets/` and copy `cat-scene-bg.png`, `cat-bg-light-off.png`

### 1.3 Create cat actor
- [x] Create `scenes/cat-stage/actors/cat/actor.json` with children refs (body, tail, legs, head)
- [x] Include rig config pointing to `./cat.ts` (module ref, not the code yet — that's Phase 3)

### 1.4 Create cat body part
- [x] Create `scenes/cat-stage/actors/cat/body/part.json`
- [x] Create `assets/` and copy `cat-body-update.png` + `cat-body-update-edited.png`

### 1.5 Create cat tail part
- [x] Create `scenes/cat-stage/actors/cat/tail/part.json`
- [x] Create `assets/` and copy `cat-tail.png`

### 1.6 Create cat legs part
- [x] Create `scenes/cat-stage/actors/cat/legs/part.json`
- [x] Create `assets/` and copy `cat-legs.png`

### 1.7 Create head actor
- [x] Create `scenes/cat-stage/actors/cat/head/actor.json`
- [x] Include expression states (neutral, happy, angry, bored, surprised, smug, content)
- [x] Include gaze states (center, up, down, right)
- [x] Include mouth states (closed, D, E, H)
- [x] Include rig config pointing to `./head.ts`
- [x] Include action declarations (setState, nod, shake)

### 1.8 Create head child parts
- [x] `scenes/cat-stage/actors/cat/head/face/part.json` + copy face assets (14 PNGs: default + all state variants)
- [x] `scenes/cat-stage/actors/cat/head/eyes-bg/part.json` + copy `eyes-fill.png`
- [x] `scenes/cat-stage/actors/cat/head/pupils/part.json` + copy `head-pupils.png`
- [x] `scenes/cat-stage/actors/cat/head/brow-left/part.json` + copy `eye-brow-left.png`
- [x] `scenes/cat-stage/actors/cat/head/brow-right/part.json` + copy `eye-brow-right.png`

### 1.9 Verify assembly
- [x] Run assembler against new folder structure
- [x] Assembled `SceneConfig` matches old `public/scenes/cat-stage/scene.json` (canvas, name, node IDs, types, positions, states)
- [x] All 23 assets accounted for
- [x] All states preserved correctly
- [x] State override asset paths resolve correctly (e.g. happy face → `actors/cat/head/face/assets/cat-head-happy.png`)

---

## Verification
- [x] `scenes/cat-stage/` folder tree complete and correct
- [x] `public/scenes/cat-stage/` still intact (fallback)
- [x] Assembler produces identical `SceneConfig` to the monolithic version
- [x] No existing code modified
