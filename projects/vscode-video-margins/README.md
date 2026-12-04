# Video Margins for VS Code

Play a local lecture or experiment recording in an editor panel, save notes at the playhead and click a note to seek back to the frame.

为 VS Code 增加本地视频和时间戳笔记面板，可导出 Markdown 或 WebVTT。

## Launch in desktop VS Code

From this directory run `code --extensionDevelopmentPath="$PWD" .` on macOS/Linux. In PowerShell use `code --extensionDevelopmentPath="$((Get-Location).Path)" .`. In the Extension Development Host open the command palette and run **Video Margins: Open Local Video**. No build step or runtime npm dependencies are needed. Run `node --test extension.test.cjs` to check the export logic.

Play a clip, pause, type a note and save. Notes persist under the clip URI in this workspace. Moving the clip changes its URI. Export Markdown for readable timestamps or VTT for synchronized overlays. Equal timestamps share a cue, and cues end at the next note, three seconds, or the video endpoint, whichever comes first.

Video and audio decoding depend on the VS Code/Electron build. WebM with VP8/VP9 and Opus is a practical starting point. This source version is distributed through GitHub. [VS Code webview API](https://code.visualstudio.com/api/extension-guides/webview)

## License

[MIT](../../LICENSE).
