# OpenChatCut MCP and extensions

OpenChatCut's local MCP endpoint is configured in [OpenChatCut/.mcp.json](../../OpenChatCut/.mcp.json). It connects to `http://localhost:5199/api/external-mcp/mcp`, so OpenChatCut must be running on the same computer. This is a local service endpoint, not an OAuth connection.

OpenChatCut also has its own extension/plugin system. Its implementation and UI live under [OpenChatCut/src/plugins](../../OpenChatCut/src/plugins/) and [OpenChatCut/server/plugins](../../OpenChatCut/server/plugins/). Keep those application plugins with the OpenChatCut project.
