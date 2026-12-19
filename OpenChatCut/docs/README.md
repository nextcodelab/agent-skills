# OpenChatCut documentation

Documentation for **people** and **AI coding/editing agents**. This documentation describes currently visible interfaces separately from planned features. It is not a promise that every feature is production-ready.

## Browse

- [Capabilities and implementation status](CAPABILITIES.md) — what you can edit, what exists, and what still needs verification.
- [Manual editing guide](MANUAL_EDITING.md) — text, timeline, preview and touch interactions.
- [Localization policy](LOCALIZATION.md) — English-first UI and future translations.
- [AI agent guide](AGENT_EDITING.md) — Codex, Claude Code, MCP editing, progress and safe operations.

## Documentation rules

1. Document each new capability in both the human guide and AI agent guide, when applicable.
2. State **implemented**, **partial**, **planned**, or **unverified**; do not mark a feature complete based only on a commit.
3. Include the exact UI entry point or MCP tool name, expected arguments and behavior, constraints, and an example.
4. Confirm documentation against code and tests before claiming support.
5. Avoid promising CapCut parity where functionality has not been built.
