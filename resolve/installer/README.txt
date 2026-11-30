OdyGrade for DaVinci Resolve (Windows)

What it is
  A panel inside DaVinci Resolve that builds a colour grade from a reference image and applies it to
  the clip under your playhead, plus an optional film-look node.

What you need
  - DaVinci Resolve Studio 21.1 or newer, on Windows.
  - Preferences > System > General > "External scripting using" = Local
    (menu: DaVinci Resolve > Preferences). Restart Resolve after changing it.
  - Your project's colour science set to DaVinci YRGB (Project Settings > Color Management).

Install
  1. Unzip the whole package and close DaVinci Resolve.
  2. Double-click Install.cmd. It copies OdyGrade into Resolve's ProgramData folders and prints
     every path it wrote. Anything it replaces is first saved in %LOCALAPPDATA%\OdyGrade.
  3. Open DaVinci Resolve again.
  If Windows says access was denied, right-click Install.cmd and choose "Run as administrator".

Open the panel
  Workspace > Workflow Integrations > OdyGrade

First use
  1. Go to the Color page and put the playhead on a clip.
  2. Match page: pick a reference image and the camera profile of your footage.
  3. Click Create Grade. If the clip already has a grade, OdyGrade asks before replacing it.
     Your current grade is saved first, so you can undo this with Restore original.
  OdyGrade then gives the clip seven labelled nodes, in this order:
    OdyGrade NR, OdyGrade Match, OdyGrade Balance, OdyGrade Skin, OdyGrade Glow, OdyGrade Film,
    OdyGrade Out.
  NR and Glow start off, Film starts on. The panel then opens the Grade page.

The two pages
  Match page: reference image, camera profile, strength, and the skin options. Create Grade and
    Restore original live here.
  Grade page: Exposure, Contrast, Temperature, Tint and Saturation (these drive the Balance node),
    Highlights, Shadows, Skin tone, the film look, and the NR / Glow / Film switches. Before / After
    turns the whole OdyGrade tree off and on for the current clip, Save still stores a still in the
    current gallery album, and Reset sets the Grade page back to its defaults.
  The skin key is a generic hue key, so it can also tint warm surroundings; node 4 (OdyGrade Skin)
  is a normal node you can refine on the Color page.

Restore original
  Restore original puts back the grade the clip had before Create Grade. It is available only until
  you close the panel (the saved grade is a file in %TEMP%\odygrade). Closing the panel ends it.

The film node
  On the Color page select the "OdyGrade Film" node (node 6), then open Effects > Settings (the
  OdyFilm sliders: grain, halation, bloom and so on).

Uninstall
  Close DaVinci Resolve and double-click Uninstall.cmd. It asks before removing OdyGrade, and asks
  separately before deleting the generated .cube LUT files (clips graded with OdyGrade use them and
  would lose their grade, so the default is to keep them).
