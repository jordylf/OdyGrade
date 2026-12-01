# OdyGrade status

Updated 2026-12-01 · version **0.6.0** · Windows x64 only.

| Package | Release | Hosts |
| --- | --- | --- |
| After Effects & Premiere Pro | [`v0.6.0`](https://github.com/jordylf/OdyGrade/releases/tag/v0.6.0) · `OdyGrade-0.6.0-win64.zip` | AE 2024 and Premiere Pro 2024 (24.6, tested) |
| DaVinci Resolve | [`resolve-v0.6.0`](https://github.com/jordylf/OdyGrade/releases/tag/resolve-v0.6.0) · `OdyGrade-Resolve-0.6.0-win64.zip` | DaVinci Resolve Studio 21.1 (tested) |

`npm test`: 211 tests pass. Development history is in [HANDOFF.md](HANDOFF.md) and the git log.

## What works

**Grade engine (shared by every host)**
- Reference match from one still: tone quantiles, OKLab palette transfer, per-hue match in six bands, saturated chroma tail compression, bounded tone slope, gentler shadows for dark references.
- Skin: hue protection, and an optional separate skin match. In AE and Premiere skin is measured on faces found by the Windows face detector; without a face it falls back to a colour heuristic.
- 10 original looks, 8 original film stock responses, 8-band colour shifter (hue and saturation per colour).
- Camera profiles: sRGB / Rec.709, HLG and PQ Rec.2020, Sony S-Log3, Panasonic V-Log, ARRI LogC3, Canon C-Log3, Fujifilm F-Log, DJI D-Log, Apple Log, Blackmagic Film Gen 5.
- Profile detection from clip metadata on capture: Sony S-Log3 and HLG (tested with real clips); Panasonic V-Log, DJI D-Log and HLG, and Apple Log (published metadata, untested).
- The grade is measured once per shot and frozen: no frame-to-frame pumping.

**After Effects & Premiere Pro**
- Native `.aex` effect (8, 16 and 32 bpc, Multi-Frame Rendering in AE) plus a CEP panel: capture frame, reference, Create grade, Apply to selected clips in one undo step.
- Film tools in the same render pass: grain (8/16/35/65 mm, ISO), bloom, halation, vignette, bleach bypass, faded blacks, highlight softness, frame ratio bars, film format (weave, flicker, dust, perforations).
- HDR delivery for Premiere HDR sequences: HLG or PQ (Rec.2100), checked with HLG and PQ sequences and ProRes exports.
- Grade embedded in the effect: survives save, reopen, render and Media Encoder export. Save/Open `.odyn`, Export `.cube` (colour only).
- Speed (1080×1920, full film grade): AE 120 frames in 54.4 s (61.3 s with trims), Premiere export 0.26 s per frame.

**DaVinci Resolve**
- Panel under Workspace › Workflow Integrations › OdyGrade, two pages (Match, Grade).
- Create Grade saves the clip's current grade, then applies a seven-node tree: NR, Match (engine LUT), Balance (CDL), Skin (HSL key + CDL), Glow, Film (OdyFilm DCTL), Out.
- Exposure, Contrast, Temperature, Tint, Saturation and Skin Tone update instantly through CDL. Highlights, Shadows, the colour shifter, film stock and Film Look rebuild the Match LUT.
- NR / Glow / Film switches, Before / After, Save still, Restore original. Live-verified in Resolve Studio 21.1; Restore original gives 0.0 % pixel difference from the original grade.

## Limits

- Windows only. Not tested on a clean machine. AE / Premiere 2025 and newer are untested (Premiere 2025 changed colour management).
- The CEP panel is not a signed ZXP: the installer turns on CEP debug mode (`PlayerDebugMode`) for the current user.
- The grade is made in SDR Rec.709: colours outside Rec.709 are clipped and very bright saturated highlights fade toward white, also when delivering HDR. Values above 1.0 are clipped in AE 32 bpc.
- LOG profiles follow the published curves. Only Sony S-Log3 is checked with real footage (A7 IV and 5K open gate).
- Matching is statistical, not a trained model. Skin protection without a detected face is a hue heuristic.
- Resolve needs the Studio edition, *External scripting using = Local* and a DaVinci YRGB project. Its skin key is a generic hue key that can catch warm walls or clothes. Restore original works only while the panel stays open. The scripting API cannot read whether a node is enabled, so the switches show the panel's own state.
- No macOS build, no licensing or automatic updates.

## Where to look

- [COLOR-MANAGEMENT.md](COLOR-MANAGEMENT.md): profiles, transforms and their accuracy limits.
- [VERIFICATION.md](VERIFICATION.md) and [DEVELOPMENT.md](DEVELOPMENT.md): how hosts are tested and built.
- `resolve/installer/README.txt` and `resolve/template/NOTES.md`: the Resolve package and node template.
