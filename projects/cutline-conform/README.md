# Cutline Conform

Rebuild subtitle timings after you cut, repeat or rearrange parts of a recording. 按剪辑顺序重排 SRT 字幕，自动裁剪切点处跨界的字幕。

## Try it

Python 3.9+ and the standard library. Run from this project directory.

```sh
python conform.py example.srt keep.csv > edited.srt
python -m unittest -v
```

The example places the peak-measurement passage first, moves the spring release to 2.500 s, and ends the last cue at 5.500 s. Text and line breaks survive the edit.

## Working with your own data

The keep list has integer in_ms and out_ms columns in playback order. Ranges are half-open: a cue ending at a cut contributes no zero-duration caption. Each overlap with a kept range becomes a new cue. Repeated ranges repeat the matching captions. Gaps inside kept footage are preserved. Output starts at timeline zero and cues are renumbered. Input is UTF-8 plain SubRip. Keep a separate output filename. Handles hard cuts only; variable speed, crossfades, and frame-based edit lists need a different time mapping.

Works with subtitles from lectures, field video and interviews. The tool retimes the text track; the edit list must match the edit already applied to the video.

## Contributing

Open an issue with a minimal input, the result you expected and the output you saw. Synthetic or openly licensed example data are welcome.

## License

[MIT](./LICENSE).
