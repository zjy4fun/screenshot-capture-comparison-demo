import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MIN_SELECTION_SIZE,
  clamp,
  convertSelectionToVideoCrop,
  createTimestamp,
  getFriendlyDisplayMediaError,
  makeScreenshotId,
  normalizeSelection,
  type Point,
  type ScreenshotItem,
  type SelectionRect,
  type VideoCrop,
} from "../lib/capture-utils";

type ScreenCaptureApiDemoProps = {
  onScreenshot: (screenshot: ScreenshotItem) => void;
};

function getOverlayPoint(event: React.PointerEvent<HTMLDivElement>): Point {
  const rect = event.currentTarget.getBoundingClientRect();

  return {
    x: clamp(event.clientX - rect.left, 0, rect.width),
    y: clamp(event.clientY - rect.top, 0, rect.height),
  };
}

export function ScreenCaptureApiDemo({ onScreenshot }: ScreenCaptureApiDemoProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const selectionRef = useRef<SelectionRect | null>(null);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isCapturing, setIsCapturing] = useState(false);
  const [isVideoReady, setIsVideoReady] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [selection, setSelection] = useState<SelectionRect | null>(null);
  const [videoSize, setVideoSize] = useState<{ width: number; height: number }>();

  const isScreenCaptureSupported =
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices?.getDisplayMedia);
  const isSecureEnough =
    typeof window === "undefined" || window.isSecureContext || location.hostname === "localhost";

  const normalizedSelection = useMemo(
    () => (selection ? normalizeSelection(selection) : null),
    [selection],
  );

  const previewAspectRatio = videoSize
    ? `${videoSize.width} / ${videoSize.height}`
    : "16 / 9";

  const updateSelection = useCallback((nextSelection: SelectionRect | null) => {
    selectionRef.current = nextSelection;
    setSelection(nextSelection);
  }, []);

  const clearCaptureState = useCallback(
    (stopTracks: boolean) => {
      const stream = streamRef.current;

      if (stream && stopTracks) {
        stream.getTracks().forEach((track) => track.stop());
      }

      streamRef.current = null;

      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.srcObject = null;
      }

      setIsCapturing(false);
      setIsVideoReady(false);
      setVideoSize(undefined);
      setIsDragging(false);
      updateSelection(null);
    },
    [updateSelection],
  );

  const addScreenshot = useCallback(
    (crop?: VideoCrop) => {
      const video = videoRef.current;

      if (!video || !video.videoWidth || !video.videoHeight) {
        setError("当前还没有可截图的视频画面，请先开始屏幕捕获。");
        return;
      }

      const sx = crop?.sx ?? 0;
      const sy = crop?.sy ?? 0;
      const sw = crop?.sw ?? video.videoWidth;
      const sh = crop?.sh ?? video.videoHeight;
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");

      if (!context) {
        setError("当前浏览器无法创建 canvas 绘图上下文。");
        return;
      }

      canvas.width = sw;
      canvas.height = sh;
      context.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

      onScreenshot({
        id: makeScreenshotId(),
        source: "screen-api",
        mode: crop ? "视频区域" : "完整帧",
        url: canvas.toDataURL("image/png"),
        width: canvas.width,
        height: canvas.height,
        createdAt: createTimestamp(),
      });

      setError("");
      setNotice(crop ? "已从屏幕捕获流裁剪选区。" : "已截取当前屏幕捕获帧。");
    },
    [onScreenshot],
  );

  const startCapture = useCallback(async () => {
    setError("");
    setNotice("");

    if (!isScreenCaptureSupported) {
      setError("不支持屏幕捕获 API。请使用支持 getDisplayMedia 的现代浏览器。");
      return;
    }

    if (!isSecureEnough) {
      setError("Screen Capture API 需要 localhost 或 HTTPS 安全上下文。");
      return;
    }

    clearCaptureState(true);

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const video = videoRef.current;

      if (!video) {
        stream.getTracks().forEach((track) => track.stop());
        setError("页面中的 video 元素尚未准备好。");
        return;
      }

      streamRef.current = stream;

      stream.getTracks().forEach((track) => {
        track.addEventListener(
          "ended",
          () => {
            clearCaptureState(false);
            setNotice("屏幕捕获已由浏览器或系统停止。");
          },
          { once: true },
        );
      });

      video.srcObject = stream;
      video.muted = true;
      await video.play();

      setIsCapturing(true);
      setNotice("捕获已开始。可以截完整帧，也可以在预览上拖动裁剪。");

      if (video.videoWidth && video.videoHeight) {
        setVideoSize({ width: video.videoWidth, height: video.videoHeight });
        setIsVideoReady(true);
      }
    } catch (captureError) {
      clearCaptureState(true);
      setError(getFriendlyDisplayMediaError(captureError));
    }
  }, [clearCaptureState, isScreenCaptureSupported, isSecureEnough]);

  const stopCapture = useCallback(() => {
    clearCaptureState(true);
    setNotice("捕获已停止。");
  }, [clearCaptureState]);

  const handleLoadedMetadata = useCallback(() => {
    const video = videoRef.current;

    if (video?.videoWidth && video.videoHeight) {
      setVideoSize({ width: video.videoWidth, height: video.videoHeight });
      setIsVideoReady(true);
    }
  }, []);

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!isCapturing || !isVideoReady) {
        return;
      }

      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);

      const point = getOverlayPoint(event);
      const nextSelection = {
        startX: point.x,
        startY: point.y,
        endX: point.x,
        endY: point.y,
      };

      setError("");
      setNotice("拖动中，松开鼠标后会裁剪当前视频帧。");
      setIsDragging(true);
      updateSelection(nextSelection);
    },
    [isCapturing, isVideoReady, updateSelection],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!isDragging || !selectionRef.current) {
        return;
      }

      const point = getOverlayPoint(event);

      updateSelection({
        ...selectionRef.current,
        endX: point.x,
        endY: point.y,
      });
    },
    [isDragging, updateSelection],
  );

  const handlePointerUp = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!isDragging || !selectionRef.current) {
        return;
      }

      const point = getOverlayPoint(event);
      const finalSelection = normalizeSelection({
        ...selectionRef.current,
        endX: point.x,
        endY: point.y,
      });

      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Pointer capture may have already been released by the browser.
      }

      setIsDragging(false);
      updateSelection(null);

      if (
        finalSelection.width < MIN_SELECTION_SIZE ||
        finalSelection.height < MIN_SELECTION_SIZE
      ) {
        setNotice("选区太小，已取消区域截图。");
        return;
      }

      const video = videoRef.current;
      const crop = video ? convertSelectionToVideoCrop(video, finalSelection) : null;

      if (!crop) {
        setNotice("选区没有覆盖有效视频画面，已取消区域截图。");
        return;
      }

      addScreenshot(crop);
    },
    [addScreenshot, isDragging, updateSelection],
  );

  const handlePointerCancel = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (selectionRef.current) {
        try {
          event.currentTarget.releasePointerCapture(event.pointerId);
        } catch {
          // Pointer capture may have already been released by the browser.
        }
      }

      setIsDragging(false);
      updateSelection(null);
      setNotice("区域截图已取消。");
    },
    [updateSelection],
  );

  useEffect(() => {
    return () => {
      clearCaptureState(true);
    };
  }, [clearCaptureState]);

  return (
    <section className="demo-panel" aria-labelledby="screen-api-title">
      <div className="panel-heading">
        <div>
          <p className="panel-kicker">方案 A</p>
          <h2 id="screen-api-title">Screen Capture API</h2>
          <p>
            用户授权后拿到屏幕、窗口或标签页媒体流，再把视频帧绘制到 canvas。
          </p>
        </div>
        <span className={isScreenCaptureSupported ? "status good" : "status bad"}>
          {isScreenCaptureSupported ? "浏览器支持" : "当前不支持"}
        </span>
      </div>

      <div className="action-row">
        <button
          className="primary-action blue-action"
          type="button"
          onClick={startCapture}
          disabled={!isScreenCaptureSupported || !isSecureEnough}
        >
          开始屏幕捕获
        </button>
        <button
          type="button"
          onClick={() => addScreenshot()}
          disabled={!isCapturing || !isVideoReady}
        >
          截取完整帧
        </button>
        <button type="button" onClick={stopCapture} disabled={!isCapturing}>
          停止
        </button>
      </div>

      {error && (
        <p className="inline-message error-message" role="alert">
          {error}
        </p>
      )}
      {notice && !error && <p className="inline-message notice-message">{notice}</p>}

      <div className="preview-stage" style={{ aspectRatio: previewAspectRatio }}>
        <video
          ref={videoRef}
          className="preview-video"
          playsInline
          muted
          onLoadedMetadata={handleLoadedMetadata}
        />

        {!isCapturing && (
          <div className="empty-preview">
            <strong>等待授权</strong>
            <span>启动后选择屏幕、窗口或标签页；页面无法静默指定来源。</span>
          </div>
        )}

        <div
          className="video-drag-layer"
          aria-label="在屏幕捕获预览上拖动裁剪区域"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
        >
          {normalizedSelection && (
            <div
              className="video-selection-box"
              style={{
                left: normalizedSelection.x,
                top: normalizedSelection.y,
                width: normalizedSelection.width,
                height: normalizedSelection.height,
              }}
            />
          )}
        </div>
      </div>

      <dl className="trait-list">
        <div>
          <dt>能截什么</dt>
          <dd>用户选择的屏幕、外部 App 窗口或浏览器标签页。</dd>
        </div>
        <div>
          <dt>权限模型</dt>
          <dd>必须用户点击并授权，不能静默截图。</dd>
        </div>
        <div>
          <dt>典型限制</dt>
          <dd>需要安全上下文；来源由用户选择；不同浏览器选择器不同。</dd>
        </div>
      </dl>
    </section>
  );
}
