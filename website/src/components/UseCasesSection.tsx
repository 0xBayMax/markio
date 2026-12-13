import { motion } from 'framer-motion';
import { Building2, UserCircle, Mic2, Briefcase } from 'lucide-react';

const useCases = [
  {
    icon: <Building2 className="w-6 h-6 text-[#F08D01]" />,
    title: "企业知识库构建",
    tag: "Enterprise",
    desc: "帮助公司/创业团队将历史会议、内部培训视频快速萃取为有价值的知识库语料，直接赋能内部专属大模型。"
  },
  {
    icon: <UserCircle className="w-6 h-6 text-[#F08D01]" />,
    title: "个人技能萃取",
    tag: "Lifelong Learners",
    desc: "面向购买了大量课程却无暇学习的个人。让 AI 替你“上课”，提取底层逻辑与方法论，形成快速应用于生产的个人技能库。"
  },
  {
    icon: <Mic2 className="w-6 h-6 text-[#F08D01]" />,
    title: "自媒体内容分发",
    tag: "Creators",
    desc: "播客、Vlog 创作者的神器。一键萃取为高质量结构化文章，大幅提升内容产出效率。"
  },
  {
    icon: <Briefcase className="w-6 h-6 text-[#F08D01]" />,
    title: "专业访谈与纪要",
    tag: "Professionals",
    desc: "为记者、研究员及职场精英提供毫无遗漏的会议纪要与逐字稿，告别琐碎的整理工作。"
  }
];

export function UseCasesSection() {
  return (
    <section id="use-cases" className="py-32 bg-[#0B0B0C] relative border-t border-[#2b2b2e]">
      <div className="max-w-[1200px] mx-auto px-6">
        
        <div className="mb-20 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-[#F7F2E9] mb-4">打破形态壁垒，赋能全场景</h2>
          <p className="text-[#59595a] text-lg max-w-2xl mx-auto">
            无论你是独立创作者，还是需要搭建内部大模型的创业团队，<br/>Markio 都能提供完美的非结构化数据处理方案。
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {useCases.map((useCase, idx) => (
            <motion.div 
              key={idx}
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
              className="bg-[#141416] border border-[#2b2b2e] p-8 rounded-sm group hover:border-[#F08D01] transition-colors"
            >
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 rounded-sm bg-[#0B0B0C] border border-[#2b2b2e] flex items-center justify-center">
                  {useCase.icon}
                </div>
                <span className="text-xs font-mono text-[#59595a] bg-[#0B0B0C] px-2 py-1 border border-[#2b2b2e] rounded-sm">
                  {useCase.tag}
                </span>
              </div>
              <h3 className="text-xl font-bold text-[#F7F2E9] mb-3">{useCase.title}</h3>
              <p className="text-[#59595a] leading-relaxed">{useCase.desc}</p>
            </motion.div>
          ))}
        </div>

      </div>
    </section>
  );
}
