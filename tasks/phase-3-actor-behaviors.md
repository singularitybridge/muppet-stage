# Phase 3: Actor Behavior Modules

**Goal:** Extract cat-specific rig logic from `use-scene-rig.ts` into actor behavior files (`cat.ts`, `head.ts`). Each actor owns its animation code.

**Status:** COMPLETE

**Depends on:** Phase 2

---

## Tasks

### 3.1 Create `lib/animation-utils.ts` (full implementation)
- [x] `organic()` and `expSmooth()` already extracted in Phase 0
- [x] Shared by both actor behavior modules

### 3.2 Create `scenes/cat-stage/actors/cat/cat.ts`
- [x] Implements `ActorBehavior` — body sway, breathing, tail spring physics, legs transform
- [x] Declares render groups: behind-legs (tail), legs (independent), body-group (body + head parts)
- [x] Returns `offset: { x, y }` for walking position
- [x] Internal state: talkBlend, walkBlend, tailSpring

### 3.3 Create `scenes/cat-stage/actors/cat/head/head.ts`
- [x] Implements `ActorBehavior` — head rotation, bob (counter-sway, talk bounce, walk bob)
- [x] Applies transform to all head children (face, eyes-bg, pupils, brow-left, brow-right)
- [x] Exports `getStates()` — expression, gaze, mouth with all options
- [x] Exports `getActions()` — setState, nod, shake
- [x] Exports `PHONEME_TO_MOUTH` mapping (moved from scene-types.ts)

### 3.4 Create `lib/use-actor-rig.ts`
- [x] New hook replacing `use-scene-rig.ts`
- [x] Static behavior registry (imports from `@/scenes/...`)
- [x] Creates ActorContext per behavior (state store, data store)
- [x] Calls `tick()` each frame via requestAnimationFrame
- [x] Merges transforms, origins, groups, offsets from all actors
- [x] Returns `ActorRigResult` with part-keyed transforms

### 3.5 Rewrite SceneRenderer
- [x] Uses `useActorRig` instead of `useSceneRig`
- [x] Renders groups from `actorRig.groups` (no hardcoded part categorization)
- [x] Independent groups rendered with individual part transforms
- [x] Grouped parts wrapped with shared transform + computed pivot origin
- [x] Ungrouped parts rendered flat (background)
- [x] Removed all hardcoded part ID checks from transform logic

---

## Verification
- [x] TypeScript compiles clean
- [x] Editor loads (200)
- [x] Playback page loads (200)
- [x] No runtime errors in PM2 logs after restart
- [ ] Visual verification: animation identical to old behavior (manual)
