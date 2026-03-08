# Phase 2: API Route Updates

**Goal:** API routes read from `scenes/` (not `public/scenes/`). New catch-all route serves assets. Consumers updated to use API-based asset URLs.

**Status:** IN PROGRESS (core done, asset mutation APIs deferred to Phase 5)

**Depends on:** Phase 1

---

## Tasks

### 2.1 Create asset-serving API route
- [x] Create `app/api/scenes/[name]/assets/[...path]/route.ts`
- [x] Catch-all route reads files from `scenes/[name]/` by relative path
- [x] Handles nested paths like `actors/cat/head/face/assets/cat-head-happy.png`
- [x] Returns correct Content-Type headers (image/png, etc.)
- [x] 404 for missing files
- [x] Cache headers (immutable, 1yr max-age)
- [x] Falls back to legacy `public/scenes/` flat assets

### 2.2 Update scene GET API
- [x] Modify `app/api/scenes/[name]/route.ts` GET handler
- [x] Use scene assembler to read from `scenes/[name]/` folder tree
- [x] Fall back to `public/scenes/[name]/scene.json` if `scenes/` doesn't exist
- [x] Return assembled `SceneConfig` (same response shape)
- [x] Asset list includes full relative paths (e.g., `actors/cat/body/assets/cat-body-update.png`)

### 2.3 Update scene PUT API
- [x] Fall back to legacy monolithic write for now
- [ ] Full disassembler support (Phase 5)

### 2.4 Update save-asset API
- [ ] Accept target folder path (deferred to Phase 5)

### 2.5 Update rename-asset API
- [ ] Find which `part.json` references the old filename (deferred to Phase 5)

### 2.6 Update delete-asset API
- [ ] Find and delete from nested `assets/` folder (deferred to Phase 5)

### 2.7 Update scene list API
- [x] Modify `app/api/scenes/route.ts`
- [x] Scan `scenes/` directory first, then `public/scenes/` for extras
- [x] Deduplicates scenes found in both

### 2.8 Update asset URL consumers
- [x] `app/scenes/page.tsx` — `assetBase` changed to `/api/scenes/${slug}/assets`
- [x] All inline `/scenes/${SCENE_SLUG}/assets/` references updated
- [x] `app/scene/page.tsx` — `assetBase` prop updated
- [x] `app/page.tsx` — preview image updated
- [x] Asset display names show filename only (not full path)
- [x] Asset search filters on filename only

### 2.9 Test end-to-end
- [x] Scene API returns assembled config with 23 assets
- [x] All asset routes return 200 (background, body, face, tail, state variants)
- [x] Editor page loads (200)
- [x] TypeScript compiles clean
- [ ] Visual verification in browser (manual)

---

## Verification
- [x] `tsc --noEmit` passes
- [x] Editor loads correctly from new folder structure
- [x] All asset URLs resolve (verified via curl)
- [ ] Save/rename/delete asset operations (deferred to Phase 5)
- [ ] Visual verification (manual step)
