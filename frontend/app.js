const API = "";

// ── State ──
let history = [];
let persona = [];
let currentStep = 0;
const TOTAL_STEPS = 6; // 0=welcome, 1-5=questions, 6=topic entry

// ── DOM refs ──
const startScreen    = document.getElementById("start-screen");
const exploreScreen  = document.getElementById("explore-screen");
const obProgress     = document.getElementById("ob-progress");
const obStepLabel    = document.getElementById("ob-step-label");
const backBtn        = document.getElementById("back-btn");
const nextBtn        = document.getElementById("next-btn");
const breadcrumb     = document.getElementById("breadcrumb");
const currentThumb   = document.getElementById("current-thumb");
const currentTitle   = document.getElementById("current-title");
const currentSummary = document.getElementById("current-summary");
const currentMeta    = document.getElementById("current-meta");
const linksList      = document.getElementById("links-list");
const linksLabel     = document.getElementById("links-label");
const spinner        = document.getElementById("spinner");

// ── Multi-select chips ──
document.querySelectorAll(".chip").forEach(chip => {
  chip.addEventListener("click", () => chip.classList.toggle("selected"));
});

// ── Tip chips (step 6) ──
document.querySelectorAll(".tip-chip").forEach(tc => {
  tc.addEventListener("click", () => {
    const input = document.getElementById("start-title");
    if (input) { input.value = tc.dataset.fill; input.focus(); }
  });
});

// ── Step navigation ──
function goToStep(n, dir) {
  const from = document.getElementById(`step-${currentStep}`);
  const to   = document.getElementById(`step-${n}`);

  from.classList.add(dir === "forward" ? "exit-left" : "exit-right");
  from.addEventListener("animationend", () => {
    from.classList.remove("active", "exit-left", "exit-right");
    to.classList.add("active", dir === "forward" ? "enter-right" : "enter-left");
    to.addEventListener("animationend", () => {
      to.classList.remove("enter-right", "enter-left");
    }, { once: true });
  }, { once: true });

  currentStep = n;
  refreshNav();
}

function refreshNav() {
  // Back button: hide on step 0
  backBtn.style.display = currentStep > 0 ? "" : "none";

  // Progress dots: show only on question steps 1–5
  if (currentStep >= 1 && currentStep <= 5) {
    obProgress.style.display = "flex";
    obStepLabel.textContent = `Câu ${currentStep} / 5`;
    document.querySelectorAll(".ob-dot").forEach(dot => {
      const s = parseInt(dot.dataset.step);
      dot.classList.toggle("done", s < currentStep);
      dot.classList.toggle("active", s === currentStep);
    });
  } else {
    obProgress.style.display = "none";
  }

  // Button label
  if (currentStep === 0) {
    nextBtn.textContent = "Bắt đầu →";
  } else if (currentStep === TOTAL_STEPS) {
    nextBtn.textContent = "Bắt đầu khám phá →";
  } else {
    nextBtn.textContent = "Tiếp theo →";
  }
}

nextBtn.addEventListener("click", async () => {
  // Step 0: welcome → go to first question
  if (currentStep === 0) {
    goToStep(1, "forward");
    return;
  }

  // Steps 1–5: require at least one chip selected
  if (currentStep >= 1 && currentStep <= 5) {
    const group = document.querySelector(`.chips[data-q="${currentStep}"]`);
    if (group && !group.querySelector(".chip.selected")) {
      showError("Hãy chọn ít nhất một gợi ý trước khi tiếp tục.");
      return;
    }
    goToStep(currentStep + 1, "forward");
    return;
  }

  // Step 6: validate title then launch
  if (currentStep === TOTAL_STEPS) {
    const input = document.getElementById("start-title");
    if (!input || !input.value.trim()) {
      showError("Vui lòng nhập tên bài Wikipedia.");
      return;
    }
    await startExploring();
  }
});

backBtn.addEventListener("click", () => {
  if (currentStep > 0) goToStep(currentStep - 1, "backward");
});

// Enter key on title input triggers submit
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && currentStep === TOTAL_STEPS) nextBtn.click();
});

// ── Collect persona ──
function collectPersona() {
  const answers = [];
  document.querySelectorAll(".chips[data-q]").forEach(group => {
    group.querySelectorAll(".chip.selected").forEach(chip => {
      answers.push(chip.dataset.text);
    });
  });
  return answers;
}

// ── Start exploring ──
async function startExploring() {
  const input = document.getElementById("start-title");
  const title = input.value.trim();
  persona = collectPersona();
  history = [];
  await navigate(title);
}

// ── Helpers ──
function showError(msg) {
  const banner = document.querySelector("#start-screen #error-banner, #explore-screen #error-banner");
  if (!banner) return;
  banner.style.display = "block";
  banner.textContent = msg;
  setTimeout(() => { banner.style.display = "none"; }, 4000);
}

function setLoading(loading) {
  spinner.classList.toggle("active", loading);
  linksLabel.textContent = loading ? "Đang phân tích..." : "Link gợi ý";
}

// ── Navigate ──
async function navigate(title) {
  setLoading(true);
  try {
    const resp = await fetch(`${API}/api/rank`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ current_title: title, history, persona }),
    });
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      throw new Error(err.detail || `HTTP ${resp.status}`);
    }
    const data = await resp.json();

    if (!history.includes(title)) history.push(title);

    startScreen.style.display   = "none";
    exploreScreen.style.display = "block";

    renderCurrent(data.current);
    renderBreadcrumb();
    renderLinks(data.ranked);
  } catch (e) {
    showError("Lỗi: " + e.message);
  } finally {
    setLoading(false);
  }
}

// ── Render ──
function renderCurrent(article) {
  currentTitle.textContent   = article.title;
  currentSummary.textContent = article.summary || "(Không có mô tả)";
  currentMeta.textContent    = `${article.links_count} link trong bài`;
  if (article.thumbnail) {
    currentThumb.src = article.thumbnail;
    currentThumb.style.display = "block";
  } else {
    currentThumb.style.display = "none";
  }
}

function renderBreadcrumb() {
  breadcrumb.innerHTML = "";
  history.forEach((title, i) => {
    const btn = document.createElement("button");
    btn.textContent = title;
    btn.addEventListener("click", () => {
      history = history.slice(0, i);
      navigate(title);
    });
    breadcrumb.appendChild(btn);
    if (i < history.length - 1) {
      const sep = document.createElement("span");
      sep.textContent = "›";
      breadcrumb.appendChild(sep);
    }
  });
}

function renderLinks(ranked) {
  linksList.innerHTML = "";
  if (!ranked.length) {
    linksList.innerHTML = "<p style='color:#64748b;font-size:.9rem'>Không tìm thấy link nào để gợi ý.</p>";
    return;
  }
  ranked.forEach(item => {
    const personaBadge = item.persona > 0
      ? `<span class="score-persona" title="Độ khớp sở thích">✦ ${Math.round(item.persona * 100)}%</span>`
      : "";
    const noveltyBadge = `<span class="score-novelty" title="Độ đa dạng so với các gợi ý khác">✨ ${Math.round(item.novelty * 100)}%</span>`;
    const div = document.createElement("div");
    div.className = "link-item";
    div.innerHTML = `
      <div class="link-top">
        <span class="link-title">${escHtml(item.title)}</span>
        <div class="link-scores">
          ${personaBadge}
          ${noveltyBadge}
          <span class="link-score">${Math.round(item.score * 100)}%</span>
        </div>
      </div>
      <div class="progress-bar">
        <div class="progress-fill" style="width:${Math.round(item.score * 100)}%"></div>
      </div>
      <div class="link-explanation">${escHtml(item.explanation)}</div>
      ${item.summary ? `<div class="link-summary">${escHtml(item.summary)}</div>` : ""}
    `;
    div.addEventListener("click", () => navigate(item.title));
    linksList.appendChild(div);
  });
}

function escHtml(str) {
  return str.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

// ── Init ──
refreshNav();
