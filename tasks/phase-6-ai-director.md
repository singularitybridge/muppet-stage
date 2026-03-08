# Phase 6: AI Director Integration

**Goal:** AI director uses actor-declared actions. Director prompt generated dynamically from actor capabilities.

**Status:** COMPLETE

**Depends on:** Phase 3 (can run parallel to Phase 4-5)

---

## Tasks

### 6.1 Dynamic prompt generation
- [x] `getSceneCapabilities()` — walks actor manifests, collects states and actions
- [x] `generateDirectorPrompt()` — produces system prompt from capabilities
- [x] Mouth states excluded from prompt (auto-driven by lip sync)
- [x] `/api/direct` uses dynamic prompt for actor-based scenes, falls back to static for legacy

### 6.2 Generic action dispatch
- [x] Added `setState` action type: `{ type: "setState", target: "cat.head", group: "expression", value: "happy" }`
- [x] Generic `states` store added to `ScenePuppetState` — `Record<string, Record<string, string>>`
- [x] Director hook maps `setState` → generic states store
- [x] Legacy `emotion`/`background` action types kept as aliases for backward compat
- [x] Head behavior reads from `states['cat.head']` with legacy fallback
- [x] Cat behavior reads from `states.background` with legacy fallback
- [x] Gaze now a separate state group (was mixed into `emotion` before)

### 6.3 Actor action UI
- [ ] In editor, select an actor → see and trigger its available actions (deferred)
- [ ] Preview state changes in real-time (deferred)

---

## Types Changed
- `ScenePuppetState.states` added — generic state store for director setState
- `SceneAction` union — added `setState` type, kept `emotion`/`background` as legacy
- `SceneEmotion` type removed (no longer needed)

## New Files
- `lib/prompt-generator.ts` — dynamic prompt generation from scene manifests

## Verification
- [x] AI director returns `setState` actions with correct targets and state groups
- [x] Generated prompt includes all states from actor manifests (except mouth)
- [x] Gaze directions work as separate controls (`setState("cat.head", "gaze", "up")`)
- [x] Legacy scripts still work (emotion/background aliases)
- [x] TypeScript compiles clean
- [x] Pages load (200): /scene, /scenes
- [x] No runtime errors
