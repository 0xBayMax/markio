# Changelog

## [0.1.0] - 2026-12-14
### Added
- 开源桌面应用（macOS / Windows），全部处理在本机完成
- 语音转写支持本机 faster-whisper，以及 OpenAI 兼容接口、智谱 GLM-ASR、通义 Qwen3-ASR、MiniMax
- 翻译和文章整理使用用户自己配置的 OpenAI 兼容大模型（含 Ollama / LM Studio）
- 支持本地文件和视频链接（基于 yt-dlp）；FFmpeg 随包提供
- 数据保存在本机：SQLite 数据库和本机数据目录

### 暂不支持
- 说话人分离
