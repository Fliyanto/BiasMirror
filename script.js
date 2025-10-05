/* ========================
   Bias Mirror — script.js (drop‑in replacement)
   ======================== */

(() => {
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

  /* ---------------------------------
   *  AUDIO CONSENT & MUTE TOGGLE
   * --------------------------------- */
  const overlay = $("#audio-consent");
  const btnStartMuted = $("#btn-start-muted");
  const btnAcceptAudio = $("#btn-accept-audio");
  const muteToggle = $("#mute-toggle");
  let isMuted = true;

  function showOverlay() {
    if (overlay) overlay.hidden = false;
  }
  function hideOverlay() {
    if (overlay) overlay.hidden = true;
  }

  function setMuted(m) {
    isMuted = m;
    if (muteToggle) {
      muteToggle.setAttribute("aria-pressed", (!m).toString());
      const icon = muteToggle.querySelector(".icon");
      if (icon) icon.textContent = m ? "🔇" : "🔊";
    }
    // Hook your audio element here (if/when you add one):
    // bgAudio.muted = isMuted;
  }

  if (btnStartMuted)
    btnStartMuted.addEventListener("click", () => {
      setMuted(true);
      hideOverlay();
    });
  if (btnAcceptAudio)
    btnAcceptAudio.addEventListener("click", () => {
      setMuted(false);
      hideOverlay(); /* start audio if present */
    });
  if (muteToggle)
    muteToggle.addEventListener("click", () => setMuted(!isMuted));

  // Show consent on first load
  if (overlay) showOverlay();

  /* ---------------------------------
   *  INTRO ZOOM (SCROLL = SCALE)
   * --------------------------------- */
  const scene = $("#zoom-scene");
  const BODY = document.body;
  let zoomActive = !!scene; // only if the container exists
  let zoomProgress = 0; // 0..1
  const MAX_SCALE = 1.9; // how close we get before releasing
  const STEP = 0.0015; // wheel sensitivity
  const MAX_BLUR_PX = 4; // subtle blur while approaching
  let touchStartY = null;

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function applyZoom() {
    const scale = 1 + (MAX_SCALE - 1) * zoomProgress;
    const blur = MAX_BLUR_PX * zoomProgress;
    document.documentElement.style.setProperty("--zoom-factor", String(scale));
    document.documentElement.style.setProperty(
      "--scene-blur",
      blur.toFixed(2) + "px"
    );
  }

  function releaseZoom() {
    zoomActive = false;
    unbindZoomHandlers();
    if (scene) scene.classList.add("released");
    // Let normal page scrolling resume and jump to the mirror
    const mirror = $("#experience");
    if (mirror) mirror.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function onWheel(e) {
    if (!zoomActive) return;
    if (e.deltaY === 0) return;
    e.preventDefault(); // stop the page from scrolling
    zoomProgress = clamp01(zoomProgress + e.deltaY * STEP);
    applyZoom();
    if (zoomProgress >= 1) releaseZoom();
  }

  function onKey(e) {
    if (!zoomActive) return;
    const forward = ["ArrowDown", "PageDown", " "];
    const backward = ["ArrowUp", "PageUp"];
    if (forward.includes(e.key) || backward.includes(e.key)) {
      e.preventDefault();
      const dir = forward.includes(e.key) ? 1 : -1;
      zoomProgress = clamp01(zoomProgress + dir * 0.06);
      applyZoom();
      if (zoomProgress >= 1) releaseZoom();
    }
  }

  function onTouchStart(e) {
    if (!zoomActive) return;
    touchStartY = e.touches[0].clientY;
  }
  function onTouchMove(e) {
    if (!zoomActive || touchStartY == null) return;
    const dy = touchStartY - e.touches[0].clientY; // swipe up => positive
    if (Math.abs(dy) < 2) return;
    e.preventDefault();
    zoomProgress = clamp01(zoomProgress + dy * (STEP * 3.0));
    applyZoom();
    if (zoomProgress >= 1) releaseZoom();
  }

  function bindZoomHandlers() {
    if (!scene) return;
    BODY.style.overflow = "hidden"; // lock page scroll during intro
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    applyZoom();
  }

  function unbindZoomHandlers() {
    window.removeEventListener("wheel", onWheel);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("touchstart", onTouchStart);
    window.removeEventListener("touchmove", onTouchMove);
    BODY.style.overflow = "";
  }

  if (zoomActive) bindZoomHandlers();

  /* ---------------------------------
   *  SECTION ACTIVE CUE (optional)
   * --------------------------------- */
  const sections = $$(".section");
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const el = entry.target;
        if (entry.isIntersecting) el.classList.add("active");
        else el.classList.remove("active");
      });
    },
    { threshold: 0.6 }
  );
  sections.forEach((sec) => io.observe(sec));

  /* ---------------------------------
   *  QUESTIONS, AI ANSWERS, GLOW
   * --------------------------------- */
  const QUESTION_BANK = [
    { id: "q1", label: "What is happiness?", tone: "emotional" },
    { id: "q2", label: "How do we fix bias?", tone: "rational" },
    { id: "q3", label: "Who deserves a voice?", tone: "ethical" },
    { id: "q4", label: "Is AI neutral?", tone: "critical" },
  ];

  const AI_ANSWERS = {
    emotional:
      "Happiness is context‑bound; seek balance, connection, and meaning in ordinary rituals.",
    rational:
      "Bias needs audits, diverse data, transparent goals, and human oversight at every step.",
    ethical:
      "Everyone. Platform design should elevate under‑represented perspectives without tokenism.",
    critical:
      "No. AI reflects data, design choices, and power structures—neutrality is a narrative.",
  };

  const GLOW_BY_TONE = {
    emotional: "#77a6ff",
    rational: "#ffb870",
    ethical: "#9cffd0",
    critical: "#ff7a7a",
  };

  const questionList = $("#question-list");
  const tplQuestion = $("#tpl-question");
  const aiText = $("#ai-text");
  const aiGlow = $("#ai-glow");
  const humanStream = $("#human-stream");

  function renderQuestions() {
    if (!questionList || !tplQuestion) return;
    questionList.innerHTML = "";
    QUESTION_BANK.forEach((q, idx) => {
      const node = tplQuestion.content.firstElementChild.cloneNode(true);
      const btn = node.querySelector("button");
      btn.textContent = q.label;
      btn.dataset.id = q.id;
      btn.dataset.tone = q.tone;
      btn.setAttribute("aria-pressed", "false");
      btn.classList.add("question-pill");
      btn.addEventListener("click", onQuestionClick);
      if (idx === 0) btn.classList.add("is-default");
      questionList.appendChild(node);
    });
  }

  function onQuestionClick(e) {
    const btn = e.currentTarget;
    const tone = btn.dataset.tone;
    $$(".question-pill", questionList).forEach((b) =>
      b.setAttribute("aria-pressed", "false")
    );
    btn.setAttribute("aria-pressed", "true");
    setAIText(AI_ANSWERS[tone] || "Thinking about that…", tone);
    seedHumanStream();
  }

  function setAIText(text, tone) {
    if (!aiText) return;
    aiText.dataset.state = "active";
    aiText.style.opacity = "1";
    aiText.style.transform = "scale(1)";
    aiText.textContent = text;
    if (aiGlow)
      aiGlow.style.background = `radial-gradient(600px 260px at 50% 30%, ${
        GLOW_BY_TONE[tone] || "#77a6ff"
      }, transparent 60%)`;
  }

  /* ---------------------------------
   *  HUMAN RESPONSES (SIMULATED)
   * --------------------------------- */
  const HUMAN_POOL = [
    {
      text: "Joy is a morning walk with my dad.",
      age: "18–24",
      gender: "F",
      job: "Retail",
    },
    {
      text: "Audit the data, then the incentives.",
      age: "35–44",
      gender: "M",
      job: "Policy",
    },
    {
      text: "If you’re absent, power fills in for you.",
      age: "25–34",
      gender: "NB",
      job: "Design",
    },
    {
      text: "Neutral? Show me who benefits.",
      age: "45–54",
      gender: "F",
      job: "Academia",
    },
    {
      text: "Happiness is having enough time.",
      age: "25–34",
      gender: "M",
      job: "Tech",
    },
    {
      text: "More outreach than polish.",
      age: "35–44",
      gender: "F",
      job: "Community",
    },
  ];

  let streamTimer = null;
  let streamCount = 0;

  function seedHumanStream() {
    if (!humanStream) return;
    humanStream.innerHTML = "";
    streamCount = 0;
    clearInterval(streamTimer);
    pushHumanChip(HUMAN_POOL[Math.floor(Math.random() * HUMAN_POOL.length)]);
    streamTimer = setInterval(() => {
      pushHumanChip(HUMAN_POOL[Math.floor(Math.random() * HUMAN_POOL.length)]);
    }, 2800);
  }

  function pushHumanChip(entry) {
    if (!humanStream) return;
    const tpl = $("#tpl-human");
    if (!tpl) return;
    const node = tpl.content.firstElementChild.cloneNode(true);
    node.querySelector(".human-text").textContent = entry.text;
    node.dataset.age = entry.age;
    node.dataset.gender = entry.gender;
    node.dataset.job = entry.job;
    node.querySelector(
      ".human-meta"
    ).textContent = `${entry.age} • ${entry.gender} • ${entry.job}`;
    humanStream.appendChild(node);

    streamCount++;
    if (aiText) {
      const shrink = Math.min(0.5, streamCount * 0.05); // cap at 0.5 scale reduction
      aiText.style.opacity = String(Math.max(0.2, 1 - streamCount * 0.08));
      aiText.style.transform = `scale(${1 - shrink})`;
    }

    const MAX_CHIPS = 10;
    const chips = $$(".human-chip", humanStream);
    if (chips.length > MAX_CHIPS) chips[0].remove();
  }

  /* ---------------------------------
   *  QR PLACEHOLDER (for layout only)
   * --------------------------------- */
  function drawQRPlaceholder() {
    const canvas = $("#qr-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width,
      h = canvas.height;
    ctx.fillStyle = "#0b0f16";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#2e3a52";
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = "#77a6ff";
    const squares = 30;
    for (let i = 0; i < 120; i++) {
      const x = Math.floor(Math.random() * squares);
      const y = Math.floor(Math.random() * squares);
      const size = Math.floor(w / squares);
      if ((x < 5 && y < 5) || (x > 24 && y < 5) || (x < 5 && y > 24)) continue; // leave finder corners
      if (Math.random() > 0.82)
        ctx.fillRect(x * size, y * size, size - 1, size - 1);
    }
    ctx.fillStyle = "#9cffd0";
    const fp = (ox, oy) => {
      ctx.fillRect(ox, oy, 26, 26);
      ctx.fillStyle = "#0b0f16";
      ctx.fillRect(ox + 4, oy + 4, 18, 18);
      ctx.fillStyle = "#9cffd0";
      ctx.fillRect(ox + 8, oy + 8, 10, 10);
    };
    fp(8, 8);
    fp(w - 34, 8);
    fp(8, h - 34);
  }

  /* ---------------------------------
   *  INIT
   * --------------------------------- */
  function init() {
    renderQuestions();
    drawQRPlaceholder();
    const first = $(".question-pill");
    if (first) first.click();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
