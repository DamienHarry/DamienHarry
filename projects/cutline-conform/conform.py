"""Conform SubRip subtitles to an ordered edit list of kept source ranges."""
import argparse
import csv
import io
import json
import re
import sys
from dataclasses import dataclass
from pathlib import Path

MAX_BYTES = 8 * 1024 * 1024
MAX_CUES = 20_000
MAX_RANGES = 10_000
MAX_RESULTS = 100_000
MAX_TEXT = 32 * 1024 * 1024
MAX_MS = (1 << 53) - 1
STAMP = re.compile(r"([0-9]{2,10}):([0-5][0-9]):([0-5][0-9]),([0-9]{3})")
NESTED = re.compile(r"^[ \t]*(?:[0-9]+:)?[0-9]{2}:[0-9]{2}[.,][0-9]{3}[ \t]*-->", re.M)


def millis(value):
    match = STAMP.fullmatch(value.strip())
    if not match:
        raise ValueError("invalid SRT timestamp")
    h, m, s, ms = map(int, match.groups())
    result = ((h * 60 + m) * 60 + s) * 1000 + ms
    if result > MAX_MS:
        raise ValueError("timestamp exceeds the supported range")
    return result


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
    if "\0" in text:
        raise ValueError("unexpected NUL in subtitle text")
    cues = []
    text = text.lstrip("\ufeff").replace("\r\n", "\n").replace("\r", "\n")
    for block in re.split(r"\n(?:[ \t]*\n)+", text.strip("\n")):
        if not block.strip():
            continue
        if len(cues) >= MAX_CUES:
            raise ValueError(f"more than {MAX_CUES} input cues")
        lines = block.split("\n")
        index = len(cues) + 1
        if len(lines) < 3 or not re.fullmatch(r"[0-9]+", lines[0].strip()) or lines[1].count("-->") != 1:
            raise ValueError(f"expected an index, timestamp pair and caption text at cue {index}")
        start, end = (millis(t) for t in lines[1].split("-->"))
        if end <= start:
            raise ValueError(f"end must follow start at cue {index}")
        body = "\n".join(lines[2:])
        if not body.strip() or NESTED.search(body):
            raise ValueError(f"empty text or missing blank line at cue {index}")
        cues.append(Cue(start, end, body))
    return cues


def _interval(start, end):
    if not (type(start) is int and type(end) is int and 0 <= start < end <= MAX_MS):
        raise ValueError("each range must have integer 0 <= in_ms < out_ms within the supported range")


def _matches(cues, segments):
    """Visit each intersection once, even for non-chronological and repeated edits."""
    if not segments:
        raise ValueError("the edit list must keep at least one source range")
    if len(segments) > MAX_RANGES or len(cues) > MAX_CUES:
        raise ValueError("too many cues or ranges")
    events = []
    # End events sort before starts at the same time. Both interval types are half-open.
    for i, cue in enumerate(cues):
        _interval(cue.start, cue.end)
        events.extend(((cue.start, 1, 0, i), (cue.end, 0, 0, i)))
    for j, (start, end) in enumerate(segments):
        _interval(start, end)
        events.extend(((start, 1, 1, j), (end, 0, 1, j)))
    active = ({}, {})
    count = 0
    for _, begin, kind, index in sorted(events):
        if not begin:
            del active[kind][index]
            continue
        for other in active[1-kind]:
            count += 1
            if count > MAX_RESULTS:
                raise ValueError(f"more than {MAX_RESULTS} output cues, shorten the edit list")
            yield (index, other) if kind == 0 else (other, index)
        active[kind][index] = True


def conformed_track(cues, segments, *, audit=False):
    cues, segments = list(cues), list(segments)
    if len(segments) > MAX_RANGES:
        raise ValueError(f"more than {MAX_RANGES} keep ranges")
    parts = [[] for _ in segments]
    bytes_used = 0
    costs = {}
    for index, segment in _matches(cues, segments):
        cue = cues[index]
        if index not in costs:
            costs[index] = len(cue.text.encode("utf-8"))
        bytes_used += costs[index]
        if bytes_used > MAX_TEXT:
            raise ValueError("retained caption text exceeds 32 MiB")
        start, end = segments[segment]
        parts[segment].append((max(start, cue.start), min(end, cue.end), index))

    output, cursor = [], 0
    rows, kept = [], set()
    clipped = 0
    for j, (start, end) in enumerate(segments):
        if cursor + end - start > MAX_MS:
            raise ValueError("edited timeline exceeds the supported range")
        # Original input order breaks ties, regardless of event processing order.
        for a, b, index in sorted(parts[j]):
            cue = cues[index]
            revised = Cue(cursor + a - start, cursor + b - start, cue.text)
            output.append(revised)
            if audit:
                kept.add(index)
                trimmed = a != cue.start or b != cue.end
                clipped += int(trimmed)
                rows.append({
                    "output_cue": len(output), "source_cue": index + 1, "edit": j + 1,
                    "before": [cue.start, cue.end], "retained": [a, b],
                    "after": [revised.start, revised.end], "clipped": trimmed,
                })
        cursor += end - start
    if not audit:
        return output, None
    return output, {
        "format": "cutline-conform/1", "unit": "ms", "duration": cursor,
        "edits": len(segments), "input_cues": len(cues), "output_cues": len(output),
        "unseen_cues": len(cues) - len(kept), "clipped_outputs": clipped, "rows": rows,
    }


def conform(cues, segments):
    """Keep the original public function returning a list of Cue objects."""
    return conformed_track(cues, segments)[0]


def _input(path):
    with path.open("rb") as stream:
        raw = stream.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise ValueError("input exceeds 8 MiB")
    return raw.decode("utf-8-sig")


def read_edits(path):
    rows = csv.reader(io.StringIO(_input(path), newline=""), strict=True)
    header = [s.strip() for s in next(rows, [])]
    if (len(set(header)) != len(header) or "" in header or
            not {"in_ms", "out_ms"}.issubset(header)):
        raise ValueError("edit CSV needs distinct column names including in_ms,out_ms")
    indexes = (header.index("in_ms"), header.index("out_ms"))
    edits = []
    for row in rows:
        if not row:
            continue
        if len(row) != len(header):
            raise ValueError(f"wrong number of columns on edit CSV line {rows.line_num}")
        pair = [row[i].strip() for i in indexes]
        if any(not re.fullmatch(r"[0-9]{1,16}", value) for value in pair):
            raise ValueError(f"expected unsigned integer milliseconds on edit CSV line {rows.line_num}")
        start, end = map(int, pair)
        _interval(start, end)
        edits.append((start, end))
        if len(edits) > MAX_RANGES:
            raise ValueError(f"more than {MAX_RANGES} keep ranges")
    return edits


def serialize(cues):
    return "\n\n".join(f"{i}\n{stamp(c.start)} --> {stamp(c.end)}\n{c.text}"
                        for i, c in enumerate(cues, 1)) + ("\n" if cues else "")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("captions", type=Path)
    parser.add_argument("edits", type=Path, help="CSV with source in_ms,out_ms in playback order")
    parser.add_argument("--format", choices=("srt", "audit"), default="srt",
                        help="write SubRip or a text-free timing map")
    parser.add_argument("-o", "--output", type=Path, help="create a new file without overwriting any existing path")
    args = parser.parse_args(argv)
    try:
        cues = parse_srt(_input(args.captions))
        if not cues:
            raise ValueError("no subtitle cues to conform")
        track, report = conformed_track(cues, read_edits(args.edits), audit=args.format == "audit")
        text = json.dumps(report, separators=(",", ":")) + "\n" if report else serialize(track)
        if args.output:
            with args.output.open("x", encoding="utf-8", newline="") as stream:
                stream.write(text)
        else:
            sys.stdout.buffer.write(text.encode("utf-8"))
    except (OSError, ValueError, csv.Error) as err:
        parser.exit(2, f"cutline: {err}\n")


if __name__ == "__main__":
    main()
