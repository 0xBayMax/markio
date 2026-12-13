/**
 * 预渲染脚本 — 为百度 SEO 生成静态 HTML
 *
 * 原理：构建后启动 vite preview，用 Puppeteer 访问每个路由，
 * 等待 React 渲染完成 + 动画结束，将完整 DOM 快照写回 dist。
 * 这样百度爬虫（不执行 JS）也能抓到完整页面内容。
 *
 * 用法：node scripts/prerender.mjs
 * 需在 npm run build 之后运行。
 */
import puppeteer from 'puppeteer';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawn } from 'node:child_process';

// --- 配置 ---
const DIST_DIR = 'dist';
const PORT = 4174;
const BASE_URL = `http://localhost:${PORT}`;

// 需要预渲染的路由（首页 + 隐私政策），新增页面时同步更新这里和 public/sitemap.xml
const ROUTES = ['/', '/privacy'];

// --- 工具函数 ---

/** 等待指定毫秒 */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 启动 vite preview 静态服务器 */
function startPreviewServer() {
  return new Promise((resolve, reject) => {
    const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: true,
    });

    let resolved = false;

    server.stdout.on('data', (data) => {
      const output = data.toString();
      if (output.includes('Local:') && !resolved) {
        resolved = true;
        resolve(server);
      }
    });

    server.stderr.on('data', (data) => {
      const output = data.toString();
      // vite preview 有时把监听信息输出到 stderr
      if (output.includes(PORT.toString()) && !resolved) {
        resolved = true;
        resolve(server);
      }
    });

    // 超时保护
    setTimeout(() => {
      if (!resolved) reject(new Error('vite preview 启动超时'));
    }, 15000);
  });
}

// --- 主流程 ---
async function main() {
  console.log('🚀 启动预渲染...\n');

  // 1. 检查 dist 是否存在
  if (!existsSync(DIST_DIR)) {
    throw new Error('dist 目录不存在，请先运行 npm run build');
  }

  // 2. 启动静态服务器
  console.log(`启动 vite preview (端口 ${PORT})...`);
  const server = await startPreviewServer();
  console.log('✓ 服务器已启动\n');

  // 3. 启动浏览器
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    for (const route of ROUTES) {
      console.log(`渲染路由: ${route}`);

      const page = await browser.newPage();

      // 拦截并跳过 Google Fonts 请求（国内会超时，拖慢预渲染）
      await page.setRequestInterception(true);
      page.on('request', (req) => {
        const url = req.url();
        if (url.includes('fonts.googleapis.com') || url.includes('fonts.gstatic.com')) {
          req.abort();
        } else {
          req.continue();
        }
      });

      // 访问路由
      await page.goto(`${BASE_URL}${route}`, {
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      });

      // 等待 React 渲染出内容
      await page.waitForSelector('#root > div', { timeout: 15000 });

      // 等待 framer-motion 动画完成（最长动画约 1.2s + 缓冲）
      await sleep(2500);

      // 获取渲染后的完整 HTML
      const html = await page.content();

      // 写入文件
      const filePath =
        route === '/' ? join(DIST_DIR, 'index.html') : join(DIST_DIR, route, 'index.html');
      mkdirSync(dirname(filePath), { recursive: true });
      writeFileSync(filePath, html);

      // 统计文本内容量（验证 SEO 效果）
      const textContent = await page.evaluate(() => {
        return document.querySelector('#root')?.innerText?.length || 0;
      });

      console.log(`  ✓ 已写入 ${filePath} (root 内文本: ${textContent} 字符)\n`);

      await page.close();
    }
  } finally {
    await browser.close();
    server.kill();
    console.log('✓ 预渲染完成，浏览器和服务器已关闭');
  }
}

main().catch((err) => {
  console.error('\n❌ 预渲染失败:', err.message);
  process.exit(1);
});
