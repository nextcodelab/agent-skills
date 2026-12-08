#!/usr/bin/env python3
"""Validate an original wildlife episode plan and export its editorial shot list."""

import argparse
import csv
import json
from pathlib import Path
from urllib.parse import urlsplit


def require_text(record, key, label):
    value = record.get(key)
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{label} needs nonempty {key}")
    return value


def validate_episode(episode):
    if not isinstance(episode, dict):
        raise ValueError("episode must be a JSON object")
    require_text(episode, "title", "episode")
    require_text(episode, "alternate_hook", "episode")
    sources = episode.get("sources")
    if not isinstance(sources, dict) or not sources:
        raise ValueError("sources must map source IDs to URLs")
    for source_id in sources:
        url = urlsplit(require_text(sources, source_id, "sources"))
        if not source_id.strip() or url.scheme not in {"https", "http"} or not url.hostname:
            raise ValueError(f"invalid source ID or URL for {source_id!r}")

    shots = episode.get("shots")
    if not isinstance(shots, list) or not shots:
        raise ValueError("shots must be a nonempty array")

    prior_end = 0
    for index, shot in enumerate(shots, 1):
        label = f"shot {index}"
        if not isinstance(shot, dict):
            raise ValueError(f"{label} must be a JSON object")
        start, end = shot.get("start_ms"), shot.get("end_ms")
        if type(start) is not int or type(end) is not int:
            raise ValueError(f"{label} must use integer millisecond times")
        if start != prior_end or end <= start:
            raise ValueError(f"{label} must start at {prior_end} ms and have positive duration")
        require_text(shot, "visual", label)
        require_text(shot, "narration", label)
        identifiers = shot.get("source_ids")
        if not isinstance(identifiers, list) or any(
            not isinstance(identifier, str) or identifier not in sources
            for identifier in identifiers
        ):
            raise ValueError(f"{label} must list source IDs defined in sources")
        prior_end = end
    return shots


def write_shot_list(destination, shots):
    with destination.open("x", encoding="utf-8-sig", newline="") as output:
        writer = csv.writer(output)
        writer.writerow(["shot", "start_ms", "end_ms", "visual", "narration", "source_ids"])
        for index, shot in enumerate(shots, 1):
            writer.writerow([
                index, shot["start_ms"], shot["end_ms"], shot["visual"],
                shot["narration"], ", ".join(shot["source_ids"]),
            ])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("episode", type=Path, help="Episode plan in JSON format")
    parser.add_argument("--csv", type=Path, help="Write an editor shot list to a new CSV")
    args = parser.parse_args()
    try:
        episode = json.loads(args.episode.read_text(encoding="utf-8-sig"))
        shots = validate_episode(episode)
        if args.csv:
            write_shot_list(args.csv, shots)
    except (OSError, ValueError) as error:
        parser.exit(1, f"Episode plan error: {error}\n")
    print(f"{episode['title']}: {len(shots)} shots, {shots[-1]['end_ms'] / 1000:g} seconds")


if __name__ == "__main__":
    main()
