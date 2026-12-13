import { motion } from 'framer-motion';
import { Shield, ServerOff, Send, HardDrive, Code } from 'lucide-react';

const privacyFeatures = [
  {
    icon: <ServerOff className="w-5 h-5 text-[#00503E]" />,
    title: "Markio 没有服务器",
    desc: "桌面版不依赖任何 Markio 云端服务，也不需要注册账号。你的文件不会上传给 Markio，文件和处理结果都保存在你自己的电脑上。"
  },
  {
    icon: <Send className="w-5 h-5 text-[#00503E]" />,
    title: "只发给你配置的服务商",
    desc: "使用 API Key 时，处理所需的内容从你的电脑直接发送到你在设置里配置的模型服务商，中间不经过 Markio。"
  },
  {
    icon: <HardDrive className="w-5 h-5 text-[#00503E]" />,
    title: "本地模型完全不出本机",
    desc: "使用本地 Whisper 和 Ollama / LM Studio 时，音视频和文字全程不离开你的电脑，断网也能用。"
  },
  {
    icon: <Code className="w-5 h-5 text-[#00503E]" />,
    title: "开源，可自行核查",
    desc: "全部代码以 AGPL-3.0 协议公开在 GitHub，数据流向可以逐行检查，不需要相信任何承诺。"
  }
];

export function PrivacySection() {
  return (
    <section id="privacy" className="py-32 bg-[#0B0B0C] relative border-t border-[#2b2b2e] overflow-hidden">
      {/* Security Theme Background Glow */}
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-[#00503E] opacity-[0.05] blur-[100px] rounded-full pointer-events-none" />

      <div className="max-w-[1200px] mx-auto px-6 relative z-10">

        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-20">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-sm bg-[#00503E]/10 border border-[#00503E]/30 mb-6">
            <Shield className="w-4 h-4 text-[#00503E]" />
            <span className="text-[#F7F2E9] text-xs font-mono tracking-wider">数据隐私</span>
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-[#F7F2E9] mb-6 font-display">你的数据，留在你的电脑上</h2>
          <p className="text-[#59595a] text-lg">
            Markio 在本机运行，没有 Markio 服务器。<br/>数据只会发给你自己选择的模型服务商；用本地模型时，数据完全不出本机。
          </p>
        </div>

        {/* Visual Data Flow */}
        <div className="mb-24 flex justify-center">
          <div className="flex flex-col md:flex-row items-center space-y-4 md:space-y-0 md:space-x-8">
            <div className="px-6 py-4 bg-[#141416] border border-[#2b2b2e] rounded-sm text-[#F7F2E9] font-mono text-sm">你的文件</div>
            <div className="w-[1px] h-8 md:w-16 md:h-[1px] bg-gradient-to-b md:bg-gradient-to-r from-[#2b2b2e] to-[#00503E]" />
            <div className="px-6 py-4 bg-[#00503E]/10 border border-[#00503E]/30 rounded-sm text-[#F7F2E9] font-mono text-sm flex items-center">
              <HardDrive className="w-4 h-4 mr-2 text-[#00503E]" /> Markio · 本机运行
            </div>
            <div className="w-[1px] h-8 md:w-16 md:h-[1px] bg-gradient-to-b md:bg-gradient-to-r from-[#00503E] to-[#F08D01]" />
            <div className="px-6 py-4 bg-[#F08D01]/10 border border-[#F08D01]/30 rounded-sm text-[#F7F2E9] font-mono text-sm text-center">
              你配置的服务商<span className="text-[#59595a]"> 或 </span>本地模型
            </div>
          </div>
        </div>

        {/* Core Capabilities */}
        <div className="grid md:grid-cols-2 gap-6">
          {privacyFeatures.map((feat, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
              className="bg-[#141416] border border-[#2b2b2e] p-8 rounded-sm hover:border-[#00503E]/50 transition-colors"
            >
              <div className="w-10 h-10 rounded-sm bg-[#00503E]/10 flex items-center justify-center mb-6">
                {feat.icon}
              </div>
              <h3 className="text-xl font-bold text-[#F7F2E9] mb-3">{feat.title}</h3>
              <p className="text-[#59595a] leading-relaxed">{feat.desc}</p>
            </motion.div>
          ))}
        </div>

      </div>
    </section>
  );
}
