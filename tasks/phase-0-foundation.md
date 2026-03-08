# Phase 0: Foundation

**Goal:** Add the new actor type system and assembler interfaces. Pure addition — no existing code touched, nothing breaks.

**Status:** COMPLETE

---

## Tasks

### 0.1 Create `lib/actor-types.ts`
- [x] `SceneManifest` — root scene manifest (name, canvas, assembly list)
- [x] `AssemblyEntry` — references to actors/parts in the scene
- [x] `ActorManifest` — actor config (id, children refs, rig module, states, actions)
- [x] `ActorChildRef` — child reference (type + relative path)
- [x] `ActionDeclaration` — action name, description, params schema
- [x] `ActionParam` — param type definition (type, description, enum, default)
- [x] `PartManifest` — leaf visual config (id, asset, position, dimensions, z, pivot)
- [x] `ActorBehavior` — behavior module interface (init, tick, getStates, getActions, doAction)
- [x] `ActorContext` — runtime context passed to behavior (getState, setState, getData, setData)
- [x] `RigOutput` — tick return value (transforms, origins, groups, offset)
- [x] `RigGroup` — render group declaration (partIds, wrapper transform, independent flag)

### 0.2 Create `lib/scene-assembler.ts`
- [x] `assembleScene(scenePath)` — reads folder tree, returns `SceneConfig` + asset list + actor paths
- [x] `readActorFolder(folderPath, sceneRoot)` — recursively reads actor.json → `GroupNode`
- [x] `readPartFolder(folderPath, sceneRoot)` — reads part.json → `PartNode`
- [x] `resolveAssetPath(partFolder, assetFilename, sceneRoot)` — converts relative asset ref to scene-relative path
- [x] `resolveStateAssets()` — resolves asset paths inside state overrides
- [x] `discoverAssets()` — finds all files in an assets/ subfolder
- [x] `isActorScene()` — checks if a scene uses new actor structure vs legacy monolithic
- [x] Assembled output matches the existing `SceneConfig` type exactly

### 0.3 Create `lib/scene-disassembler.ts` (stub)
- [x] `disassembleScene(config, scenePath)` — takes SceneConfig, writes back to folder tree
- [x] Stub implementation — just the interface and types, logic in Phase 5

### 0.4 Create `lib/animation-utils.ts`
- [x] Extract `organic()` helper from `use-scene-rig.ts` (shared sine-wave composition)
- [x] Extract `expSmooth()` helper (exponential smoothing)
- [x] Keep originals in `use-scene-rig.ts` for now (no breaking changes)

---

## Verification
- [x] `tsc --noEmit` passes with no errors
- [x] No existing files modified
- [x] All new types are importable from `lib/actor-types.ts`
