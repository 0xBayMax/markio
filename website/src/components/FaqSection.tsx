import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { ISSUES_URL } from '@/config';

const faqs: { q: string; a: ReactNode }[] = [
  {
    q: "macOS 提示「无法验证开发者」或「无法打开 Markio」怎么办？",
    a: (
      <>
        这是因为安装包没有经过 Apple 公证，并不代表程序有问题。有两种方法放行（只需操作一次）：
        <ol className="list-decimal pl-6 mt-3 space-y-2">
          <li>在「应用程序」文件夹里<strong className="text-[#F7F2E9]">右键点击 Markio → 选择「打开」</strong>，在弹出的对话框中再点「打开」。</li>
          <li>或者打开<strong className="text-[#F7F2E9]">「系统设置 → 隐私与安全性」</strong>，在页面下方找到关于 Markio 的提示，点击<strong className="text-[#F7F2E9]">「仍要打开」</strong>。较新版本的 macOS 上右键打开可能不再出现放行按钮，请使用这种方法。</li>
        </ol>
      </>
    )
  },
  {
    q: "Windows 弹出 SmartScreen「Windows 已保护你的电脑」怎么办？",
    a: (
      <>
        这是因为程序没有使用付费的代码签名证书，SmartScreen 会对它给出提示。点击提示中的<strong className="text-[#F7F2E9]">「更多信息」</strong>，再点<strong className="text-[#F7F2E9]">「仍要运行」</strong>即可。
      </>
    )
  },
  {
    q: "使用时需要联网吗？",
    a: (
      <>
        使用本地模型（本地 Whisper + Ollama / LM Studio）时可以完全离线运行，但<strong className="text-[#F7F2E9]">首次需要联网下载模型</strong>。使用 API Key 调用在线服务、或处理 YouTube / B 站等视频链接时需要联网。
      </>
    )
  },
  {
    q: "Markio 真的免费吗？",
    a: (
      <>
        是的。Markio 是基于 AGPL-3.0 协议的开源软件，下载和使用都不收费，也不需要注册账号。如果你使用第三方模型服务，相应费用由你和服务商直接结算；使用本地模型则不需要额外付费。
      </>
    )
  },
  {
    q: "遇到问题或有功能建议，去哪里反馈？",
    a: (
      <>
        欢迎在 GitHub 上<a href={ISSUES_URL} target="_blank" rel="noreferrer" className="text-[#F08D01] hover:underline">提交 Issue</a>，也欢迎直接提交代码。
      </>
    )
  }
];

export function FaqSection() {
  return (
    <section id="faq" className="py-32 bg-[#0B0B0C] relative border-t border-[#2b2b2e]">
      <div className="max-w-3xl mx-auto px-6">
        <h2 className="text-3xl md:text-4xl font-bold text-[#F7F2E9] mb-12 text-center font-display">常见问题</h2>
        {/* 使用原生 details：答案始终在 HTML 中，预渲染后搜索引擎也能抓到 */}
        <div className="space-y-4">
          {faqs.map((faq, idx) => (
            <details
              key={faq.q}
              open={idx === 0}
              className="group bg-[#141416] border border-[#2b2b2e] rounded-sm overflow-hidden"
            >
              <summary className="w-full px-6 py-5 flex items-center justify-between text-left cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                <span className="font-medium text-[#F7F2E9] pr-4">{faq.q}</span>
                <ChevronDown className="w-5 h-5 flex-shrink-0 text-[#59595a] transition-transform duration-300 group-open:rotate-180" />
              </summary>
              <div className="px-6 pb-5 text-[#59595a] leading-relaxed border-t border-[#2b2b2e] pt-4 mt-2">
                {faq.a}
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
