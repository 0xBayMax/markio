import React, { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LayoutDashboard, History, Settings, Menu, X, Moon, Sun, GitBranch } from 'lucide-react'
import { cn } from '@/lib/utils'
import { settingsApi } from '@/lib/api'

// TODO: 替换为正式的 GitHub 仓库地址（与 website/src/config.ts 保持一致）
const GITHUB_REPO = 'https://github.com/0xBayMax/markio'

const NAV_ITEMS = [
  { name: '工作台', path: '/dashboard', icon: LayoutDashboard },
  { name: '历史任务', path: '/history', icon: History },
  { name: '模型设置', path: '/settings', icon: Settings },
]

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const [version, setVersion] = useState('')

  // Theme state
  const [isDark, setIsDark] = useState(true) // Default to dark as per hardcore utilitarian style
  
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }, [isDark])

  useEffect(() => {
    settingsApi.system().then(info => setVersion(info.version)).catch(() => {})
  }, [])

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground transition-colors duration-200">
      
      {/* Mobile Header & Hamburger */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-14 border-b border-border bg-inherit z-50 flex items-center justify-between px-4">
        <img src="/logo.svg" alt="MARKIO" className="h-6 cursor-pointer" onClick={() => navigate('/dashboard')} />
        <div className="flex items-center gap-2">
          <button onClick={() => setIsDark(!isDark)} className="p-2 text-muted-foreground hover:text-foreground">
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="p-2 -mr-2">
            {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Sidebar */}
      <aside className={cn(
        "fixed md:sticky top-0 left-0 z-40 h-screen w-56 flex flex-col border-r border-border bg-background md:bg-surface transition-transform duration-200 ease-in-out md:translate-x-0",
        isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex h-14 md:h-16 items-center justify-between px-6 border-b border-border shrink-0">
          <img src="/logo.svg" alt="MARKIO" className="h-6 cursor-pointer" onClick={() => navigate('/dashboard')} />
        </div>
        
        <div className="py-6 px-4 space-y-1 overflow-y-auto shrink-0">
          {NAV_ITEMS.map((item) => {
            const isActive = location.pathname === item.path
            const Icon = item.icon
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setIsMobileMenuOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-sm text-sm font-medium transition-colors",
                  isActive 
                    ? "bg-brand/10 text-brand" 
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon size={18} />
                {item.name}
              </Link>
            )
          })}
        </div>

        {/* Spacer to push copyright to the very bottom */}
        <div className="flex-1" />

        {/* Copyright */}
        <div className="py-3 text-center border-t border-border bg-muted/20 shrink-0 flex flex-col items-center gap-1">
          <a href={GITHUB_REPO} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[10px] font-mono text-muted-foreground opacity-60 hover:opacity-100 transition-opacity">
            <GitBranch size={10} /> 开源 · AGPL-3.0{version && ` · v${version}`}
          </a>
          <span className="text-[10px] font-mono text-muted-foreground opacity-60">
            &copy; 2026 Loopin Labs.
          </span>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 pt-14 md:pt-0 min-w-0 h-screen overflow-y-auto overflow-x-hidden relative">
        {/* Desktop Theme Toggler */}
        <button 
          onClick={() => setIsDark(!isDark)} 
          className="hidden md:flex absolute top-5 right-8 p-2 text-muted-foreground hover:text-foreground rounded-sm hover:bg-muted transition-colors z-50"
        >
          {isDark ? <Sun size={20} /> : <Moon size={20} />}
        </button>

        <div className="w-full max-w-[1200px] mx-auto p-4 md:p-8 md:pt-16 lg:pt-20">
          {children}
        </div>
      </main>

      {/* Mobile overlay */}
      {isMobileMenuOpen && (
        <div 
          className="md:hidden fixed inset-0 bg-black/50 z-30"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

    </div>
  )
}
