# Phase 4: Generic Renderer

**Goal:** Remove all cat-specific logic from SceneRenderer. Actors declare their own render groups.

**Status:** COMPLETE

**Depends on:** Phase 3

---

## Tasks

### 4.1 Actor-declared render groups
- [x] Actors return `RigGroup[]` from `tick()` — which parts to group, wrapper transforms
- [x] Groups declare `pivotPartId` — renderer computes origin from that part's position
- [x] Groups declare `offset` — renderer applies position offset per-group
- [x] SceneRenderer iterates groups, applies wrapper transforms — no hardcoded part names

### 4.2 Generic part categorization
- [x] Removed hardcoded `bgParts`, `behindLegs`, `aboveLegs` categorization
- [x] Parts assigned to groups by their actor's declarations (via `partIds`)
- [x] Ungrouped parts rendered flat (background, etc.)

### 4.3 Remove hardcoded state mapping
- [x] Removed `cat.head` / `background` references from SceneRenderer
- [x] Active states now provided by actor behaviors via `RigOutput.activeStates`
- [x] Head behavior maps `puppetState.emotion` → expression state, `puppetState.mouthShape` → mouth state
- [x] Cat behavior maps `puppetState.bgVariant` → background scene state (using targeted `background:scene` format)
- [x] Hook merges all actor active states into `ActiveStates` using simple (stateGroup → value) and targeted (nodePath:stateGroup → value) formats

### 4.4 Cleanup FlatRender fallback
- [x] Removed `part.path.startsWith('cat.')` check
- [x] FlatRender is now fully generic — no actor-specific references
- [x] Applies actor transforms from `actorRig.transforms` lookup

---

## Types Changed
- `RigOutput.offset` removed (moved to `RigGroup.offset`)
- `RigOutput.activeStates` added (behaviors declare their active states)
- `RigGroup.pivotPartId` added (groups declare their pivot part)
- `RigGroup.offset` added (groups carry their own position offset)
- `ActorRigResult.offsets` removed, `ActorRigResult.activeStates` added

## Verification
- [x] SceneRenderer has zero references to specific part/actor names (verified via grep)
- [x] TypeScript compiles clean
- [x] Editor loads (200), playback page loads (200)
- [x] No runtime errors after restart
- [ ] Visual output identical to Phase 3 (manual verification)
- [x] New scenes could plug in without SceneRenderer changes
