# Video Margins for VS Code

Take timestamped notes on a lecture or lab recording. Search for a phrase, click its timestamp and jump back to the frame. Move the notes to a new workspace with a portable backup.

在 VS Code 内为本地视频记笔记。支持搜索、点击时间戳回看、备份与合并。导入前会显示新增和已有笔记数量，时长不同会提醒核对。导出的 JSON 不含视频与路径，仍含笔记原文。

## Launch in desktop VS Code

From this folder, use `code --extensionDevelopmentPath="$PWD" .` on macOS or Linux. In PowerShell use `code --extensionDevelopmentPath="$((Get-Location).Path)" .`. In the Extension Development Host, open the command palette and run **Video Margins: Open Local Video**. No build step or runtime npm dependencies are needed.

1. Pause a clip, enter a note and press **Ctrl+Enter** or **⌘+Enter**. Notes are saved under the clip URI in this workspace.
2. Type a word or part of a timestamp in **Find in notes**. Click a matching time to seek. Search only filters the view, all notes are exported.
3. Use **Back up JSON** before moving the clip. Open the same recording at its new location, choose **Import notes…**, review the counts and select **Merge notes**. Cancelling leaves the workspace unchanged.

## Merge rules

A backup stores a version, the original duration in milliseconds and pairs of timestamp and note text. It contains no video, URI or filename. Check the text before sharing. A generated backup looks like this.

```json
["video-margins/1",120000,[[750,"First reading"],[2400,"Change scale"]]]
```

A merge keeps the greater number of occurrences of each exact timestamp and text pair. Importing the same backup twice adds nothing the second time. Different notes at the same time survive. A duration mismatch is shown before confirmation. No timestamp is stretched. Any timestamp outside the destination video rejects the entire operation. Equal durations cannot establish that the videos match.

Use UTF-8 JSON up to 4 MiB, 5,000 notes per video, 5,000 UTF-16 code units per note and timestamps within the first seven days. Backups include all notes. Store them separately from your media.

## Read or play the notes

**Export Markdown** includes the clip basename and writes notes as literal code blocks. **Export WebVTT** produces synchronized captions. Equal timestamps share a cue. Cues end at the next note, three seconds or the video endpoint, whichever comes first. The VTT can also be opened in [CueHarbor](https://github.com/DamienHarry/cueharbor) to prepare a list of segments to keep.

Video and audio decoding depend on the VS Code/Electron build. WebM with VP8/VP9 and Opus is a practical starting point. Run `node --test extension.test.cjs backup.test.cjs` to check exports, backup round trips, duplicate handling and the mocked editor storage and confirmation flow.

[VS Code webview API](https://code.visualstudio.com/api/extension-guides/webview) · [MIT license](../../LICENSE)
