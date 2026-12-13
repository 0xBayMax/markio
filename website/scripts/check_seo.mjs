// SEO 检查脚本：验证预渲染后的 HTML 是否包含可索引内容
import { readFileSync, existsSync } from 'node:fs';

const files = [
  ['dist/index.html', '/'],
  ['dist/privacy/index.html', '/privacy'],
];

for (const [file, route] of files) {
  if (!existsSync(file)) {
    console.log(`\n[${route}] ✗ 文件不存在: ${file}`);
    continue;
  }

  const html = readFileSync(file, 'utf-8');

  // 提取 root div 内容（Vite 会把入口 script 放进 head，root 之后可能直接是 </body>）
  const rootMatch = html.match(/<div id="root">(.*?)<\/div>\s*(?:<script|<!--|<\/body>)/s);
  const rootContent = rootMatch ? rootMatch[1] : '';

  // 纯文本
  const text = rootContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  console.log(`\n========================================`);
  console.log(`路由: ${route}  文件: ${file}`);
  console.log(`========================================`);
  console.log(`HTML 总大小: ${html.length} 字节`);
  console.log(`root 内纯文本: ${text.length} 字符`);
  console.log(`\n--- 前 400 字符 ---`);
  console.log(text.slice(0, 400));

  // 关键词检查（仅首页）
  if (route === '/') {
    const keywords = ['音视频转文字', '开源', 'AGPL-3.0', 'GitHub', '逐字稿', 'SRT', '本地', '云端版已停止服务', '常见问题', '蜀ICP备2025152162号-3'];
    console.log(`\n--- 关键词检查 ---`);
    for (const kw of keywords) {
      console.log(`  ${text.includes(kw) ? '✓' : '✗'} ${kw}`);
    }
  }
}
