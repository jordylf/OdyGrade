# OdyGrade for DaVinci Resolve — design

## Intent
The user wants, for their own DaVinci Resolve Studio 21.1 (Windows), a grading tool that works like
Filmmaker Sotoi's Pocket Grade 2.x: build a grade from one reference image (their "CopyCat"), tune it
with plain sliders, and add a film look from one place (their "Film Module"). It must be **original**:
no Pocket/Sotoi names, branding, layouts copied pixel-for-pixel, or their paid looks.

## Goals
- Workflow Integration panel inside Resolve Studio (Workspace › Workflow Integrations › OdyGrade).
- Match: pick a reference image + camera/LOG profile → "Create Grade" → the current clip gets a grade.
- Grade sliders after the match: strength, exposure, temperature, tint, contrast, saturation, skin
  protection, fade (faded black), shoulder (highlight roll-off), look, stock (OdyGrade's own
  Tungsten 500 / Daylight 250 / … stocks). Moving a slider updates the clip.
- Film Module: one DCTL with sliders and on/off checkboxes — grain (gauge 8/16/35/65, ISO 50–500,
  animated per frame), bleach bypass, vignette, bloom, halation, aspect-ratio bars (1.33/1.85/2.39),
  format (Regular 8, Super 8, 16, Super 16, 35, IMAX: gate weave, flicker, dust, perforations).
- Save / load the grade settings as a preset file.
- **Feature parity with Pocket Grade 2.1, own design** (user: "sebisa mungkin buat mirip"). Same
  workflow and controls, OdyGrade's own names, look and copy:
  - Panel laid out like Resolve's own Color page (dark, dense, section headers, compact sliders).
  - Two modes: **Match** (reference → camera/profile → Create Grade) and **Grade** (sliders);
    "Back to Grade" after a match.
  - Grade sliders incl. Vignette, Skin Tone and LUT Intensity (= strength); **Shifter**: hue and
    saturation per colour band (red, orange, yellow, green, cyan, blue, purple, magenta) — new in the
    engine, baked into the LUT, mirrored in `native/src/core.cpp` so AE/Premiere get it too.
  - Before/After toggle (disables the OdyGrade nodes), Reset, Save/Load template.
  - Film section as one list of tools each with an On switch: Compressor (shoulder), Bleach,
    Black (fade), Vignette, Grain, Ratio, Film Stock, Format, Lab (Halation + Bloom). Tools that
    live in the DCTL are switched there; the panel mirrors their state only where the API allows.
  - Built-in looks are OdyGrade's own `LOOKS` and `STOCKS`.

## Non-goals
- Pocket VFX, Text, SFX, Overlay, Pick Pocket, licensing/subscription, macOS build, Resolve free version.
- New colour science: the match is OdyGrade's existing engine, unchanged.

## Anti-goals
- Anything that closes, switches or overwrites the user's Resolve project, or deletes existing nodes
  of a clip without asking.
- Pocket/Sotoi naming, logos or their 10 looks.

## Constraints
- Resolve Studio 21.1, Windows x64. Workflow Integration plugins are Electron 36 apps, sandboxed with
  context isolation (see `%ProgramData%\Blackmagic Design\DaVinci Resolve\Support\Developer\Workflow Integrations\Examples\SamplePlugin`).
  Installed to `%ProgramData%\Blackmagic Design\DaVinci Resolve\Support\Workflow Integration Plugins\`.
- Scripting API (Developer/Scripting/DaVinciResolveScript.pyi) offers what the panel needs:
  `Project.ExportCurrentFrameAsStill(path)`, `Timeline.GetCurrentVideoItem()`, `TimelineItem.GetNodeGraph()`,
  `Graph.SetLUT(nodeIndex, path)` (1-based; LUT must be discovered: `Project.RefreshLUTList()`),
  `Graph.GetNumNodes()`, `Graph.ApplyGradeFromDRX(path, mode)`, `Graph.SetNodeEnabled`.
  It cannot add a node or an OFX plugin directly.
- DCTL: sliders via `DEFINE_UI_PARAMS`, neighbour pixels via the texture `transform()` signature,
  `TIMELINE_FRAME_INDEX` only when run through the ResolveFX DCTL plugin (as a LUT it is fixed at 1,
  so grain would not move). DCTLs live in the Resolve LUT folder
  (`%ProgramData%\Blackmagic Design\DaVinci Resolve\Support\LUT\`).
- Reuse, don't fork: `src/engine.js`, `src/color-management.js`, `src/film.js` are the single source.
  The film DCTL mirrors `film.js` equation for equation, as `native/src/core.cpp` already does.
- Live tests only in a new scratch Resolve project the builder creates; never touch the user's projects.

## Approaches considered
- **A. Panel inside Resolve + film DCTL (chosen).** Closest to the experience the user wants; most
  OdyGrade code reused. Cost: API can't create nodes, so node setup goes through a DRX template.
- B. Standalone app that writes a .cube the user loads by hand. Simplest, but every change is manual.
- C. Python script in Workspace › Scripts. No real slider UI or preview.
The user picked A ("anggap aja itu studio berbayar").

## How it works (decided)
1. **Grade = LUT regenerated on change.** The panel computes the match with `engine.fit`, writes a 33³
   `.cube` with `engine.cube` into `LUT\OdyGrade\` and calls `SetLUT` on the grade node. Slider changes
   (debounced) write a new file and set it again. Old generated LUTs for that clip are cleaned up.
   The camera/LOG profile is the engine's `inputProfile` (already supports S-Log3 etc.).
2. **Node layout via one DRX template** shipped with the plugin: node 1 "OdyGrade Match" (LUT),
   node 2 "OdyGrade Film" (ResolveFX DCTL plugin with `OdyFilm.dctl` selected). On Create Grade, if
   the clip has no OdyGrade nodes, the panel asks before applying the template (it replaces the clip's
   grade); afterwards it finds the nodes by label (`GetNodeLabel`).
3. **Frame source:** `ExportCurrentFrameAsStill` to a temp PNG → decoded in the panel → `engine.fit`.
4. **Film Module** = `OdyFilm.dctl`, tuned with Resolve's own OFX sliders (keyframeable, real-time).
   The panel only offers a "Film" toggle (node enable/disable) and a short guide.
5. **Panel UI** reuses OdyGrade's panel (index.html, style.css, app.js) with a Resolve bridge instead of
   the CEP bridge (`src/bridge.js` interface: info, capture, apply). Original OdyGrade look and copy.

## User answers
- **Colour management: DaVinci YRGB (not colour-managed).** Nodes see camera LOG directly, so the
  `.cube` takes the engine's `inputProfile` as its input domain. The panel reads the project setting
  and warns (does not block) when the project is RCM or ACES.
- **Releases (updated):** two separate releases from this repo: the existing one for After Effects /
  Premiere, and a new **Resolve-only** release (zip with the Workflow Integration plugin, `OdyFilm.dctl`,
  the DRX template, install/uninstall script and a short README). Neither bundles the other.
- **Dev tooling:** `samuelgursky/davinci-resolve-mcp` is installed for Claude Code so live tests in a
  scratch Resolve project can be scripted; it is not part of either release.

## Calls made after the builder check (designer's calls, user may override)
- **Ungraded capture:** before `ExportCurrentFrameAsStill`, the panel disables the OdyGrade nodes
  (`SetNodeEnabled`), exports, then restores them, so a re-match never feeds on its own output.
  Still format: 16-bit TIFF/DPX when the API allows it, else PNG.
- **Clip pinning:** Create Grade pins the clip it ran on; sliders edit that clip until the user picks
  another one. Clip-level grade only (no groups/timeline nodes).
- **DRX with a DCTL plugin node is a feasibility risk:** the first build task is a spike in a scratch
  project proving a DRX keeps the ResolveFX DCTL node + `OdyFilm.dctl`. If not, the template holds only
  the match node and the panel shows a one-time manual step for the film node.
- **Presets** store match + panel slider state only; film settings are saved with Resolve's own
  grade/PowerGrade tools (the API can't write OFX parameters).
- **Film parity:** scope is the user's GPU only. Deterministic parts (bleach, vignette, bars, bloom,
  halation) within 2/255 of `film.js`; random parts (grain, dust, weave) may use an integer hash and
  are checked statistically (mean/variance/cell size), not bit-for-bit. Bloom and halation use hashed fixed-cell sampling instead, measured within 8/255 max and 0.3/255 mean of `film.js` at a 1080-pixel short side, and up to 9/255 at 2160 (ruled in Task 4).

## Left to the builder
- Folder layout (suggest `resolve/` in this repo), build/install script, debounce timing, LUT size.
- How the DRX template is produced (export once from a scratch project, or hand-written if the format allows).
- DCTL performance tricks for bloom/halation blur (e.g. sparse taps) as long as the result tracks `film.js`.
- Tests: DCTL-vs-`film.js` parity on fixed frames (render via Resolve in a scratch project, or a C host
  that compiles the DCTL body), panel bridge unit tests with a mocked Resolve object.
