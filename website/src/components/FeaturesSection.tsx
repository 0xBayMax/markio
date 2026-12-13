import { Fragment } from 'react';
import { motion } from 'framer-motion';
import { Link2, FileText, Languages, BrainCircuit } from 'lucide-react';

// 处理流程：后两步可选
const pipeline = [
  { label: '文件 / 视频链接', optional: false },
  { label: '转写', optional: false },
  { label: '翻译成中文', optional: true },
  { label: '整理成文章', optional: true },
];

const features = [
  {
    icon: <Link2 className="w-6 h-6 text-[#F08D01]" />,
    title: "本地文件与视频链接",
    description: "把本地音视频文件拖进窗口即可开始；也可以粘贴 YouTube、B 站等网站的视频链接，基于 yt-dlp 自动获取音视频。"
  },
  {
    icon: <FileText className="w-6 h-6 text-[#F08D01]" />,
    title: "逐字稿与 SRT 字幕",
    description: "转写结果输出为 Markdown 逐字稿和 SRT 字幕文件，方便阅读和检索，也可以直接导入剪辑软件使用。"
  },
  {
    icon: <Languages className="w-6 h-6 text-[#F08D01]" />,
    title: "可选：翻译成中文",
    description: "外语内容可以翻译成中文，看海外课程、听外文播客、整理外文访谈都更省力。"
  },
  {
    icon: <BrainCircuit className="w-6 h-6 text-[#F08D01]" />,
    title: "可选：整理成结构化文章",
    description: "用大模型把冗长的逐字稿整理成有标题、分段和要点的文章，同样以 Markdown 输出，可以直接放进笔记或知识库。"
  }
];

export function FeaturesSection() {
  return (
    <section id="features" className="py-32 bg-[#0B0B0C] relative border-t border-[#2b2b2e]">
      <div className="max-w-[1200px] mx-auto px-6">

        <div className="mb-16 md:w-2/3">
          <h2 className="text-3xl md:text-4xl font-bold text-[#F7F2E9] mb-4 font-display">从音视频到文章<br/>一条流程走完</h2>
          <p className="text-[#59595a] text-lg">
            拖入文件或粘贴链接，Markio 先转写出逐字稿和字幕，再按需翻译、整理成文章。
          </p>
        </div>

        {/* 处理流程示意 */}
        <div className="mb-20 flex flex-col md:flex-row items-center md:justify-start gap-4 md:gap-0">
          {pipeline.map((step, idx) => (
            <Fragment key={step.label}>
              {idx > 0 && (
                <div className="w-[1px] h-6 md:w-12 md:h-[1px] bg-gradient-to-b md:bg-gradient-to-r from-[#2b2b2e] to-[#F08D01]" />
              )}
              <div className={`px-5 py-3 rounded-sm font-mono text-sm text-[#F7F2E9] border ${
                step.optional ? 'bg-[#141416] border-dashed border-[#59595a]' : 'bg-[#F08D01]/10 border-[#F08D01]/30'
              }`}>
                {step.label}
                {step.optional && <span className="ml-2 text-xs text-[#59595a]">可选</span>}
              </div>
            </Fragment>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-8 lg:gap-12">
          {features.map((feature, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-100px" }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
              className="flex items-start space-x-6 group"
            >
              <div className="w-12 h-12 rounded-sm bg-[#141416] border border-[#2b2b2e] flex items-center justify-center flex-shrink-0 group-hover:border-[#F08D01] transition-colors">
                {feature.icon}
              </div>
              <div>
                <h3 className="text-xl font-bold text-[#F7F2E9] mb-3">{feature.title}</h3>
                <p className="text-[#59595a] leading-relaxed">{feature.description}</p>
              </div>
            </motion.div>
          ))}
        </div>

      </div>
    </section>
  );
}
