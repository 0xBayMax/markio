import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Navbar } from '@/components/Navbar';
import { HeroSection } from '@/components/HeroSection';
import { FeaturesSection } from '@/components/FeaturesSection';
import { ModesSection } from '@/components/ModesSection';
import { PrivacySection } from '@/components/PrivacySection';
import { UseCasesSection } from '@/components/UseCasesSection';
import { DownloadSection } from '@/components/DownloadSection';
import { FaqSection } from '@/components/FaqSection';
import { Footer } from '@/components/Footer';
import { scrollToSection } from '@/lib/scroll';

export function Landing() {
  const { hash } = useLocation();

  // 从其他页面跳回首页时（如 /#faq），定位到对应区块
  useEffect(() => {
    if (hash) scrollToSection(hash);
  }, [hash]);

  return (
    <div className="min-h-screen bg-[#0B0B0C] font-sans selection:bg-[#F08D01] selection:text-[#0B0B0C] scroll-smooth">
      <Navbar />
      <main>
        <HeroSection />
        <FeaturesSection />
        <ModesSection />
        <PrivacySection />
        <UseCasesSection />
        <DownloadSection />
        <FaqSection />
      </main>
      <Footer />
    </div>
  );
}
