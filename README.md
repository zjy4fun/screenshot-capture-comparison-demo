# Web 截图方案对比 Demo

这个项目把 `demo-screen-capture-api-react-typescript` 和 `screenshot-selection-demo` 整合成一个 React + TypeScript 演示，用于对比两种浏览器端截图方案：

- `navigator.mediaDevices.getDisplayMedia`：用户授权后捕获屏幕、窗口或标签页，得到媒体流，再从视频帧绘制到 canvas。
- `html2canvas`：把当前网页 DOM 渲染成 canvas，再按用户框选区域裁剪。

## 运行

```bash
npm install
npm run dev
```

然后打开 Vite 输出的本地地址，通常是 `http://localhost:5173`。

`getDisplayMedia` 需要安全上下文；`localhost` 可以直接调试，线上部署需要 HTTPS。

## 主要区别

| 维度 | Screen Capture API | html2canvas DOM 选区 |
| --- | --- | --- |
| 截图来源 | 屏幕、窗口、浏览器标签页，由用户选择 | 当前网页 DOM |
| 外部应用 | 可以截，前提是用户选择对应窗口或整屏 | 不能截 |
| 权限 | 必须用户授权，不能静默截图 | 不需要系统级屏幕授权 |
| 实现方式 | `MediaStream` + `video` + `canvas.drawImage` | DOM 渲染 canvas + 选区裁剪 |
| 常见限制 | 需要 HTTPS/localhost；来源不能由网页强制指定 | 跨域图片、视频、iframe、复杂 CSS 可能失真 |

## 项目结构

```text
src/
  App.tsx
  components/
    ScreenCaptureApiDemo.tsx
    DomSelectionDemo.tsx
    ComparisonMatrix.tsx
    CaptureGallery.tsx
  lib/
    capture-utils.ts
  styles.css
```
