/** 固定导航栏的高度（80px）再留 8px，滚动定位时需要让出这段距离 */
const HEADER_OFFSET = 88;

/** 平滑滚动到首页某个区块，例如 scrollToSection('#faq') */
export function scrollToSection(hash: string) {
  const element = document.querySelector(hash);
  if (element) {
    const offsetTop = element.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
    window.scrollTo({ top: offsetTop, behavior: 'smooth' });
  }
}
