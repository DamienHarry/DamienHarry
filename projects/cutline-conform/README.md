# Cutline Conform

Rebuild subtitle timings after you cut, repeat or rearrange parts of a recording. 按剪辑顺序重排 SRT 字幕，自动裁剪切点处跨界的字幕。

This copy covers SRT and a CSV list of sections to keep. To follow a camera through an edit with several cameras, use the [standalone project](https://github.com/DamienHarry/cutline-conform) with an OpenTimelineIO video track. It includes the same CSV workflow.

## Try it

Python 3.9+ and the standard library. Run from this project directory.

```sh
python conform.py example.srt keep.csv -o edited.srt
python conform.py example.srt keep.csv --format audit
python -m unittest -v
```

The example places the peak-measurement passage first, moves the spring release to 2.500 s, and ends the last cue at 5.500 s. Text and line breaks survive the edit.

## Working with your own data

The keep list has integer in_ms and out_ms columns in playback order. Ranges are half-open. A cue ending at a cut contributes no zero-duration caption. Each overlap with a kept range becomes a new cue. Repeated ranges repeat the matching captions. Gaps inside kept footage are preserved. Output starts at timeline zero and cues are renumbered. Input is UTF-8 plain SubRip. Keep a separate output filename. This handles hard cuts. Variable speed, crossfades and frame-based edit lists need a different time mapping.

Works with subtitles from lectures, field video and interviews. The tool retimes the text track. The edit list must match the edit already applied to the video.

## Audit the edit

The example timeline lasts 6,000 ms. Its final 500 ms are silent. The first result comes from input cue 2, restricted to source milliseconds `[3000, 5000)`, and appears at `[0, 2000)`. Use `--format audit` for the same mapping on every output cue. Numbering is by position in the input and edit list, starting at 1. Repeated ranges have their own edit numbers.

The JSON report omits filenames, original identifiers and dialogue. It includes positions and timings, so check for sensitive patterns before sharing. The default remains SRT on stdout. `-o` creates a fresh UTF-8 file and refuses to overwrite an existing path. Use a separate filename for shell redirection.

To prepare a practice cut, select a role in [CueHarbor](https://github.com/DamienHarry/cueharbor), then export both SRT and the padded `in_ms,out_ms` CSV. A 500–3,000 ms cue in a 200–3,200 ms clip becomes 300–2,800 ms. Cut the actual recording using the same keep ranges.

## Limits

Each input is limited to 8 MiB, with up to 20,000 numbered cues and 10,000 keep ranges. Up to 100,000 output cues and 32 MiB of retained dialogue are allowed. Missing blank lines between cues, malformed CSV rows, duplicate headers and invalid ranges produce errors. The interval sweep visits overlapping cue and range pairs, with original cue order breaking exact ties. Tests compare it with a direct reference on 500 timelines.

**时间审计**　使用 `--format audit` 导出每条字幕对应的原编号位置、剪辑区间序号、保留部分和新时间码。报告不含台词。使用 `-o` 输出到新文件，可避免覆盖原件。时间单位为毫秒，区间含起点、不含终点。

## Contributing

Open an issue with a minimal input, the result you expected and the output you saw. Synthetic or openly licensed example data are welcome.

## License

[MIT](./LICENSE).
