import html2canvas from "html2canvas";
import { useMemo, useRef, useState } from "react";
import {
  MIN_SELECTION_SIZE,
  clamp,
  createTimestamp,
  makeScreenshotId,
  waitForNextPaint,
  type Point,
  type ScreenshotItem,
} from "../lib/capture-utils";

type DomSelectionDemoProps = {
  onScreenshot: (screenshot: ScreenshotItem) => void;
};

type DomSelectionRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

const sampleImageSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="920" height="460" viewBox="0 0 920 460">
  <defs>
    <linearGradient id="sky" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0" stop-color="#9fd7ff"/>
      <stop offset="0.52" stop-color="#f7d98b"/>
      <stop offset="1" stop-color="#ee8c7d"/>
    </linearGradient>
    <linearGradient id="hill" x1="0" x2="1">
      <stop offset="0" stop-color="#3c8b7b"/>
      <stop offset="1" stop-color="#1f5f68"/>
    </linearGradient>
  </defs>
  <rect width="920" height="460" fill="url(#sky)"/>
  <circle cx="740" cy="110" r="56" fill="#fff4bd" opacity="0.92"/>
  <path d="M0 330 C150 210 250 255 390 305 C530 355 630 230 920 285 L920 460 L0 460 Z" fill="#2d6f75" opacity="0.9"/>
  <path d="M0 370 C180 260 300 330 475 350 C650 372 710 320 920 342 L920 460 L0 460 Z" fill="url(#hill)"/>
  <rect x="58" y="58" width="276" height="74" rx="8" fill="rgba(255,255,255,.78)"/>
  <text x="82" y="104" font-family="Arial, sans-serif" font-size="28" font-weight="700" fill="#1b3436">html2canvas 测试图片</text>
</svg>`;

const sampleImageUrl = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(sampleImageSvg)}`;

function getRectFromPoints(start: Point, current: Point): DomSelectionRect {
  return {
    x: Math.min(start.x, current.x),
    y: Math.min(start.y, current.y),
    width: Math.abs(current.x - start.x),
    height: Math.abs(current.y - start.y),
  };
}

export function DomSelectionDemo({ onScreenshot }: DomSelectionDemoProps) {
  const [isSelecting, setIsSelecting] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [dragStart, setDragStart] = useState<Point | null>(null);
  const [dragCurrent, setDragCurrent] = useState<Point | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const activePointerId = useRef<number | null>(null);

  const selectionRect = useMemo(() => {
    if (!dragStart || !dragCurrent) {
      return null;
    }

    return getRectFromPoints(dragStart, dragCurrent);
  }, [dragCurrent, dragStart]);

  const startSelection = () => {
    setError("");
    setNotice("拖动鼠标选择当前网页上的任意区域。");
    setDragStart(null);
    setDragCurrent(null);
    setIsSelecting(true);
  };

  const resetSelectionState = () => {
    activePointerId.current = null;
    setDragStart(null);
    setDragCurrent(null);
    setIsSelecting(false);
  };

  const captureSelectedArea = async (rect: DomSelectionRect) => {
    setIsRendering(true);
    setError("");
    setNotice("正在把 DOM 渲染成 canvas。");

    try {
      await waitForNextPaint();

      const scale = window.devicePixelRatio || 1;
      const documentElement = document.documentElement;
      const fullWidth = Math.max(
        documentElement.scrollWidth,
        documentElement.clientWidth,
      );
      const fullHeight = Math.max(
        documentElement.scrollHeight,
        documentElement.clientHeight,
      );

      const fullCanvas = await html2canvas(document.body, {
        scale,
        useCORS: true,
        backgroundColor: "#f7f8fb",
        width: fullWidth,
        height: fullHeight,
        windowWidth: fullWidth,
        windowHeight: fullHeight,
        scrollX: 0,
        scrollY: 0,
        ignoreElements: (element) => {
          return (
            element instanceof HTMLElement &&
            element.dataset.captureIgnore === "true"
          );
        },
      });

      const sourceX = Math.round((rect.x + window.scrollX) * scale);
      const sourceY = Math.round((rect.y + window.scrollY) * scale);
      const sourceWidth = Math.round(rect.width * scale);
      const sourceHeight = Math.round(rect.height * scale);
      const safeX = clamp(sourceX, 0, fullCanvas.width);
      const safeY = clamp(sourceY, 0, fullCanvas.height);
      const safeWidth = Math.min(sourceWidth, fullCanvas.width - safeX);
      const safeHeight = Math.min(sourceHeight, fullCanvas.height - safeY);

      if (safeWidth <= 0 || safeHeight <= 0) {
        throw new Error("选区不在当前页面可截图范围内。");
      }

      const croppedCanvas = document.createElement("canvas");
      const croppedContext = croppedCanvas.getContext("2d");

      if (!croppedContext) {
        throw new Error("浏览器无法创建 canvas 2D 上下文。");
      }

      croppedCanvas.width = safeWidth;
      croppedCanvas.height = safeHeight;
      croppedContext.drawImage(
        fullCanvas,
        safeX,
        safeY,
        safeWidth,
        safeHeight,
        0,
        0,
        safeWidth,
        safeHeight,
      );

      onScreenshot({
        id: makeScreenshotId(),
        source: "dom-render",
        mode: "DOM 选区",
        url: croppedCanvas.toDataURL("image/png"),
        width: Math.round(safeWidth / scale),
        height: Math.round(safeHeight / scale),
        createdAt: createTimestamp(),
      });
      setNotice("已用 html2canvas 导出当前页面 DOM 选区。");
    } catch (captureError) {
      setError(
        captureError instanceof Error
          ? captureError.message
          : "截图失败，请重试。",
      );
      setNotice("");
    } finally {
      setIsRendering(false);
    }
  };

  const finishSelection = async (endPoint: Point) => {
    if (!dragStart) {
      resetSelectionState();
      return;
    }

    const rect = getRectFromPoints(dragStart, endPoint);
    resetSelectionState();

    if (rect.width < MIN_SELECTION_SIZE || rect.height < MIN_SELECTION_SIZE) {
      setError(`选区太小，宽高都需要至少 ${MIN_SELECTION_SIZE}px。`);
      setNotice("");
      return;
    }

    await captureSelectedArea(rect);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (isRendering) {
      return;
    }

    const point = { x: event.clientX, y: event.clientY };
    activePointerId.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragStart(point);
    setDragCurrent(point);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== event.pointerId || !dragStart) {
      return;
    }

    setDragCurrent({ x: event.clientX, y: event.clientY });
  };

  const handlePointerUp = async (event: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== event.pointerId) {
      return;
    }

    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer capture may have already been released by the browser.
    }

    await finishSelection({ x: event.clientX, y: event.clientY });
  };

  const handlePointerCancel = () => {
    resetSelectionState();
    setError("截图操作已取消。");
    setNotice("");
  };

  return (
    <section className="demo-panel" aria-labelledby="dom-render-title">
      <div className="panel-heading">
        <div>
          <p className="panel-kicker">方案 B</p>
          <h2 id="dom-render-title">html2canvas DOM 选区</h2>
          <p>把当前网页 DOM 重新渲染成 canvas，再按鼠标框选区域裁剪。</p>
        </div>
        <span className="status neutral">无需系统授权</span>
      </div>

      <div className="action-row">
        <button
          className="primary-action green-action"
          type="button"
          onClick={startSelection}
          disabled={isSelecting || isRendering}
        >
          {isRendering ? "生成中" : "开始 DOM 选区截图"}
        </button>
        <button
          type="button"
          onClick={() => {
            resetSelectionState();
            setNotice("DOM 选区已取消。");
          }}
          disabled={!isSelecting}
        >
          取消
        </button>
      </div>

      {error && (
        <p className="inline-message error-message" role="alert">
          {error}
        </p>
      )}
      {notice && !error && <p className="inline-message notice-message">{notice}</p>}

      <div className="dom-surface" aria-label="用于 html2canvas 测试的 DOM 内容">
        <div className="dom-copy">
          <span>React + TypeScript</span>
          <h3>这块区域由真实 DOM 组成</h3>
          <p>
            可以框选文本、按钮、表格和图片。它适合导出当前页面的一部分，但不会截取页面外部的应用窗口。
          </p>
          <div className="mini-actions">
            <button type="button">普通按钮</button>
            <button type="button">次要按钮</button>
          </div>
        </div>

        <div className="dom-stats">
          <div>
            <span>最小选区</span>
            <strong>10px x 10px</strong>
          </div>
          <div>
            <span>缩放处理</span>
            <strong>devicePixelRatio</strong>
          </div>
          <div>
            <span>裁剪方式</span>
            <strong>canvas.drawImage</strong>
          </div>
        </div>

        <img src={sampleImageUrl} alt="用于测试 html2canvas 的风景插画" />
      </div>

      <dl className="trait-list">
        <div>
          <dt>能截什么</dt>
          <dd>当前网页 DOM 的渲染结果，适合页面局部导出。</dd>
        </div>
        <div>
          <dt>权限模型</dt>
          <dd>不弹系统屏幕选择器；通常只需要业务侧触发。</dd>
        </div>
        <div>
          <dt>典型限制</dt>
          <dd>不能截外部 App；跨域图片、视频、iframe 和复杂 CSS 可能失真。</dd>
        </div>
      </dl>

      {isSelecting && (
        <div
          className="page-selection-overlay"
          data-capture-ignore="true"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
        >
          <div className="capture-tip">按住鼠标拖动选择当前网页区域</div>
          {selectionRect && (
            <div
              className="page-selection-box"
              style={{
                left: selectionRect.x,
                top: selectionRect.y,
                width: selectionRect.width,
                height: selectionRect.height,
              }}
            />
          )}
        </div>
      )}
    </section>
  );
}
