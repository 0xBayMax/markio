import { Link, useNavigate } from 'react-router-dom';
import { GITHUB_REPO } from '@/config';

export function Footer() {
  const navigate = useNavigate();

  const handleLogoClick = () => {
    if (window.location.pathname === '/') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      navigate('/');
    }
  };

  return (
    <footer className="bg-[#0B0B0C] border-t border-[#2b2b2e] py-12">
      <div className="max-w-[1200px] mx-auto px-6 flex flex-col md:flex-row items-center justify-between">

        <div className="flex items-center mb-4 md:mb-0 cursor-pointer" onClick={handleLogoClick}>
          <img src="/logo.svg" alt="MARKIO" className="h-6" />
        </div>

        <div className="text-[#59595a] text-sm flex flex-col md:flex-row items-center space-y-4 md:space-y-0 md:space-x-6">
          <span>&copy; {new Date().getFullYear()} Loopin Labs</span>
          <span className="font-mono">开源协议 AGPL-3.0</span>
          <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer" className="hover:text-[#F7F2E9] transition-colors">
            蜀ICP备2025152162号-3
          </a>
          <div className="flex space-x-6">
            <a href={GITHUB_REPO} target="_blank" rel="noreferrer" className="hover:text-[#F7F2E9] transition-colors">GitHub</a>
            <Link to="/privacy" className="hover:text-[#F7F2E9] transition-colors">隐私政策</Link>
          </div>
        </div>

      </div>
    </footer>
  );
}
