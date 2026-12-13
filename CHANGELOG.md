# Changelog

## [0.1.0] - 2026-12-14
### Changed
- 云端 SaaS 改为开源桌面应用（macOS / Windows），全部处理在本机完成
- 语音转写支持本机 faster-whisper，以及 OpenAI 兼容接口、智谱 GLM-ASR、通义 Qwen3-ASR、MiniMax
- 翻译和文章整理改为用户自己配置的 OpenAI 兼容大模型（含 Ollama / LM Studio）
- 视频链接下载改用 yt-dlp；FFmpeg 随包提供
- 数据库改为本地 SQLite，产物保存在本机数据目录

### Removed
- 账号、积分、订阅与支付、管理后台、阿里云 OSS / 函数计算 / 语音识别等云端依赖
- 说话人分离（第一版暂不提供）

## [0.0.1.0] - 2026-06-18
### Added
- 管理后台前端路由及页面骨架
- `User` 模型增加 `is_admin` 字段，支持区分普通用户与管理员
- `PricingConfig` 和 `AuditLog` 数据库模型及对应的 Alembic 迁移脚本
- `set_admin.py` CLI 脚本，用于手动提升指定用户为管理员权限
- `/api/admin/*` 系列接口，包括仪表盘、用户管理、流水管理、定价配置、审计日志等
- `billingApi` 新增 `getPricing` 接口，支持动态获取前端定价配置

### Changed
- 完善全局依赖 `get_current_admin_user` 用于严格鉴权
- 前端 `Billing.tsx` 重构，由静态写死价格升级为从后台接口动态获取定价与折扣信息
- `BillingService` 增加对 `PricingConfig` 的软降级支持，防止数据库无配置时阻断交易
