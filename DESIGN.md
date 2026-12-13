# Design System — Markio

## Product Context
- **What this is:** 开源的本地桌面应用（macOS / Windows），把音视频转写成逐字稿和字幕，并用大模型整理成结构化文章。
- **Who it's for:** 视频创作者、记者、研究者、内容运营等需要处理大量音视频的人。
- **Space/industry:** 效率工具、音视频转写工具、AI 内容处理。
- **Project type:** 桌面应用（pywebview 窗口里的 Web 界面）+ 官网 www.markio.pro。

## Aesthetic Direction
- **Direction:** Utilitarian/Raw with Vibrant Warmth (硬核工具美学 + 温暖品牌色)
- **Decoration level:** Minimal (极简)
- **Mood:** 传达“强大、高效、专业”的极客信任感，同时通过品牌暖色调保持活力。
- **Reference sites:** 内部生成系统预览。

## Typography
- **Display/Hero:** General Sans (Fallback: Inter) — 现代、清晰，比常规无衬线多一分几何张力。
- **Body:** Geist — 极佳的屏幕阅读体验。
- **UI/Labels:** Geist Mono — 强调工具属性。
- **Data/Tables:** Geist Mono — 支持等宽数字展示，非常适合 Token 计费、Task ID 和时间戳。
- **Code:** Geist Mono
- **Loading:** Google Fonts
- **Scale:** 
  - h1: 2.5rem (40px)
  - h2: 2rem (32px)
  - h3: 1.5rem (24px)
  - body: 1rem (16px)
  - small/UI: 0.875rem (14px)

## Color
- **Approach:** Balanced (平衡) — 以浅暖灰和纯黑为基调，搭配高对比度的橙色系点缀。
- **Primary:** `#F08D01` (Anchor-Loopin Orange) — 核心操作、链接高亮。
- **Secondary:** `linear-gradient(135deg, #E8551A, #F08D01, #F5B500)` (Sunset-Hero) — 重要操作（如提交任务）、Hero 区高亮。
- **Neutrals:**
  - Light Background: `#F7F2E9` (Studio-Cream)
  - Dark Background/Text: `#0B0B0C` (Spine-Brand Black)
  - Muted Text: `#59595a`
  - Border: `#e2dacd` (Light mode), `#2b2b2e` (Dark mode)
- **Semantic:** 
  - success: `#00503E` (Dark Green)
  - warning: `#F5B500` (Gradient-Amber)
  - error: `#990000`
  - info: `#F08D01`
- **Dark mode:** 默认支持。背景使用 `#0B0B0C`，界面层使用 `#141416`，文字使用 `#F7F2E9`。高亮色适当降低透明度以防刺眼。

## Spacing
- **Base unit:** 8px
- **Density:** Comfortable (适中)
- **Scale:** 
  - xs(4px)
  - sm(8px)
  - md(16px)
  - lg(24px)
  - xl(32px)
  - 2xl(48px)

## Layout
- **Approach:** Grid-disciplined (严格网格)
- **Grid:** 12-column
- **Max content width:** 1200px
- **Border radius:** 2px (硬核极客风，几乎直角)

## Motion
- **Approach:** Minimal-functional (功能性微动效)
- **Easing:** enter(ease-out) exit(ease-in) move(ease-in-out)
- **Duration:** micro(100ms) short(200ms) medium(300ms)

## Decisions Log
| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-06-14 | Initial design system created | Created by /design-consultation based on User's brand guidelines |
