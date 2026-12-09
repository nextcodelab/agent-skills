"""Render a multi-speaker narration plan to individual WAVs and a timing manifest."""

import argparse
import json
import math
from pathlib import Path
import re
import sys
from tempfile import TemporaryDirectory
import wave

sys.path.insert(0, str(Path(__file__).resolve().parent))
from narrate import synthesize


def render_plan(plan, output_dir):
    plan = Path(plan).resolve(strict=True)
    output_dir = Path(output_dir).resolve()
    if output_dir.exists():
        raise FileExistsError(f"Choose a new output folder: {output_dir}")
    data = json.loads(plan.read_text(encoding="utf-8-sig"))
    lines = data.get("lines") if isinstance(data, dict) else None
    if not isinstance(lines, list) or not lines:
        raise ValueError("The plan must include a non-empty lines list.")

    entries = []
    used = set()
    for number, line in enumerate(lines, 1):
        if not isinstance(line, dict):
            raise ValueError(f"Line {number} must be an object.")
        label = line.get("id", f"line-{number:03}")
        if not isinstance(label, str) or not re.fullmatch("[A-Za-z0-9_-]{1,64}", label):
            raise ValueError(f"Invalid ID on line {number}. Use letters, numbers, underscores or hyphens.")
        if label.lower() in used:
            raise ValueError(f"Duplicate line ID: {label}")
        used.add(label.lower())
        text = line.get("text")
        if not isinstance(text, str) or not text.strip():
            raise ValueError(f"Missing text for {label}.")
        gap = float(line.get("gap_after", 0))
        if not math.isfinite(gap) or gap < 0:
            raise ValueError(f"Invalid gap for {label}.")
        reference = line.get("reference")
        entries.append((label, text, gap, {
            "model": line.get("model", "kokoro-1.0"),
            "voice": line.get("voice"),
            "speed": float(line.get("rate", line.get("speed", 1))),
            "pitch": float(line.get("pitch", 0)),
            "reference": plan.parent / reference if reference else None,
        }))

    timeline = []
    cursor = 0.0
    with TemporaryDirectory(prefix=".voice-plan-", dir=output_dir.parent) as staging:
        assets = Path(staging) / "takes"
        assets.mkdir()
        for label, text, gap, settings in entries:
            wav = assets / f"{label}.wav"
            synthesize(text, wav, **settings)
            with wave.open(str(wav), "rb") as take:
                duration = take.getnframes() / take.getframerate()
            timeline.append({
                "id": label, "text": text, "file": wav.name, "model": settings["model"],
                "voice": settings["voice"], "start_seconds": round(cursor, 6),
                "rate": settings["speed"], "pitch_semitones": settings["pitch"],
                "duration_seconds": round(duration, 6), "gap_after_seconds": gap,
            })
            cursor += duration + gap
        (assets / "timings.json").write_text(
            json.dumps({"duration_seconds": round(cursor, 6), "lines": timeline},
                       ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        assets.rename(output_dir)
    return output_dir / "timings.json"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan", type=Path)
    parser.add_argument("output_dir", type=Path)
    args = parser.parse_args()
    try:
        print(render_plan(args.plan, args.output_dir))
    except (OSError, RuntimeError, TypeError, ValueError) as error:
        parser.exit(1, f"Narration plan failed: {error}\n")


if __name__ == "__main__":
    main()

