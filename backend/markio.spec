# -*- mode: python ; coding: utf-8 -*-
"""PyInstaller 打包配置。

步骤：先在 frontend/ 里 npm run build，再在 backend/ 里运行：
    pyinstaller markio.spec --noconfirm
产物：macOS 为 dist/Markio.app，Windows 为 dist/Markio/Markio.exe
"""
import re
import sys
from pathlib import Path

from deno import find_deno_bin
from PyInstaller.utils.hooks import collect_all, collect_submodules

ROOT = Path(SPECPATH)
WEB = ROOT.parent / "frontend" / "dist"
if not (WEB / "index.html").exists():
    raise SystemExit("找不到 frontend/dist，请先在 frontend/ 里运行 npm run build")

VERSION = re.search(r'VERSION: str = "([^"]+)"', (ROOT / "app/core/config.py").read_text(encoding="utf-8")).group(1)

datas = [(str(WEB), "web")]
# yt-dlp 下载 YouTube 要用的 JS 运行时，放在 bin/ 下 find_deno_bin() 才找得到
binaries = [(find_deno_bin(), "bin")]
# app 里的模块大多在运行时才导入（转写、下载），显式全部收进来
hiddenimports = collect_submodules("app") + ["aiosqlite", "sqlalchemy.dialects.sqlite.aiosqlite"]
# ctranslate2 的动态库、faster-whisper 的 VAD 模型（assets/silero_vad_v6.onnx）、tokenizers 没有现成 hook
for package in ("ctranslate2", "faster_whisper", "tokenizers"):
    d, b, h = collect_all(package)
    datas += d
    binaries += b
    hiddenimports += h

a = Analysis(
    ["desktop.py"],
    pathex=[str(ROOT)],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    excludes=["tkinter", "matplotlib", "IPython", "pytest"],
)
pyz = PYZ(a.pure)
exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="Markio",
    console=False,
    upx=False,
    icon=str(ROOT / "assets/icon.ico") if sys.platform == "win32" else None,
)
coll = COLLECT(exe, a.binaries, a.datas, name="Markio", upx=False)

if sys.platform == "darwin":
    app = BUNDLE(
        coll,
        name="Markio.app",
        icon=str(ROOT / "assets/icon.icns"),
        bundle_identifier="pro.markio.desktop",
        info_plist={
            "CFBundleName": "Markio",
            "CFBundleDisplayName": "Markio",
            "CFBundleShortVersionString": VERSION,
            "CFBundleVersion": VERSION,
            "NSHighResolutionCapable": True,
            "LSMinimumSystemVersion": "11.0",
        },
    )
