# Resolve spike results (Task 1)

DaVinci Resolve Studio 21.1, Windows, project "OdyGrade Scratch" (DaVinci YRGB), 2026-11-29.

## DRX template
- `OdyGrade.drx` was exported with `Timeline.GrabStill()` + `GalleryStillAlbum.ExportStills([still], dir, "OdyGrade", "drx")`
  from a clip whose graph is: node 1 "OdyGrade Match" (no LUT), node 2 "OdyGrade Film" (ResolveFX DCTL, `OdyGrade/OdyFilm.dctl`).
- `NodeGraph.ApplyGradeFromDRX(path, 0)` on a clip with a default one-node graph returns True and gives
  2 nodes labelled "OdyGrade Match" / "OdyGrade Film"; `GetToolsInNode(2)` = `["OFX: DCTL"]`.
- The DCTL keeps its `OdyFilm` selection and all its controls (checked in the Color page UI).
  **Decision: template carries both nodes; no manual film-node step.**
- `OdyFilm.dctl` compiles and loads in Resolve (all sliders, On switches and Gauge/Ratio/Format menus show).

## Still export
- `Project.ExportCurrentFrameAsStill(path)` picks the format from the extension:
  `.png` = 8-bit RGB, `.tif` = 16-bit RGB uncompressed, `.dpx` = 10-bit; `.exr` returns False.
  Size is the timeline resolution (1920x1080 here), not the source.
- **Decision: PNG.** `engine.fit` reads 8-bit RGBA from a canvas in every host, so 16-bit TIFF would be
  decoded to 8 bits anyway. Revisit only if the engine gains a float input path.
- Node enable state affects the export: with a red test LUT on node 1, mean RGB was
  (99.7, 23.6, 22.5); after `SetNodeEnabled(1, False)` it was (99.5, 119.4, 114.2), identical to the plain frame.
  So "disable OdyGrade nodes, export, restore" gives an ungraded capture.
- `NodeGraph` has no enable getter (methods: ApplyArriCdlLut, ApplyGradeFromDRX, GetLUT, GetNodeCacheMode,
  GetNodeLabel, GetNumNodes, GetToolsInNode, ResetAllGrades, SetLUT, SetNodeCacheMode, SetNodeEnabled).

## LUT reload
- `SetLUT(1, <absolute path under LUT folder>)` returns True after `Project.RefreshLUTList()`;
  `GetLUT(1)` then returns the path relative to the LUT folder (e.g. `OdyGrade\spike-A.cube`).
- Overwriting the same `.cube` file, `RefreshLUTList()`, and `SetLUT` with the same path **does** update the image
  (red → blue). A new file name works too.
- Rotation (`<itemId>-<counter>.cube`) is therefore not required for correctness; it is kept because it is
  cheap and does not rely on Resolve's cache behaviour across versions.

## Template v2 (2026-11-30)
Seven serial nodes, built by hand in "OdyGrade Scratch" and exported with `GrabStill` →
`ExportStills(..., "drx")` → `DeleteStills` (the gallery still is removed right after export):

| # | Label | Tools in the DRX |
|---|---|---|
| 1 | OdyGrade NR | Noise Reduction (Spatial, luma/chroma 5) |
| 2 | OdyGrade Match | empty; the panel calls `SetLUT(2, …)` |
| 3 | OdyGrade Balance | empty primaries (reports "Saturation, Hue & Lum Mix" after an identity `SetCDL`; harmless) |
| 4 | OdyGrade Skin | HSL qualifier: Hue 35.8 / width 10 / soft 5, Sat 1.2–30 (H.soft 10), Lum 10–95 |
| 5 | OdyGrade Glow | ResolveFX Glow, Shine Threshold 0.55 |
| 6 | OdyGrade Film | ResolveFX DCTL, `OdyFilm.dctl` |
| 7 | OdyGrade Out | empty |

Spike results on VP_FX5 (480 px frames, "changed" = any channel differs by more than 1/255):
- (a) `ApplyGradeFromDRX(tpl, 0)` over the user's 2-node grade gives exactly the 7 labels and tools above.
- (b) `SetCDL` on node 4 changes only keyed pixels: Slope 1.25/1/0.75, Sat 1.4 changed 83.4 % (max 69);
  the grapes, plate and letterbox, outside the key, stayed identical. Identity `SetCDL` gives back the
  same frame (0.0 %). The key needs a display-referred input: with node 2 empty the image is LOG and the
  qualifier keys nothing, so test with a LUT on node 2.
- Warm scenes: Resolve's qualifier saturation scale puts skin at about 1–7, so walls and clothes in the
  same hue also key. The key is a starting point the user can refine in node 4.
- (c) Restore: grabbing a still of the user's grade, exporting it as DRX and applying it back gives the
  identical frame (0.0 %).
- (d) `SetNodeEnabled(1|5, True/False)` returns True. NR changed 7.4 % (max 10), Glow 18.0 % (max 6).
  The old 0.73 threshold did nothing on this dim frame, hence 0.55.
- `SetLUT(2, '')` clears a node's LUT (used before export so the DRX carries no user LUT path).
