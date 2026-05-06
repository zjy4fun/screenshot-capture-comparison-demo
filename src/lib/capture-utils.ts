export type CaptureSource = "screen-api" | "dom-render";

export type ScreenshotItem = {
  id: string;
  source: CaptureSource;
  mode: "完整帧" | "视频区域" | "DOM 选区";
  url: string;
  width: number;
  height: number;
  createdAt: string;
};

export type Point = {
  x: number;
  y: number;
};

export type SelectionRect = {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
};

export type NormalizedRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type VideoCrop = {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
};

export const MIN_SELECTION_SIZE = 10;

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export function normalizeSelection(rect: SelectionRect): NormalizedRect {
  return {
    x: Math.min(rect.startX, rect.endX),
    y: Math.min(rect.startY, rect.endY),
    width: Math.abs(rect.endX - rect.startX),
    height: Math.abs(rect.endY - rect.startY),
  };
}

export function createTimestamp() {
  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date());
}

export function makeScreenshotId() {
  if ("randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function waitForNextPaint() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}

export function getFriendlyDisplayMediaError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "AbortError") {
      return "你取消了屏幕捕获授权，未开始捕获。";
    }

    if (error.name === "NotFoundError") {
      return "没有找到可捕获的屏幕、窗口或标签页。";
    }

    if (error.name === "NotReadableError") {
      return "浏览器无法读取所选画面，可能被系统权限或其他应用占用。";
    }
  }

  return "启动屏幕捕获失败，请确认当前页面运行在 localhost 或 HTTPS 环境。";
}

export function getRenderedVideoArea(video: HTMLVideoElement) {
  const rect = video.getBoundingClientRect();

  if (!video.videoWidth || !video.videoHeight || !rect.width || !rect.height) {
    return null;
  }

  const videoRatio = video.videoWidth / video.videoHeight;
  const elementRatio = rect.width / rect.height;

  let width = rect.width;
  let height = rect.height;
  let x = 0;
  let y = 0;

  if (elementRatio > videoRatio) {
    height = rect.height;
    width = height * videoRatio;
    x = (rect.width - width) / 2;
  } else {
    width = rect.width;
    height = width / videoRatio;
    y = (rect.height - height) / 2;
  }

  return { x, y, width, height };
}

export function convertSelectionToVideoCrop(
  video: HTMLVideoElement,
  selection: NormalizedRect,
): VideoCrop | null {
  const renderedArea = getRenderedVideoArea(video);

  if (!renderedArea) {
    return null;
  }

  const left = clamp(selection.x - renderedArea.x, 0, renderedArea.width);
  const top = clamp(selection.y - renderedArea.y, 0, renderedArea.height);
  const right = clamp(
    selection.x + selection.width - renderedArea.x,
    0,
    renderedArea.width,
  );
  const bottom = clamp(
    selection.y + selection.height - renderedArea.y,
    0,
    renderedArea.height,
  );
  const displayWidth = right - left;
  const displayHeight = bottom - top;

  if (displayWidth < MIN_SELECTION_SIZE || displayHeight < MIN_SELECTION_SIZE) {
    return null;
  }

  const scaleX = video.videoWidth / renderedArea.width;
  const scaleY = video.videoHeight / renderedArea.height;
  const sx = Math.round(left * scaleX);
  const sy = Math.round(top * scaleY);
  const sw = Math.round(displayWidth * scaleX);
  const sh = Math.round(displayHeight * scaleY);

  return {
    sx: clamp(sx, 0, video.videoWidth - 1),
    sy: clamp(sy, 0, video.videoHeight - 1),
    sw: Math.max(1, Math.min(sw, video.videoWidth - sx)),
    sh: Math.max(1, Math.min(sh, video.videoHeight - sy)),
  };
}
