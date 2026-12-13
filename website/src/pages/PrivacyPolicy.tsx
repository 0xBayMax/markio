import { useEffect } from 'react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { GITHUB_REPO, ISSUES_URL, SITE_URL } from '@/config';

const PAGE_TITLE = "隐私政策 | Markio";
const PAGE_DESCRIPTION = "Markio 隐私政策：官网不收集账户信息；Markio 桌面版在你的电脑上本地运行，处理数据只会发往你自行配置的模型服务商，使用本地模型时数据不离开本机。";

export function PrivacyPolicy() {
  useEffect(() => {
    // 设置本页的 title / description / canonical（预渲染时会写进静态 HTML），离开时还原
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const prev = {
      title: document.title,
      canonical: canonical?.href,
      description: description?.content,
    };

    document.title = PAGE_TITLE;
    canonical?.setAttribute('href', `${SITE_URL}/privacy`);
    description?.setAttribute('content', PAGE_DESCRIPTION);
    window.scrollTo(0, 0);

    return () => {
      document.title = prev.title;
      if (prev.canonical) canonical?.setAttribute('href', prev.canonical);
      if (prev.description) description?.setAttribute('content', prev.description);
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#0B0B0C] font-sans selection:bg-[#F08D01] selection:text-[#0B0B0C]">
      <Navbar />
      <main className="pt-44 pb-20 max-w-[800px] mx-auto px-6">
        <div className="mb-12">
          <h1 className="text-3xl md:text-5xl font-bold text-[#F7F2E9] mb-4 font-display">隐私政策</h1>
          <p className="text-[#59595a]">最后更新日期：2026 年 12 月</p>
        </div>

        <div className="space-y-8 text-[#F7F2E9] leading-relaxed">
          <section>
            <h2 className="text-2xl font-bold mb-4 text-[#F08D01]">1. 适用范围</h2>
            <p className="mb-4 text-[#59595a]">
              本政策适用于 Markio 官网（www.markio.pro）以及 Markio 开源桌面版。Markio 云端版已停止服务，现以开源桌面版继续提供。
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold mb-4 text-[#F08D01]">2. 官网</h2>
            <ul className="list-disc pl-6 space-y-2 text-[#59595a]">
              <li><strong className="text-[#F7F2E9]">不收集账户信息：</strong> 官网是纯静态页面，没有注册、登录或支付功能，不要求你提供任何个人信息。</li>
              <li><strong className="text-[#F7F2E9]">不做追踪：</strong> 官网不使用 Cookie，也没有接入第三方统计或广告追踪脚本。</li>
              <li><strong className="text-[#F7F2E9]">服务器日志：</strong> 与绝大多数网站一样，托管官网的服务器可能会记录常规访问日志（如 IP 地址、浏览器类型、访问时间），仅用于保障网站正常运行与安全。</li>
              <li><strong className="text-[#F7F2E9]">外部链接：</strong> 下载按钮和源码链接会跳转到 GitHub，届时适用 GitHub 的隐私政策。</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold mb-4 text-[#F08D01]">3. 桌面版</h2>
            <p className="mb-4 text-[#59595a]">
              Markio 桌面版在你的电脑上本地运行。Markio 没有服务器，使用桌面版不需要注册账号，你处理的音视频文件不会上传给 Markio。
            </p>
            <ul className="list-disc pl-6 space-y-2 text-[#59595a]">
              <li><strong className="text-[#F7F2E9]">使用你自己的 API Key 时：</strong> 处理所需的数据（如音频、逐字稿文本）会从你的电脑直接发送到你在设置中配置的模型服务商（例如 OpenAI、DeepSeek 等 OpenAI 兼容服务），不经过 Markio。服务商如何处理这些数据，以该服务商自己的隐私政策和服务条款为准，请在使用前自行了解。</li>
              <li><strong className="text-[#F7F2E9]">使用本地模型时：</strong> 转写（本地 Whisper）和翻译、整理（Ollama / LM Studio 等本地大模型）都在你的电脑上完成，数据不离开本机。</li>
              <li><strong className="text-[#F7F2E9]">处理视频链接时：</strong> 桌面版会从对应的视频网站（如 YouTube、B 站）直接获取音视频，这一过程同样发生在你的电脑与该网站之间。</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold mb-4 text-[#F08D01]">4. 开源与核查</h2>
            <p className="mb-4 text-[#59595a]">
              Markio 的全部源代码以 AGPL-3.0 协议公开在 <a href={GITHUB_REPO} target="_blank" rel="noreferrer" className="text-[#F08D01] hover:underline">GitHub</a>，你可以自行检查程序如何处理数据。软件的使用与分发遵循 AGPL-3.0 开源协议。
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold mb-4 text-[#F08D01]">5. 政策更新与联系</h2>
            <p className="mb-4 text-[#59595a]">
              本政策如有更新，会在本页面发布并修改上方的更新日期。如有疑问，欢迎在 GitHub 上 <a href={ISSUES_URL} target="_blank" rel="noreferrer" className="text-[#F08D01] hover:underline">提交 Issue</a>。
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
