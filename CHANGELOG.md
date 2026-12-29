# Changelog

## [0.1.2] - 2026-12-29
### Fixed
- 下载 YouTube 视频经常报「HTTP Error 403: Forbidden」：安装包自带 Deno，让 yt-dlp 走更稳定的下载方式；仍遇到 403 时自动重新解析，最多试 3 次

## [0.1.1] - 2026-12-14
### Fixed
- 推理模型（如 MiniMax-M4）把输出额度全用在思考上时，「整理文章」会失败：现在会自动加大额度重试一次，仍失败时说明原因
- 历史记录里直接显示失败原因；失败的任务也能打开所在文件夹，取回已经生成的文件

### Changed
- Mac 和 Windows 版改用 Markio 自己的应用图标

## [0.1.0] - 2026-12-14
### Added
- 开源桌面应用（macOS / Windows），全部处理在本机完成
- 语音转写支持本机 faster-whisper，以及 OpenAI 兼容接口、智谱 GLM-ASR、通义 Qwen3-ASR、MiniMax
- 翻译和文章整理使用用户自己配置的 OpenAI 兼容大模型（含 Ollama / LM Studio）
- 支持本地文件和视频链接（基于 yt-dlp）；FFmpeg 随包提供
- 数据保存在本机：SQLite 数据库和本机数据目录

### 暂不支持
- 说话人分离
