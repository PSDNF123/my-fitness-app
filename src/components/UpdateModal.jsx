import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Rocket,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { openExternalDownload } from '../utils/updater';

export default function UpdateModal({
  isOpen,
  updateInfo,
  onSkipVersion,
  onShowToast,
  onClose,
}) {
  const [copied, setCopied] = useState(false);

  if (!isOpen || !updateInfo) return null;

  const primaryUrl = updateInfo.downloadUrl || updateInfo.releasePageUrl;
  const mirrorUrl = updateInfo.mirrorDownloadUrl || '';

  const handleDownload = (url, label) => {
    if (!url) return;
    openExternalDownload(url);
    onShowToast?.(`已唤起系统下载（${label}），下载后点击直接覆盖安装`, 'success');
  };

  const handleCopyUrl = async () => {
    const target = primaryUrl || updateInfo.releasePageUrl;
    if (!target) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(target);
      } else {
        const ta = document.createElement('textarea');
        ta.value = target;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      onShowToast?.('已复制 APK 下载链接，可粘贴到浏览器下载');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onShowToast?.('复制失败，请直接点击上方下载按钮', 'info');
    }
  };

  const noteLines = String(updateInfo.releaseNotes || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•]\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 6);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm">
      <button
        type="button"
        aria-label="关闭更新弹窗"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="发现新版本"
        className="animate-slide-up relative z-10 w-full max-w-[360px] overflow-hidden rounded-3xl border border-[#C8FF00]/35 bg-[#121620] p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#C8FF00]/15 text-[#C8FF00]">
              <Rocket className="h-5 w-5" />
            </span>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-base font-black text-white">发现新版本</h3>
                <span className="rounded-md bg-[#C8FF00] px-1.5 py-0.5 text-[10px] font-black tabular-nums text-zinc-950">
                  v{updateInfo.latestVersion}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] tabular-nums text-zinc-400">
                当前 v{updateInfo.currentVersion}
                {updateInfo.sizeText ? ` · ${updateInfo.sizeText}` : ''}
                {updateInfo.publishedAt ? ` · ${updateInfo.publishedAt}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-zinc-400 hover:text-white active:scale-90"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 更新内容 */}
        <div className="mt-4 rounded-2xl border border-white/[0.07] bg-[#0B0E14] p-3">
          <div className="mb-1.5 text-[11px] font-extrabold text-zinc-400">本次更新内容</div>
          {noteLines.length > 0 ? (
            <ul className="space-y-1 text-xs leading-relaxed text-zinc-200">
              {noteLines.map((line, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="mt-0.5 text-[#C8FF00]">•</span>
                  <span className="break-words">{line}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-zinc-300">包含最新功能升级与问题修复，建议更新体验。</p>
          )}
        </div>

        {/* 固定签名无缝覆盖提示 */}
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-[11px] leading-snug text-emerald-200">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
          <span>已启用固定签名，下载后直接覆盖安装即可，不会清空训练记录与 API Key。</span>
        </div>

        {/* 下载按钮组 */}
        <div className="mt-4 space-y-2">
          {mirrorUrl && (
            <button
              type="button"
              onClick={() => handleDownload(mirrorUrl, '国内加速镜像')}
              className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#C8FF00] text-xs font-black text-zinc-950 shadow-[0_6px_20px_rgba(200,255,0,0.28)] active:scale-[0.98]"
            >
              <Zap className="h-4 w-4 stroke-[2.6]" />
              <span>立即下载更新（国内加速直链）</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleDownload(primaryUrl, 'GitHub 官方直链')}
            className={`flex h-10 w-full items-center justify-center gap-1.5 rounded-2xl text-xs font-extrabold active:scale-[0.98] ${
              mirrorUrl
                ? 'border border-white/12 bg-[#181E2B] text-zinc-200 hover:border-[#C8FF00]/45 hover:text-[#C8FF00]'
                : 'bg-[#C8FF00] text-zinc-950 shadow-[0_6px_20px_rgba(200,255,0,0.28)]'
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            <span>GitHub 官方直链下载（免登录）</span>
          </button>

          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="flex h-9 items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] text-[11px] font-bold text-zinc-300 active:scale-95"
            >
              {copied ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-300">已复制链接</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>复制下载链接</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => openExternalDownload(updateInfo.releasePageUrl)}
              className="flex h-9 items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] text-[11px] font-bold text-zinc-300 active:scale-95"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>查看发布页</span>
            </button>
          </div>
        </div>

        {/* 底部忽略 / 稍后 */}
        <div className="mt-3.5 flex items-center justify-between border-t border-white/[0.07] pt-2.5 text-[11px]">
          <button
            type="button"
            onClick={() => onSkipVersion?.(updateInfo.tagName)}
            className="font-semibold text-zinc-500 hover:text-zinc-300 active:scale-95"
          >
            忽略此版本
          </button>
          <button
            type="button"
            onClick={onClose}
            className="font-bold text-zinc-400 hover:text-white active:scale-95"
          >
            稍后再说
          </button>
        </div>
      </div>
    </div>
  );
}
