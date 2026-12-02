# 视频粗剪技能集

这个仓库规划两个可独立使用的技能：

- `bgm-shortlist`：按视频内容或指定风格寻找有明确许可、可试听的配乐。现阶段保留原有实现。
- `video-rough-cut`：从需求和素材出发，组织段落、选曲、粗剪、检查并交付可在剪映继续编辑的工程及 MP4 预览。当前文件是供 review 的骨架。

## 安装

将需要的技能目录复制到智能体支持的 Skills 路径。Codex 用户可放入 `~/.codex/skills/`；也可按所用智能体的技能安装方式部署。两个技能保持独立，单独选曲无需安装粗剪技能。

## 剪辑工具

`video-rough-cut` 不绑定剪辑软件。执行时选择能够满足交付要求的工具，并读取该工具当时提供的技能和操作文档。

当前可选路径之一是 ChatCut Desktop：[官方安装指南](https://chatcut.io/desktop)、[ChatCut Skills 说明](https://chatcut.io/docs/skills-overview)、[剪映草稿导出说明](https://chatcut.io/docs/export-capcut-jianying)。安装后先发现并读取与当前任务相关的 `chatcut-*` 技能；本仓库不复制 ChatCut 的技能内容。

## 交付边界

MP4 用于审看；可编辑草稿用于在剪映继续剪辑。导出视频不等于交付了可编辑工程。具体格式、素材引用和效果兼容性须在实际交付时检查。

本仓库尚未选择开源许可证，发布前需确定。
