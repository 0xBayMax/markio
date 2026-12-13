/**
 * 官网统一配置：仓库地址与下载链接全站只从这里取。
 */

export const GITHUB_REPO = 'https://github.com/0xBayMax/markio';

/** 全部版本 / 源码（GitHub Releases 页） */
export const RELEASES_URL = `${GITHUB_REPO}/releases`;

/** 问题反馈（GitHub Issues） */
export const ISSUES_URL = `${GITHUB_REPO}/issues`;

/** 各平台安装包：指向最新 Release 中由发布流水线产出的固定文件名 */
export const DOWNLOAD_MAC_ARM64 = `${GITHUB_REPO}/releases/latest/download/Markio-macOS-arm64.dmg`;
export const DOWNLOAD_WIN_X64 = `${GITHUB_REPO}/releases/latest/download/Markio-Windows-x64.zip`;

/** 官网正式地址（用于 canonical） */
export const SITE_URL = 'https://www.markio.pro';
