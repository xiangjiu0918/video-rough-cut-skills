---
name: bgm-shortlist
description: 根据视频片段或指定风格筛选可下载的配乐与环境音，生成带使用位置和选择功能的本地试听页。
---

1. 按独立的声音用途或视频片段分组；与视频剪辑配合时，每组标明计划使用的时间段、作用，以及该段原声／旁白的情况。同一方向的多个形容词合并成筛选条件。用户未指定数量时，每组优先给 3 个候选，合适的少于 3 个就少列；允许用户选择该段不加新声音。
2. 搜索有明确许可的音乐或音效库。核对曲目名、来源、许可和直达音频的 HTTPS 地址。用命令行确认地址返回音频。只有列表页、登录后下载入口或无法验证的链接，单独标注为外部候选。推荐理由写清依据，只有曲库文字时按标签和简介说明。
3. 在调用方指定的输出目录生成试听页；独立使用时，为本次选曲选择一个输出目录，避免覆盖其他任务的文件。将本技能的 `assets/` 文件复制进去，并在该目录创建或更新 `tracks.js`。单一风格也用一组。播放器从远端预读时长和播放，下载按钮按需从远端传输，不预存整首曲目。用户逐组选择并点“保存选择”后，本地服务将 `selection.json` 写在同一目录；读取该文件确认选择，不凭浏览器暂存状态推测。调整候选时重新核对已有选择。

### 素材来源

用户指定曲库时优先查指定来源；否则按声音类型查找：

- **配乐：**先查 [Mixkit Music](https://mixkit.co/free-stock-music/)，按曲风和情绪筛选；候选不足时查 [Pixabay Music](https://pixabay.com/music/) 或 [Wikimedia Commons](https://commons.wikimedia.org/)。Pixabay 的公开 API 不含音乐接口，须找到并验证官方 CDN 音频地址；Commons 逐首核对许可和署名要求。YouTube 音频库没有经验证的公开音频地址时，只列为外部候选。
- **环境音：**先检查原素材中的现场声；需要补充时查 [Mixkit Water](https://mixkit.co/free-sound-effects/water/)、[Mixkit Ambience](https://mixkit.co/free-sound-effects/ambience/) 等具体分类，候选不合适再查 [Pixabay Sound Effects](https://pixabay.com/sound-effects/)。

`tracks.js` 的文件格式为 `globalThis.bgmPlaylist = { title, groups };`。每组填写唯一 `id`、`title`、`criteria`、`tracks`；用于视频时再填 `timeRange`（如 `00:12–00:28`）、`role`（如“情绪推进”或“海边环境音”）、`soundContext`（该段原声与旁白如何处理）。每个候选填写 `id, title, artist, source, duration, reason, audioUrl, fileName, sourceUrl, license, licenseUrl`，可填 `use` 说明计划取用的乐句或进入方式。同一曲目的 ID 可跨组复用，其他曲目用不同 ID；组与曲目 ID 都只含小写英文字母、数字和连字符。使用最终 HTTPS 音频地址，下载服务不会跟随跳转。

### 试听页图片

- 有视频时，选一帧能代表全片的高光画面，用 FFmpeg 导出到试听目录的 `banner.jpg`，在 `bgmPlaylist` 顶层填 `bannerUrl: "banner.jpg"`。横幅居中裁切，左侧叠标题，优先选主体靠右、无字幕的画面。
- 选曲时检查平台曲目页，能确认属于该曲且允许展示的原始封面，将可用的 HTTPS 图片直链填入候选的 `coverUrl`。同一曲目跨段复用封面，避免用平台标志或分类图代替。
- 两项均可省略。没有合适图片或加载失败时，页面自动使用内置插画。

运行 `node serve-playlist.cjs`，把打印出的本地地址交给用户。端口冲突时用 `BGM_PORT=0 node serve-playlist.cjs` 分配可用端口。必须通过本地服务打开页面，才能保存选择。替换曲目时更新数据文件，刷新页面即可；若候选发生变化，重新核对 `selection.json`，避免沿用已失效的选择。
