# Claude handoff — OdyGrade
Updated: 2026-12-01 (Asia/Jakarta)

## 2026-12-01 — 0.6.0 released, two GitHub releases
- AE/Premiere: tag `v0.6.0` (Latest), `OdyGrade-0.6.0-win64.zip` (sha256 8ac2dea4…7bd2, plugin
  75A5FDB3…). Version in package.json, CSXS manifest, CMake, `PF_VERSION(0,6,0,...)`, PiPL
  AE_Effect_Version 198144 = (major<<19)|(minor<<15)|(bugfix<<11)|(3<<9).
- Resolve: tag `resolve-v0.6.0` (not Latest), `OdyGrade-Resolve-0.6.0-win64.zip` (sha256 e66d4294…184f),
  version from `resolveVersion`, built with `npm run release:resolve`.
- New since 0.5.4: 8-band colour shifter (native v9 `shifter` line, v10 `tone`), HDR delivery HLG/PQ,
  face-measured skin, camera metadata detection, gentler shadows with dark references (d6c1251), and the
  Resolve redesign (seven labelled nodes + CDL; ADR in the Obsidian vault, notes in resolve/template/NOTES.md).
- Bug found live in AE before release (99d6f1d): the panel threw at start, so it never connected
  (badge stuck on "BROWSER PREVIEW", Capture did nothing). `sync()` writes every engine setting into a
  slider and `highlights`/`shadows` have none. Fix: skip them; tests/panel-ui.test.cjs now fails for any
  `settings()` key without a slider that is not skipped.
- CEP debugging: a `.debug` file in the extension folder opens remote debugging (AEFT 8091, PPRO 8092);
  `curl localhost:8091/json` gives the page, then CDP `Runtime.evaluate` reads errors and drives sliders.
  Remove `.debug` afterwards.
- Live AE check (0.6.0): capture, reference, Create grade, Apply, colour shifter (sat -1 visibly changes
  the render). A Green-only shift showed 0 % change because the test frame has no pixels in bands 2-5.
- `tools/release.cjs` refuses to overwrite an existing zip; rename the old one first.
- README: Resolve section with docs/images/resolve.jpg (built panel rendered in a browser + node list),
  split downloads/install; hero 0.6.0. docs/STATUS.md rewritten for 0.6.0. 211 tests pass.

## 2026-11-24 — 0.5.4: per-hue match, separate skin match
- Per-hue residual match (engine.js hueMatch/applyHue == core.cpp apply_hue): six OKLab hue bands,
  measured on the source AFTER the frame-wide zone match + chroma tail (createTransform matchStage),
  shift <= 0.35 rad, chroma gain 0.7..1.4, gate smooth(.02,.06,chroma), bands under 2% share skipped.
- "Match skin and background separately" (panel checkbox, fit option separateSkin): skinWeight-weighted
  a/b mean+spread in frame and reference; skin pixels blend to that match by skinWeight. Hue heuristic,
  not face detection (yellow kimono shifts a little). No skin in either image -> warning, joint match.
- Native snapshot: v5 (no new data), v6 (skin line), v7 (hue line + skin flag). New fits are v7, so a
  0.5.3 effect cannot read them. Tests 82/82; harness PASS. Visual checks: work/adobe-host/runs/
  skin-split-20261124, hue-bands-20261124.

## 2026-11-24 — 0.5.3: AE capture, Sony profile detection, LOG sky rolloff, 40 MP
- AE 24 saveFrameToPng is async: bridge waits until the PNG exists and its size is stable.
- Capture reads Sony NonRealTimeMeta XML (CaptureGammaEquation/CaptureColorPrimaries) of the
  footage under the playhead; panel selects S-Log3/S-Gamut3.Cine or HLG (exact matches only).
- Blotchy S-Log3 skies with bright halos: max-channel highlight scaling made a clipped sky's
  brightness follow its tint. Fix (JS == C++ normalize_input): clip negatives, keep peak scaling,
  fade toward white at the peak value as scene peak goes 1x..4x (smoothstep on log2 peak).
  Luminance-based variants broke the 65^3 LUT accuracy test (max 64-77); this one: max 19.
- Frame limit 16 MP -> 40 MP in adapter, panel and CLI (5K open gate 4992x3328 = 16.6 MP failed).
- Released 0.5.3 (OdyGrade-0.5.3-win64.zip, plugin sha256 145C6F7AFC0D...E426); npm test 75/75,
  actual-SDK harness PASS. Equivalent build live-checked in AE 24.6 (FX5 5K S-Log3 + Shutter
  Island reference); the 0.5.3-stamped zip itself was not installed.

## Latest checkpoint — real S-Log3 footage, highlight tone slope (Claude, 2026-11-23)
- Real Sony A7 IV S-Log3/S-Gamut3.Cine clip (runs/slog3-20261123): fit-shot + still-native.
  Reference match showed blotchy skies: crowded source highlights (p95..max 0.944..1.0) were
  stretched to the reference's spread (slope ~4.9). Fix: tone-map knots expand each segment at
  most 2x (MAX_TONE_SLOPE / bounded_knots, JS == C++); compression and midtones unchanged.
- Tests: engine "tone mapping slope is bounded" (failed 4.31 before) + native parity; npm test 70/70.
- Released 0.5.2 (OdyGrade-0.5.2-win64.zip, plugin sha256 180249251F65...C6A); core tests +
  actual-SDK adapter harness PASS. Not yet installed / live-checked in AE or Premiere.
- README showcase docs/images/slog3.jpg (16:9 crops, reference shown as palette only).

## Previous checkpoint — 0.5.1 fast trims (Claude, 2026-11-23)

- Recipe::trim (core.hpp) = exposure/temperature/tint applied to the graded colour in the same
  sweep, before film; equals the old second neutral pass (core test max diff <1e-5). Adapter
  always renders once. Loading a grade still resets the trims to 0 (set_snapshot, by design).
- 0.5.1 everywhere (version test), outputs/OdyGrade-0.5.1-win64.zip (plugin sha256 52132FC6...),
  installed from the zip via Install.ps1 (work/release-test-051).
- AE 24.6.2 live (runs/trim-ae-20261123, empty Untitled project): same 1080x1920 full film grade
  + trims +0.5 EV / +20 / -10, 120 frames 61.3 s (no trims 54.4 s; old two-pass dev.17 102.7 s).
  Frame 10 mean RGB 90.8/85.0/80.8 -> 109.0/100.4/92.5, warmer (R-B 10.0 -> 16.5).
- Kinetic ae_run_script_file refuses renderQueue.render() (UNSAFE system); use ae_render.

## Previous checkpoint — Premiere export speed (Claude, 2026-11-23)

- tools/ppro-host-smoke.jsx jobs "perf <dir>" (new scratch project, source.png, JPEG sequence
  export via exportAsMediaDirect) and "perfx <dir>" (reruns only on <dir>/ppro-perf.prproj).
- Run work/adobe-host/runs/ppro-perf-20261123, same 1080x1920 image + full film grade as the AE
  54.4 s test, 119 frames (in 0 / out 4 s), Premiere 24.6.1, JPEG Sequence (Match Source):
  no effect 7.6-8.7 s (0.07 s/frame); OdyGrade 30.9-31.0 s (0.26 s/frame, ~3.8 fps);
  effect cost ~0.19 s/frame. Whole sequence 149 frames: JPEG 31.7 s, PNG 62.5 s, H.264 36.2 s.
  AE same grade: 0.45 s/frame incl. render.
- Quirk: exportAsMediaDirect right after launch + newProject + createNewSequenceFromClips
  returned "Unable to initialize export!" for every call; the same calls work later in the
  session. The perf job therefore needs a perfx rerun (or a delay) after a fresh launch.

## Previous checkpoint — 0.5.0 release package (Claude, 2026-11-23)

- One version, 0.5.0: package.json, CSXS manifest, CMake, PiPL AE_Effect_Version 165376 and
  my_version PF_VERSION(0,5,0,PF_Stage_RELEASE,0); tests/version.test.cjs (68/68).
- npm run release (tools/release.cjs + tools/installer/) -> outputs/OdyGrade-0.5.0-win64.zip
  (1.8 MB, plugin sha256 C2F50793...). Install.cmd: refuses if hosts run, hash check, panel per
  user (old panel -> %LOCALAPPDATA%/OdyGrade/backup), CSXS.11 PlayerDebugMode=1, one UAC step for
  the effect (InstallPlugin.ps1 = former native-dev install.ps1). Uninstall.cmd removes both.
- Tested from the extracted zip (work/release-test-050): install over dev.21 -> uninstall (both
  gone) -> install -> install again over the same: all exit 0, hashes and panel 0.5.0 verified.
  0.5.0 is what is installed now. AE 24.6 live (empty Untitled, runs/release-050-ae): effect listed,
  panel-bridge apply embedded (link -18127), render OK, no version warning; frame 0 == dev.15
  (mean 0.000, max 1/255). Premiere 24.6.1 live (smoke job, runs/ppro-20261123-025559): effect
  found via QE with all 29 params, applied, before/after/film PNGs == the 2026-11-20 run (max 1/255).
  Not done: clean machine, signed ZXP.
- outputs/OdyGrade-native-dev/ (dev.N staging + backups) is superseded by the release zip.

## Latest checkpoint — iPhone HLG input (Claude, 2026-11-23)

- No LOG footage or manufacturer LUTs on this machine. The user's iPhone 13/14 clips
  (E:/Download/decant) are HEVC 10-bit HLG / BT.2020 (Dolby Vision 8.4 HLG base), not Apple Log.
- New profile `hlg-rec2020` (transfer 10, commit 52fcdc1): BT.2100 inverse OETF in scene light,
  no OOTF, /hlg(0.75) so BT.2408 diffuse white = 1.0 and 18% grey at 38%; Rec.2020 primaries;
  same SDR rolloff as other camera profiles. JS == core; tests 67/67. dev.21-hlg installed
  (sha 2a353298..., dev.20 backup OdyGrade.dev20.aex.bak); panel src/app.js + color-management.js
  updated in the CEP install (old files in work/panel-backup-dev20).
- AE 24.6 default project (working space None, 16 bpc) hands the effect raw HLG code values:
  AE frame vs ffmpeg raw HLG decode mean 2.9/255 (G 0.9/255; R/B ~4/255 = chroma upsampling),
  vs an SDR tone-map 25/255. So HLG clips need this profile; sRGB looks flat/grey.
- AE live == offline: 16-bit PNG of the HLG frame (avoids the HEVC decoder) + OdyGrade HLG neutral:
  8-bit max 2, mean 0.58, signed -0.55 (AE truncates to 8-bit). Real clip frame: mean 0.6.
  Runs in work/adobe-host/runs/hlg-20261123.
- Test quirks: "TIFF Sequence with Alpha" output is 8-bit (BitsPerSample 8). In these sessions
  the SECOND scripted render-queue render of a 1-frame item fails with "Error Code 3" (or a black
  frame), even with OdyGrade never applied; every export then fails until AE restarts. Not the
  plugin. Do one render per AE session, or put both variants in one comp.
- Premiere 24.6.1 live (runs/ppro-hlg-20261123, smoke runner job "real", new scratch project,
  4 s stream-copied HLG clip, neutral HLG grade): new sequence has autoToneMapEnabled=true and
  src frames are already tone-mapped SDR (vs raw HLG signed +23/255). OdyGrade HLG on top decodes
  twice: over-bright/over-saturated. => Premiere default: use sRGB; AE default: use HLG.
  Panel help text says so per host. tools/ppro-host-smoke.jsx "real" now logs sequence colour
  settings. Not tested: Premiere with auto tone-map off / an HLG working space.
- Not done: real LOG clips vs manufacturer LUTs.

## Latest checkpoint — AE Multi-Frame Rendering (Claude, 2026-11-23)

- Before: OutFlags_2=0, so AE rendered OdyGrade comps without MFR. Baseline dev.15, render
  queue 120 frames 1080x1920 16 bpc full film, TIFF: 113.9 s (effect off 8.6 s).
- dev.16-mfr (installed, sha cfad7918...): PiPL OutFlags_2 + global out_flags2 =
  SUPPORTS_THREADED_RENDERING; harness renders 8 threads at once == serial. AE pref MFR on.
  Same render: 122.1 s, frames identical to dev.15. No gain: every frame already uses all cores.
- Core scaling (CLI, 1 frame 16-bit): 1 thread 1.65 s, 4 threads 0.75 s, 20 threads 0.39 s.
- Built, NOT installed (dev.17 candidate): odygrade::set_thread_limit (thread_local, 0 = all
  cores); adapter render splits cores by concurrent renders (atomic counter). Core test: limit 1
  == all cores; harness PASS; bench byte-identical.
- dev.17-mfr-split installed 2026-11-23 (sha 9aaf5745..., dev.16 backup OdyGrade.dev16.aex.bak).
  Same 120-frame render: 102.7 s (dev.15 113.9, dev.16 122.1) = ~10% faster than no-MFR;
  frames 0/37/81/119 identical to dev.15 (max 0). Runs in runs/mfr-20261122/dev15|16|17-fxon.
- Cause of AE ~0.85 s/frame vs CLI ~0.39 s: the adapter always rendered base colour to a float
  intermediate, then a second render for film that redid the full colour/Lab round trip on a
  neutral recipe (~45% of CPU wasted). dev.18-trace (timing lines in a %TEMP% log, now removed) confirmed 1 render call per frame, 8 concurrent.
- dev.19-single-pass installed 2026-11-23 (sha 3f041cbb..., dev.18 backup OdyGrade.dev18.aex.bak),
  commit 887c426: with exposure/temperature/tint trims all 0 the adapter renders once with the
  merged recipe (two-pass kept for non-zero trims); core fuses colour into the final write when no
  weave/bloom/halation needs a frame copy (byte-identical). Bench 8 concurrent: 313 -> 213 ms/frame;
  single vs two-pass max 0.008/255.
  Same 120-frame render: 54.4 s (dev.17 102.7, dev.15 113.9) = 2.1x vs no-MFR; frames 0/37/81/119
  vs dev.15 mean 0.000, max 1/255. Run in runs/mfr-20261122/dev19-full.
- dev.20-no-trace installed 2026-11-23 (sha 210a918e..., dev.19 backup OdyGrade.dev19.aex.bak):
  opt-in %TEMP% trace log and render timing removed from the adapter (string absent from the .aex);
  host errors still reach the user via return_msg. Harness PASS, npm test 66/66.

## Earlier checkpoint — dev.14 host re-check (Claude, 2026-11-22)

- AE 24.6.2, 32 bpc (empty Untitled project, test comp only, restored to 16 bpc after):
  runs/perf-ae-20261122/ae-graded-32bpc.png == offline (mean 0.03/255, max 0.1) after x10.
  Quirk: comp.saveFrameToPng in a 32 bpc project writes PNG values at exactly 1/10
  (ungraded source frame shows the same factor), so it is an export artifact, not the effect.
- Premiere 24.6.1, real clip, dev.14 (runs/ppro-dev14-20261122-024906, job "real" + full
  colour+film params, no Load click): each graded frame matches offline (offline.odyn =
  snapshot + the applied params) at exactly one frame index: mean 0.54/0.51/0.53, max 17,
  ~0.65% px >3 (decode differences, same as earlier runs). Export 1.0-1.5 s/frame.
  Smoke runner removed afterwards.

- Independent review (2 fresh reviewers, 2026-11-22):
  - core.cpp threading: no races, output thread-count independent. Fixed: parallel_rows no
    longer std::terminate()s the host if a thread fails to start (reserve, run the rest
    inline, join all) and range maths is 64-bit. Output byte-identical (bench colour+film).
    Open: under AE Multi-Frame Rendering each frame spawns up to N cores threads per pass
    (oversubscription); measure with MFR before adding a thread cap or pool.
  - Panel: fixed short narrow docks (sticky preview covered the steps; now static below
    700 px height) and medium layout at short heights (steps column was 17 px at 700x400,
    now >=140 px; preview row shrinks and scrolls). Reset moved out of the <summary>
    ("Reset all" next to Look). Step 2 shows "From saved grade" for an opened recipe.
    Browser re-check 300x400 / 700x400 / 1280x800 OK, no console errors; tests 66/66.
    Installed panel files updated. .aex with the fix installed 2026-11-22 as 0.4.0-dev.15-review
    (sha 4ca1030e...ee02, hash verified; dev.14 backup OdyGrade.dev14.aex.bak). AE 24 live (fresh start after install,
    empty Untitled, panel-bridge apply, linked=1): runs/perf-ae-20261122/ae-graded-dev15.png ==
    offline (mean 0.002/255, max 0) and == dev.14 AE frame (0.000).

## Earlier checkpoint — panel UX redesign (Claude, 2026-11-22)

- Spec docs/superpowers/specs/2026-11-22-panel-ux-design.md, plan docs/superpowers/plans/2026-11-22-panel-ux.md.
- index.html/src/style.css rewritten panel-first: slim header, preview first, foldable steps
  (1 Frame, 2 Reference, 3 Adjust as <details>), action bar always at the bottom (status, Apply
  to selected clips, LUT size + Export .cube, Save .odyn, Save still). Hero/sidebar copy removed.
  Min text 11 px. Layouts: <640 px one column with sticky preview; 640-1099 preview+steps |
  Adjust; >=1100 steps | preview | Adjust. All previous element ids kept.
- app.js: stepStates() (called from buttons()) shows "N frames" / "Loaded" / "Matched";
  Reset inside the step summary no longer folds the step.
- tests/panel-ui.test.cjs pins ids, action bar, steps, min font, breakpoints; npm test 65/65.
- Browser check 380/760/1280 px: no horizontal scroll, action bar at the bottom edge,
  sample -> Create grade -> slider re-render OK, no console errors. Installed panel files
  updated; reopened in AE 24.6.2: new layout loads, status "Adobe connected".
- Premiere 24.6.1 (scratch project odygrade-panel-check): new layout loads (3-column view),
  sample frames -> Create grade: steps show "1 frame"/"Matched", Apply to selected clips
  enabled (host present). Apply itself not clicked (no clips in the scratch project).

## Previous checkpoint — core render performance (Claude, 2026-11-22)

- native/src/core.cpp: per-frame lookups/constants resolved once (`prepare`: look, profile,
  stock, exposure/WB gains; stock_for + a std::string allocation used to run per pixel), and
  `parallel_rows` splits the colour loop, final film/output loop, blur and weave shift over
  hardware_concurrency threads (rows/columns independent; worker exceptions rethrown).
- Same math, same evaluation order: 1080x1920 rgba8 output byte-identical to the previous
  build for colour-only and colour+film (cmp). npm test 60/60; Adobe harness PASS.
- CLI timing, 1080x1920, 20 cores, incl. process start + 8 MB pipes each way:
  colour (LogC3 + match + Chrome stock) 1215 -> ~180 ms; colour + film (grain, bloom,
  halation, format/weave/dust/perfs) 1472 -> ~255 ms.
- Installed as 0.4.0-dev.14-perf (sha256 c7b32b53...5193, install-result ok; dev.13 kept as
  OdyGrade.dev13.aex.bak).
- LIVE AE 24.6.2, dev.14 (empty Untitled project, never saved/closed; runs/perf-ae-20261122):
  1080x1920 16-bit PNG, Amber + Chrome 0.7 + grain 35mm/bloom/halation/vignette/format 3
  weave/dust/perfs, panel-style apply (linked=1). Frame 0 == offline still-native
  (mean 0.002/255, max 0); vs source mean 13.5/255 (effect really applied).
  Frame Render Time (16 bpc, caches purged): effect on 516/527 ms, effect off 121 ms ->
  OdyGrade ~0.4 s/frame in host. (dev.13 was 258 ms on a 432x768 colour-only frame,
  ~1.6 s scaled to 1080x1920.) Premiere not re-checked on dev.14.
  Not measured in-host; AE Multi-Frame Rendering may run several frames at once, so
  per-frame threads can oversubscribe (still correct).

## Previous checkpoint — CEP panel installed for this user (Claude, 2026-11-22)

- `npm run package` + `tools/install-dev.ps1` (no -EnableDebug; PlayerDebugMode=1 was already set)
  -> %APPDATA%\Adobe\CEP\extensions\com.odyworks.odygrade (unsigned dev build, not a ZXP).
- Fixed CSXS/manifest.xml menu name: it held mojibake "OdyGrade â€” Reference Color"; now
  "OdyGrade - Reference Color".
- Live AE 24.6.2 (after restart): Window > Extensions lists it, panel opens, host label
  "Adobe 24.6.2", Film stock select, Stock amount and per-tool On switches visible.
- Live Premiere 24.6.1: Extensions menu is disabled with no project, so a new empty scratch
  project work/adobe-host/runs/ppro-stock-20261122-012818/odygrade-panel-check.prproj was
  created (no user project touched). Panel opens, host label "Adobe 24.6.1", Film stock,
  Stock amount, On switches and Film module visible. Installed src/*.js and index.html are
  byte-identical to source (all 9 input profiles present). CEP <select> popups render in a
  separate cephtmlengine window that computer-use screenshots mask.

## Previous checkpoint — per-tool On switches (Claude, 2026-11-22, panel only)

- Panel: each tool slider has an On checkbox (Look strength, Contrast, Saturation, Skin hue,
  Faded black, Highlight softness, Stock amount, Grain, Bloom, Halation, Vignette, Bleach,
  Gate weave, Flicker, Dust). Off = neutral value in preview, LUT, saved recipe, .odyn and Apply;
  the slider keeps its value. Exposure/Temperature/Tint have no switch (tied to the match model).
  Reset turns everything back on. src/app.js live()/NEUTRAL; no core, snapshot or effect change.
- Browser check: off == value 0 exactly, slider value kept, back on == before exactly.
- Not added: switches as AE/Premiere effect params (in the host, set the slider to 0 or toggle fx).

## Earlier checkpoint — Camera LOG profiles (Claude, 2026-11-22, dev.13 installed, AE verified)

- Six new input profiles (src/color-management.js transfer 4-9, mirrored in core.cpp decode_input):
  ARRI LogC3 EI800/AWG3, Canon C-Log3/Cinema Gamut, Fujifilm F-Log/F-Gamut, DJI D-Log/D-Gamut,
  Apple Log/Rec.2020, Blackmagic Film Gen 5/WG Gen 5. Sources and limits: docs/COLOR-MANAGEMENT.md.
- Panel lists them automatically; "Samples" falls back to the sRGB sample for profiles without one.
- Tests 60/60 (inverse vs independent encode, published gray points and matrices, neutrals,
  native parity). Real-frame round trip (encode to each log, decode natively): midtones mean
  0.05/255 (runs/logs-20261122-013553, sheet.jpg).
- Installed 0.4.0-dev.13-log (sha 09d5ff57...; dev.12 backup OdyGrade.dev12.aex.bak). AE 2024 live
  (empty untitled project, nothing saved/closed; runs/log-ae-20261122-014039): LogC3-encoded still,
  grade arri-logc3-awg3 + Amber Hour, embedded (link -7221): AE == offline (mean 0.005/255, max 0.1).
- Not done: real camera LOG clips vs manufacturer LUTs; Premiere check (same core path).

## Earlier checkpoint — Film stock presets (Claude, 2026-11-21, dev.12 installed, AE + Premiere verified)

- Own film stock emulation (generic names, no manufacturer looks/trademarks): None, Tungsten 500,
  Daylight 250, Portrait 400, Chrome 100, Consumer 200, Cinema Print, Mono 400, Expired.
  src/engine.js STOCKS + stock(): S-curve on OKLab L with black/white levels, saturation by
  luminance, split tone, hue rotation of warm/green/blue bands; applied after Look, before
  fade/shoulder; "Stock amount" mixes 0-100%. Included in .cube export (colour transform).
- Native mirrors it (kStocks generated into looks.hpp, apply_stock in core.cpp).
  Snapshot ODYGRADE_NATIVE 5 adds "stock <key> <amount>" after profile; reader keeps v1-v4.
- Adobe params appended after Perforations: "Film stock" popup (9) and "Stock amount" slider.
  Panel: Film stock select at the top of Color controls + Stock amount slider; effectParams sends both.
- Tests 58/58 (new JS<->native parity for every stock at 100% and 40%); harness checks the
  stock param matches a direct core render, rejects out of range, and None restores output.
- Example grid: work/adobe-host/runs/stocks-20261121-050620/stocks.jpg.
- Installed 2026-11-22 as 0.4.0-dev.12-stock (sha 53a2151c...; dev.11 backup OdyGrade.dev11.aex.bak).
  AE 2024 live (empty untitled project, nothing saved/closed; runs/stock-ae-20261122-012637):
  OdyHost.apply ['Film stock',4,1] -> AE popup 5 (Chrome 100), amount 70, embedded (link -20052).
  Frame 0 == offline still-native (mean 0.002/255, max 0); vs same grade without stock 6.3/255.
- Premiere 24.6.1 live (runs/ppro-stock-20261122-012818, job "real" + params.txt, no Load click):
  vs offline on Premiere's own src frames mean 0.55/255, max 26, ~1% px >3 (decode differences,
  amplified by Chrome contrast; colour-only baseline 0.43); vs no-stock 6.3/255.

## Earlier checkpoint — Grain format + Film Format (Claude, 2026-11-21, dev.11 installed, AE + Premiere verified)

- User asked for Pocket Grade feature parity (own implementation; no Sotoi looks, names
  or UI copied). Added, mirrored equation-for-equation in src/film.js and core.cpp:
  - Grain format Classic (old per-pixel grain, default, unchanged) / 8 / 16 / 35 / 65 mm
    + Grain ISO 50-500: two-octave value noise on a rotated lattice, size from gauge and
    ISO, midtone-weighted, small per-channel colour grain.
  - Film format Off / Regular 8 / Super 8 / 16 mm / Super 16 / 35 mm / IMAX with Gate
    weave, Flicker, Dust (specks + occasional scratch) and Perforations (sprocket holes;
    none for IMAX). Per-frame deterministic from the frame index; sizes follow the short
    frame side so vertical video looks right.
- Native snapshot is now ODYGRADE_NATIVE 4 (7 more film numbers); reader keeps v1-v3.
- Adobe params appended AFTER "Grade link" (keeps saved-project indices): Grain format,
  Grain ISO, Film format, Gate weave, Flicker, Dust, Perforations (popups; Perforations
  is an Off/On popup to avoid checkbox scripting differences). Panel has matching
  controls and effectParams; CLI color-only "video" now rejects non-default film values.
- Tests 57/57 incl. JS<->native parity for 5 film combos x frames 0/5/41; harness checks
  the new params render, reject out-of-range, and restore identical output when off.
- Examples: work/adobe-host/runs/film-20261121-041013 (overview.jpg, detail.jpg,
  super8-preview.mp4). Perf: core ~1.0 s per 1080x1920 frame for colour alone; new film
  adds ~0.2-0.3 s. Core speed (single-threaded) is the real bottleneck, not these features.
- Installed as 0.4.0-dev.11-film (sha a3fb5bb4...). AE 2024 live (scratch untitled project,
  nothing saved/closed): params read back correctly; frame 0 == offline still-native (mean
  0.002/255, max 0); frames 0/10/30 differ (weave/flicker/dust per frame). Evidence:
  runs/film-20261121-041013/ae-live (compare.jpg).
- Premiere 24.6.1 live (runs/ppro-film-20261121-045103, new scratch project via job "real",
  no Load click): ppro-host-smoke.jsx "real" now concatenates optional <dir>/params.txt
  (film params). Each graded frame matches offline native render at exactly one frame
  index (t 0.5/1.5/2.5 -> 29/89/149): mean 0.42-0.45/255, max 12 (same as dev.10 colour
  0.43, decode differences). Perforation, dust and a scratch visible (compare.jpg).

## Earlier checkpoint — chroma tail compression / snapshot v3 (Claude, 2026-11-21)

- Problem: saturated source colours (plaid blues/reds) stayed neon against a muted
  reference: zone a/b std transfer follows the bulk, so the OKLab chroma tail survived
  (IMG_1568 vs reference: graded p99 0.125 / max 0.218 vs ref 0.103 / 0.124).
- Fix: fit stores chroma [p90,p99] per distribution; engine.js chromaTail / core.cpp
  chroma_tail compress (never boost) chroma above source p90 toward the reference
  p90..p99 map, weighted by strength*skin-protect. Models without chroma are unchanged.
- Native snapshot is now ODYGRADE_NATIVE 3 (+2 numbers per distribution, -1 -1 = none);
  reader keeps v1/v2. Installed 2026-11-21 as 0.4.0-dev.10-chroma (static CRT), sha
  d70a977c146d2b4d4774360ab9cfb6f07e5a2a1d85413f332d4eafa4c0a4a94e (verified in Program Files);
  dev.9 kept as OdyGrade-native-dev/OdyGrade.dev9.aex.bak.
- AE 2024 live on dev.10 (empty Untitled scratch project, never saved/closed): panel apply
  of the v3 snapshot to IMG_1568 embedded it (link -17033, 16 bpc). Frames 0.5/1.5/2.5 s vs
  offline still-native on the same AE source frames: max 1/255, mean 0.0035, 0 px >1.
  AE graded chroma p99 0.105 / max 0.145 (ref 0.103 / 0.124). runs/chroma-*/ae-live.
- Premiere 24.6.1 live on dev.10 (runs/ppro-chroma-20261121-035103, new scratch project via
  runner, runner removed afterwards): panel apply of the v3 snapshot, auto-link at render
  (no Load click). vs offline on Premiere's own src frames: mean 0.43/255, max 15, ~1.1% px
  >2 (chroma-edge decode, same character as dev.9's 0.73 mean). Graded chroma p99 0.104 /
  max 0.145 (ref 0.103 / 0.124).
- Result (runs/chroma-20261121-033902, same settings, offline still-native):
  p50 0.028 p90 0.066 unchanged; p99 0.125 -> 0.104; max 0.218 -> 0.146. compare.jpg.
- Tests: npm test 56/56 (fitted-model JS<->native parity covers the new step), harness PASS.

## Earlier checkpoint — Premiere grade without the Load click (Claude, 2026-11-21)

- Premiere sends no param callback for scripted setValue, so the effect now resolves a
  positive "Grade link" token at RENDER time from %APPDATA%/OdyGrade/pending/<token>.odyn
  (adapter.cpp linked_grade, cached per process). Bridge no longer prunes pending files
  and never reuses a token. Manual Load resets Link to 0 so a loaded grade wins.
  AE path unchanged (callback embeds, acks -token).
- Limit: until "Load native grade..." is clicked, the Premiere grade lives in this
  computer's pending store; a project moved to another machine renders params only.
  Panel status text says so.
- dev.8 CRASHED Premiere on the first linked render: hosts ship msvcp140 14.23, our
  VS 17.x std::mutex needs a newer one. Fix: static CRT for all native targets
  (native/CMakeLists.txt). dev.9 .aex imports neither msvcp140 nor vcruntime140.
  Effect trace now also logs exception text ("cmd=N error: ...").
- LIVE Premiere 24.6.1 PASS on dev.9 (runs/ppro-link-20261121-031304), no Load click:
  graded frames == manual-Load run (0.000, max 0); vs offline mean 0.73 (same as
  before). rframes 2.2-2.5 s/frame incl. PNG export. Report-name bug fixed (table
  instead of nested ternary in ppro-host-smoke.jsx).
- LIVE AE 24.6.2 on dev.9 (runs/ae-dev9-1795205913944): panel apply linked=1 (callback
  embed still works), graded frame at 1.5 s == dev.6 AE render (0.000, max 0).
  Installed: dev.9-staticcrt, sha d327981a... Runner removed. AE project untitled/unsaved.

- LIVE Premiere undo/redo (same scratch project, UI via computer use): History shows the
  panel apply as ONE "Apply Effect" step; the ~17 scripted setValue calls create no
  history entries. One Edit > Undo removes OdyGrade (Effect Controls empty, colours back
  to source); Redo restores it and the redone frames == original graded (0.000, max 0;
  again-*.png).
- LIVE re-apply (job "reapply": Look Amber, Grain 35 onto the existing OdyGrade, new
  token) CONFIRMS the risk: History gains no step. One Undo then removes the whole
  effect (frame == source, 0.00), i.e. the FIRST grade is lost too; Redo brings back the
  re-applied values (look=1 grain=35, frame == reapply, 0.00), never the first grade.
  Jobs "reapply"/"snap" added.
- FIX (user chose "fresh instance"): Premiere branch of OdyHost.apply now removes any
  existing OdyGrade via QE component.remove() and adds a new one. LIVE: History shows
  "Remove Effect" + "Apply Effect"; two Undos restore the previous grade exactly
  (Amber/Grain 35/token 20270, frame 0.00), two Redos the new one (Nocturne, 0.00).
  Costs: 2 undo steps per re-apply; the new instance goes to the END of the clip's
  effect stack (order changes if other effects followed OdyGrade). AE unchanged.
  Probe job now dumps reflect.methods of TrackItem / QE item / QE component.
- Premiere Maximum Bit Depth (dev.9, job "depth" now also runs in the ppro-real scratch):
  no crash; depth-max.png == depth-off.png (0.000, max 0). NOT proof of the 32f path:
  QE exportFramePNG may render 8-bit regardless. Trace of that Premiere session (read
  after exit): 383 BGRA8 renders + 35 BGRA32F renders ("in=8 out=8"), the last one at
  the very end (depth-max), zero "error" lines -> Premiere 32f path exercised, no
  failures, output equals 8-bit for this SDR clip. Unproven: values >1.0 (needs an HDR/
  float source). Trace lines can interleave (unsynchronized writes; cosmetic).

## Previous checkpoint — first real-footage grade (Claude, 2026-11-20)

- User iPhone clip (HEVC 1920x1080 rotated to 1080x1920, 60 fps, 3 s, BT.709 SDR)
  + user-supplied film still (palette strip/watermark cropped). Run folder
  work/adobe-host/runs/real-20261120-144200 (reference.png, grade.json/.odyn,
  f5/f15/f25 src+graded, compare.jpg).
- fit-shot --profile rec709-gamma24, 9 sampled frames: fitted model, look neutral,
  no exposure/WB correction. still-native renders: mean RGB 116/108/99 -> 80/84/70
  (darker, teal-green background, warm skin kept by 65% skin protection); identical
  means across the three frames (frozen per-shot transform, no flicker).
- LIVE AE 24.6.2 PASS on this clip (ae-live/): empty untitled project, MOV imported,
  1080x1920 comp, OdyHost.apply(grade.odyn + effectParams) -> linked=1 (link -19816).
  Graded frames at 0.5/1.5/2.5 s vs still-native run on AE's own effect-off frames:
  |diff| mean 0.00, max 1/255 (16 bpc). compare-ae.jpg = src | graded | reference.
- saveFrameToPng writes only after the script returns: queue frames, poll the file
  from outside. Rough wall time (file mtimes, incl. HEVC decode + 16-bit PNG encode):
  ~5 s/frame graded vs ~3 s/frame effect off; not a real-time playback benchmark.
- LIVE Premiere 24.6.1 PASS on this clip (runs/ppro-real-20261120-145340): new jobs
  "real <dir>" (new scratch project + source.mov, src frames, panel apply -> linked=0,
  params-only ~= source 0.26) and "rframes <dir>" (graded frames after the manual
  "Load native grade..." click, done via computer use on grade.odyn).
  Premiere graded vs still-native on Premiere's own src frames: mean 0.73, p99 3,
  max 16; only 0.88% px >4 and those sit on chroma edges (10x avg edge strength) ->
  likely decode/chroma-upsampling path difference, grade math matches. Premiere vs
  AE graded: 1.42 (src frames already differ 1.49). compare-ppro.jpg = src|PPro|AE.
- Quirk: in both new jobs the report landed in depth-result.json, not
  real-/rframes-result.json (nested ternary picked the wrong name; unexplained), so
  the rframes log/timing was not written. AE project left untitled/unsaved.

## Previous checkpoint — AE undo/redo of panel apply (Claude, 2026-11-20)

- LIVE AE 24.6.2 PASS (runs/ae-undo-20261120-025101): one Undo after apply removes
  the whole effect (0 effects, comp/layer intact); Redo (command 2035) restores it
  in the embedded state (Grade link -13415); redone render == earlier embedded
  render (0.0), 9.13 from source.
- Note: Kinetic wraps each script in its own undo group, so this proves undo of the
  whole apply step, not of OdyHost.apply's inner "Apply OdyGrade" group alone
  (panel calls via CEP evalScript have no outer group, so that group is the step).
- Note: Grade link embed overwrites controls with the snapshot's values (here
  Grain 35 -> 0); in real use panel params come from the same recipe.
- Premiere undo not tested (no scriptable undo; would need UI).

## Previous checkpoint — AE 32 bpc (Claude, 2026-11-20)

- LIVE AE 24.6.2, 32 bpc, Render Queue -> TIFF (runs/ae-link-20261120-012224/rq-*.tif):
  effect renders; 32 bpc vs 16 bpc output 0.33 mean|d|; grade delta 9.14 at both.
  The effect is not float-aware (no SmartFX), so AE runs it at 16 bpc inside a
  32 bpc project: values > 1.0 are clipped (SDR core by design). SmartFX/float is
  only needed for linear/HDR workflows; not started.
- comp.saveFrameToPng is unusable at 32 bpc (near-black even with no effect); use
  the Render Queue for 32 bpc captures.
- Premiere 32f (BGRA_4444_32f) path still unproven; user chose to stop at AE.
  Prepared, NOT run: adapter render trace "render fmt in/out" (opt-in trace file;
  1 BGRA8, 8 BGRA32F) and ppro-host-smoke.jsx job "depth <dir>" (Maximum Bit Depth
  off/on). OdyGrade-native-dev holds the dev.7-fmttrace build (sha e33a684e...),
  NOT installed; installed is still dev.6-link (sha 3aab7ae0...).

## Previous checkpoint — auto-embed via "Grade link" (Claude, 2026-11-20)

- .aex 0.4.0-dev.6-link installed (sha 3aab7ae0...). New last param Link
  ("Grade link", SUPERVISE slider -30000..30000). Param count 20 -> 21: dev.5 test
  projects may not reload; no user projects used dev builds.
- OdyHost.apply writes Folder.userData/OdyGrade/pending/<token>.odyn (prunes old
  pending files), sets Grade link=token LAST; the effect's USER_CHANGED_PARAM reads
  %APPDATA%/OdyGrade/pending/<token>.odyn, set_snapshot() embeds it, flips link to
  -token. apply reply has linked=<n acked>; panel shows the manual Load hint only
  when linked != count. Harness covers no-op / embed / ack.
- LIVE AE 24.6.2 PASS (runs/ae-link-20261120-012224): linked=1, link -13089,
  render differs from params-only (10.8) and from source (9.1); AEP save +
  re-import renders identical (0.0) and keeps the ack.
- LIVE Premiere 24.6.1: NOT auto-embedded. Premiere sends no USER_CHANGED_PARAM
  for scripted ComponentParam.setValue (probe: value stayed +24292). Panel falls
  back to the manual "Load native grade..." instruction there. Open idea if needed:
  Premiere-specific path (e.g. sequence data), not attempted.
- ppro-host-smoke.jsx gained job modes "apply <dir>" and "probe <dir>" (read-only).
- LIVE Premiere manual fallback PASS (UI-driven, runs/ppro-20261120-011840): the
  "Load native grade..." button opens the .odyn dialog; loading last-applied.odyn
  showed "Reference grade embedded in this effect", controls took the snapshot
  values (Look Neutral, ratio Original, trims 0), program view changed; after
  save + close + reopen the program view was identical (mean|d| 0.0, screen capture).
- LIVE Media Encoder 24 PASS (job "export <dir>", same run, ame/frame000-297.png):
  Premiere queued the sequence via app.encoder.encodeSequence + startBatch with the
  AME "PNG Sequence (Match Source)" preset; AME loaded the .aex and rendered.
  AME frame 179 (embedded-grade clip) == Premiere exportFramePNG reference (0.0);
  differs from ungraded source by 9.14 (AE linked render: 9.13 -> cross-host
  consistent). Clip-1 film frame vs Premiere film.png 1.32 (frame-varying grain).

## Previous checkpoint — panel "Apply to selected clips" (Claude, 2026-11-20)

- Panel button #applyNative (index.html, src/app.js effectParams) -> OdyBridge.apply ->
  host/bridge.jsx OdyHost.apply. Adds or reuses OdyGrade on selected AE layers
  (one undo group) / selected Premiere video clips (QE addVideoEffect; k-th DOM clip
  = k-th non-"Empty" QE item) and sets Look, 14 sliders, Frame ratio. Popups are sent
  0-based and mapped +1 for AE only.
- The reference-match snapshot lives in the arbitrary param, which no host script can
  set. Apply writes it to Folder.userData/OdyGrade/last-applied.odyn and the status
  tells the user to click OdyGrade > Load native grade... and pick that file.
  Exposure/temp/tint go into the trims (the effect zeroes them on load, as before).
  Open question: auto-embed without the extra click.
- LIVE Premiere 24.6.1 PASS (apply-result.json, job "apply <dir>" in
  tools/ppro-host-smoke.jsx): only the selected second clip got the effect;
  Look=1 read back 1 and rendered warm (R/B 1.09 -> 1.32 = Amber Hour), Grain 35,
  ratio 2; unselected clip unchanged.
- LIVE AE 24.6.2 PASS (runs/ae-apply-20261120-010128, via Kinetic in an empty
  Untitled project): only the selected layer got the effect; Look 0-based 1 -> AE 2
  (Amber), ratio 2 -> 3; second apply reused the instance (1 effect) and updated
  values; render warm R/B 1.09 -> 1.35, matching the earlier AE smoke.
  Undo of the "Apply OdyGrade" group not isolated (Kinetic wraps its own group).
- npm run check + npm test (56/56) pass.

## Previous checkpoint — first live Premiere pass (Claude, 2026-11-20)

- Premiere Pro 24.6.1 + installed .aex 0.4.0-dev.5: PASS (runs/ppro-20261120-004257).
  Effect listed by QE as "OdyGrade", applied to a still clip, rendered, saved to a
  scratch .prproj, project reopened, controls restored, reopened PNG == film PNG
  exactly (mean|d| 0.0). before->after 12.4, after->film 51.1. Alpha 255.
- Harness: tools/run-ppro-smoke.ps1 (refuses if Premiere runs) installs the dev
  runner tools/ppro-smoke-runner into %APPDATA% CEP extensions; it polls every
  10 s and evaluates tools/ppro-host-smoke.jsx, inert without
  %TEMP%/odygrade-ppro-job.txt. Job "<dir>" = create+render+save (phase1.json),
  job "reopen <dir>" = open that scratch project when NO project is open
  (host-result.json). -Remove uninstalls the runner (done after this run).
- PPro 24 quirk: app.project.closeDocument() ends the running ExtendScript (no
  error, no result); hence the two-phase job.
- IMPORTANT for panel->clip apply: Premiere popup values are 0-based through
  ComponentParam.setValue/getValue (AE is 1-based). Look=2 was "Nocturne" in
  Premiere, "Amber Hour" in AE; Frame ratio 4 clamped to 3. Map indices per host.
- Not tested yet: Premiere BGRA32f path (8-bit sequence only), keyframes in
  Premiere, AME export, undo, real footage.

## Previous checkpoint — host smoke made safe (Claude, 2026-11-19)

- tools/adobe-host-smoke.jsx rewritten: no app.newProject / app.open /
  project.close / app.quit anywhere. Runs only in an UNTITLED + EMPTY project,
  otherwise refuses untouched. Save/reopen is now "save scratch project to a new
  .aep in the scratch folder, then re-import that .aep and check Look + 2
  Exposure-trim keyframes" (re-parses flattened effect data without closing).
  Test dir comes from $.getenv('ODY_TEST_DIR'); no file is ever overwritten.
- New tools/run-ae-smoke.ps1: refuses if AfterFX.exe is already running (so the
  script can never reach a user session), creates a fresh timestamped folder in
  work/adobe-host/runs/, copies source.png, launches `AfterFX.exe -r`, waits for
  host-result.json. Never kills AE; user closes it.
- Static checks only: launcher parses, JSX parses, forbidden-call scan clean.
  NOT yet run in AE — needs the user's explicit go-ahead to launch After Effects.
- Run 1 (user approved): launcher started AE 24.6.2x2 cleanly (Untitled, 0 items,
  verified via Kinetic ae_status), but the cold-start `-r` script never executed:
  no host-result.json, project untouched. Re-sending `-r` to that instance was
  denied by the auto-mode classifier; Kinetic panel permission is "read", so no
  script route was bypassed. Pending: user runs File > Scripts > Run Script File
  > tools/adobe-host-smoke.jsx in that same AE window (env var is inherited).
  Launcher fix still needed: wait for AE main window, then send `-r`.
- Run 2 (via Kinetic, user raised panel to "script"): env var does NOT reach AE
  (broker relaunch), so the smoke now also accepts KineticArgs.dir. Native load
  PROVEN: app.effects lists "OdyWorks OdyGrade". saveFrameToPng is async in AE 24;
  smoke now waits for a nonempty PNG.
- ROOT CAUSE of AE crash on apply: opt-in trace (%TEMP%\OdyGrade-trace.log, only
  if that file exists) showed GLOBAL_SETUP -> PARAMS_SETUP -> crash inside
  PF_ADD_ARBITRARY2. AE_Effect.h:425 says AE arbitrary params MUST use
  PF_PUI_TOPIC/CONTROL or PF_PUI_NO_ECW_UI; we used only PF_PUI_INVISIBLE. Fixed
  to NO_ECW_UI|INVISIBLE (0.4.0-dev.3, sha 6dd7dbf3...). Installer gained
  -ReplaceExisting (refuses while AE/PPro run, backs up old .aex to the package).
  The SDK harness cannot catch this: it fakes add_param.
- dev.3 (NO_ECW_UI|INVISIBLE + CANNOT_TIME_VARY|CANNOT_INTERP) STILL crashed in
  add_param. dev.4 (Paramarama pattern 1x1, flags 0, NO_ECW_UI) no crash; AE
  reported "no custom ui outflag, but param has ui_width or ui_height". dev.5 =
  0x0, flags 0, PF_PUI_NO_ECW_UI (sha df1dbe02...), built + harness PASS, staged in
  OdyGrade-native-dev; needs AE closed, then install -ReplaceExisting and rerun.
- FIRST LIVE AE PASS (dev.5, AE 24.6.2x2, 2026-11-19 22:55, runs/20261119-225244):
  host-result ok=true. Effect instantiates, renders 8 & 16 bpc, film controls
  render, Look + 2 Exposure keyframes survive AEP save + re-import.
  Pixels: before->after Look Amber mean|d| 6.9 (R 126->140, B 115->104), 8 vs 16 bpc
  consistent, film16 differs 35.5 mean, reopened16 == film16 exactly, alpha 255.
  Limits: saveFrameToPng writes 8-bit PNG, so 16-bpc precision is NOT verified;
  no 32-bpc, Premiere, AME, undo, panel->selected-clip or .odyn load test yet.
  Trace stays compiled in but is inert unless %TEMP%\OdyGrade-trace.log exists
  (that file currently exists on this machine; delete it to stop tracing).

## Previous checkpoint — USER PAUSED, continue in Claude (2026-11-19)

User explicitly stopped Codex and wants to continue in Claude. Do not launch Adobe
or continue implementation without the user's next instruction. This checkpoint
supersedes historical statements below that the SDK or .aex is missing.

- Source: C:/Users/Lenovo/Documents/Codex/2026-11-18/ap/outputs/OdyGrade
- SDK ZIP supplied by user: E:/Download/decant/AfterEffectsSDK_27.0.0_win.zip
- ZIP SHA256: 802223c6e798b836267538691ac701057d1457356afdf1db986cfd96595c7a26
- SDK extracted safely into C:/Users/Lenovo/Documents/Codex/2026-11-18/ap/work/adobe-sdk-27/AfterEffectsSDK (432 members, 5,712,608 expanded bytes). SDK is not vendored in source/output archives.
- ACTUAL native Windows x64 effect compiled with SDK headers + PiPLtool and MSVC:
  .adobe-build/adobe/Release/OdyGrade.aex (0.4 development).
- Native development package: outputs/OdyGrade-native-dev/ (sibling of source):
  OdyGrade.aex, manifest.json, install.ps1, README.md.
- Installer ran with Windows UAC and its report verified success at
  C:/Users/Lenovo/Documents/Codex/2026-11-18/ap/work/adobe-host/install-result.json.
  Installed target: C:/Program Files/Adobe/Common/Plug-ins/7.0/MediaCore/OdyWorks/OdyGrade.aex
  Installed/bundled SHA256: BF9CE0B3914529F21638C6E4F4613A207912EF828BBEA93BB864F2E9093A88EC
  No other plugin was overwritten; no activation/licensing/registry modification.
- Actual host app inspected: AE executable version 24.6.2. Premiere/AE 2024 remain the targets.
- No native Adobe runtime load/render proof yet. A launch command was rejected by
  automatic approval review because tools/adobe-host-smoke.jsx closes a project
  without saving and isolation was not sufficiently established. THE COMMAND DID
  NOT EXECUTE. Do not retry through an indirect route. Revise the smoke to avoid
  project closing or prove a safely isolated owned test instance, then obtain any
  needed approval. User has now stopped work; no AE launch should happen now.

Implemented native adapter:
- native/adobe/adapter.cpp + adapter.hpp + OdyGradePiPL.r + CMakeLists.txt.
- Real EffectMain / PluginDataEntryFunction2 exports and PiPL resource.
- AE legacy ARGB8 / ARGB16 (32768 white), Premiere BGRA8/BGRA32f registration.
  Premiere formats are compiled but not host tested. No AE SmartFX/32-bpc path.
- Progressive full frames <=16 MP, explicit alpha mode, frame-index grain / pixel-aspect matte.
- Reference snapshot stored in arbitrary parameter (bounded UTF-8 text .odyn) with
  new/copy/dispose/flatten/unflatten/compare/interpolation/print/scan callbacks.
- Host look/strength/color/film controls. Exposure/WB are post-match trims, with a
  two-pass float intermediate, preserving the fitted model's correction state.
- Load native grade button opens .odyn, embeds contents and updates host controls.
  Intended manual workflow: reference fit in CEP panel -> Save native grade ->
  load it in the effect's Reference grade control. Automatic selected-clip apply
  is still NOT implemented or verified.
- Panel now has Save native grade (.odyn); native-recipe.js is loaded in HTML;
  ExtendScript saveText accepts odyn. Syntax check passes. This specific new
  panel-to-host export route has not been runtime/browser/CEP-tested yet.
- Build: node tools/adobe.cjs --sdk <extracted AfterEffectsSDK root>
- Harness: .adobe-build/adobe/Release/odygrade-adobe-tests.exe <native-snapshot.odyn>
  A fixture exists in work/adobe-host/grade.odyn. Harness passed actual SDK callback
  setup, 8/16-bit render, reference serialization, post-match trim, invalid data,
  alpha white normalization, interlace rejection and cancellation. It simulates
  host services using REAL SDK structs; it is not live Adobe compatibility proof.
- The prior complete Node suite passed 56/56 before this native adapter addition.
  Do not claim those tests cover the new adapter. The new adapter harness passed,
  and current JS/JSX syntax passed. Full suite not rerun after native export UI changes.

Next in Claude:
1. Inspect adapter/installer and use the SDK at the supplied path. Keep SDK external.
2. Fix host smoke safety first; no closing/replacing user projects. Verify native
   discovery, actual 2024 render and pixels, especially alpha/color/8/16/float.
3. Validate stored reference load, undo, save/reopen, host keyframes and Premiere/AME.
4. Complete panel-to-selected-clip application and AE 32-bpc/SmartFX/performance as required.
5. Update docs/STATUS.md and verification honestly, then package only verified artifacts.

Source has NO commits, all source remains untracked/uncommitted; nothing pushed.
Plugin-only product. Browser/CLI are internal development tools, never substitutes
for the native host acceptance gates. No claim of Pocket output parity.

## User intent / locked decisions
Jordy / Ody wants a plugin like **Pocket Grade + CopyCat**: import a film still,
auto-correct / match its color direction, keep controls editable, support short-film
workflows. The user explicitly clarified that the six-plugin Pocket CC suite is out
of the initial scope. Premiere Pro 2024 first; AE 2024 second; Resolve later.
Do not silently raise the minimum Adobe version to use UXP.
User requested these notes in Obsidian for development in Claude.
User clarified again on 2026-11-19: **plugin only, not a website/web product**.
CEP HTML/JS is an in-Adobe panel implementation; browser preview and CLI are
internal development/verification tools. Do not expand either into a separate
product or treat them as completing the plugin. Prioritize the real native host
adapter, editable timeline effect and Adobe validation. SDK acquisition is the
remaining prerequisite for compiling that adapter; do not invent SDK ABI types.
During the next continuation, the official SDK download required Adobe sign-in and
no local effect SDK was found in the bounded search. User explicitly chose
"Belum punya SDK, lanjut core dulu". The portable C++ renderer is now implemented;
do not claim that this removed the Adobe SDK/host-integration gate.

Working/source directory:
C:\Users\Lenovo\Documents\Codex\2026-11-18\ap\outputs\OdyGrade

## Start here
Read README.md, docs/STATUS.md, docs/REFERENCE-EVIDENCE.md, docs/VERIFICATION.md.
Run npm test and npm run check. npm run dev serves 127.0.0.1:5184.
No npm packages are required for the runtime or unit tests.
Native build/test: npm run native:build, then npm run native:test. CMake 3.20+
and a C++17 compiler are required; the Windows helper finds Visual Studio 2022.
FFmpeg/ffprobe must be on PATH for CLI media operations; missing tools skip those
integration tests, so check the test summary rather than claiming all media checks ran.

## Current architecture
- src/engine.js: shared UMD color engine, sRGB transfer ↔ OKLab, three tonal palette
  distributions, luminance quantiles, correction, frozen matching, hue protection,
  original ten-look library, JSON v2 model/recipe with v1 compatibility, .cube 17/33/65.
- src/film.js: CPU still stylization, deterministic grain, thresholded blur bloom,
  red halation, vignette, bleach, aspect ratio. Not physically calibrated film stock.
- src/app.js + src/worker.js: browser/CEP UI and asynchronous preview processing.
  Image import is capped at 16 MP / 50 MB. Preview is downsampled, PNG uses original size.
- src/bridge.js + host/bridge.jsx: minimal evalScript transport, experimental frame
  capture and save dialog. Host code is ES3 compatible; no Node integration enabled.
- CSXS/manifest.xml: PPRO/AEFT 24.x, CEP 11, unsigned development manifest.
- tools/cli.cjs: fit recipe, emit cube, full-resolution still, color-only ProRes video.
  Uses execFileSync arrays (no shell command interpolation), refuses to overwrite.
- tools/package.cjs and install-dev.ps1: stage/copy dev panel. Installer refuses
  existing destination; optional -EnableDebug modifies HKCU CSXS.11 PlayerDebugMode.
  Package generation does not install or change the registry.
- assets/: original synthetic scene, reference, sample recipe/LUT/still.
- tests/: mathematical/serialization/film tests plus real FFmpeg integration.
- native/: actual C++17 core, strict internal recipe reader, binary full-frame stream
  executable and C++ contract tests. Read native/README.md for buffer/memory limits.
- src/native-recipe.js: canonical internal snapshot compiled from validated JSON.
  It carries numeric fit state, controls and film parameters, never executable code.
- tools/native.cjs: local build/test; tools/native-still.cjs: real 16-bit PNG path.
  CLI commands native and still-native export a snapshot or process a high-bit-depth still.
- tools/native-video.cjs supervises RGBA16 pipes into the real core, ProRes HQ/4444,
  PCM24 audio and verified CFR/VFR timing. CLI video-native is asynchronous; only
  fulfilled Promise / zero exit after publication is success. Read docs/NATIVE-VIDEO.md.
- tools/fit-shot.cjs / CLI fit-shot samples a manually chosen shot time range,
  pooling frames with E.fitFrames into an ordinary frozen v2 recipe. Read
  docs/SHOT-ANALYSIS.md for ranges, precision, provenance and browser limitations.
- tools/media-process.cjs owns shared supervised helpers for probing, binary
  sample collection and rendering; regression-test both routes when changing it.
- Native look parameters are generated from src/engine.js at build time; do not maintain
  a second independently edited look table. C++ source has no Adobe SDK includes.
- src/color-management.js supplies explicit source encoding, log decoding and derived
  gamut matrices. Native profile constants are generated from the same module.
  Read docs/COLOR-MANAGEMENT.md before touching transfer, gamut or display rendering.
- tools/archive.py excludes .native-build/Git/signing material and produces source,
  unsigned CEP and a Windows x64 core-development kit with checksums.

## Important implementation limits
This is a functioning offline reference-grade foundation, not feature parity.
No native .prm/.aex, no automatic editable Lumetri timeline application,
no Resolve node creation. Host capture/panel installation is not live-verified.
There is now an actual static C++ library and standalone renderer. Neither implements
EffectMain, PiPL, host parameter blocks, arbitrary-data callbacks or timeline application.
Native C++ supports 10 buffer layouts, straight/premultiplied alpha and deterministic
temporal grain. It requires full frames for spatial passes, stages substantial memory,
has no cancellation/GPU/ROI implementation and has not been qualified for real-time.
Preview/still and LUT-based clip rendering are actual color transforms,
but passing these does not prove Adobe timeline behavior.

Source profiles now include sRGB, ideal-black display gamma 2.4, Sony standard
S-Log3/S-Gamut3.Cine and Panasonic V-Log/V-Gamut. Output remains sRGB SDR. No other
camera encodings, range/metadata detection, RAW, ICC, HDR or full ACES pipeline.
Our camera view uses peak-RGB highlight compression after decoding/gamut conversion;
it is not Sony/Panasonic's creative/display LUT. Negative gamut excursions are clipped.
65³ camera LUT interpolation has measured extreme-color outliers (max 22/24 code
values on the synthetic grid), although mean error is ~0.25. Do not erase this limit
or infer real-footage color quality from passing mathematical tests.
Skin protection is hue-based; no segmentation model. Matching cannot reproduce
lighting, wardrobe, production design, optics, or proprietary film-grade internals.
Ten looks here are original parameter sets, not the seller's LUT/PowerGrade assets.
Recipe stores frozen distribution plus settings; it does not embed source/reference.
An imported transform can be reused on another source; correction changes need
source/reference refitting. New source/reference normally clears a freshly fitted
match, except when an imported frozen recipe is intentionally retained.

## Next work in priority order
1. Verify CEP installation/loading in real Premiere 2024. Capture a known active
   sequence at CTI; confirm output exists and actually matches CTI, not frame zero.
   Test capture of non-ASCII paths and disabled filesystem permission failures.
   Keep host test media/project isolated; do not edit the user's existing project.
2. Prove supported color-managed input/output and host transfer characteristics
   with neutral ramp, chart, saturated patches, skintones and clipping tests.
   Introduce explicit camera LOG/gamut transforms with official formula references.
   The two named camera transforms and gamma-2.4 display input now exist and are
   mathematically tested. Remaining work is real camera/host validation, precision,
   better gamut mapping, more profiles and a mastering-grade color pipeline.
3. Implement real editable timeline rendering. Inspect installed SDK availability.
   Portable rendering is already available: native/include/odygrade/core.hpp.
   Obtain the real Adobe SDK first; do not approximate SDK ABI structs or download
   unofficial old SDK copies to make an apparent plugin build.
   Preferred architecture to evaluate: shared C++ render core with AE effect SDK
   compatibility for Premiere + .aex, CEP panel handles analysis/reference/UI.
   Confirm SDK host differences and parameter serialization before selecting it.
   A UXP-only path is incompatible with the locked Premiere 2024 requirement.
   Do not substitute a rendered still layer for native clip effect application.
4. Use saved immutable match parameters/LUT in native renderer; add film spatial
   passes, seeded temporal grain and parameter/keyframe controls. Ensure export
   and preview agree in the same color pipeline. Preserve alpha correctly.
   The core already has immutable analytic transforms, spatial passes, seeded grain
   and explicit alpha contracts. Remaining work is SDK storage/parameters, host
   render callbacks, ROI/cancellation/performance and actual timeline/export tests.
5. Test actual short-film footage: diverse skin, mixed lighting, tungsten, night,
   outdoor foliage, low-key scenes, strong palette mismatch, scene cuts.
   Compare multiple frames and scope measurements. Synthetic tests are insufficient.
   CLI shot pooling is now implemented, but it does not detect cuts, balance
   multiple shots or compensate changing exposure. Keep these requirements open.
6. Add batch shot balancing, semantic protection, measured stock transforms and
   remaining format emulation (gate weave, flicker, dust/perforations) as needed.
7. AE integration validation, then Resolve adapter/editable nodes. Obtain/test
   Resolve before promising Studio/free compatibility.
8. Signed ZXP, clean-machine installation, versioning, model/tool integrity,
   licensing/update plan only after core native workflow works.

## Product-reference investigation
Only rendered public marketing page inspected. Read-only REA doctor found stale
Codex registration; CLI 6.4.0 exists but no engines connected here. No configuration
repair or proprietary artifact analysis was performed. If user supplies a legally
available plugin/package, use the reverse-engineer-anything skill for actual artifact
evidence. Ordinary source development does not require REA.

## Environment / housekeeping
Windows 11. Node 24.12.0, Python 3.13, Pillow and NumPy installed; FFmpeg on PATH.
Premiere Pro 2024 and AE 2024 directories exist. Neither was running during initial
inspection. Obsidian CLI exists but could not reach a running Obsidian instance;
project note is updated directly in the vault as instructed by global AGENTS.md.
Port registry read before selecting 5184; server binds only loopback.
Read 00 - Codebase Memory Hub.md and relevant project note on session start.
Architecture decisions also persisted with codebase-memory MCP manage_adr.
Check actual git status; do not add AI attribution or push without request.

Native continuation environment: Visual Studio 2022 Build Tools / MSVC 19.44.35229,
Windows SDK 10.0.26100.0, CMake bundled with Build Tools. The sandbox shell omitted
FFmpeg from PATH although the external development shell could find it. Do not
misreport skipped media tests as passed; final media/native tests used the available
FFmpeg environment. Kinetic AE status returned NO_PANEL; no permission was bypassed
and no live-host test was claimed.

Profile continuation: JSON v2 declares inputSpace and outputSpace; model stores its
fit inputProfile. Legacy JSON/native v1 stays sRGB. Reject profile mismatch and
refit from source/reference on profile changes. UI reset retains the source profile;
demo loading selects synthetic profile-encoded fixtures. assets/sample-grade.json
intentionally stays v1 for compatibility tests. Do not overwrite that fixture without
moving the regression data. Source analysis ignores black bars after normalization.

Video continuation (0.3): optional pixel-aspect context shapes native aspect bars;
it is not a recipe parameter. One frozen grade renders the entire clip. VFR uses
16-bit PNG caching plus an explicit endpoint/video-only trim to preserve final
duration before adding audio; no final shared frame cap truncates its tail. The
common origin is the earliest video/audio start, preserving earlier/delayed audio.
All audio streams become PCM24. Unknown final timing is rejected, not guessed.
Frame-level color properties must be set as well as encoder flags; verify readback
metadata. Abort, helper/pipe/callback failure, source mutation and publish collisions
clean the supervised job and never replace a user's output. The old video command
remains the LUT-only compatibility path. Scratch use/performance, source formats and
metadata limitations are documented. Synthetic MOV/MP4 deliverables demonstrate
actual native frame processing, never camera footage or a Premiere/AE capture.
Host-native effect parameters, render callbacks, cancellation/ROI/GPU behavior and
real timeline/export tests remain unimplemented; offline cancellation is separate.


Shot continuation (2026-11-19): resumed from docs/PAUSED.md and reran the whole
suite: 55 passed, no failures/skips. Added five shot-analysis tests. Synthetic
nine-frame recipe + actual 24-frame native movie are next to the source directory
as OdyGrade-shot-grade.json and OdyGrade-shot-demo.mov. These are illustrative
synthetic fixtures, not camera-footage validation. Analysis is 8-bit, rendering
is RGBA16 transport. Film defaults remain zero. Recipe provenance is informational;
browser re-save now preserves both the model and CLI provenance. The offline recipe
works with existing native render/cube commands; no SDK/host integration claimed.


Panel continuation (2026-11-19): source input/drop accepts 1-32 selected stills,
100 MB total / 50 MB and 16 MP per file. Sequential decode commits only a complete
valid batch. Small previews/analysis are retained; selecting a preview reloads
that file for full-size still export. Matching/correction/profile refit and auto
balance pool all loaded samples. Preview navigation never refits the model.
Imported pooled recipes preserve informational provenance on save and require an
explicit Create grade before correction/profile refitting, preventing accidental
single-still replacement. Browser has manual still selection, not video extraction.
Read SHOT-ANALYSIS.md. Full suite 56/56 without skips plus both browser smoke scripts
passed; run ui-shot.playwright.js through Playwright MCP for pooled workflow proof.
Native Adobe host integration and production-footage quality gates remain open.


Native plugin prerequisite rechecked 2026-11-19: official Get the SDKs link leads
to Adobe Developer Console and redirected to Adobe Sign in in the connected
browser. User was asked to download/extract After Effects C++ SDK and provide
its root containing Examples/Headers/AE_Effect.h. No credentials were entered.
Kinetic AE still returned NO_PANEL. Further browser/CLI product expansion is out
of scope. See NEXT-NATIVE-INTEGRATION.md for the concrete next compile/load gates.
