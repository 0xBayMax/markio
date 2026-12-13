import axios from 'axios'

// 桌面版：前端和后端同源（都在 http://127.0.0.1:<随机端口>）；开发时由 Vite proxy 转发到 8000 端口
const API_URL = import.meta.env.VITE_API_URL || '/api/v1'

const TOKEN_KEY = 'markio-token'

/**
 * 桌面启动器把一次性令牌放在地址的 # 后面（#token=xxx）。
 * 读出来存进 sessionStorage，并立即从地址栏清掉，之后每个请求都带上它。
 */
export function captureLaunchToken() {
  const match = window.location.hash.match(/token=([^&]+)/)
  if (match) {
    sessionStorage.setItem(TOKEN_KEY, decodeURIComponent(match[1]))
    history.replaceState(null, '', window.location.pathname + window.location.search)
  }
}

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers['X-Markio-Token'] = token
  }
  return config
})

export interface AppSettings {
  asr_provider: 'local' | 'api'
  local_model: string
  hf_endpoint: string
  language: string
  asr_api_type: 'openai' | 'glm' | 'qwen' | 'minimax'
  asr_base_url: string
  asr_api_key: string
  asr_model: string
  llm_base_url: string
  llm_api_key: string
  llm_model: string
  asr_ready: boolean
  llm_ready: boolean
}

export interface LocalModel {
  name: string
  size: string
  downloaded: boolean
}

export const settingsApi = {
  get: async (): Promise<AppSettings> => (await api.get('/settings')).data,
  update: async (data: Partial<AppSettings>): Promise<AppSettings> => (await api.put('/settings', data)).data,
  localModels: async (): Promise<LocalModel[]> => (await api.get('/settings/local-models')).data,
  test: async (target: 'llm' | 'asr'): Promise<{ ok: boolean, detail: string }> => (await api.post(`/settings/test/${target}`)).data,
  system: async (): Promise<{ version: string, data_dir: string }> => (await api.get('/settings/system')).data,
  openDataDir: async () => (await api.post('/settings/open-data-dir')).data,
}

export default api
