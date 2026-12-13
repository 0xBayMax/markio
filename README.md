# Markio

把音视频变成可检索的文字：逐字稿、SRT 字幕、翻译稿，以及由大模型整理的结构化文章。

Markio 是一个开源的桌面应用（macOS / Windows），全部处理都在你自己的电脑上完成。语音转写可以用本机算力（faster-whisper），也可以接你自己的 API；整理文章用你自己的大模型 Key，或者本地的 Ollama / LM Studio。

> 原 markio.pro 云端版已停止服务，官网只保留介绍和下载。

## 功能

- 本地文件（MP3、MP4、WAV、M4A、MOV、MKV 等）或视频链接（YouTube、B 站等，基于 yt-dlp）
- 产物：`字幕.srt`、`原文逐字稿.md`、`翻译逐字稿.md`、`结构化文章.md`，保存在本机
- 本地转写：faster-whisper，tiny 到 large-v3 六档模型，首次使用自动下载，之后离线可用
- 在线转写：OpenAI 兼容接口、智谱 GLM-ASR、通义 Qwen3-ASR、MiniMax
- 大模型：任意 OpenAI 兼容的 `/chat/completions` 接口

## 下载安装

到 [Releases](https://github.com/0xBayMax/markio/releases/latest) 下载：

| 系统 | 文件 |
|---|---|
| macOS（Apple Silicon） | `Markio-macOS-arm64.dmg`，打开后把 Markio 拖进「应用程序」 |
| Windows 10/11（64 位） | `Markio-Windows-x64.zip`，解压后运行 `Markio.exe` |

安装包暂未做 Apple 公证和 Windows 代码签名：

- macOS 首次打开如果提示「无法验证开发者」，在「应用程序」里右键 Markio → 打开；提示「已损坏」时在终端执行 `xattr -dr com.apple.quarantine /Applications/Markio.app`
- Windows 弹出 SmartScreen 时点「更多信息」→「仍要运行」

Intel Mac 和 Linux 暂无安装包，可以按下面的步骤从源码运行。

## 配置模型

打开「模型设置」。

**语音转写**

- 本地模型：一般电脑选 small；中文长音频追求准确度选 large-v3-turbo。国内下载模型慢，把 HuggingFace 镜像填为 `https://hf-mirror.com`
- 在线 API：

| 服务商 | 接口地址 | 模型 | 说明 |
|---|---|---|---|
| OpenAI | `https://api.openai.com/v1` | `whisper-1` | |
| Groq | `https://api.groq.com/openai/v1` | `whisper-large-v3-turbo` | |
| 硅基流动 | `https://api.siliconflow.cn/v1` | `FunAudioLLM/SenseVoiceSmall` | |
| 智谱 GLM | `https://open.bigmodel.cn/api/paas/v4` | `glm-asr-2512` | 国际站 `https://api.z.ai/api/paas/v4` |
| 通义千问 | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen3-asr-flash` | 阿里云百炼 Key；新加坡地域 `https://dashscope-intl.aliyuncs.com/compatible-mode/v1` |
| MiniMax | `https://api.minimaxi.com/v1` | `asr-1.0` | 国际站 `https://api.minimax.io/v1` |

GLM、Qwen、MiniMax 单次只收短音频，Markio 会先按停顿把音频切成小段再并发识别。GLM 和 Qwen 不返回时间戳，字幕时间按停顿和字数估算。

**大模型（翻译 / 整理文章）**：DeepSeek、OpenAI、MiniMax、OpenRouter、硅基流动等任意 OpenAI 兼容接口；Ollama（`http://localhost:11434/v1`）和 LM Studio（`http://localhost:1234/v1`）可完全离线，不需要 Key。

## 隐私

- 没有账号、没有服务器、没有统计。除了你配置的模型服务和首次下载本地模型，Markio 不联网
- 文件、产物、配置都在数据目录：macOS 为 `~/Library/Application Support/Markio`，Windows 为 `%LOCALAPPDATA%\Markio`（可用环境变量 `MARKIO_DATA_DIR` 改到别处）
- API Key 明文保存在数据目录的 `settings.json`（macOS / Linux 下权限为仅本人可读），不要把这个文件发给别人
- 后端只监听 `127.0.0.1` 的随机端口，每次启动生成新的访问令牌，其他网页和局域网设备访问不到

## 从源码运行

需要 Python 3.12 和 Node.js 22。

```bash
cd frontend && npm ci && npm run build && cd ..
cd backend
python3.12 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/python desktop.py
```

Windows 下把 `.venv/bin/` 换成 `.venv\Scripts\`。

开发界面时可以分开跑：后端 `MARKIO_API_TOKEN=dev .venv/bin/uvicorn app.main:app --port 8000`，前端 `npm run dev`，浏览器打开 `http://localhost:5175/#token=dev`。

测试：

```bash
cd backend && .venv/bin/python -m pytest -q
cd frontend && npm test
```

## 打包

```bash
cd frontend && npm run build && cd ../backend
.venv/bin/pyinstaller markio.spec --noconfirm
```

产物在 `backend/dist/`。推送 `v` 开头的标签（如 `v0.1.0`）会触发 GitHub Actions，在 macOS 和 Windows 上打包并发布到 Releases。

## 已知限制

- 暂不支持说话人分离
- YouTube 经常调整反爬策略，yt-dlp 可能需要额外安装 [Deno](https://deno.com) 或更新版本才能下载；下载失败时可以先把视频存到本地再导入
- 本地模型在 CPU 上跑 large 档会比较慢，长音频建议用 small / large-v3-turbo 或在线 API

## 目录结构

```
backend/    FastAPI 后端、转写与整理流水线、desktop.py 桌面入口、PyInstaller 配置
frontend/   桌面应用界面（React + Vite）
website/    官网 www.markio.pro（静态站点）
```

## 许可证

[AGPL-3.0](LICENSE)
