const comparisonRows = [
  {
    axis: "截图来源",
    screenApi: "屏幕、窗口、浏览器标签页，由用户在选择器里决定",
    domRender: "当前页面 DOM，由代码调用 html2canvas 渲染",
  },
  {
    axis: "外部应用",
    screenApi: "可以截取，前提是用户选择对应窗口或整屏",
    domRender: "不可以，只能看到当前网页可渲染内容",
  },
  {
    axis: "用户授权",
    screenApi: "必须授权，不能静默开始",
    domRender: "不需要系统级屏幕授权",
  },
  {
    axis: "技术产物",
    screenApi: "MediaStream + video 当前帧 + canvas",
    domRender: "DOM 解析/绘制后的 canvas",
  },
  {
    axis: "精确度",
    screenApi: "接近真实屏幕像素，适合演示录屏或跨应用场景",
    domRender: "受 CSS、跨域资源、iframe、视频等渲染支持影响",
  },
  {
    axis: "适合场景",
    screenApi: "客服协助、屏幕共享截图、跨页面或跨应用取证",
    domRender: "报表导出、页面局部截图、生成海报或工单附件",
  },
];

export function ComparisonMatrix() {
  return (
    <section className="comparison" aria-labelledby="comparison-title">
      <div className="section-title">
        <h2 id="comparison-title">核心差异</h2>
        <p>先判断截图对象是不是“当前网页 DOM”。如果不是，通常要走 Screen Capture API。</p>
      </div>

      <div className="comparison-table" role="table" aria-label="截图方案对比表">
        <div className="comparison-row comparison-head" role="row">
          <div role="columnheader">维度</div>
          <div role="columnheader">Screen Capture API</div>
          <div role="columnheader">html2canvas DOM 选区</div>
        </div>
        {comparisonRows.map((row) => (
          <div className="comparison-row" role="row" key={row.axis}>
            <div role="cell">{row.axis}</div>
            <div role="cell">{row.screenApi}</div>
            <div role="cell">{row.domRender}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
