<p align="center"><img src="docs/images/hero.jpg" width="100%" alt="OdyGrade: reference colour grading for After Effects, Premiere Pro and DaVinci Resolve. A woman in a yellow kimono in a dark green garden, graded by OdyGrade in After Effects from Sony S-Log3, with the flat S-Log3 original in a small inset and a 3D colour-wheel logo."></p>

<p align="center"><a href="https://github.com/jordylf/OdyGrade/releases/latest"><strong>Download for AE & Premiere ↗</strong></a> &nbsp; · &nbsp; <a href="https://github.com/jordylf/OdyGrade/releases/tag/resolve-v0.6.0"><strong>Download for DaVinci Resolve ↗</strong></a></p>

<p align="center"><a href="#how-it-works">How it works</a> &nbsp; · &nbsp; <a href="#in-davinci-resolve-as-real-nodes">DaVinci Resolve</a> &nbsp; · &nbsp; <a href="#film-texture-in-one-panel">Film texture</a> &nbsp; · &nbsp; <a href="#from-s-log3-to-the-look">S-Log3 demo</a> &nbsp; · &nbsp; <a href="#install">Install</a> &nbsp; · &nbsp; <a href="#questions">FAQ</a></p>

<p align="center"><sub>REFERENCE GRADING · AFTER EFFECTS & PREMIERE PRO 2024+ · DAVINCI RESOLVE STUDIO 21.1+ · WINDOWS</sub></p>

## Cinematic grades from one reference still.

OdyGrade builds a colour grade from a still whose colour you love. In **After Effects and Premiere Pro** it is an effect on your timeline; in **DaVinci Resolve** it builds real, labelled nodes on your clip. Either way the grade stays editable, and film stocks, grain, halation and film formats are in the same panel.

**Reference match** &nbsp;·&nbsp; **10 looks** &nbsp;·&nbsp; **8 film stocks** &nbsp;·&nbsp; **Film texture** &nbsp;·&nbsp; **LOG & HLG profiles**

> **New in 0.6.0: DaVinci Resolve.** The same reference match and film look, as a panel inside DaVinci Resolve Studio that builds seven labelled nodes on your clip. [Download](https://github.com/jordylf/OdyGrade/releases/tag/resolve-v0.6.0) · [How it works in Resolve](#in-davinci-resolve-as-real-nodes)

---

<p align="center"><sub>HOW IT WORKS</sub></p>

## How it works

### Love the colour of a still? OdyGrade builds the grade.

1. **Pick your frame.** Capture it from the timeline or drop in one or more stills from the shot.
2. **Pick the reference.** One screenshot of the look you want: a film, an ad, a photo you shot.
3. **Set the camera profile.** sRGB, Rec.709, HLG or one of eight LOG curves, so your colours are read correctly.
4. **Create grade, then apply.** One click matches tone, palette and chroma, colour by colour: greens toward the reference's greens, blues toward its blues. **Apply to selected clips** puts it on every selected layer or clip in one undo step.

The grade is frozen for the whole shot (no frame-to-frame pumping) and embedded in the effect, so it survives save, reopen and render. Every part stays editable.

<p align="center"><img src="docs/images/match.jpg" width="100%" alt="Three rows of footage, reference still and result: an iPhone portrait matched to a cold teal sniper scene, a Sony S-Log3 street matched to a warm amber interior, and the same iPhone portrait matched to a golden hazy skyline. The references are stills from Tears of Steel."><br><sub><b>Real demo.</b> Our footage → a still from <i>Tears of Steel</i> → OdyGrade result, no manual correction. One reference, one click.</sub></p>

---

<p align="center"><sub>DAVINCI RESOLVE</sub></p>

## In DaVinci Resolve, as real nodes.

OdyGrade for Resolve is a panel under **Workspace › Workflow Integrations › OdyGrade**. It uses the same matching engine as the Adobe version, but instead of keeping the grade inside one effect, it writes it as a node tree you can open, read and change on the Color page.

<p align="center"><img src="docs/images/resolve.jpg" width="100%" alt="OdyGrade for DaVinci Resolve: the Match page of the panel with reference, camera profile, match strength and Create Grade; the Grade page with exposure, highlights, shadows, contrast, temperature, tint, saturation, colour shifter, skin tone, film stock and node switches; and the seven nodes it adds to the clip: NR, Match, Balance, Skin, Glow, Film and Out."><br><sub>The Resolve panel (Match and Grade pages) and the seven nodes it puts on your clip</sub></p>

1. **Put the playhead on a clip** on the Color page.
2. **Match page:** choose the reference still and your camera profile, set the match strength.
3. **Create Grade.** Your current grade is saved first; OdyGrade then gives the clip seven nodes and opens the Grade page.
4. **Grade page:** fine-tune with sliders, switch NR, Glow and Film on or off, compare with **Before / After**, and **Save still** to the gallery.

| Node | What it does |
| --- | --- |
| **OdyGrade NR** | Noise reduction. Starts off. |
| **OdyGrade Match** | The reference match, as a LUT made by the OdyGrade engine |
| **OdyGrade Balance** | Exposure, contrast, temperature, tint and saturation, as CDL, so these sliders are instant |
| **OdyGrade Skin** | A skin key with the Skin Tone slider; refine the key like any node |
| **OdyGrade Glow** | ResolveFX Glow. Starts off. |
| **OdyGrade Film** | The OdyFilm DCTL: grain, halation, bloom, vignette and more, under Effects › Settings |
| **OdyGrade Out** | Output |

- **Restore original** puts back the clip's previous grade while the panel is open.
- Highlights, Shadows, the colour shifter, film stock and Film Look rebuild the Match LUT; the other sliders update instantly.
- **Needs** DaVinci Resolve **Studio** 21.1 or newer on Windows, *External scripting using = Local* (Preferences › System › General) and a DaVinci YRGB project. Tested on Resolve Studio 21.1.

[**Download OdyGrade for DaVinci Resolve 0.6.0 ↗**](https://github.com/jordylf/OdyGrade/releases/tag/resolve-v0.6.0)

---

<p align="center"><sub>FILM</sub></p>

## Film texture, in one panel.

Switch on the tools you want, then set them with sliders. They run after the grade, in the same render pass.

<table>
<tr>
<td width="44%"><img src="docs/images/panel-film.jpg" alt="Film controls in the OdyGrade panel: grain, bloom, halation, vignette, bleach bypass, grain ISO and gate weave."></td>
<td>

- **Grain**: classic, or 8 / 16 / 35 / 65 mm · ISO 50 to 500
- **Bloom & Halation**: light that spreads and glows red
- **Vignette**: darker frame edges
- **Bleach bypass**: low saturation, hard contrast
- **Faded blacks**: lifted shadows
- **Highlight softness**: gentle, filmic roll-off
- **Frame ratio**: 2.39, 1.85 or 1.33 bars, aware of pixel aspect
- **Film format**: Regular 8 to IMAX, with gate weave, flicker, dust and perforations
- **Film stock**: 8 colour responses with an amount slider

</td>
</tr>
</table>

<p align="center"><img src="docs/images/film.jpg" width="100%" alt="Six cards of the same Sony S-Log3 street frame: grade only, 35 mm with grain, halation and bloom, 16 mm with grain, weave and dust, Super 8 with weave, flicker, dust and a perforation, bleach bypass, and Scope 2.39 bars. Grain cards include a 2x zoom."><br><sub><b>Real demo.</b> Same graded S-Log3 frame · Grade only · 35 mm · 16 mm · Super 8 · Bleach bypass · Scope 2.39</sub></p>

<p align="center"><img src="docs/images/stocks.jpg" width="100%" alt="The same iPhone portrait through each film stock: none, Tungsten 500, Daylight 250, Portrait 400, Chrome 100, Consumer 200, Cinema Print, Mono 400 and Expired."><br><sub>Eight stocks with an amount slider: our own colour responses, not copies of any manufacturer's film</sub></p>

---

<p align="center"><sub>BEFORE / AFTER</sub></p>

## Real footage, graded with OdyGrade.

Our own Sony S-Log3 and iPhone footage, straight from the timeline, not a marketing render.

<p align="center"><img src="docs/images/before-after.gif" width="100%" alt="Animated before and after wipe across three real shots: Sony S-Log3 street to a warm film look, an iPhone portrait to a cold teal look, and another S-Log3 street shot to a night-blue look. A small card shows the Tears of Steel still each grade was matched to."><br><sub>Wipe recorded from real renders · each look matched from one <i>Tears of Steel</i> still, shown in the corner</sub></p>

### From S-Log3 to the look.

A Sony 5K open-gate clip in S-Log3 / S-Gamut3.Cine, straight from the card, graded in After Effects from one film still. OdyGrade reads the camera profile from the clip's metadata, turns the flat LOG image into normal colour and carries over the deep greens and warm skin of the reference.

<p align="center"><img src="docs/images/slog3.jpg" width="100%" alt="Two shots of a woman in a yellow kimono in a garden. Left, the flat grey Sony S-Log3 frames from the camera; right, the same frames graded by OdyGrade in After Effects with deep green foliage and warm skin; the first shot is a before and after wipe through her face. Beside it, the Shutter Island reference still and a palette of eight colours measured from it."><br><sub><b>Real demo, rendered in After Effects.</b> Sony S-Log3 → one click, matched to a still from <i>Shutter Island</i> (2010)</sub></p>

---

<p align="center"><sub>THE PANEL</sub></p>

## A simple panel, with sliders that make sense.

<table>
<tr>
<td width="44%"><img src="docs/images/panel.jpg" alt="The OdyGrade panel: preview, Create grade and the look picker."></td>
<td>

Move match strength, exposure, temperature, tint, contrast, saturation and skin protection without leaving the panel. Your camera profile is handled for you.

- Docks beside your timeline in AE and Premiere
- **10 original looks**: Neutral, Amber Hour, Nocturne, Evergreen, Rose Memory, Silver Screen, Coastal Blue, Earth & Ochre, Cyan District, Velvet Night
- **Skin hue protection** keeps faces natural
- **Match skin and background separately**: skin takes the reference's skin tones, the rest takes its palette. Faces are found with the face detector built into Windows, so skin-coloured clothes or walls keep the normal match; without a face, skin is picked by colour
- **Save .odyn / Open** to reuse a grade on other shots
- **Export .cube** for a colour-only LUT

</td>
</tr>
</table>

### Works in

| Host | Version | System |
| --- | --- | --- |
| Adobe After Effects 2024 | 24.6 (tested) · 8, 16, 32 bpc · Multi-Frame Rendering | Windows 10/11 x64 |
| Adobe Premiere Pro 2024 | 24.6 (tested) · export through Media Encoder | Windows 10/11 x64 |
| DaVinci Resolve Studio 21.1 | 21.1 (tested) · Workflow Integrations panel · DaVinci YRGB | Windows 10/11 x64 |
| After Effects / Premiere Pro 2025 and newer | Should work, not yet tested. Premiere 2025 changed colour management, so check HDR delivery there. Please report problems. | Windows 10/11 x64 |

**Speed** (1080×1920, full grade with film stock, grain, bloom, halation, weave and dust): After Effects renders 120 frames in **54.4 s** (61.3 s with trims). Premiere exports at **0.26 s per frame**.

---

<p align="center"><sub>INSTALL</sub></p>

## Install

> **New in 0.6.0 for AE & Premiere:** an 8-band **colour shifter** (hue and saturation per colour), **HDR delivery** (HLG / PQ for Premiere HDR sequences), skin measured on detected faces, camera profile detection, and gentler shadows when the reference is dark. Earlier versions are on the [releases page](https://github.com/jordylf/OdyGrade/releases).

### After Effects & Premiere Pro

1. **Download** `OdyGrade-0.6.0-win64.zip` from the [latest release](https://github.com/jordylf/OdyGrade/releases/latest) and extract it.
2. **Close After Effects and Premiere Pro, then run `Install.cmd`.** It asks once for administrator rights to copy the effect and checks its SHA-256.
3. **Open Window › Extensions › OdyGrade.** The effect is in Video Effects › OdyWorks › OdyGrade.

`Uninstall.cmd` removes both.

### DaVinci Resolve Studio

1. **Download** `OdyGrade-Resolve-0.6.0-win64.zip` from the [Resolve release](https://github.com/jordylf/OdyGrade/releases/tag/resolve-v0.6.0) and extract it.
2. **Close DaVinci Resolve, then run `Install.cmd`.** It copies the panel, the node template and the OdyFilm DCTL, and prints every path it wrote. The zip does not contain Blackmagic's `WorkflowIntegration.node`; the installer copies it from your own Resolve install.
3. **Open Workspace › Workflow Integrations › OdyGrade.**

`Uninstall.cmd` removes it and asks before deleting the generated LUTs, because graded clips still use them. More in `resolve/installer/README.txt`.

---

<p align="center"><sub>FAQ</sub></p>

## Questions

<details><summary><b>Does it work in the free version of DaVinci Resolve?</b></summary>

No. The panel runs through Resolve's Workflow Integrations and external scripting, which need DaVinci Resolve **Studio** 21.1 or newer.
</details>

<details><summary><b>In Resolve, can I change the nodes by hand?</b></summary>

Yes, they are normal nodes. Refine the skin key on *OdyGrade Skin*, add your own nodes after *OdyGrade Out*, or open the OdyFilm settings on *OdyGrade Film*.
</details>

<details><summary><b>Which camera profile should I choose?</b></summary>

The one your footage was shot in, unconverted: sRGB / Rec.709 for normal video, or Sony S-Log3, Panasonic V-Log, ARRI LogC3, Canon C-Log3, Fujifilm F-Log, DJI D-Log, Apple Log or Blackmagic Film Gen 5. If your editor already converted the LOG footage, choose sRGB. Details: [Color management](docs/COLOR-MANAGEMENT.md). When you capture a frame from the timeline, OdyGrade picks the profile itself from the clip's metadata for Sony S-Log3 and HLG, Panasonic V-Log, DJI D-Log and HLG, and Apple Log. Only Sony is tested with real clips; the others follow the published metadata and are untested. DJI D-Log M and D-Log2 are different curves and are not picked.
</details>

<details><summary><b>What about iPhone HDR (HLG) video?</b></summary>

In After Effects (default project, no working space) choose **HLG / Rec.2020**. Premiere tone-maps HLG to Rec.709 by default, so choose **sRGB** there.
</details>

<details><summary><b>Can I deliver HDR?</b></summary>

Yes, for Premiere HDR sequences: set **Delivery** next to *Apply* to **HDR HLG** or **HDR PQ** (Rec.2100). The grade is still made in SDR, so the match and looks stay the same; at the end SDR white is placed at the HDR reference level (HLG 75%, PQ 203 nits) in Rec.2020, and for LOG/HLG/PQ sources the highlights the SDR rolloff compressed are opened back up to 1000 nits. In the sequence pick the matching source profile (**HLG / Rec.2020** or **PQ / Rec.2020**). The panel preview stays SDR. Exported LUTs carry the chosen delivery. Because the grade itself is made in SDR Rec.709, colours outside Rec.709 are clipped to it and very bright coloured highlights lose some saturation; greys and normal colours pass through a neutral grade unchanged. Render HDR at Maximum Bit Depth (32-bit): 8-bit bands the highlights. Checked in Premiere 2024 with HLG and PQ sequences and ProRes HLG/PQ exports.
</details>

<details><summary><b>Does the grade change from frame to frame?</b></summary>

No. The match is measured once and frozen, then used for every frame of the shot. Grain moves over time but is deterministic: a frame always renders the same, in any order.
</details>

<details><summary><b>Can I still change things after Create grade?</b></summary>

Yes. Strength, trims, contrast, saturation, look, stock and every film tool stay editable in the panel and in the effect controls. Loading a new grade resets the exposure / temperature / tint trims to zero.
</details>

<details><summary><b>Does it work offline? Is anything uploaded?</b></summary>

Everything runs on your computer. Nothing is uploaded and no account is needed.
</details>

<details><summary><b>Why does the installer turn on CEP debug mode?</b></summary>

The panel is not signed as a ZXP yet, and Adobe only loads unsigned panels in debug mode (`PlayerDebugMode` for CSXS.11, per user). A previous panel is moved to `%LOCALAPPDATA%\OdyGrade\backup`.
</details>

<details><summary><b>What are the limits?</b></summary>

Windows only, and not yet tested on a clean machine. In Resolve the skin key is a generic hue key, so in warm scenes it can also catch warm walls or clothes until you refine node 4. Output is SDR, or Rec.2100 HLG/PQ for Premiere HDR sequences (wide-gamut colours are clipped to Rec.709); values above 1.0 are clipped in AE 32 bpc. LOG profiles follow the published curves; Sony S-Log3 is checked with real A7 IV and 5K open-gate footage, the others only against the curves. Matching is statistical, not a trained model. See [Status](docs/STATUS.md).
</details>

---

## Build & verify

Node 18+, CMake 3.20+, Visual Studio 2022 Build Tools and the After Effects SDK:

```powershell
npm test                                       # JS engine, profiles, panels, version
node tools/native.cjs build                    # portable C++ core + offline renderer
node tools/adobe.cjs --sdk <AfterEffectsSDK>   # OdyGrade.aex + adapter tests
npm run release                                # ../OdyGrade-<version>-win64.zip
npm run release:resolve                        # ../OdyGrade-Resolve-<version>-win64.zip
```

Host checks run only in an empty Untitled project or in scratch projects; they never close or replace an open project. [Status](docs/STATUS.md) · [Verification](docs/VERIFICATION.md) · [Development notes](docs/DEVELOPMENT.md)

<sub>OdyGrade is an independent project. No looks, presets, LUTs, code or artwork from other grading products are included; all look and stock names and parameters are original. Reference stills in the demos: <i>Tears of Steel</i> (2012) © Blender Foundation | mango.blender.org, CC BY 3.0; <i>Shutter Island</i> (2010) © Paramount Pictures, still via @colorpalette.cinema, shown only as a colour reference. DaVinci Resolve is a trademark of Blackmagic Design; OdyGrade is not affiliated with Blackmagic Design or Adobe. [Third-party notices](THIRD_PARTY_NOTICES.md).</sub>
