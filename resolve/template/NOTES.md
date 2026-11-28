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
