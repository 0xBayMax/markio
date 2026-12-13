import { motion } from 'framer-motion';
import { Download, FileVideo, FileText, Captions, ChevronRight } from 'lucide-react';
import { DOWNLOAD_MAC_ARM64, DOWNLOAD_WIN_X64, GITHUB_REPO, RELEASES_URL } from '@/config';

// 固定的波形高度（不用随机数，保证预渲染结果稳定）
const WAVEFORM = [42, 68, 35, 80, 55, 92, 47, 73, 30, 64, 88, 51, 39, 76, 58, 95, 44, 70, 33, 61];

export function HeroSection() {
  return (
    <section className="relative min-h-[100svh] flex items-center justify-center pt-36 pb-16 overflow-hidden bg-[#0B0B0C]">
      {/* Abstract Background Grid */}
      <div className="absolute inset-0 z-0 opacity-20"
           style={{ backgroundImage: 'radial-gradient(#2b2b2e 1px, transparent 1px)', backgroundSize: '32px 32px' }} />

      {/* Subtle Glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[#F08D01] opacity-[0.03] blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-[1200px] mx-auto px-6 z-10 w-full grid lg:grid-cols-2 gap-16 items-center">

        {/* Left: Text Content */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="flex flex-col items-start"
        >
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-sm bg-[#141416] border border-[#2b2b2e] mb-6">
            <span className="w-2 h-2 rounded-full bg-[#F08D01]" />
            <span className="text-[#F7F2E9] text-xs font-mono tracking-wider">免费开源 · AGPL-3.0 · macOS / Windows</span>
          </div>

          <h1 className="text-4xl md:text-5xl xl:text-6xl font-bold text-[#F7F2E9] tracking-tight leading-[1.15] mb-6 font-display">
            开源的音视频转文字<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#E8551A] via-[#F08D01] to-[#F5B500]">与 AI 整理工具</span>
          </h1>

          <p className="text-lg md:text-xl text-[#59595a] mb-10 max-w-lg leading-relaxed">
            Markio 是免费开源的桌面应用。把音视频文件或视频链接转写成逐字稿与字幕，再翻译成中文、整理成结构化文章。用你自己的 API Key，或完全在本机离线运行，数据始终留在你的电脑上。
          </p>

          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-4 mb-6 w-full sm:w-auto">
            <a
              href={DOWNLOAD_MAC_ARM64}
              className="inline-flex items-center justify-center px-6 py-3 bg-[#F7F2E9] text-[#0B0B0C] font-semibold text-lg rounded-sm whitespace-nowrap transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              <Download className="mr-3 w-5 h-5" />
              <span className="flex flex-col items-start leading-tight">
                <span>下载 macOS 版</span>
                <span className="font-mono text-xs font-normal text-[#59595a]">Apple Silicon</span>
              </span>
            </a>
            <a
              href={DOWNLOAD_WIN_X64}
              className="inline-flex items-center justify-center px-6 py-3 bg-[#F7F2E9] text-[#0B0B0C] font-semibold text-lg rounded-sm whitespace-nowrap transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              <Download className="mr-3 w-5 h-5" />
              <span className="flex flex-col items-start leading-tight">
                <span>下载 Windows 版</span>
                <span className="font-mono text-xs font-normal text-[#59595a]">x64</span>
              </span>
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <a href={GITHUB_REPO} target="_blank" rel="noreferrer" className="group inline-flex items-center text-[#F7F2E9] hover:text-[#F08D01] transition-colors">
              在 GitHub 查看源码
              <ChevronRight className="ml-1 w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </a>
            <a href={RELEASES_URL} target="_blank" rel="noreferrer" className="group inline-flex items-center text-[#59595a] hover:text-[#F7F2E9] transition-colors">
              全部版本
              <ChevronRight className="ml-1 w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </a>
          </div>
        </motion.div>

        {/* Right: Abstract Visual UI */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.2, ease: "easeOut" }}
          className="relative hidden lg:block"
        >
          <div className="relative w-full aspect-square max-w-[500px] mx-auto">
            {/* Visual Container */}
            <div className="absolute inset-0 bg-[#141416] border border-[#2b2b2e] rounded-sm shadow-2xl flex flex-col overflow-hidden">

              {/* Fake Window Header */}
              <div className="h-10 border-b border-[#2b2b2e] flex items-center px-4 space-x-2 bg-[#0B0B0C]">
                <div className="w-3 h-3 rounded-full bg-[#59595a]/30" />
                <div className="w-3 h-3 rounded-full bg-[#59595a]/30" />
                <div className="w-3 h-3 rounded-full bg-[#59595a]/30" />
                <span className="pl-3 font-mono text-xs text-[#59595a]">Markio · 本机运行</span>
              </div>

              {/* Fake Content Area */}
              <div className="flex-1 p-6 flex flex-col space-y-6 relative">

                {/* Input Block */}
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.8 }}
                  className="flex items-start space-x-4"
                >
                  <div className="w-10 h-10 rounded-sm bg-[#2b2b2e] flex items-center justify-center flex-shrink-0">
                    <FileVideo className="text-[#F7F2E9] w-5 h-5" />
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="font-mono text-xs text-[#59595a]">访谈录音.mp4 · 00:42:18</div>
                    <div className="h-12 w-full bg-[#2b2b2e]/50 rounded-sm relative overflow-hidden flex items-center px-2">
                      {/* Fake Audio Waveform bars */}
                      <div className="flex items-center space-x-1 w-full h-full opacity-40">
                        {WAVEFORM.map((height, i) => (
                          <div
                            key={i}
                            className="w-1.5 bg-[#F7F2E9] rounded-sm"
                            style={{ height: `${height}%`, opacity: 0.3 + (height / 100) * 0.5 }}
                          />
                        ))}
                      </div>

                      {/* Scanning highlight */}
                      <motion.div
                        animate={{ x: ["-200%", "200%"] }}
                        transition={{
                          repeat: Infinity,
                          duration: 3,
                          ease: "easeInOut",
                          repeatDelay: 0.5
                        }}
                        className="absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-[#F08D01]/40 to-transparent"
                      />

                      {/* Scan line */}
                      <motion.div
                        animate={{ x: ["-200%", "200%"] }}
                        transition={{
                          repeat: Infinity,
                          duration: 3,
                          ease: "easeInOut",
                          repeatDelay: 0.5
                        }}
                        className="absolute inset-y-0 w-[2px] bg-[#F08D01] shadow-[0_0_8px_rgba(240,141,1,0.8)] left-1/4"
                      />
                    </div>
                  </div>
                </motion.div>

                {/* Processing Arrow */}
                <div className="flex justify-center py-2">
                  <motion.div
                    animate={{ y: [0, 5, 0] }}
                    transition={{ repeat: Infinity, duration: 1.5 }}
                  >
                    <div className="w-[1px] h-8 bg-gradient-to-b from-[#F08D01] to-transparent" />
                  </motion.div>
                </div>

                {/* Output Block：Markdown 文章 + 字幕文件 */}
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 1.2 }}
                  className="flex-1 bg-[#0B0B0C] border border-[#2b2b2e] rounded-sm p-4 font-mono text-xs text-[#59595a] relative"
                >
                  <div className="absolute top-2 right-2 flex space-x-2">
                    <FileText className="w-4 h-4 text-[#F08D01]" />
                    <Captions className="w-4 h-4 text-[#F08D01]" />
                  </div>
                  <p className="text-[#F08D01] mb-2"># 访谈整理：本地 AI 工作流</p>
                  <p className="mb-1">## 核心观点</p>
                  <p className="pl-2 text-[#F7F2E9]">- 数据只在自己的电脑上流转</p>
                  <p className="pl-2 text-[#F7F2E9] mb-3">- 转写、翻译、整理一次完成</p>
                  <p className="mb-1">## 逐字稿</p>
                  <p className="pl-2">[00:00:12] 今天我们聊聊……</p>
                  <p className="mt-4 text-[#F08D01]">transcript.md · subtitles.srt</p>
                </motion.div>

              </div>
            </div>
          </div>
        </motion.div>

      </div>
    </section>
  );
}
