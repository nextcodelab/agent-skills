# Graphify catalog

The [report](../../graphify-out/GRAPH_REPORT.md) lists tools and skills with paths relative to the toolkit root. The [graph](../../graphify-out/graph.json) connects scripts to their tool folders and records explicit references from the documentation.

```powershell
& '.\tools\graphify\graphify.cmd' query 'narration and captions' --budget 1000
& '.\tools\graphify\graphify.cmd' build
```

Rebuild after adding, renaming, or removing a tool or skill. The catalog scans immediate tool folders, their direct Python and Windows entry points, and the discoverable `.agents/skills/*/SKILL.md` manifests. Agents should check that the returned path and required runtime exist before starting a render. Use the shared Python package installer if the Graphify package is missing.

