import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { Link as LinkIcon, Upload, CheckCircle2, Play, Terminal, CircleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn, parseSafeDate } from '@/lib/utils'
import { api, settingsApi, type AppSettings } from '@/lib/api'
import { LanguageReminder } from '@/components/LanguageReminder'

const ACCEPTED_EXTENSIONS = ['.mp3', '.mp4', '.wav', '.m4a', '.aac', '.flac', '.ogg', '.opus', '.mov', '.mkv', '.webm', '.avi']

const timeOf = (d: Date) => d.toTimeString().split(' ')[0] // HH:MM:SS

// 缓存全局任务的假进度，防止切换页面时进度条倒退
const progressCache: Record<string, number> = {};

const AnimatedProgressBar = ({ taskId, progress, status, phase, animDuration }: { taskId: string | number, progress: number, status: string, phase?: string, animDuration?: number }) => {
  const [displayProgress, setDisplayProgress] = useState(() => {
    const cached = progressCache[taskId];
    if (cached !== undefined && cached > progress && status !== 'completed' && status !== 'failed') {
      return cached;
    }
    return progress;
  });

  useEffect(() => {
    if (displayProgress > 0 && displayProgress < 1) {
      progressCache[taskId] = displayProgress;
    } else if (displayProgress >= 1 || status === 'completed' || status === 'failed') {
      delete progressCache[taskId];
    }
  }, [displayProgress, taskId, status]);

  useEffect(() => {
    setDisplayProgress(prev => {
      // 如果后端真实进度超过了前端展示的假进度，则立即同步
      if (progress > prev) {
        return progress;
      }
      return prev;
    });
  }, [progress]);

  useEffect(() => {
    if (status === 'failed') return;

    // 外部控制的动画阶段
    if (phase) {
      if (phase === 'finished') {
        setDisplayProgress(1);
        return;
      }
      if (phase === 'animating' && animDuration) {
        // 在 animDuration 内平滑涨到 1
        let currentDisplay = displayProgress;
        const interval = 50;
        const remaining = 1 - currentDisplay;
        const steps = animDuration / interval;
        const increment = remaining / steps;
        
        const timer = setInterval(() => {
          currentDisplay += increment;
          if (currentDisplay >= 1) {
            currentDisplay = 1;
            clearInterval(timer);
          }
          setDisplayProgress(currentDisplay);
        }, interval);
        return () => clearInterval(timer);
      }
    } else {
      // 兼容旧逻辑
      if (status === 'completed') {
        setDisplayProgress(1);
        return;
      }
    }

    // 利用 taskId 生成一个伪随机的速率因子 (0.8 到 1.5 之间)，打破多任务并发时的视觉同步感
    const speedFactor = 0.8 + ((Number(taskId) * 13) % 70) / 100;
    
    // 每 200ms 往前慢慢涨，最多涨当前真实进度 + 25% (0.25)，不超过 99%
    const timer = setInterval(() => {
      setDisplayProgress(prev => {
        const maxFake = Math.min(progress + 0.25, 0.99);
        if (prev < maxFake) {
          return Math.min(prev + (0.001 * speedFactor), maxFake);
        }
        return prev;
      });
    }, 200);

    return () => clearInterval(timer);
  }, [progress, status, phase, animDuration]);

  return (
    <div className="mt-4 h-1.5 w-full bg-muted rounded-full overflow-hidden">
      <div 
        className="h-full bg-gradient-sunset transition-all duration-500 ease-out relative overflow-hidden" 
        style={{ width: `${displayProgress * 100}%` }}
      >
        <div className="absolute top-0 bottom-0 w-full bg-gradient-to-r from-transparent via-white/40 to-transparent animate-sweep"></div>
      </div>
    </div>
  );
};

const typedCache: Record<string, boolean> = {};

const TypewriterLine = ({ taskId, logIdx, time, msg, isTyping }: { taskId?: string | number, logIdx?: number, time: string, msg: string, isTyping: boolean }) => {
  const cacheKey = taskId && logIdx !== undefined ? `${taskId}-${logIdx}-${msg}` : null;

  const [displayedText, setDisplayedText] = useState(() => {
    if (!isTyping) return msg;
    if (cacheKey && typedCache[cacheKey]) return msg;
    return '';
  });
  
  const textRef = React.useRef(displayedText);

  useEffect(() => {
    if (!isTyping) {
      setDisplayedText(msg);
      if (cacheKey) typedCache[cacheKey] = true;
      return;
    }

    if (cacheKey && typedCache[cacheKey]) {
      setDisplayedText(msg);
      return;
    }

    if (!msg.startsWith(textRef.current)) {
       textRef.current = '';
    }

    const timer = setInterval(() => {
      if (textRef.current.length < msg.length) {
        textRef.current = msg.slice(0, textRef.current.length + 1);
        setDisplayedText(textRef.current);
      } else {
        if (cacheKey) typedCache[cacheKey] = true;
        clearInterval(timer);
      }
    }, 30); // 打字速度

    return () => clearInterval(timer);
  }, [msg, isTyping, cacheKey]);

  return (
    <p className="text-[#166600] dark:text-green-400/80 transition-colors m-0">
      [{time}] {displayedText}
    </p>
  );
};

const ActiveTaskCard = ({ task, onRemove }: { task: any, onRemove: (id: string) => void }) => {
  const [phase, setPhase] = useState<'running' | 'animating' | 'finished'>('running');
  const [animDuration] = useState(() => 1000 + Math.random() * 1000); // 1-2s

  // 运行日志：记录后端每一步的真实状态说明（时间为本机观察到该状态的时间）
  const [logs, setLogs] = useState<{ time: string; msg: string }[]>(() => [
    { time: timeOf(parseSafeDate(task.created_at)), msg: '任务已创建，在本机处理' },
  ]);

  useEffect(() => {
    const msg = task.status === 'failed'
      ? `[ERROR] ${task.error_message || '未知异常'}`
      : task.message
    if (!msg) return
    setLogs(prev => prev[prev.length - 1]?.msg === msg ? prev : [...prev, { time: timeOf(new Date()), msg }])
  }, [task.message, task.status, task.error_message]);

  useEffect(() => {
    if ((task.status === 'completed' || task.status === 'failed') && phase === 'running') {
      if (task.status === 'completed') {
        setPhase('animating');
        setTimeout(() => {
          setPhase('finished');
          setTimeout(() => {
            onRemove(task.id);
          }, 2000 + Math.random() * 1000); // 2-3s
        }, animDuration);
      } else {
        // 失败的任务多停留一会儿，方便看清错误原因
        setPhase('finished');
        setTimeout(() => {
          onRemove(task.id);
        }, 8000);
      }
    }
  }, [task.status, phase, animDuration, onRemove, task.id]);

  const displayStatusText = () => {
    if (phase === 'animating') return '收尾中';
    if (phase === 'finished') return task.status === 'failed' ? '失败' : '已完成';
    return {
      pending: '排队中',
      downloading: '获取中',
      extracting_audio: '提取音频中',
      transcribing: '转写中',
      processing: '整理中',
      completed: '已完成',
      failed: '失败'
    }[task.status as string] || task.status;
  };

  const isCompleted = phase === 'finished' && task.status === 'completed';
  const statusColor = isCompleted ? 'text-green-500 font-bold' : task.status === 'failed' ? 'text-red-500 font-bold' : 'text-muted-foreground';

  return (
    <div className="border border-border rounded-sm overflow-hidden flex flex-col">
      <div className="p-4 bg-background border-b border-border">
        <div className="flex justify-between items-start mb-2">
          <span className="font-mono text-xs font-bold text-brand">
            MARKIO-{task.id.toString().padStart(6, '0')}
          </span>
          <span className={cn("text-xs font-medium uppercase tracking-wider", statusColor, phase !== 'finished' && "animate-pulse")}>
            {displayStatusText()}
          </span>
        </div>
        <p className="text-sm font-medium truncate" title={task.project_name || task.source_url || '未命名项目'}>
          {task.project_name || task.source_url || '未命名项目'}
        </p>
        
        <AnimatedProgressBar 
          taskId={task.id}
          progress={task.progress || 0} 
          status={task.status} 
          phase={phase}
          animDuration={animDuration}
        />
      </div>
      
      <div className="flex flex-col h-32 transition-colors rounded-sm overflow-hidden border border-border dark:border-transparent" style={{ backgroundColor: 'var(--color-muted)' }}>
        <div className="flex items-center gap-2 p-3 pb-2 border-b border-border/50 dark:border-white/5 text-muted-foreground dark:text-[#59595a] text-xs font-mono shrink-0 transition-colors">
          <Terminal size={12} />
          <span>实时运行日志</span>
        </div>
        <div className="p-3 pt-2 text-xs font-mono overflow-y-auto flex-1 flex flex-col justify-end transition-colors" style={{ backgroundColor: 'transparent' }}>
          <div className="space-y-1 mt-auto">
            {logs.map((log, idx) => (
              <TypewriterLine 
                key={idx} 
                taskId={task.id}
                logIdx={idx}
                time={log.time} 
                msg={log.msg} 
                isTyping={idx === logs.length - 1 && phase !== 'finished'} 
              />
            ))}
            {phase !== 'finished' && (
              <p className="font-bold text-[#166600] dark:text-white animate-pulse transition-colors">_</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const DEFAULT_OPTIONS = {
  generate_srt: false,
  generate_transcript: true,
  translation: false,
  article_generation: true
}

const OPTION_LABELS: Record<string, { label: string, hint: string }> = {
  generate_srt: { label: '生成 SRT 字幕', hint: '带时间轴的字幕文件' },
  generate_transcript: { label: '萃取原生逐字稿', hint: 'Markdown 格式，一行一句' },
  translation: { label: '萃取翻译逐字稿', hint: '需要大模型 · 翻译为中文' },
  article_generation: { label: '撰写结构化文章', hint: '需要大模型 · 整理成书面文章' },
}

export function Dashboard() {
  const [activeTab, setActiveTab] = useState<'link' | 'upload'>('upload')
  const [url, setUrl] = useState('')
  const [projectName, setProjectName] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [isParsingLink, setIsParsingLink] = useState(false)
  const [cfg, setCfg] = useState<AppSettings | null>(null)

  const [options, setOptions] = useState(DEFAULT_OPTIONS)

  const [activeTasks, setActiveTasks] = useState<any[]>([])

  useEffect(() => {
    settingsApi.get().then(setCfg).catch(() => {})
  }, [])

  const handleRemoveActiveTask = React.useCallback((taskId: string) => {
    setActiveTasks(prev => prev.filter(t => t.id !== taskId));
  }, []);

  // 获取正在运行的任务
  const fetchActiveTasks = async () => {
    try {
      const res = await api.get('/tasks/')
      setActiveTasks(prevTasks => {
        const nextTasks = []
        for (const t of res.data) {
          const isRunning = t.status !== 'completed' && t.status !== 'failed'
          // 已完成/失败但前端列表里还有，说明正处于收尾动画阶段，需要保留
          if (isRunning || prevTasks.find(pt => pt.id === t.id)) {
            nextTasks.push(t)
          }
        }
        return nextTasks
      })
    } catch (error) {
      console.error('Failed to fetch active tasks:', error)
    }
  }

  // 轮询活跃任务状态（本地接口，轮询间隔可以短一些）
  useEffect(() => {
    fetchActiveTasks()
    const interval = setInterval(fetchActiveTasks, 2000)
    return () => clearInterval(interval)
  }, [])

  // 输入链接失焦时解析标题，自动填写项目名称
  const handleUrlBlur = async () => {
    if (!url) return

    // 如果没有带协议头，自动补上 https://，防止 yt-dlp 解析失败
    let finalUrl = url
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      finalUrl = 'https://' + url
      setUrl(finalUrl)
    }

    setIsParsingLink(true)
    try {
      const res = await api.get(`/tasks/estimate-duration?url=${encodeURIComponent(finalUrl)}`)
      if (res.data?.title && !projectName) {
        setProjectName(res.data.title)
      }
    } catch (error) {
      console.error('Failed to parse link:', error)
      toast.error('无法解析该链接，请确认链接有效且是 yt-dlp 支持的网站')
    } finally {
      setIsParsingLink(false)
    }
  }

  const processFile = (file: File | undefined) => {
    setSelectedFile(file || null)
    if (file) {
      // 提取文件名（去除扩展名）作为项目名称
      setProjectName(file.name.replace(/\.[^/.]+$/, ""))
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    processFile(e.target.files?.[0])
  }

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!isDragging) setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    
    const file = e.dataTransfer.files?.[0]
    if (file) {
      const name = file.name.toLowerCase()
      if (ACCEPTED_EXTENSIONS.some(ext => name.endsWith(ext))) {
        processFile(file)
      } else {
        toast.error('不支持的文件格式，请拖入音频或视频文件')
      }
    }
  }

  // 检查是否有勾选任何功能
  const hasAnyOutputSelected = Object.values(options).some(v => v === true)
  const needsLLM = options.translation || options.article_generation
  const configMissing = cfg !== null && (!cfg.asr_ready || (needsLLM && !cfg.llm_ready))

  const isButtonDisabled = isSubmitting || 
                           configMissing ||
                           (activeTab === 'link' && !url) || 
                           (activeTab === 'upload' && !selectedFile) ||
                           !hasAnyOutputSelected // 必须至少选择一项产出

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    setUploadProgress(0)
    
    try {
      let finalSourceUrl = activeTab === 'link' ? url : undefined

      // 文件模式：先把文件交给本地后端（复制到临时目录，处理完自动删除）
      if (activeTab === 'upload' && selectedFile) {
        const form = new FormData()
        form.append('file', selectedFile)
        const uploadRes = await api.post('/tasks/upload', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (progressEvent) => {
            setUploadProgress(Math.round((progressEvent.loaded * 100) / (progressEvent.total || selectedFile.size)))
          }
        })
        finalSourceUrl = uploadRes.data.file_id
      }

      await api.post('/tasks/', {
        source_type: activeTab,
        source_url: finalSourceUrl,
        project_name: projectName || undefined,
        options: options
      })

      // 清空表单
      setUrl('')
      setProjectName('')
      setOptions(DEFAULT_OPTIONS)
      if (activeTab === 'upload') {
        setSelectedFile(null)
        const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
        if (fileInput) fileInput.value = ''
      }
      fetchActiveTasks()
    } catch (error: any) {
      console.error('Failed to create task:', error)
      toast.error(`任务创建失败：${error.response?.data?.detail || error.message || '未知错误'}`)
    } finally {
      setIsSubmitting(false)
      setUploadProgress(0)
    }
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12">
      
      <header className="space-y-3">
        <h1 className="font-display text-3xl font-bold tracking-tight">萃取你的 AI 知识库</h1>
        <p className="text-muted-foreground text-sm">丢入音视频或视频链接，在你自己的电脑上完成转写与整理，生成可检索的结构化文本。</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Col: Task Creation Form */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-sm border border-border bg-background p-1">
            <div className="flex">
              <button 
                type="button"
                onClick={() => setActiveTab('upload')}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-colors rounded-sm",
                  activeTab === 'upload' ? "bg-surface shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Upload size={16} /> 本地媒体萃取
              </button>
              <button 
                type="button"
                onClick={() => setActiveTab('link')}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-colors rounded-sm",
                  activeTab === 'link' ? "bg-surface shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <LinkIcon size={16} /> 视频链接萃取
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {activeTab === 'link' ? (
              <div className="space-y-2">
                <label className="text-xs font-mono font-medium uppercase tracking-wider text-muted-foreground">源链接 (URL)</label>
                <div className="relative">
                  <Input 
                    placeholder="https://www.youtube.com/watch?v=... 或 B 站等视频链接" 
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    onBlur={handleUrlBlur}
                    className="h-12"
                  />
                  {isParsingLink && <div className="absolute right-3 top-3 text-xs text-muted-foreground animate-pulse">解析中...</div>}
                </div>
              </div>
            ) : (
              <div className="space-y-2 relative">
                <label className="text-xs font-mono font-medium uppercase tracking-wider text-muted-foreground block">选择文件</label>
                <label 
                  className={`border-2 border-dashed rounded-sm p-12 text-center transition-colors cursor-pointer block relative overflow-hidden ${
                    isDragging 
                      ? 'border-brand bg-brand/5' 
                      : 'border-border hover:bg-muted'
                  }`}
                  onDragEnter={handleDragEnter}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  <input type="file" className="hidden" onChange={handleFileChange} accept={ACCEPTED_EXTENSIONS.join(',')} />
                  {uploadProgress > 0 && uploadProgress < 100 && (
                    <div 
                      className="absolute bottom-0 left-0 h-1 bg-brand transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  )}
                  <Upload className={`mx-auto mb-4 pointer-events-none ${isDragging ? 'text-brand' : 'text-muted-foreground'}`} size={24} />
                  <p className="text-sm font-medium pointer-events-none">
                    {selectedFile ? selectedFile.name : '点击或拖拽文件到此区域'}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1 pointer-events-none">
                    {selectedFile ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB` : '支持 MP3、MP4、WAV、M4A、MOV、MKV 等常见音视频格式'}
                  </p>
                </label>
                <div className="pt-1">
                  <LanguageReminder />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-mono font-medium uppercase tracking-wider text-muted-foreground">项目名称</label>
              <Input 
                placeholder="例如：2026-06-14 产品周会记录" 
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="h-12"
              />
            </div>

            <div className="space-y-6">
              <label className="text-xs font-mono font-medium uppercase tracking-wider text-muted-foreground block mb-2">功能流水线配置</label>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {Object.entries(options).map(([key, value]) => (
                  <label key={key} className={cn(
                    "flex items-start gap-3 p-3 rounded-sm border transition-colors relative cursor-pointer",
                    value ? "border-brand bg-brand/5" : "border-border hover:border-muted-foreground"
                  )}>
                    <div className="flex h-5 items-center">
                      <input 
                        type="checkbox" 
                        checked={value}
                        onChange={(e) => setOptions({...options, [key]: e.target.checked})}
                        className="h-4 w-4 rounded-sm border-gray-300 text-brand focus:ring-brand accent-brand"
                      />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">{OPTION_LABELS[key]?.label || key}</span>
                      <span className="text-xs text-muted-foreground mt-0.5">{OPTION_LABELS[key]?.hint}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {configMissing && (
              <div className="flex items-start gap-3 p-4 rounded-sm border border-brand/30 bg-brand/5 text-sm">
                <CircleAlert size={16} className="text-brand shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-medium">
                    {!cfg?.asr_ready ? '还没有配置语音转写' : '翻译 / 整理文章需要大模型，还没有配置'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    可以用本地模型（免费、离线），也可以填自己的 API Key。
                    <Link to="/settings" className="text-brand hover:underline ml-1">去设置 →</Link>
                  </p>
                </div>
              </div>
            )}

            <Button type="submit" variant="sunset" size="lg" className="w-full" disabled={isButtonDisabled}>
              {!isSubmitting && <Play size={16} className="mr-2" />}
              {isSubmitting 
                ? (activeTab === 'upload' && uploadProgress < 100 ? `读取文件 ${uploadProgress}%...` : '启动中...') 
                : '开始任务'}
            </Button>
          </form>
        </div>

        {/* Right Col: Active Tasks & Logs */}
        <div className="lg:col-span-5 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-mono font-medium uppercase tracking-wider text-muted-foreground">活跃任务</h2>
            <span className="bg-muted text-xs px-2 py-0.5 rounded-sm">{activeTasks.length}</span>
          </div>

          {activeTasks.length === 0 ? (
            <div className="border border-border rounded-sm p-8 text-center bg-muted/50">
              <CheckCircle2 className="mx-auto mb-3 text-muted-foreground" size={24} />
              <p className="text-sm font-medium">一切就绪</p>
              <p className="text-xs text-muted-foreground mt-1">当前暂无正在运行的任务</p>
            </div>
          ) : (
            <div className="space-y-4">
              {activeTasks.map(task => (
                <ActiveTaskCard key={task.id} task={task} onRemove={handleRemoveActiveTask} />
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  )
}
