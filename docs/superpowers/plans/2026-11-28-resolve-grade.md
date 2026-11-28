# OdyGrade for DaVinci Resolve Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The OdyGrade panel running inside Resolve Studio 21.1, matching a reference onto the current clip through a regenerated LUT. A film DCTL, a new Shifter control and a Resolve-only release go with it.

**Architecture:**
- **Panel:** the existing panel (`index.html` + `src/*.js`) runs unchanged in a Workflow Integration Electron shell. Only `src/bridge.js` is swapped for `resolve/plugin/resolve-bridge.js`.
- **Host logic:** Resolve calls live in `resolve/plugin/host.js`, a set of pure async functions that take the Resolve object as an argument. `main.js` exposes them over IPC, and they are unit-tested with a mock Resolve.
- **Film module:** `resolve/OdyFilm.dctl` mirrors `src/film.js`. It is checked against `film.js` through a small C++ host that compiles the DCTL body.

**Tech Stack:** Electron 36 (Resolve's), Node 18+ `node:test`, DCTL, C++ via the existing `tools/native.cjs` toolchain, PowerShell.

**Spec:** `docs/superpowers/specs/2026-11-28-resolve-grade-design.md`

## Global Constraints
- Resolve Studio 21.1, Windows x64, colour science DaVinci YRGB. The panel warns, without blocking, when `colorScienceMode` is not `davinciYRGB`.
- Use only OdyGrade's own names, copy and looks. No Pocket or Sotoi names, logos or looks.
- **Never touch the user's projects.**
  - Live tests run only when `GetProjectManager().GetCurrentProject().GetName()` is `"OdyGrade Scratch"`. The user opens that project themselves.
  - Code never creates, opens, closes, saves or switches projects.
- Never replace a clip's grade without asking: the DRX template is applied only after a renderer `confirm()`.
- Single source of truth: `src/engine.js`, `src/film.js` and `src/color-management.js`. Do not fork them under `resolve/`.
- `WorkflowIntegration.node` is Blackmagic's binary.
  - It is not committed or shipped.
  - The build and install scripts copy it from `%ProgramData%\Blackmagic Design\DaVinci Resolve\Support\Developer\Workflow Integrations\Examples\SamplePlugin\`.
- Stage files with explicit `git add` paths. Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- No commit, push or install without the user's approval. Each task's commit step means: ask, then commit.
- Two separate releases:
  - the existing AE/Premiere zip (`tools/release.cjs`), unchanged;
  - a new `OdyGrade-Resolve-<version>-win64.zip` (`tools/release-resolve.cjs`).

## Review Focus
1. **Playhead moves after Create Grade.** Slider changes must keep editing the pinned clip, not the clip under the playhead. Test: Task 5, `applyGrade targets the pinned item`.
2. **Clip without OdyGrade nodes.** The user cancels the confirm: the clip's grade stays untouched and the status says so. Test: Task 5, `declined template leaves graph untouched`.
3. **Rapid slider drags.** Calls must be debounced and serialised. At most one `SetLUT` is in flight, and the last value wins. Test: Task 7, `live apply coalesces bursts`.
4. **LUT folder clutter or stale LUT cache.** Each apply writes a new file name, deletes the clip's previous file and calls `RefreshLUTList` before `SetLUT`. Test: Task 5, `applyGrade rotates files`.
5. **Capture of a graded frame.** OdyGrade nodes are disabled during the export and restored afterwards, even when the export throws. Test: Task 5, `capture restores nodes on failure`.

---

### Task 1: Spike: DRX template, still export, LUT reload (throwaway, in "OdyGrade Scratch")

**Files:**
- Create: `resolve/spike/probe.py` (throwaway; deleted at the end of the task)
- Create: `resolve/template/OdyGrade.drx`
- Create: `resolve/template/NOTES.md`

The user prepares the scratch setup by hand:
- open a project named `OdyGrade Scratch` with one clip (e.g. an S-Log3 clip);
- on the Color page build node 1, labelled `OdyGrade Match` (no LUT);
- build node 2, labelled `OdyGrade Film`, with ResolveFX **DCTL** and `OdyFilm.dctl` selected (a stub DCTL that returns its input is fine for the spike).

- [ ] **Step 1:** `probe.py` (run with the davinci-resolve-mcp venv python and env from `claude mcp get davinci-resolve`) aborts unless the project name is `OdyGrade Scratch`.
- [ ] **Step 2:** In `probe.py`, `GrabStill()` the clip, then `ExportStills([still], dir, "OdyGrade", "drx")`. Copy the `.drx` to `resolve/template/OdyGrade.drx`.
- [ ] **Step 3:** On a second clip with a default graph, `ApplyGradeFromDRX(path, 0)`. Record in NOTES.md:
  - `GetNumNodes()` and both `GetNodeLabel()` values;
  - `GetToolsInNode(2)`;
  - whether the DCTL keeps `OdyFilm.dctl` (user confirms in the UI).
- [ ] **Step 4:** Probe `ExportCurrentFrameAsStill(<tmp>.png)`. Record in NOTES.md:
  - the bit depth of the PNG;
  - whether node enable state affects the export (compare pixel means with node 1 enabled vs disabled after `SetLUT` of an obvious test LUT).
- [ ] **Step 5:** Write `A.cube`, `RefreshLUTList()`, `SetLUT(1,A)`. Then overwrite `A.cube` with different content and set it again. Record whether the image updates. This decides the file-rotation rule in Task 5.
- [ ] **Step 6: Decision.**
  - If step 3 shows the DCTL selection is lost: NOTES.md states "manual film node". Task 7's guide shows the one-time manual step, and the template keeps node 1 only.
  - Delete `resolve/spike/`.
- [ ] **Step 7: Commit** (after approval) `resolve/template/OdyGrade.drx resolve/template/NOTES.md`.

### Task 2: Shifter in the JS engine

**Files:**
- Modify: `src/engine.js` (DEFAULTS, `settings()`, `createTransform`, exports)
- Test: `tests/shifter.test.cjs`

**Interfaces:**
- Produces:
  - `DEFAULTS.shifter`: an array of 8 `[hue, sat]` pairs, all `[0,0]`.
  - `E.SHIFTER_COLORS`: `["red","orange","yellow","green","cyan","blue","purple","magenta"]`.
  - `E.settings()` validates `shifter`:
    - exactly 8 pairs of finite numbers;
    - hue is clamped to [-0.5,0.5] rad;
    - sat is clamped to [-1,1];
    - anything else throws `"Invalid setting: shifter"`.

- [ ] **Step 1: Write failing tests.**
  - `shifter defaults are neutral`: `createTransform(null,{})` equals `createTransform(null,{shifter:<zeros>})` on 200 random RGB within 1e-12.
  - `shifter rotates only its band`: with hue +0.3 on "blue", `(0.1,0.2,0.9)` changes hue by more than 0.2 rad, while `(0.9,0.2,0.1)` changes by less than 0.01.
  - `shifter sat -1 greys the band`: green `(0.1,0.8,0.1)` with green sat -1 has OKLab chroma below 0.02.
  - `settings rejects bad shifter`: 7 pairs, NaN, and a string all throw.
- [ ] **Step 2:** Run `node --test tests/shifter.test.cjs`. Expect FAIL.
- [ ] **Step 3: Implement.**
  - Band centres are the OKLab hues `atan2(b,a)` of `toLab` of #ff0000, #ff8000, #ffff00, #00ff00, #00ffff, #0000ff, #8000ff and #ff00ff, computed once at load.
  - Membership is `exp(-(angle(h-k)/0.45)²)`, normalised over the 8 bands, times `smooth(0.02,0.06,chroma)`.
  - Apply in `createTransform` right after the look saturation lines (before contrast). Rotate a,b by Σm·hue and scale by `1+Σm·sat`, clamped to ±0.3 like `applyHue`.
  - Add a comment `// Mirrored in core.cpp (shifter)`.
- [ ] **Step 4:** Run `npm test`. Expect all PASS. The existing 101 tests are unchanged, because the default is neutral.
- [ ] **Step 5: Commit** (after approval).

### Task 3: Shifter in the native core and recipe

**Files:**
- Modify: `native/include/odygrade/core.hpp` (`Settings::shifter`: `std::array<std::array<double,2>,8>{}`)
- Modify: `native/src/core.cpp` (apply + validate; bands mirror Task 2 exactly)
- Modify: `native/src/recipe.cpp` (read v9)
- Modify: `src/native-recipe.js` (emit v9)
- Test: `tests/shifter.test.cjs` (append), `native/tests/core_tests.cpp` (append)

**Interfaces:**
- Consumes: Task 2 `settings.shifter`.
- Produces: native recipe v9.
  - v9 is v8 plus one line `shifter h1 s1 … h8 s8` after the `stock` line (and after `output` when present).
  - `compile` emits v9 only when any shifter value is non-zero. Otherwise it keeps v5–v8, so older effects still load old grades.

- [ ] **Step 1: Write failing tests.**
  - JS `native shifter matches JS`: build strips from `tests/shadows.test.cjs`, blue hue +0.3 and green sat -0.5. Compile, then run `odygrade-render.exe` as `shadows.test.cjs` does. Expect max diff ≤ 1.
  - JS `zero shifter keeps old recipe version`: the first line does not contain `9`.
  - C++: `read_recipe` rejects `shifter` with 15 numbers and rejects a hue of 0.6.
- [ ] **Step 2:** Run `node tools/native.cjs build && npm test`. Expect FAIL.
- [ ] **Step 3: Implement.** Bump the accepted versions in `recipe.cpp` to include 9. Check `native/adobe/adapter.cpp` keeps `base.settings.shifter` from the recipe; no new AE UI params.
- [ ] **Step 4:** Rebuild, then run `npm test` and `.native-build/Release/odygrade-core-tests.exe`. Expect PASS.
- [ ] **Step 5: Commit** (after approval).

### Task 4: OdyFilm.dctl with parity host

**Files:**
- Create: `resolve/OdyFilm.dctl`
- Create: `resolve/tests/dctl_host.cpp`. This is a shim that defines `__DEVICE__`, `__TEXTURE__`, `float3`, `make_float3`, `_tex2D`, `_powf`, `_sqrtf`, `_fabs`, `_sinf`, `_floorf`, `TIMELINE_FRAME_INDEX` and a `DEFINE_UI_PARAMS` macro that declares globals. It includes the `.dctl`, reads `width height frame <params…>` and RGBA8 from stdin, and writes RGB8 to stdout.
- Modify: `tools/native.cjs` (also build `odygrade-dctl-host.exe`)
- Test: `tests/dctl.test.cjs`

**Interfaces:**
- Consumes: `film.js` `DEFAULTS`, `GAUGES`, `FORMATS` (copy the numbers into the DCTL with a comment pointing at film.js).
- Produces: `DEFINE_UI_PARAMS`, in this order and with these labels:
  - checkbox On switches: `Grain On`, `Bleach On`, `Vignette On`, `Lab On`, `Ratio On`, `Format On`;
  - sliders 0–1: `Grain`, `Bleach`, `Vignette`, `Bloom`, `Halation`, `Gate weave`, `Flicker`, `Dust`;
  - combos: `Gauge` (Classic/8/16/35/65), `ISO` int slider 50–500 (default 200), `Ratio` (1.33/1.85/2.39), `Format` (Regular 8/Super 8/16 mm/Super 16/35 mm/IMAX), `Perforations` checkbox.
  - Values are 0–1 floats, the same scale as film.js divided by 255.

- [ ] **Step 1: Write failing tests** (skip if the host exe is missing, as `shadows.test.cjs` does).
  - `dctl deterministic parity`: on a 96×54 gradient-plus-colour-patches frame, each of bleach 0.7, vignette 0.6, ratio 2.39, bloom 0.5 and halation 0.5 (grain off, format off) is within **2/255** of `F.apply`.
  - `dctl grain statistics`: on a flat grey 128 frame with gauge 35 and ISO 200, the per-pixel std dev of (out − 128) is within ±25% of film.js. Frame 1 vs frame 2 differ in more than 90% of pixels.
  - `dctl format`: 35 mm with perforations draws a non-zero perforation coverage at the left edge, like film.js.
- [ ] **Step 2:** Run `node tools/native.cjs build && node --test tests/dctl.test.cjs`. Expect FAIL.
- [ ] **Step 3: Implement** `transform(int p_Width,int p_Height,int p_X,int p_Y,__TEXTURE__ p_TexR,__TEXTURE__ p_TexG,__TEXTURE__ p_TexB)`, porting film.js `apply` per pixel.
  - Bloom/halation: blur radius `round(min(w,h)*.018)`, a 2-D sparse box of 9×9 taps over the threshold light. This is within 2/255 of film.js's box blur on the test frame; tune the taps until the test passes.
  - Grain/dust/weave: replace the `sin` hash with an integer hash (PCG) seeded by `TIMELINE_FRAME_INDEX`.
  - The dust mask is evaluated per pixel by looping over the frame's specks. The count follows film.js, max 40.
- [ ] **Step 4:** Run the tests. Expect PASS.
- [ ] **Step 5: Commit** (after approval).

### Task 5: Resolve host module (main-process logic)

**Files:**
- Create: `resolve/plugin/host.js` (CommonJS; no Electron import)
- Test: `tests/resolve-host.test.cjs` (mock Resolve: plain objects with async methods recording calls)

**Interfaces:**
- Produces (all `async`, all take `resolve` as the first argument and return plain JSON):
  - `info(resolve)` returns `{name,version,project,colorScience,scratch:boolean}`.
  - `pin(resolve)` returns `{clipName,itemId}` and stores the `TimelineItem` from `GetCurrentTimeline().GetCurrentVideoItem()` in module state. It throws `"Open the Color page and put the playhead on a clip."` if there is none.
  - `capture(resolve,tmpDir)` returns `{path}`.
    - It pins (if needed) and disables nodes labelled `OdyGrade Match` / `OdyGrade Film` on the pinned graph.
    - It calls `Project.ExportCurrentFrameAsStill(<tmpDir>/odygrade-<time>.png)`, then restores the previous enable states in a `finally` block.
  - `ensureNodes(resolve,templatePath,confirmed)` returns `{ok:true}`, `{needsConfirm:true}` (when no labelled node exists and `confirmed` is false) or `{declined:true}`. With `confirmed` true it calls `Graph.ApplyGradeFromDRX(templatePath,0)`.
  - `applyGrade(resolve,cubeText,lutRoot)` returns `{file}`. On the pinned item:
    - write `lutRoot/OdyGrade/<itemId>-<counter>.cube`;
    - delete that item's previous file;
    - call `Project.RefreshLUTList()`, then `SetLUT(<index of "OdyGrade Match">, file)`;
    - throw if `SetLUT` returns false.
  - `setEnabled(resolve,on)` toggles both labelled nodes (Before/After).
  - `cleanup(lutRoot)` deletes `lutRoot/OdyGrade/*.cube` files not referenced in this session.

- [ ] **Step 1: Write failing tests.**
  - `applyGrade targets the pinned item`: after `pin`, the mock's current item changes; `applyGrade` still calls `SetLUT` on the first item's graph.
  - `applyGrade rotates files`: two applies leave exactly one file, and `RefreshLUTList` is called before each `SetLUT`.
  - `declined template leaves graph untouched`: `ensureNodes(...,false)` returns `needsConfirm` and makes no `ApplyGradeFromDRX` call.
  - `capture restores nodes on failure`: the export throws, the enable states are restored and the error is rethrown.
  - `info flags non-scratch`: project "Untitled Project" gives `scratch:false`.
- [ ] **Step 2:** Run `node --test tests/resolve-host.test.cjs`. Expect FAIL.
- [ ] **Step 3: Implement.** Use the Task 1 NOTES.md results for the file-rotation rule and the still format.
- [ ] **Step 4:** Run `npm test`. Expect PASS.
- [ ] **Step 5: Commit** (after approval).

### Task 6: Electron shell, bridge and build

**Files:**
- Create: `resolve/plugin/manifest.xml` (Id `com.odyworks.odygrade.resolve`, Name `OdyGrade`, FilePath `main.js`)
- Create: `resolve/plugin/package.json`
- Create: `resolve/plugin/main.js`. It builds the window following the Resolve `SamplePlugin` layout: `contextIsolation:true`, `sandbox:true`, `nodeIntegration:false`. It calls `WorkflowIntegration.Initialize(PLUGIN_ID)` and then `ipcMain.handle('ody:<fn>')` for each `host.js` function, passing `GetResolve()`.
- Create: `resolve/plugin/preload.js`. It calls `contextBridge.exposeInMainWorld('odyResolve',{info,pin,capture,ensureNodes,applyGrade,setEnabled,save})`. `save` is a `dialog.showSaveDialog` and write in main.
- Create: `resolve/plugin/resolve-bridge.js`. It defines `window.OdyBridge` with the same surface as `src/bridge.js`, plus Resolve extras:
  - `{available, kind:"resolve", info, capture, save, pin, ensureNodes, applyGrade, setEnabled}`
- Create: `tools/resolve.cjs`. It builds `release/OdyGrade-Resolve/com.odyworks.odygrade.resolve/` by:
  - copying `resolve/plugin/*`, `index.html`, `src/` and `assets/`;
  - rewriting `<script src="src/bridge.js">` to `resolve-bridge.js`;
  - copying `resolve/OdyFilm.dctl` and `resolve/template/OdyGrade.drx`;
  - copying `WorkflowIntegration.node` from the Resolve SDK path.
- Test: `tests/resolve-build.test.cjs`

- [ ] **Step 1: Write failing test.** `resolve build stages a runnable plugin`:
  - after `node tools/resolve.cjs`, the stage has `manifest.xml`, `main.js`, `preload.js`, `index.html` (referencing `resolve-bridge.js`, not `src/bridge.js`), `src/engine.js` and `WorkflowIntegration.node`;
  - `main.js` contains `contextIsolation: true`.
- [ ] **Step 2:** Run it. Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run `npm test` and `node tools/check.cjs`. Expect PASS.
- [ ] **Step 5: Commit** (after approval).

### Task 7: Panel Resolve mode (live apply, Before/After, film guide, Shifter UI)

**Files:**
- Create: `src/live-apply.js`. It uses the same UMD wrapper as `film.js` and exports `createScheduler(applyFn, delayMs, timers)`, which returns `{schedule(payload), flush(): Promise}`. `timers` defaults to the globals `{setTimeout,clearTimeout}`.
- Modify: `src/app.js`, `index.html` (load `src/live-apply.js`), `src/style.css`
- Test: `tests/panel-ui.test.cjs` (append; it checks static HTML/CSS, no DOM), `tests/resolve-live.test.cjs` (node, pure scheduler)

**Interfaces:**
- Consumes: Task 6 `OdyBridge` (Resolve extras), Task 2 `E.SHIFTER_COLORS`.
- Produces:
  - **Shifter UI (all hosts):** a "Shifter" section with 8 rows (colour swatch, Hue slider −0.5..0.5, Sat slider −1..1) writing `state.settings.shifter`. Reset zeroes it; Save/Load recipe carries it.
  - **Resolve mode** (`B.kind==="resolve"`):
    - **Create grade:** Create grade runs `B.pin` → `B.ensureNodes(tpl,false)`. On `needsConfirm`, it shows `confirm("OdyGrade will replace this clip's grade with its two nodes. Continue?")`, then calls `ensureNodes(tpl,true)`. Then it fits and calls `applyGrade(E.cube(state.model, live().settings, 33))`.
    - **Live apply:** after every `requestRender` while a clip is pinned, it calls `scheduleApply()`. This is debounced 300 ms with one call in flight; a newer request replaces a queued one.
    - **Before/After:** the Before button calls `B.setEnabled(false)` and Graded calls `B.setEnabled(true)`. Split stays panel-only.
    - **Film section:** it is replaced by a guide. The guide says: "Film tools run in the OdyGrade Film node. Select it on the Color page and use its sliders (On switches for Grain, Bleach, Vignette, Lab, Ratio, Format)." It also has a "Film node on/off" toggle.
    - **Colour science:** when `info().colorScience!=="davinciYRGB"`, a status warning appears.
    - **Hidden in Resolve mode:** "Apply to selected clips" (the Adobe native apply) is hidden.
- [ ] **Step 1: Write failing tests.**
  - `live apply coalesces bursts` (`createScheduler` with a fake timer object, `applyFn` resolving after 50 ms): 10 `schedule(i)` calls within 100 ms lead to at most 2 `applyFn` calls, the last one with payload 9, and never two at once.
  - `shifter rows exist`: `index.html` has inputs `shiftHue0`…`shiftHue7` (min −0.5, max 0.5) and `shiftSat0`…`shiftSat7` (min −1, max 1) inside a section titled "Shifter".
  - The Resolve-mode hide/show behaviour is checked live in Task 9.
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3: Implement.** Follow the existing panel style (dark, compact rows, section headers like the Color page). No new colours outside `style.css` variables.
- [ ] **Step 4:** Run `npm test`, then `npm run dev` and visually check the Shifter section in the browser preview.
- [ ] **Step 5: Commit** (after approval).

### Task 8: Install script and Resolve-only release

**Files:**
- Create: `resolve/installer/Install.ps1` and `resolve/installer/Uninstall.ps1`. No admin rights are needed: ProgramData is user-writable for these folders. If it is not, the script stops with a clear message.
  - **Install** copies the plugin folder to `%ProgramData%\Blackmagic Design\DaVinci Resolve\Support\Workflow Integration Plugins\com.odyworks.odygrade.resolve`.
    - It copies `WorkflowIntegration.node` from the local SDK. If the SDK is missing, it stops with a clear message.
    - It copies `OdyFilm.dctl` to `...\Support\LUT\OdyGrade\` and the DRX next to the plugin.
    - If anything already exists there, it is first backed up to `%LOCALAPPDATA%\OdyGrade\resolve-backup-<time>\`.
    - It refuses to run while `Resolve.exe` is running. Check with `Get-Process Resolve`; never stop it.
  - **Uninstall** removes exactly those paths, plus the generated `LUT\OdyGrade\*.cube`, after a typed `y` confirmation.
- Create: `resolve/installer/README.txt` covering:
  - requirements (Studio 21.1+, Preferences › General › External scripting = Local, YRGB);
  - install, first use and the film node;
  - uninstall.
- Create: `tools/release-resolve.cjs`. It runs `tools/resolve.cjs`, then zips the stage **without** `WorkflowIntegration.node` into `../OdyGrade-Resolve-<version>-win64.zip`. It refuses to overwrite an existing zip, as `release.cjs` does.
- Modify: `package.json` (add the script `"release:resolve": "node tools/release-resolve.cjs"`)
- Modify: `README.md` (add a "DaVinci Resolve" section: what it does, requirements, the separate release, credit unchanged)
- Test: `tests/resolve-build.test.cjs` (append) `resolve release zip excludes Blackmagic binary` (list the zip with `tar -tf`).

- [ ] **Step 1:** Write the failing test and run it. Expect FAIL.
- [ ] **Step 2:** Implement, then run `npm test`. Expect PASS.
- [ ] **Step 3: Commit** (after approval).

### Task 9: Live verification in "OdyGrade Scratch"

- [ ] **Step 1:** Ask the user to close Resolve. Run `Install.ps1` (after approval), then ask the user to start Resolve and open `OdyGrade Scratch` themselves.
- [ ] **Step 2:** In Workspace › Workflow Integrations › OdyGrade, load the reference `work/adobe-host/runs/shutter-20261124/ref-still.png`, set profile S-Log3 and click Create grade. Confirm the template prompt.
- [ ] **Step 3: Verify via MCP / scripting (read-only)**:
  - node 1's `GetLUT(1)` points at `OdyGrade\…cube`;
  - `ExportCurrentFrameAsStill` with the nodes on, compared with the panel's own graded preview of the same frame, is within a mean ΔE (OKLab) below 0.02;
  - Before/After toggles `SetNodeEnabled`;
  - a slider change updates the LUT file within 1 s.
- [ ] **Step 4:** Check the film node: Grain moves between frames (export frames 1 and 2 and compare), and ratio 2.39 bars are present.
- [ ] **Step 4b:** Check the panel in Resolve mode:
  - "Apply to selected clips" is hidden;
  - the film guide replaces the film sliders;
  - a timeline set to RCM in a second scratch project shows the colour-science warning. The user switches projects themselves.
- [ ] **Step 5:** Report the results. Update the Obsidian project note `01 - Projects/OdyGrade - Reference Color Plugin.md` with a "Resolve" section and an ADR for "LUT regeneration + DCTL node via DRX".
