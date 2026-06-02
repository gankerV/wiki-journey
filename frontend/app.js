// ── State ──
let currentStep = 0;
const TOTAL_STEPS = 6; // 0=welcome, 1-5=questions, 6=topic entry

// ── DOM refs ──
const startScreen = document.getElementById("start-screen");
const obProgress  = document.getElementById("ob-progress");
const obStepLabel = document.getElementById("ob-step-label");
const backBtn     = document.getElementById("back-btn");
const nextBtn     = document.getElementById("next-btn");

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
  backBtn.style.display = currentStep > 0 ? "" : "none";

  if (currentStep >= 1 && currentStep <= 5) {
    obProgress.style.display = "flex";
    obStepLabel.textContent = `Câu ${currentStep} / 5`;
    document.querySelectorAll(".ob-dot").forEach(dot => {
      const s = parseInt(dot.dataset.step);
      dot.classList.toggle("done",   s < currentStep);
      dot.classList.toggle("active", s === currentStep);
    });
  } else {
    obProgress.style.display = "none";
  }

  if (currentStep === 0) {
    nextBtn.textContent = "Bắt đầu →";
  } else if (currentStep === TOTAL_STEPS) {
    nextBtn.textContent = "Bắt đầu khám phá →";
  } else {
    nextBtn.textContent = "Tiếp theo →";
  }
}

nextBtn.addEventListener("click", () => {
  if (currentStep === 0) { goToStep(1, "forward"); return; }

  if (currentStep >= 1 && currentStep <= 5) {
    const group = document.querySelector(`.chips[data-q="${currentStep}"]`);
    if (group && !group.querySelector(".chip.selected")) {
      showError("Hãy chọn ít nhất một gợi ý trước khi tiếp tục.");
      return;
    }
    goToStep(currentStep + 1, "forward");
    return;
  }

  if (currentStep === TOTAL_STEPS) {
    const input = document.getElementById("start-title");
    if (!input || !input.value.trim()) {
      showError("Vui lòng nhập tên bài Wikipedia.");
      return;
    }
    launchGraph(input.value.trim());
  }
});

backBtn.addEventListener("click", () => {
  if (currentStep > 0) goToStep(currentStep - 1, "backward");
});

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

// ── Launch graph ──
function launchGraph(title) {
  const persona = collectPersona();
  if (typeof window.initWikiGraph === "function") {
    window.initWikiGraph(title, persona);
  } else {
    showError("Đang khởi tạo, vui lòng thử lại sau 1 giây.");
  }
}

// ── Error banner ──
function showError(msg) {
  const banner = document.getElementById("error-banner");
  if (!banner) return;
  banner.style.display = "block";
  banner.textContent = msg;
  setTimeout(() => { banner.style.display = "none"; }, 4000);
}

// ── Init ──
refreshNav();
