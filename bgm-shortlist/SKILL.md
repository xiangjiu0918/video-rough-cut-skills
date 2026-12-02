---
name: bgm-shortlist
description: 根据视频内容或用户指定的风格筛选可下载的配乐，按风格或片段生成本地试听列表。
---

1. 按独立的配乐方向或视频片段分组。同一方向的多个形容词合并成筛选条件。用户未指定数量时，每组优先给 3 首，合适的少于 3 首就少列。
2. 搜索有明确许可的素材曲库。核对曲目名、来源、许可和直达音频的 HTTPS 地址。用命令行确认地址返回音频。只有列表页、登录后下载入口或无法验证的链接，单独标注为外部候选。推荐理由写清依据，只有曲库文字时按标签和简介说明。
3. 将本技能的 `assets/` 文件复制到交付目录，创建或更新同目录的 `tracks.js`。单一风格也用一组。播放器从远端预读时长和播放，下载按钮按需从远端传输，不预存整首曲目。

### 默认曲库

- 先查 [Mixkit](https://mixkit.co/free-stock-music/)。按曲风、情绪筛选，从官方页面定位音频地址。
- 需要补充时查 [Pixabay Music](https://pixabay.com/music/) 或 [Wikimedia Commons](https://commons.wikimedia.org/)。Pixabay 的公开 API 不含音乐接口，只有核对到官方 CDN 音频地址且实测可用时才加入试听页。Commons 从文件页取原始音频链接，逐首核对许可和署名要求。
- YouTube 音频库仅作为外部候选，除非取得并验证了该曲目的公开音频地址。曲库不可用时换来源。用户指定曲库时优先查指定来源。

`tracks.js` 的文件格式为 `globalThis.bgmPlaylist = { title, groups };`。每组填写 `title, criteria, tracks`，每首填写 `id, title, artist, source, duration, reason, audioUrl, fileName, sourceUrl, license, licenseUrl`。同一曲目的 ID 可跨组复用，其他曲目用不同 ID。ID 只含小写英文字母、数字和连字符。使用最终 HTTPS 音频地址，下载服务不会跟随跳转。

运行 `node serve-playlist.cjs`，把打印出的本地地址交给用户。端口冲突时用 `BGM_PORT=0 node serve-playlist.cjs` 分配可用端口。替换曲目时更新数据文件，刷新页面即可。
