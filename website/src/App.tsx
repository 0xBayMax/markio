import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Landing } from '@/pages/Landing'
import { PrivacyPolicy } from '@/pages/PrivacyPolicy'

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        {/* 云端版旧路径（/auth、/dashboard、/pricing、/terms 等）统一回首页 */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
