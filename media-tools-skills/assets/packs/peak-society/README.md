# Peak Society asset pack

Local resources imported from the user-supplied Peak Society Asset Pack ZIP. The catalog contains 292 media files with original names, source paths, categories and SHA-256 hashes.

| Resource | Count | Folder |
| --- | ---: | --- |
| Sound effects | 150 | `sound-effects/` |
| Background music | 9 | `background-music/` |
| Animated emoji | 50 | `animated-emojis/` |
| Video overlays | 44 | `glowing-arrows/`, `glowing-icons/` |
| Still overlays | 39 | `arrow-icons/`, `circles/`, `glowing-icons/` |

## Rights

The supplied font notice specifies personal use only. All 97 fonts were excluded. The Windows shortcut was excluded because it contains a link rather than media. The notice is recorded in the catalog. Other assets have unverified rights. Confirm permission for the intended client, commercial use and redistribution before publishing or sharing them. Music and recognizable character effects may require separate permission.

## Find and verify

From the toolkit root in PowerShell

```powershell
.\tools\media-lab\peak-assets.cmd find whoosh --kind sound-effect
.\tools\media-lab\peak-assets.cmd find --kind animated-sticker
.\tools\media-lab\peak-assets.cmd resolve ASSET_ID
.\tools\media-lab\peak-assets.cmd verify
```

The catalog paths are relative to this folder. Use the resolved local file with the editing tools. Inspect video overlays for alpha or a solid background before compositing. Select an appropriate key or blend mode only after checking the source. Listen to audio cues and adjust their gain in context.

To reproduce the import in a clean checkout, run `peak-assets.cmd import PATH_TO_ZIP`. The importer skips the personal-use font folder and shortcuts and refuses to overwrite an existing catalog.
