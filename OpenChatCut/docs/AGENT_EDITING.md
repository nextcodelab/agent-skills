# AI agent editing guide — Codex and Claude Code

OpenChatCut exposes an external-agent bridge for editing a live project through MCP. Agents should use **registered tool schemas** from the connected editor as the authoritative list of available actions. This document is a guide, not a substitute for tool discovery.

## Recommended agent workflow

1. Connect to the running OpenChatCut editor and confirm the intended project and timeline.
2. Discover available tools and read the current timeline before editing.
3. Identify clips by stable IDs, track and frame ranges; never assume a clip's index is stable after a split.
4. Apply the smallest required edit through a registered tool. Do not invent tool names or arguments.
5. Inspect the returned result and timeline; use `live_preview` or the available preview capture tool when needed.
6. Confirm that the edit was saved and that the preview and exported output match before declaring completion.
7. If a tool fails, report the error; do not claim success because a status animation appeared.

## Agent status footer

The bridge has an `agent_progress` tool accepting `{ "message": "Adding text", "phase": "working" }`, where `phase` is `working`, `done`, or `error`. A completion message uses `"phase": "done"`. The bridge also automatically shows activity for many mutating commands.

The footer's animated bar is **indeterminate**: it does not indicate a numerical percentage. A completed command can trigger timeline change visualization, but continuous intermediate video frames are not guaranteed.

## Current bridge operations

The code includes `live_preview` (actions `status`, `play`, `pause`, `demo`), a preview capture tool, `attach_local_captions`, and title/layer editing helpers. Additional tools come from `TOOL_SCHEMAS`; discover them from the active editor rather than guessing their signatures.

## Safety and limitations

- Do not modify another open project; verify project and timeline identity.
- Avoid overlapping agent writes until project isolation and command cancellation are verified.
- Distinguish read-only calls from mutating calls.
- Re-read state after a split or multi-step edit.
- Do not imply that progress messages are proof of a saved or rendered result.
- Human editing and AI editing must operate on the same editable timeline objects.
