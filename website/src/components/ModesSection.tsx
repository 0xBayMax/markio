import { motion } from 'framer-motion';
import { KeyRound, Cpu } from 'lucide-react';

const modes = [
  {
    icon: <KeyRound className="w-6 h-6 text-[#F08D01]" />,
    tag: "API Key",
    title: "自带 API Key",
    desc: "在设置里填入任意 OpenAI 兼容服务的接口地址和 API Key 即可使用。不占用本机算力，费用由你和服务商直接结算，Markio 不经手。",
    chips: ["OpenAI", "DeepSeek", "MiniMax", "OpenRouter", "硅基流动", "其他 OpenAI 兼容服务"]
  },
  {
    icon: <Cpu className="w-6 h-6 text-[#F08D01]" />,
    tag: "Local",
    title: "本地算力",
    desc: "用本地 Whisper 模型转写，配合 Ollama 或 LM Studio 运行的本地大模型完成翻译和整理。全程在本机完成，可以完全离线（首次使用需联网下载模型）。",
    chips: ["Whisper", "Ollama", "LM Studio", "可完全离线"]
  }
];

export function ModesSection() {
  return (
    <section id="modes" className="py-32 bg-[#0B0B0C] relative border-t border-[#2b2b2e]">
      <div className="max-w-[1200px] mx-auto px-6">

        <div className="mb-20 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-[#F7F2E9] mb-4 font-display">两种运行方式，按需选择</h2>
          <p className="text-[#59595a] text-lg max-w-2xl mx-auto">
            已经有模型服务，就填上自己的 API Key；<br/>更在意隐私或需要离线，就把一切交给本机。
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {modes.map((mode, idx) => (
            <motion.div
              key={mode.tag}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
              className="bg-[#141416] border border-[#2b2b2e] p-8 rounded-sm flex flex-col hover:border-[#F08D01] transition-colors"
            >
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 rounded-sm bg-[#0B0B0C] border border-[#2b2b2e] flex items-center justify-center">
                  {mode.icon}
                </div>
                <span className="text-xs font-mono text-[#59595a] bg-[#0B0B0C] px-2 py-1 border border-[#2b2b2e] rounded-sm">
                  {mode.tag}
                </span>
              </div>
              <h3 className="text-xl font-bold text-[#F7F2E9] mb-3">{mode.title}</h3>
              <p className="text-[#59595a] leading-relaxed mb-6">{mode.desc}</p>
              <div className="mt-auto flex flex-wrap gap-2">
                {mode.chips.map((chip) => (
                  <span key={chip} className="text-xs font-mono text-[#F7F2E9] bg-[#0B0B0C] px-2 py-1 border border-[#2b2b2e] rounded-sm">
                    {chip}
                  </span>
                ))}
              </div>
            </motion.div>
          ))}
        </div>

      </div>
    </section>
  );
}
