import { Capacitor, CapacitorHttp } from '@capacitor/core';

export const GITHUB_REPO = 'PSDNF123/my-fitness-app';
export const GITHUB_LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
export const GITHUB_RELEASES_PAGE_URL = `https://github.com/${GITHUB_REPO}/releases`;

// 编译期由 vite.config.js 注入，与 android/app/build.gradle 中的 versionName / versionCode 保持完全一致
export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';
export const APP_VERSION_CODE =
  typeof __APP_VERSION_CODE__ !== 'undefined' ? Number(__APP_VERSION_CODE__) || 1 : 1;
export const APP_BUILD_NUMBER =
  typeof __APP_BUILD_NUMBER__ !== 'undefined' ? Number(__APP_BUILD_NUMBER__) || 0 : 0;

const UPDATE_META_STORAGE_KEY = 'ironlog_app_update_meta_v1';
const AUTO_CHECK_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 启动自动静默检查间隔：6 小时

export function loadUpdateMeta() {
  try {
    const raw = window.localStorage.getItem(UPDATE_META_STORAGE_KEY);
    if (!raw) return { lastCheckedAt: 0, skippedTag: '' };
    const parsed = JSON.parse(raw);
    return {
      lastCheckedAt: Number(parsed?.lastCheckedAt) || 0,
      skippedTag: String(parsed?.skippedTag || '').trim(),
    };
  } catch {
    return { lastCheckedAt: 0, skippedTag: '' };
  }
}

export function saveUpdateMeta(patch) {
  const prev = loadUpdateMeta();
  const next = {
    lastCheckedAt:
      patch?.lastCheckedAt !== undefined ? Number(patch.lastCheckedAt) || 0 : prev.lastCheckedAt,
    skippedTag:
      patch?.skippedTag !== undefined ? String(patch.skippedTag || '').trim() : prev.skippedTag,
  };
  try {
    window.localStorage.setItem(UPDATE_META_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function skipUpdateVersion(tag) {
  return saveUpdateMeta({ skippedTag: String(tag || '').trim() });
}

function parseVersionParts(rawVersion) {
  const cleaned = String(rawVersion || '')
    .trim()
    .replace(/^v/i, '')
    .split(/[-+]/)[0];
  return cleaned.split('.').map((part) => {
    const n = parseInt(part, 10);
    return Number.isNaN(n) ? 0 : n;
  });
}

/**
 * 比较远程版本与当前版本：返回 1 表示远程更新，0 表示一致，-1 表示本地更新
 */
export function compareVersions(remoteVersion, localVersion = APP_VERSION) {
  const a = parseVersionParts(remoteVersion);
  const b = parseVersionParts(localVersion);
  const maxLen = Math.max(a.length, b.length, 3);
  for (let i = 0; i < maxLen; i += 1) {
    const av = a[i] || 0;
    const bv = b[i] || 0;
    if (av > bv) return 1;
    if (av < bv) return -1;
  }
  return 0;
}

function formatSizeMB(bytes) {
  const n = Number(bytes) || 0;
  if (n <= 0) return '';
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function formatPublishedDate(isoStr) {
  if (!isoStr) return '';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return '';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function fetchJsonWithTimeout(url, timeoutMs = 12000) {
  const headers = {
    Accept: 'application/vnd.github+json',
  };

  if (Capacitor.isNativePlatform()) {
    let timer;
    const timeoutPromise = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('检查更新超时，请检查网络连接')), timeoutMs);
    });
    try {
      const res = await Promise.race([
        CapacitorHttp.get({
          url,
          headers,
          connectTimeout: 10000,
          readTimeout: timeoutMs,
        }),
        timeoutPromise,
      ]);
      clearTimeout(timer);
      const status = Number(res?.status) || 0;
      const data = typeof res?.data === 'string' && res.data.trim() ? JSON.parse(res.data) : res?.data;
      return { status, data };
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    clearTimeout(timer);
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    return { status: res.status, data };
  } catch (err) {
    clearTimeout(timer);
    if (err?.name === 'AbortError') {
      throw new Error('检查更新超时，请检查网络连接');
    }
    throw err;
  }
}

/**
 * 零后端检查 GitHub Releases 最新版本
 * - force=false：受 6 小时静默节流控制，用于 App 启动时无感检查
 * - force=true：用于「我的」页面手动点击检查更新
 */
export async function checkForAppUpdate({ force = false } = {}) {
  const meta = loadUpdateMeta();
  const now = Date.now();

  if (!force && meta.lastCheckedAt && now - meta.lastCheckedAt < AUTO_CHECK_COOLDOWN_MS) {
    return { skippedByCooldown: true, hasUpdate: false, currentVersion: APP_VERSION };
  }

  const { status, data } = await fetchJsonWithTimeout(GITHUB_LATEST_RELEASE_API, 12000);

  if (status === 404) {
    saveUpdateMeta({ lastCheckedAt: now });
    return {
      hasUpdate: false,
      noReleaseYet: true,
      currentVersion: APP_VERSION,
      latestVersion: APP_VERSION,
      releasePageUrl: GITHUB_RELEASES_PAGE_URL,
    };
  }

  if (status === 403) {
    throw new Error('GitHub 接口访问频率受限，请稍后再试');
  }

  if (status < 200 || status >= 300 || !data || typeof data !== 'object') {
    throw new Error(`检查更新失败（状态码 ${status || '网络异常'}），可稍后重试`);
  }

  saveUpdateMeta({ lastCheckedAt: now });

  const tagName = String(data.tag_name || '').trim();
  const latestVersion = tagName.replace(/^v/i, '') || APP_VERSION;
  const assets = Array.isArray(data.assets) ? data.assets : [];
  const apkAsset =
    assets.find((a) => String(a?.name || '').toLowerCase().endsWith('.apk')) || assets[0] || null;

  const downloadUrl = String(apkAsset?.browser_download_url || '').trim();
  const mirrorDownloadUrl = downloadUrl ? `https://gh-proxy.com/${downloadUrl}` : '';
  const releasePageUrl = String(data.html_url || GITHUB_RELEASES_PAGE_URL).trim();

  const hasUpdate = Boolean(tagName) && compareVersions(latestVersion, APP_VERSION) > 0;
  const isSkipped = Boolean(tagName) && meta.skippedTag === tagName;

  return {
    hasUpdate,
    isSkipped,
    tagName,
    latestVersion,
    currentVersion: APP_VERSION,
    title: String(data.name || tagName || `v${latestVersion}`).trim(),
    releaseNotes: String(data.body || '').trim(),
    sizeText: formatSizeMB(apkAsset?.size),
    publishedAt: formatPublishedDate(data.published_at),
    downloadUrl,
    mirrorDownloadUrl,
    releasePageUrl,
  };
}

/**
 * 唤起系统外部浏览器下载最新 APK（兼容安卓 Capacitor WebView 与桌面浏览器）
 */
export function openExternalDownload(url) {
  const target = String(url || '').trim();
  if (!target) return false;
  const win = window.open(target, '_blank', 'noopener,noreferrer');
  if (!win) {
    const a = document.createElement('a');
    a.href = target;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
  return true;
}
