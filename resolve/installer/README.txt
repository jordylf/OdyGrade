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
  2. In the OdyGrade panel pick a reference image and the camera profile of your footage.
  3. Click Create Grade. Resolve asks to replace the clip's nodes: confirm it.
  OdyGrade then gives the clip two nodes: "OdyGrade Match" (the colour look) and "OdyGrade Film".

The film node
  On the Color page select the "OdyGrade Film" node, then open Effects > Settings (the OdyFilm
  sliders: grain, halation, bloom and so on).

Uninstall
  Close DaVinci Resolve and double-click Uninstall.cmd. It asks before removing OdyGrade, and asks
  separately before deleting the generated .cube LUT files (clips graded with OdyGrade use them and
  would lose their grade, so the default is to keep them).
