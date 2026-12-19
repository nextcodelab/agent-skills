# Plugins and service connections

This folder is the central index for external plugins and connected services used with the media tools. It records setup sources, existing repository locations, and authorization boundaries.

A repository copy can organize documentation and reusable code. It cannot transfer a signed-in OAuth session or credentials from Codex Desktop, Windows Credential Manager, or another local account. Keep secrets out of Git. Reauthorize each service on the computer and app that will use it.

## Integrations

| Integration | Repository material | Connection / setup |
| --- | --- | --- |
| [CapCut](capcut/README.md) | No installer bundle is committed. | Install and authorize through Codex Desktop on the same Windows or macOS computer. |
| [ElevenLabs](elevenlabs/README.md) | OpenChatCut voice samples and icon; no standalone ElevenLabs connector configuration was found in this repository. | Any existing signed-in connection remains in its original app/account; reconnect there if needed. |
| [YouTube](youtube/README.md) | Channel access scripts and YouTube content skills remain in `media-tools-skills/`. | OAuth material is handled locally; the reusable channel token is encrypted for the Windows user and excluded from Git. |
| [OpenChatCut MCP](openchatcut/README.md) | Local MCP endpoint configuration is in `OpenChatCut/.mcp.json`. | The server must be running locally; this URL is not a hosted connection. |

## Related local tools

The media toolkit also contains YouTube download and channel tools, YouTube planning skills, local narration workflows, and OpenChatCut's own extension/plugin system. Those are project components, not portable logged-in service sessions. Their current paths are linked from the integration pages above.
