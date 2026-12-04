"""Conform SubRip subtitles to an ordered edit list of kept source ranges."""
import argparse
import csv
import re
from dataclasses import dataclass
from pathlib import Path

STAMP = re.compile(r"(\d{2,}):([0-5]\d):([0-5]\d),(\d{3})")


def millis(stamp):
    match = STAMP.fullmatch(stamp.strip())
    if not match:
        raise ValueError(f"invalid SRT timestamp: {stamp}")
    h, m, s, ms = map(int, match.groups())
    return ((h*60 + m)*60 + s)*1000 + ms


def stamp(ms):
    sec, ms = divmod(ms, 1000)
    minute, sec = divmod(sec, 60)
    hour, minute = divmod(minute, 60)
    return f"{hour:02}:{minute:02}:{sec:02},{ms:03}"


@dataclass(frozen=True)
class Cue:
    start: int
    end: int
    text: str


def parse_srt(text):
    cues = []
    for block in re.split(r"\n[ \t]*\n", text.replace("\r\n", "\n").strip()):
        if not block.strip():
            continue
        lines = block.splitlines()
        if len(lines) < 3 or not lines[0].strip().isdigit() or lines[1].count("-->") != 1:
            raise ValueError("expected an SRT index, timestamp pair and caption text")
        start, end = (millis(t) for t in lines[1].split("-->"))
        if end <= start:
            raise ValueError("cue end must follow cue start")
        cues.append(Cue(start, end, "\n".join(lines[2:])))
    return cues


def conform(cues, segments):
    if not segments:
        raise ValueError("the edit list must keep at least one source range")
    result, cursor = [], 0
    for start, end in segments:
        if start < 0 or end <= start:
            raise ValueError("each keep range must have 0 <= in_ms < out_ms")
        overlaps = []
        for cue in cues:
            a, b = max(start, cue.start), min(end, cue.end)
            if a < b:
                overlaps.append(Cue(cursor + a-start, cursor + b-start, cue.text))
        result.extend(sorted(overlaps, key=lambda c:(c.start,c.end)))
        cursor += end - start
    return result


def read_edits(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        rows = csv.DictReader(stream)
        if not {"in_ms", "out_ms"}.issubset(rows.fieldnames or []):
            raise ValueError("edit CSV requires in_ms,out_ms")
        return [(int(row["in_ms"]), int(row["out_ms"])) for row in rows]


def serialize(cues):
    return "\n\n".join(f"{i}\n{stamp(c.start)} --> {stamp(c.end)}\n{c.text}"
                        for i, c in enumerate(cues, 1)) + ("\n" if cues else "")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("captions", type=Path)
    parser.add_argument("edits", type=Path, help="CSV with source in_ms,out_ms in playback order")
    args = parser.parse_args()
    try:
        cues = parse_srt(args.captions.read_text(encoding="utf-8-sig"))
        print(serialize(conform(cues, read_edits(args.edits))), end="")
    except (OSError, ValueError, TypeError) as err:
        parser.exit(2, f"cutline: {err}\n")
