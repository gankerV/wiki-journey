// graph-app.jsx — App wrapper + mount function called by onboarding
const TWEAK_DEFAULTS = {
  theme:       "Paper",
  accent:      "#a78bfa",
  arrows:      "Vẽ tay",
  glow:        0.85,
  showThumbs:  true,
  showMetrics: true,
  spread:      1.4,
};

function WikiJourneyApp({ startTitle, persona }) {
  const [t, setTweak]       = useTweaks(TWEAK_DEFAULTS);
  const [legendOpen, setLegendOpen] = React.useState(true);
  const themeKey = (t.theme || "Paper").toLowerCase();

  // The scaffold TweaksPanel only opens on an __activate_edit_mode message from
  // a host. Standalone there is no host, so we post the message to our own
  // window to flip it open from a gear button.
  const openTweaks = () => window.postMessage({ type: "__activate_edit_mode" }, "*");

  return (
    <div className="app" data-theme={themeKey}
         style={{ "--accent": t.accent, "--glow": t.glow }}>
      <WikiGraph t={t} startTitle={startTitle} persona={persona} />

      {/* Open-tweaks gear (top-right) */}
      <button className="tweaks-fab" onClick={openTweaks}
              aria-label="Tùy chỉnh giao diện" title="Tùy chỉnh giao diện">⚙</button>

      {/* Top-left brand */}
      <div className="hud hud-tl">
        <div className="brand">wiki<b>·</b>journey</div>
        <div className="brand-sub">bản đồ khám phá tri thức</div>
      </div>

      {/* Legend */}
      {legendOpen ? (
        <div className="legend">
          <button className="legend-toggle" onClick={() => setLegendOpen(false)}
                  aria-label="Ẩn chú thích" title="Ẩn">−</button>
          <div className="legend-h">CHỈ SỐ MỖI GỢI Ý</div>
          <div className="legend-row">
            <span className="metric m-compat"><span className="metric-ic">✦</span></span>
            Tương thích sở thích
          </div>
          <div className="legend-row">
            <span className="metric m-novelty"><span className="metric-ic">✨</span></span>
            Độ mới lạ
          </div>
          <div className="legend-row">
            <span className="metric m-overall"><span className="metric-ic">●</span></span>
            Điểm tổng thể
          </div>
          <div className="legend-hint">
            Click node để mở rộng hành trình · click node lịch sử để quay lại · kéo nền để di chuyển · cuộn để zoom.
          </div>
        </div>
      ) : (
        <button className="legend-pill" onClick={() => setLegendOpen(true)}>
          <span className="metric m-overall"><span className="metric-ic">●</span></span>
          Chú thích chỉ số
        </button>
      )}

      {/* Tweaks panel */}
      <TweaksPanel>
        <TweakSection label="Giao diện" />
        <TweakRadio label="Theme" value={t.theme} options={["Void", "Lab", "Paper"]}
          onChange={v => setTweak("theme", v)} />
        <TweakColor label="Màu nhấn" value={t.accent}
          options={["#5b8cff", "#22d3ee", "#a78bfa", "#34d399", "#ff8f5b"]}
          onChange={v => setTweak("accent", v)} />
        {themeKey === "void" && (
          <TweakSlider label="Độ phát sáng" value={t.glow} min={0} max={1.4} step={0.05}
            onChange={v => setTweak("glow", v)} />
        )}

        <TweakSection label="Đường nối" />
        <TweakRadio label="Kiểu" value={t.arrows}
          options={["Thẳng", "Cong nhẹ", "Gấp khúc", "Vẽ tay"]}
          onChange={v => setTweak("arrows", v)} />

        <TweakSection label="Node" />
        <TweakToggle label="Hiện ảnh"    value={t.showThumbs}  onChange={v => setTweak("showThumbs",  v)} />
        <TweakToggle label="Hiện chỉ số" value={t.showMetrics} onChange={v => setTweak("showMetrics", v)} />
        <TweakSlider label="Giãn cách"   value={t.spread} min={0.7} max={1.6} step={0.05}
          onChange={v => setTweak("spread", v)} />
      </TweaksPanel>
    </div>
  );
}

// Called by app.js after onboarding completes
window.initWikiGraph = function(startTitle, persona) {
  const app = document.getElementById('app');
  if (app) app.style.display = 'none';
  document.body.style.overflow = 'hidden';
  const container = document.getElementById('graph-root');
  container.style.display = 'block';
  ReactDOM.createRoot(container).render(
    React.createElement(WikiJourneyApp, { startTitle, persona })
  );
};
