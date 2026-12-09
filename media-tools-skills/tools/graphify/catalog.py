"""Build or query the Graphify inventory of toolkit tools and agent skills."""

import os
from pathlib import Path
import re
import sys

TOOLKIT = Path(__file__).resolve().parents[2]
TOOL_DIR = TOOLKIT / "tools"
SKILL_DIR = TOOLKIT / ".agents" / "skills"
OUT = TOOLKIT / "graphify-out"
PACKAGES = TOOL_DIR / "python" / "packages" / "graphify"
sys.path.insert(0, str(PACKAGES))


def build_catalog():
    import yaml
    from graphify.analyze import god_nodes, suggest_questions, surprising_connections
    from graphify.build import build_from_json
    from graphify.cluster import cluster, score_all
    from graphify.diagnostics import diagnose_extraction
    from graphify.export import to_html, to_json
    from graphify.report import generate

    nodes = []
    edges = []
    inputs = {"code": [], "document": []}
    node_groups = {}
    inventory = {"Tools": [], "Skills": []}
    documented_paths = {}
    sources = []

    def node(path, label, group, file_type, summary="", line=None):
        rel = path.relative_to(TOOLKIT).as_posix()
        key = re.sub(r"\W+", "_", rel.casefold()).strip("_")
        nodes.append({"id": key, "label": label, "file_type": file_type,
                      "source_file": str(path), "source_location": f"L{line}" if line else None,
                      "summary": summary})
        node_groups[key] = group
        if path.is_file():
            inputs[file_type].append(str(path))
        return key

    def edge(source, target, relation, path, line=None):
        edges.append({"source": source, "target": target, "relation": relation,
                      "source_file": str(path), "source_location": f"L{line}" if line else None,
                      "confidence": "EXTRACTED", "confidence_score": 1.0, "weight": 1.0})

    for folder in sorted(TOOL_DIR.iterdir()):
        if not folder.is_dir() or folder.name == "temp" or folder.name.startswith("."):
            continue
        readme = folder / "README.md"
        document = readme if readme.is_file() else folder
        text = readme.read_text(encoding="utf-8-sig") if readme.is_file() else ""
        heading = next((line.lstrip("# ").strip() for line in text.splitlines() if line.startswith("# ")), "")
        label = f"{folder.name} (tool)"
        if heading and heading.casefold() != folder.name.casefold():
            label += f" — {heading}"
        tool = node(document, label, "Tools", "document", heading)
        inventory["Tools"].append((folder.name, document))
        documented_paths[f"tools/{folder.name}"] = tool
        if text:
            sources.append((tool, readme, text))

        for script in sorted(folder.iterdir()):
            if script.is_file() and script.suffix.lower() in {".cmd", ".ps1", ".py"}:
                entry = node(script, f"{folder.name}/{script.name}", "Tools", "code")
                edge(tool, entry, "contains", script)
                documented_paths[script.relative_to(TOOLKIT).as_posix()] = entry

    for skill in sorted(SKILL_DIR.glob("*/SKILL.md")):
        text = skill.read_text(encoding="utf-8-sig")
        if text.startswith("---\n"):
            frontmatter = text[4:].split("\n---", 1)[0]
            try:
                data = yaml.safe_load(frontmatter) or {}
            except yaml.YAMLError:
                # Some imported manifests use unquoted colons in descriptions.
                data = dict(re.findall(r"^(name|description):[ \t]*(.+)$", frontmatter, re.M))
        else:
            data = {}
        name = data.get("name", skill.parent.name)
        key = node(skill, f"{name} (skill)", "Skills", "document", data.get("description", ""), 1)
        inventory["Skills"].append((name, skill))
        documented_paths[f".agents/skills/{skill.parent.name}"] = key
        sources.append((key, skill, text))

    lookup = sorted(documented_paths, key=len, reverse=True)
    references = re.compile(r"(?<![\w./-])(" + "|".join(map(re.escape, lookup)) + r")(?![\w.-])")
    for source, path, text in sources:
        seen = {item["target"] for item in edges if item["source"] == source}
        for line_no, line in enumerate(text.splitlines(), 1):
            for match in references.finditer(line.replace("\\", "/")):
                target = documented_paths[match[1]]
                if target != source and target not in seen:
                    edge(source, target, "references", path, line_no)
                    seen.add(target)

    extraction = {"nodes": nodes, "edges": edges, "hyperedges": [], "input_tokens": 0, "output_tokens": 0}
    graph = build_from_json(extraction, root=str(TOOLKIT))
    if graph.number_of_nodes() != len(nodes):
        raise ValueError("Catalog node IDs are not unique")
    integrity = diagnose_extraction(extraction, root=str(TOOLKIT))
    for key in ("dangling_endpoint_edges", "missing_endpoint_edges", "self_loop_edges"):
        if integrity.get(key):
            raise ValueError(f"Invalid catalog edges: {key}={integrity[key]}")
    communities = cluster(graph)
    labels = {}
    for cid, members in communities.items():
        tools = sum(node_groups[key] == "Tools" for key in members)
        if tools == len(members):
            labels[cid] = "Tool entry points"
        elif tools:
            labels[cid] = "Tools and related skills"
        else:
            labels[cid] = "Agent skills"

    OUT.mkdir(exist_ok=True)
    graph_file = OUT / "graph.json"
    if not to_json(graph, communities, str(graph_file), force=True, community_labels=labels):
        raise RuntimeError("Graphify did not write graph.json")
    assets = TOOL_DIR / "graphify" / "vendor" / "vis-network.min.js"
    if not assets.is_file():
        raise FileNotFoundError(f"Missing the bundled Graphify chart library: {assets}")
    html_file = OUT / "graph.html"
    if not to_html(graph, communities, str(html_file), community_labels=labels):
        raise RuntimeError("Graphify did not write graph.html")
    html = html_file.read_text(encoding="utf-8")
    html = html.replace(
        "https://unpkg.com/vis-network@9.1.6/standalone/umd/vis-network.min.js",
        "../tools/graphify/vendor/vis-network.min.js",
    )
    html_file.write_text(html, encoding="utf-8")
    detection = {"files": inputs, "total_files": sum(len(paths) for paths in inputs.values()),
                 "total_words": sum(len(text.split()) for _, _, text in sources)}
    report = generate(
        graph, communities, score_all(graph, communities), labels, god_nodes(graph),
        surprising_connections(graph, communities), detection, {"input": 0, "output": 0},
        str(TOOLKIT), suggested_questions=suggest_questions(graph, communities, labels),
    )
    notes = ["", "## Paths in this catalog", "", "Paths are relative to the toolkit root.",
             "This inventory uses directory entries, skill metadata, and explicit references. LLM token cost is 0."]
    for group, entries in inventory.items():
        notes.extend(["", f"### {group}", ""])
        notes.extend(f"- **{label}** `{path.relative_to(TOOLKIT).as_posix()}`" for label, path in entries)
    (OUT / "GRAPH_REPORT.md").write_text(report + "\n".join(notes) + "\n", encoding="utf-8")
    print(f"{len(inventory['Tools'])} tools, {len(inventory['Skills'])} skills, {len(edges)} relationships")
    print(graph_file)


def main():
    if not (PACKAGES / "graphify").is_dir():
        raise SystemExit("Install Graphify with tools/python/setup-packages.ps1 -Component Graphify.")
    if len(sys.argv) == 2 and sys.argv[1] == "build":
        build_catalog()
        return
    from graphify.__main__ import main as graphify_main

    os.chdir(TOOLKIT)
    sys.argv[0] = "graphify"
    graphify_main()


if __name__ == "__main__":
    main()

