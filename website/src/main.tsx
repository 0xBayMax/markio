import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// 自托管 Geist 字体：不依赖 Google Fonts，大陆访问也能正常加载
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './index.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
