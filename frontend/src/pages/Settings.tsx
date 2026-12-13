import { useState, useEffect } from 'react'
import { Mic, Bot, HardDrive, FolderOpen, CircleCheck, CircleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { settingsApi, type AppSettings, type LocalModel } from '@/lib/api'
import { toast } from 'react-hot-toast'

type Preset = { name: string, baseUrl: string, model: string, type?: AppSettings['asr_api_type'], hint?: string }

// 常用服务。模型名只是建议值，可以改成服务商支持的任意模型。
// 没写 type 的是 OpenAI 兼容接口；GLM / Qwen / MiniMax 各有自己的请求格式，后端按 type 适配
const ASR_PRESETS: Preset[] = [
  { name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'whisper-1' },
  { name: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', model: 'whisper-large-v3-turbo' },
  { name: '硅基流动', baseUrl: 'https://api.siliconflow.cn/v1', model: 'FunAudioLLM/SenseVoiceSmall' },
  {
    name: '智谱 GLM', type: 'glm', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-asr-2512',
    hint: '用智谱开放平台的 API Key。国际站 Z.ai 把地址换成 https://api.z.ai/api/paas/v4。该接口不返回时间戳，字幕时间按停顿估算。',
  },
  {
    name: '通义千问 Qwen', type: 'qwen', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen3-asr-flash',
    hint: '用阿里云百炼的 API Key。新加坡地域把地址换成 https://dashscope-intl.aliyuncs.com/compatible-mode/v1。该接口不返回时间戳，字幕时间按停顿估算。',
  },
  {
    name: 'MiniMax', type: 'minimax', baseUrl: 'https://api.minimaxi.com/v1', model: 'asr-1.0',
    hint: '用 MiniMax 开放平台的 API Key。国际站把地址换成 https://api.minimax.io/v1。',
  },
]

// GLM / Qwen / MiniMax 按接口类型认，地址可以换成国际站；OpenAI 兼容的按地址认
function currentAsrPreset(form: AppSettings) {
  return ASR_PRESETS.find(p => p.type ? p.type === form.asr_api_type : form.asr_api_type === 'openai' && p.baseUrl === form.asr_base_url)
}

const LLM_PRESETS: Preset[] = [
  { name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { name: 'MiniMax', baseUrl: 'https://api.minimaxi.com/v1', model: 'MiniMax-M3' },
  { name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'deepseek/deepseek-chat' },
  { name: '硅基流动', baseUrl: 'https://api.siliconflow.cn/v1', model: 'deepseek-ai/DeepSeek-V3' },
  { name: 'Ollama（本地）', baseUrl: 'http://localhost:11434/v1', model: 'qwen2.5:7b' },
  { name: 'LM Studio（本地）', baseUrl: 'http://localhost:1234/v1', model: 'local-model' },
]

const errorDetail = (error: unknown) => (error as { response?: { data?: { detail?: string } } }).response?.data?.detail

const labelClass = "text-xs font-mono font-medium uppercase tracking-wider text-muted-foreground"

function PresetPicker({ presets, current, onPick }: { presets: Preset[], current: string, onPick: (p: Preset) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {[...presets.map(p => p.name), '自定义'].map(name => (
        <button
          key={name}
          type="button"
          onClick={() => { const p = presets.find(x => x.name === name); if (p) onPick(p) }}
          className={cn(
            "px-3 py-1.5 text-xs rounded-sm border transition-colors",
            current === name ? "border-brand bg-brand/10 text-brand" : "border-border text-muted-foreground hover:text-foreground",
            name === '自定义' && "cursor-default"
          )}
        >
          {name}
        </button>
      ))}
    </div>
  )
}

function KeyInput({ saved, value, onChange }: { saved: string, value: string | null, onChange: (v: string | null) => void }) {
  return (
    <div className="space-y-1">
      <Input
        type="password"
        autoComplete="off"
        placeholder={value === '' ? '保存后将清除已保存的 Key' : saved ? `已保存 ${saved}，留空则不修改` : '本地服务（Ollama 等）可不填'}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || null)}
      />
      {saved && value === null && (
        <button type="button" onClick={() => onChange('')} className="text-[11px] text-muted-foreground hover:text-foreground">
          清除已保存的 Key
        </button>
      )}
    </div>
  )
}

export function Settings() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState<'llm' | 'asr' | null>(null)
  const [form, setForm] = useState<AppSettings | null>(null)
  // null 表示不修改已保存的 Key；'' 表示清除
  const [asrKey, setAsrKey] = useState<string | null>(null)
  const [llmKey, setLlmKey] = useState<string | null>(null)
  const [models, setModels] = useState<LocalModel[]>([])
  const [system, setSystem] = useState<{ version: string, data_dir: string } | null>(null)
  const [testResult, setTestResult] = useState<Record<string, { ok: boolean, detail: string }>>({})

  useEffect(() => {
    Promise.all([settingsApi.get(), settingsApi.localModels(), settingsApi.system()])
      .then(([s, m, sys]) => { setForm(s); setModels(m); setSystem(sys) })
      .catch(() => toast.error('无法加载设置'))
      .finally(() => setLoading(false))
  }, [])

  if (loading || !form) {
    return <div className="flex justify-center items-center min-h-[50vh]">加载中...</div>
  }

  const set = (patch: Partial<AppSettings>) => setForm({ ...form, ...patch })

  const save = async (silent = false) => {
    setSaving(true)
    try {
      // Key 字段里是掩码，不能回传；ready 是只读的计算字段
      const payload: Partial<AppSettings> = { ...form }
      delete payload.asr_api_key
      delete payload.llm_api_key
      delete payload.asr_ready
      delete payload.llm_ready
      if (asrKey !== null) payload.asr_api_key = asrKey
      if (llmKey !== null) payload.llm_api_key = llmKey
      const saved = await settingsApi.update(payload)
      setForm(saved)
      setAsrKey(null)
      setLlmKey(null)
      if (!silent) toast.success('设置已保存')
      return true
    } catch (error) {
      toast.error(errorDetail(error) || '保存失败')
      return false
    } finally {
      setSaving(false)
    }
  }

  const runTest = async (target: 'llm' | 'asr') => {
    if (!(await save(true))) return
    setTesting(target)
    try {
      const result = await settingsApi.test(target)
      setTestResult(prev => ({ ...prev, [target]: result }))
    } catch (error) {
      setTestResult(prev => ({ ...prev, [target]: { ok: false, detail: errorDetail(error) || '测试失败' } }))
    } finally {
      setTesting(null)
    }
  }

  const TestLine = ({ target }: { target: 'llm' | 'asr' }) => {
    const r = testResult[target]
    if (!r) return null
    return (
      <p className={cn("flex items-start gap-1.5 text-xs break-all", r.ok ? "text-green-500" : "text-red-500")}>
        {r.ok ? <CircleCheck size={14} className="shrink-0" /> : <CircleAlert size={14} className="shrink-0" />}
        {r.detail}
      </p>
    )
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-3xl mx-auto pb-12">
      <header className="space-y-3">
        <h1 className="font-display text-3xl font-bold tracking-tight">模型设置</h1>
        <p className="text-muted-foreground text-sm">选择用本机算力还是你自己的 API。配置和 Key 只保存在这台电脑上。</p>
      </header>

      <div className="space-y-10">

        {/* 语音转写 */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 border-b border-border pb-2">
            <Mic size={18} className="text-brand" />
            <h2 className="font-display font-bold text-lg">语音转写</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            {([
              ['local', '本地模型', '免费、可离线，速度取决于电脑性能'],
              ['api', '在线 API', 'OpenAI、智谱、通义、MiniMax 等云端接口，按服务商计费'],
            ] as const).map(([value, title, hint]) => (
              <label key={value} className={cn(
                "flex items-start gap-3 p-3 rounded-sm border transition-colors cursor-pointer",
                form.asr_provider === value ? "border-brand bg-brand/5" : "border-border hover:border-muted-foreground"
              )}>
                <input type="radio" name="asr_provider" className="mt-1 accent-brand" checked={form.asr_provider === value} onChange={() => set({ asr_provider: value })} />
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{title}</span>
                  <span className="text-xs text-muted-foreground mt-0.5">{hint}</span>
                </div>
              </label>
            ))}
          </div>

          {form.asr_provider === 'local' ? (
            <div className="space-y-6 pt-2">
              <div className="space-y-2">
                <label className={labelClass}>模型大小</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {models.map(m => (
                    <button
                      key={m.name}
                      type="button"
                      onClick={() => set({ local_model: m.name })}
                      className={cn(
                        "p-2.5 rounded-sm border text-left transition-colors",
                        form.local_model === m.name ? "border-brand bg-brand/5" : "border-border hover:border-muted-foreground"
                      )}
                    >
                      <div className="text-sm font-mono font-medium">{m.name}</div>
                      <div className="text-[11px] text-muted-foreground">{m.size}{m.downloaded ? ' · 已下载' : ''}</div>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">越大越准、越慢。一般电脑推荐 small；中文长音频追求准确度可选 large-v3-turbo。首次使用会自动下载模型。</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className={labelClass}>HuggingFace 镜像（可选）</label>
                  <Input placeholder="国内网络可填 https://hf-mirror.com" value={form.hf_endpoint} onChange={(e) => set({ hf_endpoint: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <label className={labelClass}>识别语言（可选）</label>
                  <Input placeholder="留空自动检测，如 zh、en、ja" value={form.language} onChange={(e) => set({ language: e.target.value })} />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6 pt-2">
              <div className="space-y-2">
                <PresetPicker
                  presets={ASR_PRESETS}
                  current={currentAsrPreset(form)?.name || '自定义'}
                  onPick={(p) => set({ asr_api_type: p.type ?? 'openai', asr_base_url: p.baseUrl, asr_model: p.model })}
                />
                <p className="text-xs text-muted-foreground">
                  {currentAsrPreset(form)?.hint || '「自定义」可填任意 OpenAI 兼容的 /audio/transcriptions 接口。'}切换服务商后记得换成对应的 Key。
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2 md:col-span-2">
                  <label className={labelClass}>接口地址 (Base URL)</label>
                  <Input value={form.asr_base_url} onChange={(e) => set({ asr_base_url: e.target.value })} placeholder="https://api.openai.com/v1" />
                </div>
                <div className="space-y-2">
                  <label className={labelClass}>API Key</label>
                  <KeyInput saved={form.asr_api_key} value={asrKey} onChange={setAsrKey} />
                </div>
                <div className="space-y-2">
                  <label className={labelClass}>模型</label>
                  <Input value={form.asr_model} onChange={(e) => set({ asr_model: e.target.value })} placeholder="whisper-1" />
                </div>
                <div className="space-y-2">
                  <label className={labelClass}>识别语言（可选）</label>
                  <Input placeholder="留空自动检测，如 zh、en、ja" value={form.language} onChange={(e) => set({ language: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Button type="button" variant="outline" onClick={() => runTest('asr')} disabled={testing !== null || saving}>
                  {testing === 'asr' ? '测试中…' : '保存并测试连接'}
                </Button>
                <TestLine target="asr" />
              </div>
            </div>
          )}
        </section>

        {/* 大模型 */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 border-b border-border pb-2">
            <Bot size={18} className="text-brand" />
            <h2 className="font-display font-bold text-lg">大模型（翻译 / 整理文章）</h2>
          </div>
          <p className="text-xs text-muted-foreground">支持任何 OpenAI 兼容接口。用 Ollama 或 LM Studio 可完全在本机运行，不需要 Key。只做转写可以不配。</p>

          <div className="space-y-6 pt-2">
            <PresetPicker presets={LLM_PRESETS} current={LLM_PRESETS.find(p => p.baseUrl === form.llm_base_url)?.name || '自定义'} onPick={(p) => set({ llm_base_url: p.baseUrl, llm_model: p.model })} />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2 md:col-span-2">
                <label className={labelClass}>接口地址 (Base URL)</label>
                <Input value={form.llm_base_url} onChange={(e) => set({ llm_base_url: e.target.value })} placeholder="https://api.deepseek.com/v1" />
              </div>
              <div className="space-y-2">
                <label className={labelClass}>API Key</label>
                <KeyInput saved={form.llm_api_key} value={llmKey} onChange={setLlmKey} />
              </div>
              <div className="space-y-2">
                <label className={labelClass}>模型</label>
                <Input value={form.llm_model} onChange={(e) => set({ llm_model: e.target.value })} placeholder="deepseek-chat" />
              </div>
            </div>
            <div className="space-y-2">
              <Button type="button" variant="outline" onClick={() => runTest('llm')} disabled={testing !== null || saving}>
                {testing === 'llm' ? '测试中…' : '保存并测试连接'}
              </Button>
              <TestLine target="llm" />
            </div>
          </div>
        </section>

        {/* 数据与隐私 */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 border-b border-border pb-2">
            <HardDrive size={18} className="text-brand" />
            <h2 className="font-display font-bold text-lg">数据与隐私</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Markio 没有服务器。任务记录、产物文件、模型和配置都保存在本机目录；音频只会发送给你在上面配置的服务商，使用本地模型时完全不出本机。
          </p>
          {system && (
            <div className="flex flex-wrap items-center gap-3">
              <code className="text-xs font-mono bg-muted px-2 py-1 rounded-sm break-all">{system.data_dir}</code>
              <Button type="button" variant="outline" size="sm" onClick={() => settingsApi.openDataDir().catch(() => toast.error('无法打开目录'))}>
                <FolderOpen size={14} className="mr-2" /> 打开数据目录
              </Button>
              <span className="text-xs font-mono text-muted-foreground">v{system.version}</span>
            </div>
          )}
        </section>

        <div className="sticky bottom-0 py-4 bg-background border-t border-border flex justify-end">
          <Button variant="sunset" onClick={() => save()} disabled={saving}>
            {saving ? '保存中…' : '保存设置'}
          </Button>
        </div>
      </div>
    </div>
  )
}
