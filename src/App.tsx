import { useState } from "react";
import { CaptureGallery } from "./components/CaptureGallery";
import { ComparisonMatrix } from "./components/ComparisonMatrix";
import { DomSelectionDemo } from "./components/DomSelectionDemo";
import { ScreenCaptureApiDemo } from "./components/ScreenCaptureApiDemo";
import type { ScreenshotItem } from "./lib/capture-utils";

const decisionCards = [
  {
    title: "要截屏幕或外部 App",
    copy: "选 Screen Capture API。它拿到的是用户授权的媒体流，能覆盖网页之外的画面。",
    tone: "blue",
  },
  {
    title: "只导出当前网页局部",
    copy: "选 html2canvas。它不需要系统屏幕授权，适合报表、卡片、海报、工单附件。",
    tone: "green",
  },
  {
    title: "需要后台静默截图",
    copy: "两者都不适合截系统屏幕。浏览器不允许网页绕过用户授权读取屏幕像素。",
    tone: "amber",
  },
];

function App() {
  const [screenshots, setScreenshots] = useState<ScreenshotItem[]>([]);

  const addScreenshot = (screenshot: ScreenshotItem) => {
    setScreenshots((current) => [screenshot, ...current]);
  };

  return (
    <main className="app-shell">
      <section className="hero">
        <div className="hero-copy">
          <h1>Web 截图方案对比实验台</h1>
          <p>
            把原来的 Screen Capture API Demo 和 html2canvas 框选 Demo 合到一个项目里。
            你可以分别运行两种截图流程，并在同一处查看输出结果。
          </p>
        </div>
        <div className="hero-summary" aria-label="方案选择摘要">
          {decisionCards.map((card) => (
            <article className={`decision-card ${card.tone}`} key={card.title}>
              <h2>{card.title}</h2>
              <p>{card.copy}</p>
            </article>
          ))}
        </div>
      </section>

      <ComparisonMatrix />

      <section className="demo-grid" aria-label="两种截图方案演示">
        <ScreenCaptureApiDemo onScreenshot={addScreenshot} />
        <DomSelectionDemo onScreenshot={addScreenshot} />
      </section>

      <CaptureGallery
        screenshots={screenshots}
        onClear={() => setScreenshots([])}
      />
    </main>
  );
}

export default App;
