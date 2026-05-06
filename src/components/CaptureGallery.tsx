import { useEffect, useState } from "react";
import type { ScreenshotItem } from "../lib/capture-utils";

type CaptureGalleryProps = {
  screenshots: ScreenshotItem[];
  onClear: () => void;
};

function getSourceLabel(source: ScreenshotItem["source"]) {
  return source === "screen-api" ? "Screen Capture API" : "html2canvas";
}

export function CaptureGallery({ screenshots, onClear }: CaptureGalleryProps) {
  const [previewImage, setPreviewImage] = useState<ScreenshotItem | null>(null);

  useEffect(() => {
    if (!previewImage) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPreviewImage(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [previewImage]);

  return (
    <section className="gallery" aria-labelledby="gallery-title">
      <div className="section-title compact-title">
        <div>
          <h2 id="gallery-title">截图结果</h2>
          <p>两种方案生成的 PNG 会进入同一个列表，便于直接对比尺寸和内容。</p>
        </div>
        <div className="gallery-actions">
          <span>{screenshots.length} 张</span>
          <button type="button" onClick={onClear} disabled={screenshots.length === 0}>
            清空
          </button>
        </div>
      </div>

      {screenshots.length === 0 ? (
        <div className="empty-list">还没有截图结果。</div>
      ) : (
        <div className="screenshot-grid">
          {screenshots.map((screenshot, index) => (
            <button
              className="screenshot-card"
              key={screenshot.id}
              type="button"
              onClick={() => setPreviewImage(screenshot)}
            >
              <img
                src={screenshot.url}
                alt={`第 ${index + 1} 张截图`}
                loading="lazy"
              />
              <span>
                {getSourceLabel(screenshot.source)} · {screenshot.mode}
              </span>
              <small>
                {screenshot.width} x {screenshot.height}px · {screenshot.createdAt}
              </small>
            </button>
          ))}
        </div>
      )}

      {previewImage && (
        <div
          className="lightbox"
          data-capture-ignore="true"
          role="dialog"
          aria-modal="true"
          aria-label="截图放大预览"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="lightbox-content"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="close-button"
              type="button"
              onClick={() => setPreviewImage(null)}
            >
              关闭
            </button>
            <img src={previewImage.url} alt="放大的截图预览" />
            <p>
              {getSourceLabel(previewImage.source)} · {previewImage.mode} ·{" "}
              {previewImage.width} x {previewImage.height}px
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
