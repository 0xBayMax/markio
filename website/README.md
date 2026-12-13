# Markio 官网（www.markio.pro）

Markio 开源桌面版的静态官网，作用是介绍产品、引导用户去 GitHub 下载 / 查看源码。
技术栈：Vite + React + TypeScript + Tailwind CSS 4，设计规范见仓库根目录的 `DESIGN.md`。

页面只有两个：

| 路由 | 说明 |
|---|---|
| `/` | 首页（功能、运行方式、数据隐私、应用场景、三步上手与下载、常见问题） |
| `/privacy` | 隐私政策 |

其他路径（云端版旧地址如 `/auth`、`/dashboard`、`/pricing`、`/terms`）在前端统一跳回首页。

## 配置

仓库地址和下载链接集中在 `src/config.ts`，全站只从这里取：

- `GITHUB_REPO`：GitHub 仓库地址（`https://github.com/0xBayMax/markio`）。
- 下载链接由 `GITHUB_REPO` 拼出，指向最新 Release 中的固定文件名：
  - `Markio-macOS-arm64.dmg`（macOS，Apple Silicon）
  - `Markio-Windows-x64.zip`（Windows，x64）

发布流水线改了产物文件名的话，需要同步修改 `src/config.ts`。

## 本地开发

需要 Node.js 20.19+ 或 22.13+（与 Vite 8 的要求一致）。

```bash
cd website
npm install
npm run dev        # 启动开发服务器
npm run lint       # ESLint 检查
```

## 构建

```bash
npm run build      # tsc -b 类型检查 + vite build，产物在 dist/
npm run preview    # 本地预览 dist/
```

## 预渲染（百度 SEO）

百度爬虫基本不执行 JS，所以发布前要做预渲染：构建后用 Puppeteer 打开每个路由，把渲染好的完整 HTML 写回 `dist/`。

```bash
npm run prender    # = build + node scripts/prerender.mjs
npm run check-seo  # 检查预渲染后的 HTML 是否包含正文和关键词
```

- 预渲染的路由清单在 `scripts/prerender.mjs` 的 `ROUTES` 中；新增页面时要同时更新 `ROUTES`、`scripts/check_seo.mjs` 和 `public/sitemap.xml`。
- 产物：`dist/index.html`（首页）、`dist/privacy/index.html`（隐私政策）。
- Puppeteer 首次安装时会下载 Chromium，网络受限时可能失败，可设置 `PUPPETEER_DOWNLOAD_BASE_URL` 使用镜像，或用 `PUPPETEER_EXECUTABLE_PATH` 指向本机已安装的 Chrome。

## 部署

官网是纯静态文件，**正式发布请用 `npm run prender` 的产物**，把 `dist/` 里的全部内容上传到静态服务器的站点根目录即可（例如 `/var/www/markio-landing`，参考仓库中的 `deploy/nginx-www.markio.pro.conf`）。

```bash
npm run prender
rsync -avz --delete dist/ user@server:/var/www/markio-landing/
```

注意事项：

- `public/` 下的站点验证文件（`baidu_verify_*.html`、`MP_verify_*.txt`、`a127ef*.txt`）会原样复制到 `dist/` 根目录，不要删除或改名。
- Nginx 需要能把 `/privacy` 映射到 `dist/privacy/index.html`，并对其他路径回退到 `/index.html`，例如：

  ```nginx
  location / {
      try_files $uri $uri/ $uri/index.html /index.html;
  }
  ```

- `dist/assets/` 下的文件名带 hash，可以设置长缓存；`index.html` 不要长缓存。
