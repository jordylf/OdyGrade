# OdyGrade for Resolve — reference-match redesign

Follows `2026-11-28-resolve-grade-design.md` (constraints, colour management, release and safety rules
there still hold). This doc replaces its "Panel UI" and "Node layout" decisions.

## Intent
After trying the first Resolve build the user said it does not feel like Pocket Grade's CopyCat
("kenapa ga mirip sama pocket grade") and pointed at three TikTok demos (bunzovisuals, Oct–Nov 2026).
What the demos show, and the first build lacks:
- a **small two-page panel**: a match page (reference, camera, strength, skin options, Create Grade,
  Restore original) and a grade page (one column of sliders);
- Create Grade builds an **editable tree of labelled nodes** in the clip, with a progress readout;
- skin handled on its own; a strong, convincing match.

How the demo tool appears to build the tree, from the videos:
- It applies a saved, PowerGrade-style recipe.
- The node graph after Create Grade shows nodes 14–27: parallel HDR / SAT / HUE VS nodes into a layer
  mixer, then GLOW / GRAIN / SKIN / CURVE, a "POWER…" node, a film node and a CST out.
- The panel calls it "an editable recipe", and one demo's narration says "power grade".

OdyGrade does the same with its own DRX template (`ApplyGradeFromDRX` is the API form of applying a
PowerGrade).

The user approved this direction ("Setuju, lanjut"): same workflow and features, OdyGrade's own look.

## Goals
1. **Match page**:
   - Choose reference (JPEG/PNG), shown by file name.
   - Camera: brand dropdown + profile dropdown. These group the engine's existing `inputProfile` list
     (Sony, Panasonic, Canon, Fujifilm, Nikon, DJI, Apple, Blackmagic, ARRI, RED, Standard/Rec.709).
   - Match strength 0–100 %, default 70.
   - ☑ Separate skin from surroundings (engine `separateSkin`).
   - ☑ Protect skin tones (engine `preserveSkin`).
   - **Create Grade** with a progress overlay: "Creating your grade 0–100 %", steps capture → analyse →
     build → apply.
   - Status line, **Restore original**, and "Back to Grade" (only once a grade exists).
2. **Grade page**, one compact column. Every control acts on the pinned clip live.
   - Exposure, Highlights, Shadows, Contrast, Temperature, Tint, Saturation.
   - Shifter: band dropdown (8 bands) + Hue + Saturation.
   - Skin Tone, Film Look (look/stock amount).
   - Switches: NR, Glow, Film.
   - Before/After, Save still, Reset, link back to the Match page.
3. **Node tree** applied from a new DRX template (OdyGrade's own "PowerGrade"). Every node is labelled
   `OdyGrade …` so the user can open and tweak it in Resolve:

   | # | Label | Contents | Driven by |
   |---|---|---|---|
   | 1 | OdyGrade NR | Spatial NR | NR switch (`SetNodeEnabled`); off after Create Grade |
   | 2 | OdyGrade Balance | empty primaries | Exposure, Contrast, Temperature, Tint, Saturation via `TimelineItem.SetCDL` (instant, no LUT write) |
   | 3 | OdyGrade Match | match LUT | `SetLUT`; Strength, Highlights, Shadows, Shifter, Film Look regenerate the LUT (debounced, as now) |
   | 4 | OdyGrade Skin | HSL skin qualifier, empty correction | Skin Tone via `SetCDL` on this node |
   | 5 | OdyGrade Glow | ResolveFX Glow | Glow switch; off after Create Grade |
   | 6 | OdyGrade Film | `OdyFilm.dctl` (unchanged) | Film switch; settings in Resolve's OFX sliders |
   | 7 | OdyGrade Out | empty | the user's own final tweaks |

4. **Restore original**:
   - Before the template replaces a clip's grade, the panel grabs a still of the current grade and
     exports it as a DRX in the plugin's temp folder.
   - Restore applies that DRX back, and works until the panel is closed.
5. **Highlights / Shadows** are new engine tone controls. Like the Shifter, they are mirrored in
   `native/src/core.cpp` so AE/Premiere stay in step.

## Non-goals
- Pocket's VFX/Text/SFX pages, licensing, its LAB/palette tools, macOS.
- Changing the AE/Premiere panel UI (it keeps the current layout; only the engine change reaches it).

## Anti-goals
- Pocket/Sotoi names, logo, colours, copy or node names (no "PG_…" labels). The panel uses OdyGrade's
  existing palette and type from `src/style.css`.
- Replacing a clip's grade without asking (the confirm from the first build stays), or touching any
  project other than "OdyGrade Scratch" in tests.

## Constraints (new findings, Resolve Studio 21.1, 2026-11-30)
- `TimelineItem.SetCDL({NodeIndex,Slope,Offset,Power,Saturation})` returns True and changes the image
  at once. Resetting to identity gives back the identical frame (mean RGB 96/69/44 → 97/0/0 → 96/69/44
  on VP_FX5).
- The API has no node enable getter, no qualifier, curve or OFX parameter access, and cannot add nodes.
  So NR, Glow and the skin qualifier settings live in the template. The panel tracks switch state itself
  and resets it to the template defaults after Create Grade.
- Still unproven, so the first plan task is a spike:
  - `SetCDL` on a qualified node changes only the keyed area;
  - `GrabStill` + DRX export + `ApplyGradeFromDRX` restores an arbitrary prior grade;
  - a ResolveFX Glow node and Spatial NR survive the DRX round trip.

## Approaches considered
- **A. Labelled node tree + CDL for fast sliders + LUT for the match (chosen).** Looks and edits like
  the demos, the basic sliders are instant, and it reuses the proven LUT path. Cost: a manual template
  build in Resolve (the API can't create nodes); 3 API behaviours to spike.
- B. Keep 2 nodes and only redo the panel. Least work, but the "editable recipe" the user pointed at is
  missing.
- C. Bake everything into one LUT per node (one LUT per slider group). No CDL dependency, but every
  slider move writes a file, and the nodes show opaque LUTs instead of editable values.

## Left to the builder
- Exact brand → profile grouping (from the engine's profile list), slider ranges and steps, the
  debounce time.
- How the Balance sliders map to CDL:
  - exposure → slope;
  - contrast → power around mid-grey;
  - temp/tint → per-channel slope;
  - saturation → CDL Saturation.
  Pick the formulas and test them.
- The progress percentages per step; the template is built by hand in the scratch project with the
  user (as with the first DRX) and exported via `GrabStill`/`ExportStills`.
- The Resolve panel becomes its own small page (`resolve/plugin/ui/`) that imports the shared engine
  instead of loading the full AE `index.html`; `src/live-apply.js` scheduler is reused.

## Calls made after the builder check (designer's calls, user may override)
- **Node order: Match before Balance.** The tree becomes NR → Match → Balance → Skin → Glow → Film → Out,
  so the Balance CDL works on the matched, display-referred image, like the engine's own order.
  - For Resolve the LUT is built with exposure/contrast/temperature/tint/saturation at neutral; those
    five live only in the CDL.
  - Resolve and AE/Premiere results for those five sliders are close, not identical. Parity with AE is
    not a goal for them.
- **Skin Tone** = CDL on the qualified Skin node:
  - slider < 0 cooler / less saturated, > 0 warmer / richer (R and B slope in opposite directions, plus
    CDL saturation);
  - it is independent of "Protect skin tones" (`preserveSkin`, baked in the LUT).
- **Spike fallbacks (cut line):**
  - Qualified `SetCDL` leaks outside the key → Skin Tone becomes an engine parameter baked into the LUT
    through the existing skin weighting, and the Skin node stays as an empty qualified node for the
    user.
  - Glow or NR does not survive the DRX → that node and its switch are dropped.
  - DRX restore fails → "Restore original" becomes "Reset nodes" (re-applies the template, neutral
    settings), labelled honestly.
- **Restore original:**
  - One DRX per clip, kept in a map keyed by the clip's unique id for the panel session.
  - The still grabbed for it is deleted from the Gallery right after export, so the user's album stays
    clean.
  - Restore uses `ApplyGradeFromDRX(path, 0)`.
- **Switch state on reopen:** when a pinned clip already has OdyGrade nodes, the NR / Glow / Film
  switches show "unknown" (mixed state) until the user sets them; the panel never flips them silently.
- **Old 2-node clips** (first build) count as "no OdyGrade tree": Create Grade asks before replacing
  them, like any other grade.
- **Template:** I build the 7-node template in "OdyGrade Scratch" with computer use (as with the first
  DRX), export it via `GrabStill`/`ExportStills`, and ask the user only if Resolve blocks a step.
- **Film Look** = the engine's look/stock colour in the Match LUT; grain, halation and the rest stay
  only in the Film DCTL, so nothing is applied twice.
- **Camera list:** brands are a display grouping in the panel; "Standard / Rec.709" maps to the
  engine's `srgb` profile.
