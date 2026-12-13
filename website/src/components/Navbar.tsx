import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GITHUB_REPO } from '@/config';
import { scrollToSection } from '@/lib/scroll';

const navLinks = [
  { name: '功能', href: '#features' },
  { name: '运行方式', href: '#modes' },
  { name: '数据隐私', href: '#privacy' },
  { name: '应用场景', href: '#use-cases' },
  { name: '常见问题', href: '#faq' },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleNavClick = (href: string) => {
    setMobileMenuOpen(false);

    // 如果当前不在首页，先跳回首页（首页会根据 hash 自动定位）
    if (window.location.pathname !== '/') {
      navigate('/' + href);
      return;
    }

    scrollToSection(href);
  };

  return (
    <motion.header
      className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-300 ${
        scrolled ? 'bg-[#0B0B0C]/90 backdrop-blur-md border-b border-[#2b2b2e]' : 'bg-transparent'
      }`}
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
    >
      {/* 页首提示：云端版停止服务 */}
      <div className="bg-[#141416] border-b border-[#2b2b2e]">
        <p className="max-w-[1200px] mx-auto px-4 md:px-6 py-2 text-center text-xs md:text-sm text-[#F7F2E9]">
          <span className="hidden sm:inline text-[#F08D01] font-mono mr-2">[公告]</span>
          Markio 云端版已停止服务，现以开源桌面版继续提供。
        </p>
      </div>

      <div className="max-w-[1200px] mx-auto px-6 h-20 flex items-center justify-between">
        {/* Logo */}
        <div className="flex items-center cursor-pointer" onClick={() => navigate('/')}>
          <img src="/logo.svg" alt="MARKIO" className="h-6" />
        </div>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center space-x-8">
          {navLinks.map((link) => (
            <button
              key={link.name}
              onClick={() => handleNavClick(link.href)}
              className="text-[#59595a] hover:text-[#F7F2E9] transition-colors text-sm font-medium"
            >
              {link.name}
            </button>
          ))}
        </nav>

        {/* Desktop CTA */}
        <div className="hidden md:flex items-center space-x-3">
          <a
            href={GITHUB_REPO}
            target="_blank"
            rel="noreferrer"
            className="border border-[#2b2b2e] hover:border-[#59595a] text-[#F7F2E9] px-4 py-2.5 rounded-sm font-mono text-sm transition-colors"
          >
            GitHub
          </a>
          <button
            onClick={() => handleNavClick('#download')}
            className="bg-[#F08D01] hover:bg-[#E8551A] text-[#0B0B0C] px-5 py-2.5 rounded-sm font-medium text-sm transition-colors"
          >
            免费下载
          </button>
        </div>

        {/* Mobile Menu Toggle */}
        <button
          className="md:hidden text-[#F7F2E9]"
          aria-label={mobileMenuOpen ? '关闭菜单' : '打开菜单'}
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile Nav */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-[#0B0B0C] border-b border-[#2b2b2e] overflow-hidden"
          >
            <div className="px-6 py-4 flex flex-col space-y-4">
              {navLinks.map((link) => (
                <button
                  key={link.name}
                  onClick={() => handleNavClick(link.href)}
                  className="text-left text-[#F7F2E9] text-lg font-medium"
                >
                  {link.name}
                </button>
              ))}
              <a
                href={GITHUB_REPO}
                target="_blank"
                rel="noreferrer"
                className="text-left text-[#F7F2E9] text-lg font-medium"
              >
                GitHub
              </a>
              <button
                onClick={() => handleNavClick('#download')}
                className="bg-[#F08D01] text-[#0B0B0C] px-5 py-3 rounded-sm font-medium text-center mt-4"
              >
                免费下载
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
