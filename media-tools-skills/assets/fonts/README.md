
# Caption fonts

The catalog contains 27 font files from 14 Google Fonts families. Each family includes its SIL Open Font License. Sources and SHA-256 hashes are recorded in `catalog.json`.

[Caption preview](caption-preview.png) shows the available faces and colors. Anton and Barlow Condensed are close choices for the condensed interview captions. Bangers and Barlow Condensed ExtraBold Italic suit comic emphasis. These are visual matches, and the reference font identities are unconfirmed.

Select a `shorts-*.json` preset from `assets/captions/styles/` to use a bundled face with the caption renderer. The renderer loads the font locally. Variable-font weight selection depends on the local font renderer.

Run `python fetch_google_fonts.py` followed by `python fetch_static_faces.py` to refresh the files from Google Fonts. Static faces are included for reliable Windows rendering. Review the licenses and hashes before redistribution.
