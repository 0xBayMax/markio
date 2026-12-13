import { motion } from 'framer-motion';
import { Download, ChevronRight } from 'lucide-react';
import { DOWNLOAD_MAC_ARM64, DOWNLOAD_WIN_X64, GITHUB_REPO, RELEASES_URL } from '@/config';

const steps = [
  {
    no: "01",
    title: "下载安装",
    desc: "下载对应系统的安装包。macOS 打开 .dmg 后把 Markio 拖进「应用程序」；Windows 解压 .zip 后即可运行。"
  },
  {
    no: "02",
    title: "配置模型",
    desc: "打开设置，填入 OpenAI 兼容服务的接口地址和 API Key，或者选择本地模型。"
  },
  {
    no: "03",
    title: "拖入文件开始",
    desc: "把音视频文件拖进窗口，或粘贴视频链接，等待逐字稿、字幕和文章生成。"
  }
];

const downloads = [
  {
    os: "macOS",
    arch: "Apple Silicon（M 系列芯片）",
    file: "Markio-macOS-arm64.dmg",
    href: DOWNLOAD_MAC_ARM64,
    cta: "下载 macOS 版"
  },
  {
    os: "Windows",
    arch: "x64（64 位）",
    file: "Markio-Windows-x64.zip",
    href: DOWNLOAD_WIN_X64,
    cta: "下载 Windows 版"
  }
];

export function DownloadSection() {
  return (
    <section id="download" className="py-32 bg-[#0B0B0C] relative border-t border-[#2b2b2e]">
      <div className="max-w-[1200px] mx-auto px-6">

        <div className="mb-20 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-[#F7F2E9] mb-4 font-display">三步上手</h2>
          <p className="text-[#59595a] text-lg">免费下载，不用注册，几分钟就能开始。</p>
        </div>

        {/* Steps */}
        <div className="grid md:grid-cols-3 gap-6 mb-16">
          {steps.map((step, idx) => (
            <motion.div
              key={step.no}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
              className="bg-[#141416] border border-[#2b2b2e] p-8 rounded-sm"
            >
              <div className="font-mono text-sm text-[#F08D01] mb-6">{step.no}</div>
              <h3 className="text-xl font-bold text-[#F7F2E9] mb-3">{step.title}</h3>
              <p className="text-[#59595a] leading-relaxed">{step.desc}</p>
            </motion.div>
          ))}
        </div>

        {/* Downloads */}
        <div className="grid md:grid-cols-2 gap-6 mb-10">
          {downloads.map((item) => (
            <div
              key={item.os}
              className="bg-[#141416] border border-[#2b2b2e] p-8 rounded-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 hover:border-[#F08D01] transition-colors"
            >
              <div>
                <h3 className="text-2xl font-bold text-[#F7F2E9] mb-1">{item.os}</h3>
                <p className="text-[#59595a] text-sm mb-1">{item.arch}</p>
                <p className="font-mono text-xs text-[#59595a]">{item.file}</p>
              </div>
              <a
                href={item.href}
                className="inline-flex items-center justify-center px-5 py-3 bg-[#F08D01] hover:bg-[#E8551A] text-[#0B0B0C] font-medium text-sm rounded-sm transition-colors whitespace-nowrap"
              >
                <Download className="mr-2 w-4 h-4" />
                {item.cta}
              </a>
            </div>
          ))}
        </div>

        <div className="flex flex-col md:flex-row items-center justify-center gap-x-8 gap-y-3 text-sm">
          <span className="text-[#59595a]">Markio 免费开源，以 AGPL-3.0 协议发布。</span>
          <a href={RELEASES_URL} target="_blank" rel="noreferrer" className="group inline-flex items-center text-[#F7F2E9] hover:text-[#F08D01] transition-colors">
            全部版本与源码包
            <ChevronRight className="ml-1 w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </a>
          <a href={GITHUB_REPO} target="_blank" rel="noreferrer" className="group inline-flex items-center text-[#F7F2E9] hover:text-[#F08D01] transition-colors">
            在 GitHub 查看源码
            <ChevronRight className="ml-1 w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </a>
        </div>

      </div>
    </section>
  );
}
