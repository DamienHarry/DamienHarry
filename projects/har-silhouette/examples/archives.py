"""Recreate the synthetic gzip, two-track example and compact ZIP64 fixture."""
from copy import deepcopy
import gzip
import io
import json
from pathlib import Path
import struct
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED, ZIP_STORED

HERE = Path(__file__).resolve().parent


def pack(entries):
    data = io.BytesIO()
    with ZipFile(data, "w") as archive:
        for name, raw, method in entries:
            info = ZipInfo(name, date_time=(2026, 5, 16, 15, 0, 0))
            info.create_system = 3
            archive.writestr(info, raw, compress_type=method)
    return data.getvalue()


def records(entries):
    snapshots = [{"type":"resource-snapshot", "snapshot":entry} for entry in entries]
    return "".join(json.dumps(event, separators=(",", ":"))+"\n" for event in snapshots)


def wide(raw):
    """Use sentinel fields and a ZIP64 end record for a tiny fixture."""
    tail = raw[-22:]
    _, _, _, n, _, size, at, _ = struct.unpack("<I4H2IH", tail)
    end64 = struct.pack("<IQHHII4Q", 0x06064B50, 44, 45, 45, 0, 0, n, n, size, at)
    locator = struct.pack("<IIQI", 0x07064B50, 0, len(raw)-22, 1)
    end = struct.pack("<I4H2IH", 0x06054B50, 0, 0, 65535, 65535, 0xffffffff, 0xffffffff, 0)
    return raw[:-22]+end64+locator+end


if __name__ == "__main__":
    example = (HERE / "demo.har").read_bytes()
    current = json.loads(example)["log"]["entries"]
    prior = deepcopy(current)
    baseline = json.loads((HERE/"baseline.json").read_text(encoding="utf-8"))
    for entry, record in zip(prior, baseline["requests"]):
        seconds, ms = divmod(record["at"], 1000)
        entry["startedDateTime"] = f"2026-05-16T15:00:{seconds:02d}.{ms:03d}Z"
        entry["time"] = record["duration"]
        entry["timings"]["wait"] = record["parts"][4]
    tracks = pack([("0-trace.network", records(prior), ZIP_DEFLATED),
                   ("resources/skip.txt", "A fictional attachment, deliberately skipped.", ZIP_STORED),
                   ("1-trace.network", records(current), ZIP_DEFLATED)])
    (HERE/"two-runs.zip").write_bytes(tracks)
    (HERE/"demo.har.gz").write_bytes(gzip.compress(example, mtime=0))
    fixture = pack([("har.har", example, ZIP_STORED)])
    (HERE/"sample-zip64.zip").write_bytes(wide(fixture))
