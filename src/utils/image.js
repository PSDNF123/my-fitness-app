/**
 * 前端轻量图片压缩工具（将手机原图压缩为长边 <= maxSide 的 JPEG DataURL）
 * 用于控制多模态识图上传体积（通常 80~250KB）并节省图片 Token
 */
export function compressImageFileToDataUrl(file, { maxSide = 1024, quality = 0.76 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('未选择图片文件'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('图片读取失败，请重新拍摄或选择'));
    reader.onload = () => {
      const srcUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!srcUrl) {
        reject(new Error('图片内容无效'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('无法解析该图片格式，请尝试 JPG/PNG 图片'));
      img.onload = () => {
        try {
          const origW = img.naturalWidth || img.width || 1;
          const origH = img.naturalHeight || img.height || 1;
          const scale = Math.min(1, maxSide / Math.max(origW, origH));
          const targetW = Math.max(1, Math.round(origW * scale));
          const targetH = Math.max(1, Math.round(origH * scale));

          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({
              dataUrl: srcUrl,
              width: origW,
              height: origH,
              sizeKB: Math.round((srcUrl.length * 0.75) / 1024),
            });
            return;
          }

          // 白色底填充，避免透明 PNG 转 JPEG 变黑底
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);

          const compressedUrl = canvas.toDataURL('image/jpeg', quality);
          const approxBytes = Math.round((compressedUrl.length - 'data:image/jpeg;base64,'.length) * 0.75);

          resolve({
            dataUrl: compressedUrl,
            width: targetW,
            height: targetH,
            sizeKB: Math.max(1, Math.round(approxBytes / 1024)),
          });
        } catch {
          reject(new Error('图片压缩失败，请重试'));
        }
      };
      img.src = srcUrl;
    };

    reader.readAsDataURL(file);
  });
}
