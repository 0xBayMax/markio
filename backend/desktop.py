"""Markio 桌面版入口：在本机随机端口启动后端，再用系统自带的 WebView 打开一个原生窗口。

开发时直接运行：python desktop.py（需要先在 frontend/ 里 npm run build）
打包：pyinstaller markio.spec
"""
import logging
import logging.handlers
import multiprocessing
import os
import secrets
import socket
import sys
import threading
import time


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _setup_logging(log_dir) -> None:
    # 打包成窗口程序后 Windows 上没有 stdout/stderr，日志一律写文件，方便用户反馈问题时附上
    if sys.stdout is None:
        sys.stdout = open(os.devnull, "w")
    if sys.stderr is None:
        sys.stderr = open(os.devnull, "w")
    handler = logging.handlers.RotatingFileHandler(
        os.path.join(log_dir, "markio.log"), maxBytes=5 * 1024 * 1024, backupCount=3, encoding="utf-8"
    )
    handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(name)s: %(message)s"))
    root = logging.getLogger()
    root.setLevel(logging.INFO)
    root.addHandler(handler)
    root.addHandler(logging.StreamHandler(sys.stderr))


def main() -> None:
    multiprocessing.freeze_support()

    port = _free_port()
    token = secrets.token_urlsafe(32)
    # 必须在导入 app 之前设置，配置在导入时读取
    os.environ["MARKIO_API_TOKEN"] = token

    import uvicorn
    import webview

    from app.core.config import settings
    from app.main import app

    _setup_logging(settings.LOG_DIR)

    server = uvicorn.Server(uvicorn.Config(
        app, host="127.0.0.1", port=port,
        loop="asyncio", http="h11", ws="none", lifespan="on",
        log_config=None,
    ))
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    for _ in range(200):
        if server.started:
            break
        time.sleep(0.05)
    else:
        logging.error("后端启动超时")
        sys.exit(1)

    # 令牌放在 URL 的 # 后面：不会发给服务器、不进日志，前端读取后立即从地址栏清掉
    webview.settings["ALLOW_DOWNLOADS"] = True
    webview.create_window(
        "Markio",
        f"http://127.0.0.1:{port}/#token={token}",
        width=1280,
        height=840,
        min_size=(960, 640),
    )
    webview.start()

    server.should_exit = True
    thread.join(timeout=5)


if __name__ == "__main__":
    main()
