/** 固定页头（提示条 + 导航栏）的高度，滚动定位时需要让出这段距离 */
const HEADER_OFFSET = 120;

/** 平滑滚动到首页某个区块，例如 scrollToSection('#faq') */
export function scrollToSection(hash: string) {
  const element = document.querySelector(hash);
  if (element) {
    const offsetTop = element.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
    window.scrollTo({ top: offsetTop, behavior: 'smooth' });
  }
}
