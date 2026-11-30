# Resolve reference-match redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Resolve panel with a compact two-page Match/Grade panel that applies a 7-node labelled OdyGrade tree, drives fast sliders through CDL and the match through the LUT, and can restore the clip's original grade.

**Architecture:**
- **Host side:** `resolve/plugin/host.js` (main process) talks to Resolve.
  - A new pure `resolve/plugin/cdl.js` turns slider values into CDL dictionaries.
  - A new pure `resolve/plugin/ui/model.js` turns panel state into engine settings.
- **Panel:** `resolve/plugin/ui/` (index.html, ui.css, ui.js) replaces the staged copy of the AE `index.html`.
- **Engine:** gains Highlights/Shadows, mirrored in `native/src/core.cpp`.

**Tech Stack:** Electron 36 Workflow Integration (sandboxed, contextIsolation), plain ES5/ES2017 JS, node:test, C++ (native core), DaVinci Resolve Studio 21.1 scripting API.

**Spec:** `docs/superpowers/specs/2026-11-30-resolve-copycat-redesign-design.md` (builds on `docs/superpowers/specs/2026-11-28-resolve-grade-design.md`).

## Global Constraints
- **Resolve and tests:**
  - Resolve Studio 21.1, Windows x64.
  - Live tests only in the project "OdyGrade Scratch".
  - Code never creates, opens, closes, saves or switches projects or timelines (the existing static test in `tests/resolve-host.test.cjs` keeps guarding this).
- **Naming:**
  - Node labels exactly, template order 1–7: `OdyGrade NR`, `OdyGrade Match`, `OdyGrade Balance`, `OdyGrade Skin`, `OdyGrade Glow`, `OdyGrade Film`, `OdyGrade Out`.
  - No "Pocket", "Sotoi", "PG_" or "CopyCat" text in any shipped file.
- **Replacing and restoring a grade:**
  - A clip's grade is replaced only after the user confirms.
  - The original is saved first as a DRX, and the gallery still used for that is deleted right after export.
  - Restore uses `ApplyGradeFromDRX(path, 0)`.
- **Grade defaults:**
  - Match strength 0–100 %, default 70.
  - "Protect skin tones" on → `preserveSkin` 0.65, off → 0.
  - "Separate skin from surroundings" → `separateSkin`.
- **Balance and Skin nodes:**
  - The Resolve LUT is built with exposure 0, contrast 1, temperature 0, tint 0, saturation 1.
  - Those five are applied only via CDL on `OdyGrade Balance`.
  - Skin Tone is applied only via CDL on `OdyGrade Skin`.
- **Switches:**
  - After Create Grade, NR and Glow are disabled and Film is enabled.
  - For a clip that had OdyGrade nodes before this panel session, switch state is `null` ("unknown") until the user sets it.
- **Repo rules:**
  - `WorkflowIntegration.node` is copied from the local SDK at build time and never committed.
  - Commits: explicit `git add` paths, message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, no push, no `--no-verify`.
- **Panel copy and styling:** English; colours and type from the `--` variables in `src/style.css`.

## Review Focus
1. Playhead moved to another clip between pin and save-original / restore → refuse with the existing "Move the playhead back to …" message, never grab or restore another clip (Task 3 test).
2. Restore pressed with nothing saved for the pinned clip → clear error, graph untouched (Task 3 test).
3. Slider values out of range or non-numbers over IPC → rejected by `validate.js` before any Resolve call (Task 3 test).
4. A clip graded by the first build (only Match + Film labels) → treated as "no tree", Create Grade asks before replacing (Task 3 test).
5. Highlights/Shadows at 0 → output bit-identical to today in JS and native, so AE/Premiere projects do not shift (Task 2 test).

---

### Task 1: Live spike + 7-node template (controller task, live Resolve)

Run by the controller in "OdyGrade Scratch" with computer use (never `open_application` on Resolve) and the Resolve Python env from `resolve/template/NOTES.md`. Not dispatched to a subagent.

**Files:**
- Replace: `resolve/template/OdyGrade.drx`
- Modify: `resolve/template/NOTES.md` (append section "Template v2 (2026-11-30)")

- [ ] **Step 1: Build the tree.** On the VP_FX5 clip, build the serial tree 1–7 with the exact labels:
  - `OdyGrade NR`: Spatial NR, moderate default.
  - `OdyGrade Skin`: HSL qualifier on skin hues.
  - `OdyGrade Glow`: ResolveFX Glow.
  - `OdyGrade Film`: ResolveFX DCTL with `OdyGrade/OdyFilm.dctl`.
- [ ] **Step 2: Export.** Run `Timeline.GrabStill()`, `album.ExportStills([still], dir, "OdyGrade", "drx")`, then `album.DeleteStills([still])`. Copy the result to `resolve/template/OdyGrade.drx`.
- [ ] **Step 3: Verify, and write each result into NOTES.md.** Record yes/no, plus mean RGB where relevant.
  - (a) Template applies:
    - `ApplyGradeFromDRX(drx,0)` on a 1-node clip gives 7 nodes with the 7 labels.
    - `GetToolsInNode` shows the NR, Glow and DCTL tools.
  - (b) `SetCDL` on the Skin node changes only skin:
    - Export stills with `Slope 1.08 1 0.92` vs identity.
    - Pass: the non-skin region mean moves < 1/255 and the skin region moves visibly.
  - (c) Restore round trip:
    - Grab and export a DRX of a hand-made 2-node grade.
    - Apply the template, then `ApplyGradeFromDRX(saved,0)`.
    - Pass: node count, labels and image come back (mean within 1/255).
  - (d) `SetNodeEnabled` works on NR and Glow.
- [ ] **Step 4: Apply the spec's cut line**, and write each branch taken as a `Ruling:` line in the SDD ledger:
  - (b) fails → Task 3 drops `setSkinTone`, and Task 2 adds the engine fallback `skinTone`.
  - (c) fails → Task 3/5 turn Restore into "Reset nodes".
  - NR or Glow fails → drop that node and its switch.
- [ ] **Step 5: Commit**
```bash
git add resolve/template/OdyGrade.drx resolve/template/NOTES.md
git commit -m "feat(resolve): 7-node OdyGrade template and API spike notes"
```

### Task 2: Engine Highlights / Shadows (+ native mirror)

**Files:**
- Modify: `src/engine.js` (DEFAULTS, `settings` ranges, `createTransform` tone stage)
- Modify: `src/native-recipe.js` (recipe v10 line)
- Modify: `native/src/core.cpp` (settings, parse, transform, range check)
- Test: `tests/tone.test.cjs`

**Interfaces:**
- Produces: `E.DEFAULTS.highlights=0` and `E.DEFAULTS.shadows=0`, both clamped to [-1,1] by `E.settings`.

**Algorithm.** It works on OKLab L. It runs right after the contrast line and before `stock(...)`, and is skipped entirely when both values are 0:
```
wH = smooth(0.4, 1.0, L);  wS = 1 - smooth(0.0, 0.6, L)
L  = L + 0.15*highlights*wH + 0.15*shadows*wS
```

**Native.** Follow the v9 shifter precedent:
- Recipe v10 adds the line `tone <highlights> <shadows>` only when either value is non-zero.
- `core.cpp` parses that line and applies the same formula after contrast.
- A range check `|v|<=1` throws "Invalid tone".

- [ ] **Step 1: Write the failing tests** in `tests/tone.test.cjs`:
  - `tone defaults are neutral`:
    - `createTransform(null,{})` vs `{highlights:0,shadows:0}` is bit-identical on 200 seeded pixels.
    - `E.DEFAULTS.highlights===0&&E.DEFAULTS.shadows===0`.
  - `highlights lift bright, leave dark`, with `{highlights:1}`:
    - L of `[0.9,0.9,0.9]` rises by > 0.05;
    - L of `[0.05,0.05,0.05]` changes by < 0.005.
  - `shadows lift dark, leave bright`: the mirror case, with `{shadows:1}`.
  - `tone settings clamp`:
    - `E.settings({highlights:5}).highlights===1`;
    - `{shadows:NaN}` throws "Invalid setting: shadows".
  - `native matches JS tone`:
    - Same native-parity pattern as `tests/shifter.test.cjs`.
    - Use `{highlights:0.6,shadows:-0.4}`; max channel error ≤ 1/255.
    - Skip when the native exe is absent.
- [ ] **Step 2: Run** `node --test tests/tone.test.cjs`. Expect FAIL.
- [ ] **Step 3: Implement** in `engine.js`, `native-recipe.js` and `core.cpp`, then rebuild with `npm run native:build`.
- [ ] **Step 4: Run** `npm test`. Expect all pass, with the existing shifter/shadows/native suites unchanged.
- [ ] **Step 5: Commit**
```bash
git add src/engine.js src/native-recipe.js native/src/core.cpp tests/tone.test.cjs
git commit -m "feat(engine): highlights and shadows tone controls, mirrored in native core"
```

**Fallback (only if a Task 1 ruling says (b) failed):**
- Also add `skinTone` to the engine: range [-1,1], default 0.
- Inside the skin block: `c[2]+=0.04*skinTone*w`, and chroma `*(1+0.25*skinTone*w)`.
- Mirror it in native as recipe line `skin <v>`.
- Tests: `skinTone neutral at 0`, `skinTone warms only skin`.

### Task 3: Host — 7-node tree, CDL sliders, switches, original/restore, still

**Files:**
- Create: `resolve/plugin/cdl.js`
- Modify: `resolve/plugin/host.js`, `resolve/plugin/validate.js`, `resolve/plugin/main.js`, `resolve/plugin/preload.js`, `resolve/plugin/resolve-bridge.js`
- Test: `tests/resolve-cdl.test.cjs` and `tests/resolve-host.test.cjs`. The host test mock gains:
  - `item.SetCDL`;
  - `timeline.GrabStill`;
  - `project.GetGallery().GetCurrentStillAlbum()` → `{ExportStills, DeleteStills}`.

**Interfaces:**

`cdl.js` (pure, CommonJS):
- Both functions return `{NodeIndex, Slope:'r g b', Offset:'0 0 0', Power:'p p p', Saturation:'s'}`, numbers via `toFixed(6)`.
- `balance(index, {exposure, contrast, temperature, tint, saturation})`:
  - `g = 2**exposure` and `k = 0.435**(1/contrast - 1)` (pivot 0.435).
  - Slope = `g*k*[1+0.1*temperature, 1-0.1*tint, 1-0.1*temperature]`.
  - Power = contrast.
  - Saturation = saturation.
- `skin(index, tone)`:
  - Slope = `[1+0.08*tone, 1, 1-0.08*tone]`.
  - Power = `'1 1 1'`.
  - Saturation = `1+0.25*tone`.

`host.js` additions:
- `LABELS`: the 7 labels, in template order.
- `pin(r)` returns `{clipName, itemId, hasTree:boolean, switches:{nr,glow,film}}`. Each switch value is `true`, `false`, or `null` (unknown).
- `ensureNodes(r, templatePath, confirmed, tmpDir)`:
  - The tree marker is `OdyGrade Balance`, so first-build clips count as "no tree".
  - When confirmed:
    1. `saveOriginal`;
    2. apply the DRX;
    3. `SetNodeEnabled` (NR,false), (Glow,false), (Film,true);
    4. switches become `{nr:false,glow:false,film:true}`.
- `setBalance(r, values)` and `setSkinTone(r, tone)`:
  - Find the node by label and call `item.SetCDL(...)`.
  - Throw "Resolve rejected the CDL." when it returns false.
- `setSwitch(r, name, on)`, with name `'nr'|'glow'|'film'`.
- `setEnabled(r, on)` (Before/After):
  - Toggles all 7 nodes.
  - When turned back on, it restores the switch states. Nodes whose switch is `null` are enabled.
- `saveOriginal(r, tmpDir)` returns `{file}`:
  - Same playhead check as `capture`.
  - `GrabStill`, then `ExportStills` to `tmpDir` with prefix `odygrade-orig-<itemId>`.
  - Pick the exported `.drx` by prefix, then `DeleteStills`.
  - Keep the file per itemId.
- `restoreOriginal(r)`:
  - Same playhead check.
  - Throws "Nothing to restore for this clip." when nothing is saved.
  - Otherwise `ApplyGradeFromDRX(saved, 0)`, and the switches become `null`.
- `saveStill(r)`: same playhead check, then `timeline.GrabStill()` into the user's current gallery album (this one is kept); returns `{ok:true}`.

IPC (main/preload/bridge):
- New: `setBalance`, `setSkinTone`, `setSwitch`, `restoreOriginal`, `saveStill`.
- `ensureNodes` now passes `TMP_DIR`.

`validate.js`:
- `checkBalance(o)`: exactly the five keys; numbers within exposure [-4,4], contrast [0.5,1.8], temperature/tint [-1,1], saturation [0,2].
- `checkTone(v)`: within [-1,1].
- `checkSwitch(n)`: one of the three names.
- Remove `checkWhich` and the `which` parameter: Film has its own switch now.

- [ ] **Step 1: Write the failing tests.**
  - `tests/resolve-cdl.test.cjs`:
    - `balance neutral is identity`: NodeIndex 3; Slope, Power and Saturation all `1.000000`.
    - `exposure +1 doubles slope`.
    - `contrast keeps the pivot`: `(0.435*k)**1.4 ≈ 0.435` within 1e-9.
    - `skin tone warms`: tone 1 gives R slope 1.08 and B slope 0.92.
  - `tests/resolve-host.test.cjs`:
    - `ensureNodes treats a first-build clip as no tree`: Match + Film labels give `needsConfirm`.
    - `confirmed ensureNodes saves original, applies, sets switch defaults`:
      - order `GrabStill` → `ExportStills` → `DeleteStills` → `ApplyGradeFromDRX`;
      - `SetNodeEnabled` (NR,false), (Glow,false), (Film,true);
      - switches `{nr:false,glow:false,film:true}`.
    - `pin on a clip with an existing tree reports unknown switches`: all `null`.
    - `setBalance calls SetCDL on the Balance node`.
    - `setBalance throws when SetCDL returns false`.
    - `restore without saved original throws and touches nothing`.
    - `restore applies the saved DRX with mode 0 and clears switches`.
    - `saveOriginal refuses when the playhead moved`.
    - `Before/After off then on restores switch states`: NR stays off.
    - `saveStill grabs a still and does not delete it`.
  - `tests/resolve-build.test.cjs`: `validators reject out-of-range balance, extra keys, bad switch names`.
  - Update the existing tests that use the two-node mock or `which` to the 7-node mock, keeping their intent.
- [ ] **Step 2: Run** `node --test tests/resolve-cdl.test.cjs tests/resolve-host.test.cjs tests/resolve-build.test.cjs`. Expect FAIL.
- [ ] **Step 3: Implement.** Follow any Task 1 ledger rulings: drop the switch for a dropped node, or make restore re-apply the template under the name "Reset nodes".
- [ ] **Step 4: Run** `npm test`. Expect PASS.
- [ ] **Step 5: Commit**
```bash
git add resolve/plugin/cdl.js resolve/plugin/host.js resolve/plugin/validate.js resolve/plugin/main.js resolve/plugin/preload.js resolve/plugin/resolve-bridge.js tests/resolve-cdl.test.cjs tests/resolve-host.test.cjs tests/resolve-build.test.cjs
git commit -m "feat(resolve): 7-node tree, CDL sliders, switches, restore original"
```

### Task 4: Panel state model (pure)

**Files:**
- Create: `resolve/plugin/ui/model.js` (UMD like `src/live-apply.js`, global `OdyResolveModel`)
- Test: `tests/resolve-ui-model.test.cjs`

**Interfaces:**
- `CAMERAS`: ordered `[{brand, profiles:[{id,label}]}]`, built only from `CM.PROFILES` ids. Nikon and RED are omitted because the engine has no profile for them.

  | Brand | Profile id | Label |
  |---|---|---|
  | Standard | `srgb` | Rec.709 / sRGB |
  | Standard | `rec709-gamma24` | Rec.709 gamma 2.4 |
  | Standard | `hlg-rec2020` | HLG |
  | Standard | `pq-rec2020` | PQ |
  | Sony | `sony-slog3-sgamut3cine` | S-Log3 / S-Gamut3.Cine |
  | Panasonic | `panasonic-vlog-vgamut` | V-Log / V-Gamut |
  | Canon | `canon-clog3-cinemagamut` | C-Log3 / Cinema Gamut |
  | Fujifilm | `fujifilm-flog-fgamut` | F-Log / F-Gamut |
  | DJI | `dji-dlog-dgamut` | D-Log / D-Gamut |
  | Apple | `apple-log-rec2020` | Apple Log |
  | Blackmagic | `blackmagic-film5-wg5` | Film Gen 5 |
  | ARRI | `arri-logc3-awg3` | LogC3 / AWG3 |

- `defaults()` returns:
  - `profile:'srgb'`, `strength:70`, `separateSkin:true`, `protectSkin:true`;
  - `exposure:0`, `highlights:0`, `shadows:0`, `contrast:1`, `temperature:0`, `tint:0`, `saturation:1`;
  - `band:0`, `shifter:` eight `[0,0]` pairs, `skinTone:0`, `filmLook:0`, `look:'neutral'`, `stock:'none'`.
- `lutSettings(s)` returns engine settings:
  - `strength:s.strength/100`, `preserveSkin:s.protectSkin?0.65:0`, `inputProfile:s.profile`;
  - `highlights`, `shadows`, `shifter`, `look`, `stock` as given, and `stockAmount:s.filmLook`;
  - the Balance five forced neutral: exposure 0, contrast 1, temperature 0, tint 0, saturation 1.
- `balanceValues(s)`: `{exposure, contrast, temperature, tint, saturation}`.
- `fitOptions(s)`: `{separateSkin:s.separateSkin}`.

- [ ] **Step 1: Write the failing tests:**
  - `every camera profile exists in CM.PROFILES and every CM profile is listed once`.
  - `defaults match the spec`: strength 70, both skin boxes true.
  - `lutSettings forces balance neutral`: set exposure 2 etc., get neutral LUT settings, and `E.settings(...)` accepts the result.
  - `protect skin maps to 0.65 / 0`.
  - `strength percent maps to 0..1`.
- [ ] **Step 2: Run** `node --test tests/resolve-ui-model.test.cjs`. Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`. Expect PASS.
- [ ] **Step 5: Commit**
```bash
git add resolve/plugin/ui/model.js tests/resolve-ui-model.test.cjs
git commit -m "feat(resolve): panel state model and camera list"
```

### Task 5: Two-page panel + build staging

**Files:**
- Create: `resolve/plugin/ui/index.html`, `resolve/plugin/ui/ui.css`, `resolve/plugin/ui/ui.js`
- Modify:
  - `resolve/plugin/main.js`: window 360×760, `loadFile('ui/index.html')`.
  - `tools/resolve.cjs`: stop staging the patched root `index.html`. Keep staging `src/`, so `ui/index.html` can load `../src/engine.js`, `../src/color-management.js`, `../src/live-apply.js`, `../resolve-bridge.js` and `model.js`.
  - `src/live-apply.js`: `createGrade` takes `o.message` as the confirm text.
- Test: `tests/resolve-ui.test.cjs`; update `tests/resolve-build.test.cjs` and `tests/resolve-live.test.cjs`.

**Interfaces:**
- Consumes:
  - Task 3 bridge methods;
  - Task 4 `OdyResolveModel`;
  - `OdyLiveApply.createScheduler` and `OdyLiveApply.createGrade`;
  - `E.fit(src, ref, settings, fitOptions)` and `E.cube(model, settings, 33)`.

**Page "Match"** (element ids in brackets):
- Choose reference [`ref`], a file input accepting `.jpg,.jpeg,.png`, with the file name in [`refName`].
- Camera brand [`brand`] and profile [`profile`].
- Match strength [`strength`]: 0–100, number + range.
- Checkboxes:
  - [`separateSkin`] "Separate skin from surroundings";
  - [`protectSkin`] "Protect skin tones".
- [`create`] "Create Grade", with the progress overlay [`progress`, `progressPct`] "Creating your grade N%".
- [`status`] line. It also shows the RCM/ACES warning from the first build.
- [`restore`] "Restore original".
- [`toGrade`] "Back to Grade", hidden until a grade exists.

**Page "Grade"**:
- Sliders [`exposure`, `highlights`, `shadows`, `contrast`, `temperature`, `tint`, `saturation`].
- Shifter: [`band`] select of `E.SHIFTER_COLORS`, plus [`shiftHue`, `shiftSat`] for the selected band.
- [`skinTone`] and [`filmLook`].
- Switches [`swNR`, `swGlow`, `swFilm`]. A `null` state shows the checkbox as `indeterminate`.
- [`beforeAfter`], [`still`] "Save still", [`reset`], [`toMatch`] "Match".

**Behaviour:**
- **Create Grade:**
  - Calls `createGrade` with the message "OdyGrade will replace this clip's grade with its seven nodes. Your current grade is saved and can be restored. Continue?".
  - Progress points:
    - 10 after pin + ensureNodes;
    - 40 after capture;
    - 70 after `E.fit`;
    - 90 after `E.cube`;
    - 100 after `applyGrade` + `setBalance` + `setSkinTone`.
- **Sliders:** each kind has its own scheduler.
  - Balance → `setBalance`, 30 ms.
  - Skin Tone → `setSkinTone`, 30 ms.
  - LUT sliders (strength, highlights, shadows, shifter, filmLook) → `applyGrade(E.cube(model, lutSettings, 33))`, 150 ms.
- **Reset:** back to model defaults, then all three paths apply.
- **Errors:** shown in `status` with class `error`.

- [ ] **Step 1: Write the failing tests.**
  - `tests/resolve-ui.test.cjs` (static; reads the files):
    - `panel has every control id listed in the plan`.
    - `no third-party product names`: no match for /Pocket|Sotoi|PG_|CopyCat/i in any file under `resolve/plugin/`.
    - `ui.css has no hex colours outside a :root block that reuses src/style.css variables`.
    - `confirm message mentions restore`.
  - `tests/resolve-build.test.cjs`: `staged plugin has ui/index.html and no root index.html`.
  - `tests/resolve-live.test.cjs`: `createGrade uses the supplied message`.
- [ ] **Step 2: Run** those tests. Expect FAIL.
- [ ] **Step 3: Implement.**
  - Decode images to ImageData with the canvas `getImageData` pattern from `src/app.js`.
  - Run the fit on the main thread, with an `await` yield between progress steps.
- [ ] **Step 4: Run** `npm test` and `node tools/resolve.cjs`. Expect PASS and "Staged …".
- [ ] **Step 5: Commit**
```bash
git add resolve/plugin/ui/index.html resolve/plugin/ui/ui.css resolve/plugin/ui/ui.js resolve/plugin/main.js tools/resolve.cjs src/live-apply.js tests/resolve-ui.test.cjs tests/resolve-build.test.cjs tests/resolve-live.test.cjs
git commit -m "feat(resolve): two-page match/grade panel"
```

### Task 6: Live verification, release, notes (controller task)

- [ ] **Step 1: Stage and install.**
  - Run `npm run release:resolve`.
  - Re-install only with the user's approval, and only with Resolve closed.
  - The user reopens the panel via Workspace › Workflow Integrations.
- [ ] **Step 2: Live check** in "OdyGrade Scratch" on VP_FX5, profile Sony S-Log3. Record mean-RGB evidence in the ledger.
  - Create Grade gives 7 labelled nodes, and the progress reaches 100.
  - Each Balance slider moves the image instantly; the LUT sliders update.
  - Skin Tone changes skin only.
  - The NR/Glow/Film switches and Before/After work.
  - Restore original brings back the previous grade.
  - Save still adds exactly one still, and no other still is left behind.
- [ ] **Step 3: Notes.** Update the Obsidian project note (`01 - Projects`) and add the ADR "Resolve grade as labelled node tree + CDL".
- [ ] **Step 4: Finish.** Final whole-branch review on the most capable model, then finishing-a-development-branch. No push unless the user asks.
