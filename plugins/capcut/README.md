# CapCut Codex plugin

- Published plugin ID: `CapCut@CapCut`
- Version described by the published setup runbook: `0.3.9`
- Supported desktop hosts: Windows and macOS
- Official setup runbook: [CapCut plugin SKILL.md](https://sf16-sg.tiktokcdn.com/obj/eden-sg/962370eh7nupenuhbo/capcut_codex_plugin/SKILL.md)
- Official plugin bundle: [plugins_v39.zip](https://sf16-sg.tiktokcdn.com/obj/eden-sg/962370eh7nupenuhbo/capcut_codex_plugin/plugins_v39.zip)

## Offline use

The CapCut connection itself is **not available offline**. The published plugin config uses CapCut's hosted MCP API and OAuth endpoints. Its plugin metadata also marks the package `UNLICENSED`, so this public repository does not mirror the plugin bundle or its skills. Install and authorize it on the same local computer as Codex Desktop when internet access is available.

For work that can run offline, use the local media tools already included in this repository:

- [HyperFrames](../../media-tools-skills/tools/hyperframes/) for local motion graphics and HTML video.
- [FFmpeg](../../media-tools-skills/tools/ffmpeg/) for local media processing and exports.
- [2D animation setup](../../media-tools-skills/tools/animation-2d/) for Blender, Krita, and Rhubarb workflows.
- [Local narration](../../media-tools-skills/tools/narration/) for offline voice generation.

These repository tools do not require CapCut OAuth. Some may require their bundled runtimes and assets to be present on the computer. They do not provide CapCut account features such as CapCut templates, cloud drafts, or CapCut-hosted generation.

No API keys, OAuth tokens, or credentials are stored here.
