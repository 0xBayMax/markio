import React, { useState } from 'react';
import { Info, ChevronDown, ChevronUp } from 'lucide-react';

export const LanguageReminder: React.FC = () => {
  const [isExpanded, setIsExpanded] = useState(false);

  const coreLanguages = ['中文', '英语', '日语', '韩语'];
  const extraLanguages = [
    '西班牙语', '法语', '德语', '意大利语', '葡萄牙语', 
    '俄语', '荷兰语', '土耳其语', '印尼语'
  ];

  return (
    <div className="bg-muted/30 border border-border rounded-sm px-3 py-2 transition-all duration-200">
      <div className="flex items-start sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-2">
          <div className="mt-0.5 sm:mt-0 text-muted-foreground flex-shrink-0">
            <Info size={14} />
          </div>
          <div className="text-xs text-foreground">
            <span className="font-medium">支持语言：</span>
            {coreLanguages.join('、')}
            {!isExpanded && <span className="text-muted-foreground ml-1">等多国语言</span>}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors flex-shrink-0 mt-0.5 sm:mt-0"
        >
          {isExpanded ? (
            <>收起 <ChevronUp size={12} /></>
          ) : (
            <>查看全部 <ChevronDown size={12} /></>
          )}
        </button>
      </div>
      
      {isExpanded && (
        <div className="mt-2 pl-6 text-xs text-muted-foreground border-t border-border/50 pt-2">
          <p className="mb-1">除了上述核心语言外，Markio 对以下语言同样具备出色的识别与萃取能力：</p>
          <p className="font-medium text-foreground">{extraLanguages.join('、')}</p>
          <p className="mt-1 text-[10px] opacity-80">
            * 注：对于未列出的其他小语种，识别稳定性暂不作保证。
          </p>
        </div>
      )}
    </div>
  );
};
