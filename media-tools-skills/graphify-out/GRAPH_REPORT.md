# Graph Report - media-tools-skills  (2026-12-18)

## Corpus Check
- 130 files · ~58,439 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 136 nodes · 101 edges · 62 communities (5 shown, 57 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Tools and related skills
- Tools and related skills
- Tools and related skills
- Tools and related skills
- Tools and related skills
- Tool entry points
- Tools and related skills
- Tool entry points
- Tool entry points
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Agent skills
- Tool entry points

## God Nodes (most connected - your core abstractions)
1. `agent-edit (tool) — Agent editing tools` - 22 edges
2. `local-reel-production-system (skill)` - 12 edges
3. `professional-local-editing (skill)` - 9 edges
4. `media-lab (tool) — Local Media Lab` - 6 edges
5. `narration (tool) — Offline narration with Kokoro, Piper, Pocket TTS, and Meta Tagalog` - 5 edges
6. `python-video (tool) — Portable MoviePy` - 4 edges
7. `animation-2d (tool) — Portable 2D animation tools` - 3 edges
8. `brief2mp4-local (tool)` - 3 edges
9. `captioning (tool) — Offline transcription tools` - 3 edges
10. `hyperframes (tool) — HyperFrames, local CLI` - 3 edges

## Surprising Connections (you probably didn't know these)
- `contextual-visual-design-local (skill)` --references--> `agent-edit (tool) — Agent editing tools`  [EXTRACTED]
  .agents/skills/contextual-visual-design-local/SKILL.md → tools/agent-edit/README.md
- `horizontal-blur-reveal-local (skill)` --references--> `agent-edit (tool) — Agent editing tools`  [EXTRACTED]
  .agents/skills/horizontal-blur-reveal-local/SKILL.md → tools/agent-edit/README.md
- `local-reel-production-system (skill)` --references--> `agent-edit (tool) — Agent editing tools`  [EXTRACTED]
  .agents/skills/local-reel-production-system/SKILL.md → tools/agent-edit/README.md
- `mention-overlays-local (skill)` --references--> `agent-edit (tool) — Agent editing tools`  [EXTRACTED]
  .agents/skills/mention-overlays-local/SKILL.md → tools/agent-edit/README.md
- `podcast-hooks-local (skill)` --references--> `agent-edit (tool) — Agent editing tools`  [EXTRACTED]
  .agents/skills/podcast-hooks-local/SKILL.md → tools/agent-edit/README.md

## Import Cycles
- None detected.

## Communities (62 total, 57 thin omitted)

### Community 0 - "Tools and related skills"
Cohesion: 0.11
Nodes (10): contextual-visual-design-local (skill), editing-videos (skill), ffmpeg-skill (skill), horizontal-blur-reveal-local (skill), mention-overlays-local (skill), podcast-gold-header-local (skill), podcast-hooks-local (skill), shorts-production-local (skill) (+2 more)

### Community 1 - "Tools and related skills"
Cohesion: 0.16
Nodes (8): blender-characters-local (skill), motion-graphics-local (skill), narration-local (skill), animation-2d (tool) — Portable 2D animation tools, brief2mp4-local (tool), motion-graphics (tool) — Animated titles and lower thirds, narration (tool) — Offline narration with Kokoro, Piper, Pocket TTS, and Meta Tagalog, python (tool) — Shared toolkit Python

### Community 2 - "Tools and related skills"
Cohesion: 0.31
Nodes (4): deagzzzshorts-editing-local (skill), professional-local-editing (skill), media-lab (tool) — Local Media Lab, opusclip-local (tool) — Agent-run local clipper and caption tools

### Community 3 - "Tools and related skills"
Cohesion: 0.25
Nodes (6): brief2mp4-local (skill), hyperframes-overlays-local (skill), whisper-original-ratio-clipping (skill), browser (tool) — Portable HyperFrames browser, captioning (tool) — Offline transcription tools, hyperframes (tool) — HyperFrames, local CLI

### Community 4 - "Tools and related skills"
Cohesion: 0.25
Nodes (3): local-reel-production-system (skill), gl-transitions (tool) — Local GL Transitions, youtube-downloader (tool) — YouTube video downloader (local)

## Knowledge Gaps
- **62 isolated node(s):** `browser (tool) — Portable HyperFrames browser`, `upstream-blender-skills (tool) — Upstream Blender skills pack`, `youtube-downloader (tool) — YouTube video downloader (local)`, `animation-2d-local (skill)`, `blender-addon-development (skill)` (+57 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 89 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **57 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `local-reel-production-system (skill)` connect `Tools and related skills` to `Tools and related skills`, `Tools and related skills`, `Tools and related skills`, `Tool entry points`?**
  _High betweenness centrality (0.139) - this node is a cross-community bridge._
- **What connects `browser (tool) — Portable HyperFrames browser`, `upstream-blender-skills (tool) — Upstream Blender skills pack`, `youtube-downloader (tool) — YouTube video downloader (local)` to the rest of the system?**
  _62 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Tools and related skills` be split into smaller, more focused modules?**
  _Cohesion score 0.10952380952380952 - nodes in this community are weakly interconnected._
- **Why does `agent-edit (tool) — Agent editing tools` connect `Tools and related skills` to `Tools and related skills`, `Tools and related skills`?**
  _High betweenness centrality (0.117) - this node is a cross-community bridge._
- **Why does `brief2mp4-local (skill)` connect `Tools and related skills` to `Tools and related skills`?**
  _High betweenness centrality (0.092) - this node is a cross-community bridge._
## Paths in this catalog

Paths are relative to the toolkit root.
This inventory uses directory entries, skill metadata, and explicit references. LLM token cost is 0.

### Tools

- **agent-edit** `tools/agent-edit/README.md`
- **animation-2d** `tools/animation-2d/README.md`
- **brief2mp4-local** `tools/brief2mp4-local/README.md`
- **browser** `tools/browser/README.md`
- **captioning** `tools/captioning/README.md`
- **ffmpeg** `tools/ffmpeg`
- **gl-transitions** `tools/gl-transitions/README.md`
- **graphify** `tools/graphify/README.md`
- **hyperframes** `tools/hyperframes/README.md`
- **inventory** `tools/inventory`
- **lyrics-video** `tools/lyrics-video/README.md`
- **media-lab** `tools/media-lab/README.md`
- **mediainfo** `tools/mediainfo`
- **motion-graphics** `tools/motion-graphics/README.md`
- **narration** `tools/narration/README.md`
- **opusclip-local** `tools/opusclip-local/README.md`
- **python** `tools/python/README.md`
- **python-video** `tools/python-video/README.md`
- **upstream-blender-skills** `tools/upstream-blender-skills/README.md`
- **upstream-editing** `tools/upstream-editing`
- **video2x** `tools/video2x`
- **vocal-separation** `tools/vocal-separation/README.md`
- **youtube-channel** `tools/youtube-channel`
- **youtube-downloader** `tools/youtube-downloader/README.md`

### Skills

- **animation-2d-local** `.agents/skills/animation-2d-local/SKILL.md`
- **blender-addon-development** `.agents/skills/blender-addon-development/SKILL.md`
- **blender-animation** `.agents/skills/blender-animation/SKILL.md`
- **blender-asset-qa** `.agents/skills/blender-asset-qa/SKILL.md`
- **blender-character-rigging** `.agents/skills/blender-character-rigging/SKILL.md`
- **blender-characters-local** `.agents/skills/blender-characters-local/SKILL.md`
- **blender-clothing** `.agents/skills/blender-clothing/SKILL.md`
- **blender-core** `.agents/skills/blender-core/SKILL.md`
- **blender-environment-kits** `.agents/skills/blender-environment-kits/SKILL.md`
- **blender-export-pipelines** `.agents/skills/blender-export-pipelines/SKILL.md`
- **blender-facial-shapekeys** `.agents/skills/blender-facial-shapekeys/SKILL.md`
- **blender-game-optimization** `.agents/skills/blender-game-optimization/SKILL.md`
- **blender-geometry-nodes** `.agents/skills/blender-geometry-nodes/SKILL.md`
- **blender-hair-grooming** `.agents/skills/blender-hair-grooming/SKILL.md`
- **blender-hardsurface-modeling** `.agents/skills/blender-hardsurface-modeling/SKILL.md`
- **blender-lighting-lookdev** `.agents/skills/blender-lighting-lookdev/SKILL.md`
- **blender-pbr-materials** `.agents/skills/blender-pbr-materials/SKILL.md`
- **blender-pipeline-automation** `.agents/skills/blender-pipeline-automation/SKILL.md`
- **blender-rendering** `.agents/skills/blender-rendering/SKILL.md`
- **blender-retopology-uv** `.agents/skills/blender-retopology-uv/SKILL.md`
- **blender-scene-setup** `.agents/skills/blender-scene-setup/SKILL.md`
- **blender-sculpting** `.agents/skills/blender-sculpting/SKILL.md`
- **blender-simulation** `.agents/skills/blender-simulation/SKILL.md`
- **blender-stylized-npr** `.agents/skills/blender-stylized-npr/SKILL.md`
- **blender-texture-baking** `.agents/skills/blender-texture-baking/SKILL.md`
- **blender-texturing** `.agents/skills/blender-texturing/SKILL.md`
- **blender-time-of-day** `.agents/skills/blender-time-of-day/SKILL.md`
- **blender-video-editing** `.agents/skills/blender-video-editing/SKILL.md`
- **blender-weather-fx** `.agents/skills/blender-weather-fx/SKILL.md`
- **blender-workflow-recipes** `.agents/skills/blender-workflow-recipes/SKILL.md`
- **brief2mp4-local** `.agents/skills/brief2mp4-local/SKILL.md`
- **cinematic-footage-local** `.agents/skills/cinematic-footage-local/SKILL.md`
- **contextual-visual-design-local** `.agents/skills/contextual-visual-design-local/SKILL.md`
- **deagzzzshorts-editing-local** `.agents/skills/deagzzzshorts-editing-local/SKILL.md`
- **editing-videos** `.agents/skills/editing-videos/SKILL.md`
- **ffmpeg-skill** `.agents/skills/ffmpeg-skill/SKILL.md`
- **horizontal-blur-reveal-local** `.agents/skills/horizontal-blur-reveal-local/SKILL.md`
- **hyperframes-local** `.agents/skills/hyperframes-local/SKILL.md`
- **hyperframes-overlays-local** `.agents/skills/hyperframes-overlays-local/SKILL.md`
- **local-reel-production-system** `.agents/skills/local-reel-production-system/SKILL.md`
- **lyrics-video-local** `.agents/skills/lyrics-video-local/SKILL.md`
- **mention-overlays-local** `.agents/skills/mention-overlays-local/SKILL.md`
- **motion-graphics-local** `.agents/skills/motion-graphics-local/SKILL.md`
- **narration-local** `.agents/skills/narration-local/SKILL.md`
- **opusclip-local** `.agents/skills/opusclip-local/SKILL.md`
- **podcast-gold-header-local** `.agents/skills/podcast-gold-header-local/SKILL.md`
- **podcast-hooks-local** `.agents/skills/podcast-hooks-local/SKILL.md`
- **professional-local-editing** `.agents/skills/professional-local-editing/SKILL.md`
- **shorts-production-local** `.agents/skills/shorts-production-local/SKILL.md`
- **smart-vertical-reframing** `.agents/skills/smart-vertical-reframing/SKILL.md`
- **video-editing-skill** `.agents/skills/video-editing-skill/SKILL.md`
- **video-shorts** `.agents/skills/video-shorts/SKILL.md`
- **viral-captions-and-ctas** `.agents/skills/viral-captions-and-ctas/SKILL.md`
- **viral-hooks** `.agents/skills/viral-hooks/SKILL.md`
- **viral-instagram-reels** `.agents/skills/viral-instagram-reels/SKILL.md`
- **viral-short-form** `.agents/skills/viral-short-form/SKILL.md`
- **viral-short-form-ideas** `.agents/skills/viral-short-form-ideas/SKILL.md`
- **viral-tiktok-content** `.agents/skills/viral-tiktok-content/SKILL.md`
- **viral-youtube-shorts** `.agents/skills/viral-youtube-shorts/SKILL.md`
- **whisper-original-ratio-clipping** `.agents/skills/whisper-original-ratio-clipping/SKILL.md`
- **yt-audit** `.agents/skills/yt-audit/SKILL.md`
- **yt-chapters** `.agents/skills/yt-chapters/SKILL.md`
- **yt-edit** `.agents/skills/yt-edit/SKILL.md`
- **yt-package** `.agents/skills/yt-package/SKILL.md`
- **yt-plan** `.agents/skills/yt-plan/SKILL.md`
- **yt-retention** `.agents/skills/yt-retention/SKILL.md`
- **yt-script** `.agents/skills/yt-script/SKILL.md`
- **yt-seo** `.agents/skills/yt-seo/SKILL.md`
- **yt-shorts** `.agents/skills/yt-shorts/SKILL.md`
