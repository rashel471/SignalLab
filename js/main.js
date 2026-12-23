/**
 * ============================================================================
 * SignalLab — Main Application Controller (main.js)
 * ============================================================================
 */
(function () {
  "use strict";

  const NC = window.NumberConverter;
  const LC = window.LineCoding;
  const EC = window.ErrorControl;
  const FL = window.FramingLab;
  const HM = window.HistoryManager;
  const QM = window.QuizManager;

  const THEME_KEY = "ns_sim_theme_v1";
  const MAX_INTERACTIVE_BITS = 16;
  const STEP_TRUNCATE_LIMIT = 50;

  const SECTION_META = {
    home: {
      title: "Dashboard",
      subtitle: "Data Communication, Signal Encoding, Error Control & Radix Lab"
    },
    simulator: {
      title: "Data Encoding",
      subtitle: "ASCII text bytes, IPv4 32-bit breakdown & optional binary conversion"
    },
    linecoding: {
      title: "Line Coding Lab",
      subtitle: "Interactive SVG waveforms for NRZ-L, NRZ-I, RZ, Manchester & Bipolar-AMI"
    },
    errorlab: {
      title: "Error Control Lab",
      subtitle: "Parity, Checksum, CRC modulo-2 XOR division & Hamming Code correction"
    },
    framing: {
      title: "Framing & Capacity",
      subtitle: "HDLC Bit/Byte stuffing plus Nyquist & Shannon channel rate calculators"
    },
    learn: {
      title: "Learning Center",
      subtitle: "Physical signaling, Error Control, Framing, Capacity & OSI layers"
    },
    quiz: {
      title: "Practice Quiz",
      subtitle: "20 curated Data Communication questions with instant explanations"
    },
    history: {
      title: "Lab Activity History",
      subtitle: "Persistent localStorage log of your Data Communication lab runs"
    }
  };

  const state = {
    activeSection: "home",
    lastConversion: null,
    activeMethodIndex: 0,
    showAllSteps: false,
    quizDifficulty: "beginner",
    quizCount: 10,
    quizTopic: "all",
    quizSession: null,
    bitWidth: 8,
    lcInitialLevel: 1,
    crcSender: null,
    crcReceivedBits: "",
    hammingEncoded: null,
    hammingReceivedBits: "",
    parityEncoded: null,
    parityReceivedBits: "",
    checksumResult: null,
    checksumFlipBit: false
  };

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function arrowSvg() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>';
  }

  function badgeHtml(base) {
    const meta = NC.getBaseMeta(base);
    return '<span class="badge-base ' + meta.badgeClass + '">' + meta.short + "</span>";
  }

  function showToast(message, variant) {
    const container = $("toastContainer");
    const toast = document.createElement("div");
    toast.className = "toast" + (variant ? " toast-" + variant : "");
    toast.textContent = message;
    container.appendChild(toast);

    window.setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(8px)";
      toast.style.transition = "all 0.2s ease";
      window.setTimeout(() => toast.remove(), 220);
    }, 2400);
  }

  function copyText(text, label) {
    if (!text) return;
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(
        () => showToast("Copied " + (label || text) + " to clipboard", "success"),
        () => fallbackCopy(text, label)
      );
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.focus();
    area.select();
    try {
      document.execCommand("copy");
      showToast("Copied " + (label || text) + " to clipboard", "success");
    } catch (_err) {
      showToast("Could not copy automatically. Please copy manually.", "error");
    }
    area.remove();
  }

  function applyTheme(theme) {
    const resolved = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", resolved);
    const label = $("themeLabel");
    if (label) label.textContent = resolved === "dark" ? "Light" : "Dark";
    try {
      localStorage.setItem(THEME_KEY, resolved);
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem(THEME_KEY);
    } catch (_err) {
      saved = null;
    }
    if (saved) {
      applyTheme(saved);
    } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) {
      applyTheme("light");
    } else {
      applyTheme("dark");
    }
  }

  function setSidebarOpen(isOpen) {
    $("sidebar").classList.toggle("open", isOpen);
    $("sidebarBackdrop").classList.toggle("open", isOpen);
    $("menuToggleBtn").setAttribute("aria-expanded", String(isOpen));
  }

  function navigateTo(sectionId) {
    if (!SECTION_META[sectionId]) return;
    state.activeSection = sectionId;

    document.querySelectorAll(".view").forEach((view) => {
      view.classList.toggle("active", view.id === "view-" + sectionId);
    });

    document.querySelectorAll(".nav-item").forEach((btn) => {
      const active = btn.dataset.section === sectionId;
      btn.classList.toggle("active", active);
      if (active) {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
    });

    $("pageTitle").textContent = SECTION_META[sectionId].title;
    $("pageSubtitle").textContent = SECTION_META[sectionId].subtitle;
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (sectionId === "history") {
      renderHistory();
    }
  }

  function updateInputHints() {
    const src = Number($("sourceBase").value);
    const meta = NC.getBaseMeta(src);
    $("validDigitsHint").innerHTML = "Allowed digits: <code>" + meta.digitsCompact + "</code>";
    $("inputBaseSubscript").textContent = "Base " + meta.base;
    $("numberInput").placeholder = meta.placeholder;
  }

  function showInputError(message) {
    const errEl = $("inputError");
    errEl.textContent = message;
    errEl.hidden = false;
    $("numberInput").classList.add("is-invalid");
  }

  function clearInputMessages() {
    $("inputError").hidden = true;
    $("inputError").textContent = "";
    $("inputNote").hidden = true;
    $("inputNote").textContent = "";
    $("numberInput").classList.remove("is-invalid");
  }

  function renderEmptyResult() {
    const src = Number($("sourceBase").value);
    const dst = Number($("targetBase").value);
    $("conversionRoute").innerHTML = badgeHtml(src) + arrowSvg() + badgeHtml(dst);
    $("resultBitCount").textContent = "Waiting for input";
    $("resultEquation").innerHTML = "Enter a number and click Convert";
    $("resultValue").textContent = "—";
    $("resultValue").classList.add("is-placeholder");
    $("resultSubscript").textContent = "";
    $("copyResultBtn").disabled = true;
    $("copyGroupedBtn").disabled = true;
    $("savedIndicator").textContent = "";
    $("allBase2").textContent = "—";
    $("allBase10").textContent = "—";
    $("allBase8").textContent = "—";
    $("allBase16").textContent = "—";
    $("methodTabs").innerHTML = "";
    $("stepsMethodDesc").textContent = "Run a conversion to inspect the mathematical step-by-step explanation.";
    $("stepsContent").innerHTML = '<div class="step-note">Ready when you are — try entering <code>25</code> in Decimal or clicking one of the quick examples above.</div>';
    renderBitVisualizer(0n, false);
  }

  function runConversion(options) {
    const opts = options || {};
    const saveToHistory = opts.save !== false;
    const raw = $("numberInput").value;
    const src = Number($("sourceBase").value);
    const dst = Number($("targetBase").value);

    clearInputMessages();

    const result = NC.convert(raw, src, dst);
    if (!result.ok) {
      state.lastConversion = null;
      showInputError(result.error);
      $("savedIndicator").textContent = "";
      $("copyResultBtn").disabled = true;
      $("copyGroupedBtn").disabled = true;
      return null;
    }

    state.lastConversion = result;
    state.activeMethodIndex = 0;
    state.showAllSteps = false;

    if (result.hadLeadingZeros) {
      const noteEl = $("inputNote");
      noteEl.textContent = "Leading zeros normalized: " + result.rawInput + " → " + result.normalizedInput;
      noteEl.hidden = false;
    }

    $("conversionRoute").innerHTML = badgeHtml(src) + arrowSvg() + badgeHtml(dst);
    $("resultBitCount").textContent = result.bitLength + (result.bitLength === 1 ? " bit" : " bits");
    $("resultEquation").innerHTML = escapeHtml(result.normalizedInput) + "<sub>" + src + "</sub> =";
    $("resultValue").textContent = result.result;
    $("resultValue").classList.remove("is-placeholder");
    $("resultSubscript").textContent = String(dst);
    $("copyResultBtn").disabled = false;
    $("copyGroupedBtn").disabled = false;

    $("allBase2").textContent = result.allBases[2];
    $("allBase10").textContent = result.allBases[10];
    $("allBase8").textContent = result.allBases[8];
    $("allBase16").textContent = result.allBases[16];

    if (saveToHistory) {
      const saved = HM.add({
        module: "Encoding",
        route: NC.getBaseMeta(src).short + " → " + NC.getBaseMeta(dst).short,
        input: result.normalizedInput,
        result: result.result
      });
      updateHistoryCounters();
      $("savedIndicator").textContent = saved.added ? "Saved to history" : "Already in history";
      window.setTimeout(() => {
        if ($("savedIndicator").textContent) {
          $("savedIndicator").textContent = "";
        }
      }, 2600);
    }

    renderBitVisualizer(result.decimalValue, true);
    renderExplanation(result);

    return result;
  }

  function renderBitVisualizer(decimalValue, isValid) {
    const strip = $("bitStrip");
    const summary = $("bitVizSummary");
    const badge = $("bitWidthBadge");
    const resetBtn = $("bitResetBtn");
    const invertBtn = $("bitInvertBtn");

    if (!isValid) {
      strip.innerHTML = '<div class="bit-viz-disabled">Enter a valid integer to inspect its interactive binary register.</div>';
      summary.textContent = "";
      badge.textContent = "—";
      resetBtn.disabled = true;
      invertBtn.disabled = true;
      return;
    }

    const binStr = decimalValue === 0n ? "0" : decimalValue.toString(2);
    if (binStr.length > MAX_INTERACTIVE_BITS) {
      strip.innerHTML = '<div class="bit-viz-disabled">This integer requires <strong>' + binStr.length + " bits</strong> — too wide for the 16-bit interactive toggle strip, though the exact BigInt conversion and steps above are completely accurate.</div>";
      summary.textContent = "";
      badge.textContent = binStr.length + " bits";
      resetBtn.disabled = true;
      invertBtn.disabled = true;
      return;
    }

    const width = binStr.length <= 8 ? 8 : binStr.length <= 12 ? 12 : 16;
    state.bitWidth = width;
    badge.textContent = width + "-bit view";
    resetBtn.disabled = false;
    invertBtn.disabled = false;

    const padded = binStr.padStart(width, "0");
    let html = "";
    const activeWeights = [];

    for (let i = 0; i < width; i++) {
      const bitIndex = width - 1 - i;
      const bit = padded[i];
      const weight = 1 << bitIndex;
      const isOn = bit === "1";
      if (isOn) activeWeights.push(weight.toLocaleString());

      html +=
        '<button type="button" class="bit-cell' + (isOn ? " bit-on" : "") + '" data-bit-index="' + bitIndex + '" aria-pressed="' + isOn + '" title="Toggle 2^' + bitIndex + " (" + weight + ')">' +
        '<span class="bit-pow">2' + NC.toSuperscript(bitIndex) + "</span>" +
        '<span class="bit-digit">' + bit + "</span>" +
        '<span class="bit-weight">' + weight + "</span>" +
        "</button>";
    }

    strip.innerHTML = html;
    summary.textContent = activeWeights.length > 0
      ? "Active weights: " + activeWeights.join(" + ") + " = " + decimalValue.toString(10)
      : "All bits are 0 → Decimal value = 0";
  }

  function applyBigIntToSimulator(newBigVal) {
    const src = Number($("sourceBase").value);
    const formatted = NC.formatFromBigInt(newBigVal, src);
    $("numberInput").value = formatted;
    runConversion({ save: false });
  }

  function renderExplanation(conversion) {
    const tabsEl = $("methodTabs");
    const descEl = $("stepsMethodDesc");
    const contentEl = $("stepsContent");
    const methods = conversion.methods;

    if (state.activeMethodIndex >= methods.length) {
      state.activeMethodIndex = 0;
    }

    if (methods.length > 1) {
      tabsEl.innerHTML = methods.map((m, idx) =>
        '<button type="button" role="tab" aria-selected="' + (idx === state.activeMethodIndex) + '" class="method-tab' + (idx === state.activeMethodIndex ? " active" : "") + '" data-method-index="' + idx + '">' + escapeHtml(m.label) + "</button>"
      ).join("");
    } else {
      tabsEl.innerHTML = '<span class="badge-soft">' + escapeHtml(methods[0].label) + "</span>";
    }

    const activeMethod = methods[state.activeMethodIndex];
    descEl.textContent = activeMethod.description;

    const htmlParts = activeMethod.stages.map((stage) => renderStage(stage, conversion));
    contentEl.innerHTML = htmlParts.join("");
  }

  function renderStage(stage, conversion) {
    if (stage.type === "identity") {
      return (
        "<div>" +
        '<div class="step-stage-title">' + escapeHtml(stage.title) + "</div>" +
        '<div class="total-banner"><strong>' + escapeHtml(stage.value) + "<sub>" + stage.base + "</sub></strong> = <strong>" + escapeHtml(stage.result) + "<sub>" + stage.base + "</sub></strong></div>" +
        "</div>"
      );
    }

    if (stage.type === "division") {
      const steps = stage.steps;
      const shouldTruncate = !state.showAllSteps && steps.length > STEP_TRUNCATE_LIMIT;
      const visibleSteps = shouldTruncate
        ? steps.slice(0, 20).concat([null], steps.slice(-20))
        : steps;

      let rowsHtml = "";
      visibleSteps.forEach((s) => {
        if (s === null) {
          rowsHtml +=
            '<div class="truncated-toggle-wrap">' +
            "<span>Showing first 20 and last 20 of <strong>" + steps.length + "</strong> division steps for fast rendering.</span>" +
            '<button type="button" class="btn btn-secondary btn-sm" id="toggleAllStepsBtn">Show All Steps</button>' +
            "</div>";
          return;
        }
        const remLabel = stage.targetBase === 16 && s.remainder >= 10
          ? s.remainder + " (" + s.remainderChar + ")"
          : s.remainderChar;
        rowsHtml +=
          '<div class="division-row">' +
          '<span class="step-num">' + s.index + "</span>" +
          '<span class="division-expr">' + escapeHtml(s.dividend) + " &divide; " + s.divisor + " = " + escapeHtml(s.quotient) + "</span>" +
          '<span class="rem-pill">remainder ' + escapeHtml(remLabel) + "</span>" +
          "</div>";
      });

      return (
        "<div>" +
        '<div class="step-stage-title">' + escapeHtml(stage.title) + "</div>" +
        '<div class="division-list">' + rowsHtml + "</div>" +
        '<div class="step-note" style="margin-top:10px;">' + escapeHtml(stage.note) + "</div>" +
        '<div class="total-banner" style="margin-top:10px;">Final result: <strong>' + escapeHtml(stage.result) + "<sub>" + stage.targetBase + "</sub></strong></div>" +
        "</div>"
      );
    }

    if (stage.type === "expansion") {
      const terms = stage.terms;
      const shouldTruncate = !state.showAllSteps && terms.length > STEP_TRUNCATE_LIMIT;
      const visibleTerms = shouldTruncate
        ? terms.slice(0, 20).concat([null], terms.slice(-20))
        : terms;

      let rowsHtml = "";
      visibleTerms.forEach((t) => {
        if (t === null) {
          rowsHtml +=
            '<div class="truncated-toggle-wrap">' +
            "<span>Showing first 20 and last 20 of <strong>" + terms.length + "</strong> positional terms.</span>" +
            '<button type="button" class="btn btn-secondary btn-sm" id="toggleAllStepsBtn">Show All Terms</button>' +
            "</div>";
          return;
        }
        const digitDisplay = t.base === 16 && t.digitValue >= 10
          ? t.digitChar + " (" + t.digitValue + ")"
          : t.digitChar;
        rowsHtml +=
          '<div class="expansion-row">' +
          "<span>" + escapeHtml(digitDisplay) + " &times; " + t.base + escapeHtml(t.powerSup) + " <small style='color:var(--text-muted)'>(weight " + escapeHtml(t.weight) + ")</small></span>" +
          '<span class="expansion-contrib">= ' + escapeHtml(t.contribution) + "</span>" +
          "</div>";
      });

      const sumPreview = terms.length <= 14
        ? terms.map((t) => t.contribution).join(" + ") + " = "
        : "Sum of all " + terms.length + " terms = ";

      return (
        "<div>" +
        '<div class="step-stage-title">' + escapeHtml(stage.title) + "</div>" +
        '<div class="expansion-list">' + rowsHtml + "</div>" +
        '<div class="step-note" style="margin-top:10px;">' + escapeHtml(stage.note) + "</div>" +
        '<div class="total-banner" style="margin-top:10px;">Total = ' + escapeHtml(sumPreview) + "<strong>" + escapeHtml(stage.total) + "<sub>10</sub></strong></div>" +
        "</div>"
      );
    }

    if (stage.type === "grouping") {
      const groups = stage.groups;
      const shouldTruncate = !state.showAllSteps && groups.length > 40;
      const visibleGroups = shouldTruncate
        ? groups.slice(0, 18).concat([null], groups.slice(-18))
        : groups;

      const tilesHtml = visibleGroups.map((g) => {
        if (g === null) {
          return '<div class="group-tile" style="display:grid;place-items:center;"><button type="button" class="btn btn-secondary btn-sm" id="toggleAllStepsBtn">Show All (' + groups.length + ")</button></div>";
        }
        if (stage.direction === "bin-to-radix") {
          const padPart = g.paddedCount > 0 ? '<span class="pad-zero">' + g.fromBits.slice(0, g.paddedCount) + "</span>" : "";
          const realPart = g.fromBits.slice(g.paddedCount);
          return (
            '<div class="group-tile">' +
            '<div class="group-from">' + padPart + escapeHtml(realPart) + "</div>" +
            '<div class="group-arrow">&darr;</div>' +
            '<div class="group-to">' + escapeHtml(g.toChar) + "</div>" +
            (g.note ? '<div class="group-note">' + escapeHtml(g.note) + "</div>" : "") +
            "</div>"
          );
        }
        return (
          '<div class="group-tile">' +
          '<div class="group-from">' + escapeHtml(g.fromChar) + "</div>" +
          '<div class="group-arrow">&darr;</div>' +
          '<div class="group-to">' + escapeHtml(g.toBits) + "</div>" +
          (g.note ? '<div class="group-note">' + escapeHtml(g.note) + "</div>" : "") +
          "</div>"
        );
      }).join("");

      const targetBaseLabel = stage.direction === "radix-to-bin" ? 2 : conversion.targetBase;
      return (
        "<div>" +
        '<div class="step-stage-title">' + escapeHtml(stage.title) + "</div>" +
        '<div class="grouping-grid">' + tilesHtml + "</div>" +
        '<div class="step-note" style="margin-top:10px;">' + escapeHtml(stage.note) + "</div>" +
        '<div class="total-banner" style="margin-top:10px;">Result: <strong>' + escapeHtml(stage.result) + "<sub>" + targetBaseLabel + "</sub></strong></div>" +
        "</div>"
      );
    }

    return "";
  }

  function loadPreset(sourceBase, targetBase, value) {
    $("sourceBase").value = String(sourceBase);
    $("targetBase").value = String(targetBase);
    $("numberInput").value = String(value);
    updateInputHints();
    navigateTo("simulator");
    runConversion({ save: true });
  }

  function buildDigitReferenceTable() {
    const tbody = document.querySelector("#digitRefTable tbody");
    let rows = "";
    for (let i = 0; i <= 15; i++) {
      const bin = i.toString(2).padStart(4, "0");
      const oct = i.toString(8);
      const hex = i.toString(16).toUpperCase();
      rows +=
        '<tr data-ref-dec="' + i + '" title="Click to convert ' + i + ' in the simulator">' +
        "<td>" + i + "</td>" +
        "<td>" + bin + "</td>" +
        "<td>" + oct + "</td>" +
        "<td>" + hex + "</td>" +
        "</tr>";
    }
    tbody.innerHTML = rows;
  }

  function updateRgbDemo() {
    const r = Number($("rgbR").value);
    const g = Number($("rgbG").value);
    const b = Number($("rgbB").value);
    const rh = r.toString(16).toUpperCase().padStart(2, "0");
    const gh = g.toString(16).toUpperCase().padStart(2, "0");
    const bh = b.toString(16).toUpperCase().padStart(2, "0");
    const hex = "#" + rh + gh + bh;

    $("rgbRVal").textContent = r + " (" + rh + "₁₆)";
    $("rgbGVal").textContent = g + " (" + gh + "₁₆)";
    $("rgbBVal").textContent = b + " (" + bh + "₁₆)";
    $("colorPreviewBox").style.backgroundColor = hex;
    $("colorPreviewCode").textContent = hex;
  }

  function showQuizScreen(screen) {
    $("quizSetup").hidden = screen !== "setup";
    $("quizActive").hidden = screen !== "active";
    $("quizSummary").hidden = screen !== "summary";
  }

  function startQuiz() {
    state.quizSession = QM.createSession(state.quizCount, state.quizTopic);
    showQuizScreen("active");
    renderCurrentQuestion();
  }

  function renderCurrentQuestion() {
    const s = state.quizSession;
    const q = s.questions[s.currentIndex];
    const pct = Math.round(((s.currentIndex) / s.questions.length) * 100);

    $("quizProgressLabel").textContent = "Question " + (s.currentIndex + 1) + " of " + s.questions.length;
    $("quizDiffBadge").textContent = q.topicLabel;
    $("quizLiveScore").textContent = String(s.score);
    $("quizStreak").textContent = String(s.streak);
    $("quizProgressFill").style.width = pct + "%";

    $("quizRoute").innerHTML = '<span class="badge-soft">' + escapeHtml(q.topicLabel) + "</span>";
    $("quizPrompt").innerHTML = q.promptHtml;

    $("quizOptions").innerHTML = q.options.map((opt, idx) =>
      '<button type="button" class="quiz-opt" data-option="' + escapeHtml(opt) + '">' +
      '<span class="opt-key">' + (idx + 1) + "</span>" +
      "<span>" + escapeHtml(opt) + "</span>" +
      "</button>"
    ).join("");

    $("quizFeedback").hidden = true;
    $("quizFeedback").className = "quiz-feedback-box";
    $("nextQuestionBtn").hidden = true;
  }

  function submitQuizOption(chosenValue) {
    const s = state.quizSession;
    if (!s) return;
    const q = QM.answerCurrent(s, chosenValue);
    if (!q) return;

    document.querySelectorAll(".quiz-opt").forEach((btn) => {
      const val = btn.dataset.option;
      btn.disabled = true;
      if (val === q.correctAnswer) {
        btn.classList.add("correct");
      } else if (val === chosenValue && !q.isCorrect) {
        btn.classList.add("wrong");
      }
    });

    $("quizLiveScore").textContent = String(s.score);
    $("quizStreak").textContent = String(s.streak);
    $("quizProgressFill").style.width = Math.round(((s.currentIndex + 1) / s.questions.length) * 100) + "%";

    const fb = $("quizFeedback");
    fb.hidden = false;
    fb.classList.add(q.isCorrect ? "is-correct" : "is-wrong");
    $("quizFeedbackHeadline").textContent = q.isCorrect
      ? "Correct! Answer: " + q.correctAnswer
      : "Not quite — the correct answer is " + q.correctAnswer + ".";
    $("quizFeedbackExplanation").textContent = q.explanation;

    const nextBtn = $("nextQuestionBtn");
    nextBtn.hidden = false;
    nextBtn.querySelector("span").textContent = s.currentIndex + 1 === s.questions.length ? "View Results" : "Next Question";
  }

  function renderQuizSummary() {
    const s = state.quizSession;
    const sum = QM.summarize(s);
    showQuizScreen("summary");

    $("summaryPercent").textContent = sum.percent + "%";
    $("summaryFraction").textContent = sum.score + " / " + sum.total;
    $("summaryBadge").textContent = sum.badge;
    $("summaryTitle").textContent = sum.title;
    $("summaryMessage").textContent = sum.message + " Best streak: " + sum.bestStreak + ".";

    const ring = $("summaryScoreRing");
    if (sum.percent >= 80) {
      ring.style.borderColor = "var(--success)";
      ring.style.background = "var(--success-bg)";
    } else if (sum.percent >= 50) {
      ring.style.borderColor = "var(--accent)";
      ring.style.background = "var(--accent-glow)";
    } else {
      ring.style.borderColor = "var(--warning)";
      ring.style.background = "var(--warning-bg)";
    }

    $("quizReviewList").innerHTML = s.questions.map((q) => {
      return (
        '<div class="review-item ' + (q.isCorrect ? "ok" : "no") + '">' +
        "<span>Q" + q.index + ": " + escapeHtml(q.reviewLabel) + "</span>" +
        "<span>" +
        (q.isCorrect
          ? "Your answer: <code>" + escapeHtml(q.selectedAnswer) + "</code>"
          : "You chose <code>" + escapeHtml(q.selectedAnswer) + "</code> &bull; Answer: <code>" + escapeHtml(q.correctAnswer) + "</code>") +
        "</span>" +
        "</div>"
      );
    }).join("");
  }

  function updateHistoryCounters() {
    const total = HM.count();
    $("historyCountBadge").textContent = String(total);
    $("homeHistoryStat").textContent = String(total);
    $("clearHistoryBtn").disabled = total === 0;
  }

  function renderHistory() {
    updateHistoryCounters();
    const total = HM.count();
    const query = $("historySearch").value;
    const baseFilter = $("historyBaseFilter").value;
    const filtered = HM.filter(query, baseFilter);

    $("historyStats").textContent = filtered.length === total
      ? total + (total === 1 ? " record" : " records")
      : filtered.length + " of " + total + " shown";

    const tableWrap = $("historyTableWrap");
    const emptyState = $("historyEmptyState");
    const tbody = $("historyTableBody");

    if (filtered.length === 0) {
      tableWrap.hidden = true;
      emptyState.hidden = false;
      emptyState.querySelector("h4").textContent = total === 0 ? "No lab activity yet" : "No matching records";
      emptyState.querySelector("p").textContent = total === 0
        ? "Run Line Coding, CRC, Hamming, Framing, ASCII, or IPv4 tools and they will appear here automatically."
        : "Try clearing the search query or changing the module filter.";
      return;
    }

    tableWrap.hidden = false;
    emptyState.hidden = true;

    tbody.innerHTML = filtered.map((item) => {
      const modLabel = item.module || "Encoding";
      const routeLabel = item.route || modLabel;
      const inVal = item.input || item.normalizedInput || "";
      return (
        "<tr>" +
        '<td><span class="badge-soft" title="' + escapeHtml(routeLabel) + '">' + escapeHtml(routeLabel) + "</span></td>" +
        '<td><span class="history-val" title="' + escapeHtml(inVal) + '">' + escapeHtml(inVal) + "</span></td>" +
        '<td><span class="history-val" title="' + escapeHtml(item.result) + '">' + escapeHtml(item.result) + "</span></td>" +
        '<td class="history-time">' + escapeHtml(HM.formatTimestamp(item.timestamp)) + "</td>" +
        '<td class="col-actions">' +
        '<div class="row-actions">' +
        '<button type="button" class="action-icon-btn" data-hist-action="copy" data-hist-id="' + escapeHtml(item.id) + '" title="Copy result" aria-label="Copy result">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>' +
        "</button>" +
        '<button type="button" class="action-icon-btn del" data-hist-action="delete" data-hist-id="' + escapeHtml(item.id) + '" title="Delete record" aria-label="Delete record">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>' +
        "</button>" +
        "</div>" +
        "</td>" +
        "</tr>"
      );
    }).join("");
  }

  /* --------------------------------------------------------------------------
   * Data Communication Labs: ASCII, IPv4, Line Coding, Error Lab, Framing
   * -------------------------------------------------------------------------- */
  function setSimMode(mode) {
    document.querySelectorAll("[data-sim-mode]").forEach((b) => {
      b.classList.toggle("active", b.dataset.simMode === mode);
    });
    $("simModeBases").hidden = mode !== "bases";
    $("simModeAscii").hidden = mode !== "ascii";
    $("simModeIpv4").hidden = mode !== "ipv4";
  }

  function renderAscii() {
    const res = NC.convertAscii($("asciiInput").value);
    const errEl = $("asciiError");
    if (!res.ok) {
      errEl.textContent = res.error;
      errEl.hidden = false;
      $("asciiResultWrap").innerHTML = "";
      return;
    }
    errEl.hidden = true;
    const rows = res.chars.map((c) =>
      "<tr><td><code>" + escapeHtml(c.char) + "</code></td><td>" + c.decimal + "</td><td><code>" + c.binary + "</code></td><td><code>" + c.hex + "</code></td></tr>"
    ).join("");
    $("asciiResultWrap").innerHTML =
      '<div class="total-banner">Binary stream: <strong>' + escapeHtml(res.binarySpaced) + "</strong></div>" +
      '<div class="total-banner">Hex bytes: <strong>' + escapeHtml(res.hexSpaced) + "</strong></div>" +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Char</th><th>Decimal</th><th>8-bit Binary</th><th>Hex</th></tr></thead><tbody>' + rows + "</tbody></table></div>";
  }

  function renderIpv4() {
    const res = NC.convertIpv4($("ipv4Input").value);
    const errEl = $("ipv4Error");
    if (!res.ok) {
      errEl.textContent = res.error;
      errEl.hidden = false;
      $("ipv4ResultWrap").innerHTML = "";
      return;
    }
    errEl.hidden = true;
    const tiles = res.octets.map((o, i) =>
      '<div class="group-tile"><div class="group-from">Octet ' + (i + 1) + ": " + o.decimal + '</div><div class="group-arrow">&darr;</div><div class="group-to">' + o.binary + '</div><div class="group-note">Hex: ' + o.hex + "</div></div>"
    ).join("");
    $("ipv4ResultWrap").innerHTML =
      '<div class="total-banner">32-bit Binary: <strong>' + escapeHtml(res.binaryDotted) + "</strong></div>" +
      '<div class="grouping-grid">' + tiles + "</div>" +
      '<div class="stats-grid" style="margin-top:4px;">' +
      '<div class="stat-card"><div class="stat-label">Hex (32-bit)</div><code style="font-size:0.95rem;">' + res.hexCompact + "</code></div>" +
      '<div class="stat-card"><div class="stat-label">Class</div><strong>Class ' + res.ipClass + "</strong></div>" +
      '<div class="stat-card"><div class="stat-label">Default Mask</div><code>' + res.defaultMask + "</code></div>" +
      '<div class="stat-card"><div class="stat-label">Address Scope</div><strong>' + res.scope + "</strong></div>" +
      "</div>";
  }

  function renderLineCoding() {
    const check = LC.validateBits($("lcBitInput").value);
    const errEl = $("lcError");
    if (!check.valid) {
      errEl.textContent = check.error;
      errEl.hidden = false;
      $("lcWaveformsWrap").innerHTML = "";
      return;
    }
    errEl.hidden = true;
    const primary = $("lcSchemeSelect").value;
    const compare = $("lcCompareSelect").value;
    const list = [primary];
    if (compare !== "none" && compare !== primary) list.push(compare);

    $("lcWaveformsWrap").innerHTML = list.map((schemeId) => {
      const rendered = LC.renderSvg(check.bits, schemeId, { initialLevel: state.lcInitialLevel });
      const s = rendered.scheme;
      return (
        '<div class="waveform-card">' +
        '<div class="card-header-row" style="margin-bottom:4px;">' +
        "<div><h4>" + escapeHtml(s.name) + "</h4><p>" + escapeHtml(s.rule) + "</p></div>" +
        '<span class="badge-soft">' + check.bits.length + " bits</span>" +
        "</div>" +
        '<div class="waveform-meta-grid">' +
        '<span class="badge-soft">DC Component: ' + escapeHtml(s.dcComponent) + "</span>" +
        '<span class="badge-soft">Self-Sync: ' + escapeHtml(s.selfSync) + "</span>" +
        "</div>" +
        '<div class="wf-scroll">' + rendered.svg + "</div>" +
        "</div>"
      );
    }).join("");
  }

  function setErrorLabTab(tab) {
    document.querySelectorAll("[data-err-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.errTab === tab);
    });
    $("errPanelCrc").hidden = tab !== "crc";
    $("errPanelHamming").hidden = tab !== "hamming";
    $("errPanelParity").hidden = tab !== "parity";
    $("errPanelChecksum").hidden = tab !== "checksum";
  }

  function renderCrc(resetNoise) {
    const res = EC.computeCRC($("crcDataInput").value, $("crcDivInput").value);
    const errEl = $("crcError");
    if (!res.ok) {
      errEl.textContent = res.error;
      errEl.hidden = false;
      $("crcOutput").innerHTML = "";
      return;
    }
    errEl.hidden = true;
    state.crcSender = res;
    if (resetNoise || state.crcReceivedBits.length !== res.codeword.length) {
      state.crcReceivedBits = res.codeword;
    }

    const rx = EC.verifyCRC(state.crcReceivedBits, res.divisor);
    const senderSteps = res.steps.slice(0, 18).map((s) =>
      '<div class="xor-row"><span>Step ' + s.step + " (offset " + s.offset + "): <code>" + s.windowBefore + "</code> &oplus; <code>" + s.xorPattern + "</code></span><strong>&rarr; " + s.resultWindow + "</strong></div>"
    ).join("") + (res.steps.length > 18 ? '<div class="xor-row"><span>… ' + res.steps.length + " total steps</span></div>" : "");

    const bitButtons = state.crcReceivedBits.split("").map((b, i) => {
      const flipped = b !== res.codeword[i];
      const isRem = i >= res.data.length;
      return '<button type="button" class="flip-bit' + (isRem ? " is-parity" : "") + (flipped ? " is-flipped" : "") + '" data-crc-flip="' + i + '" title="Click to flip bit ' + (i + 1) + '"><strong>' + b + "</strong><small>" + (isRem ? "R" : "D") + (i + 1) + "</small></button>";
    }).join("");

    $("crcOutput").innerHTML =
      '<div class="step-note">Appended <strong>' + res.zerosToAppend + " zeros</strong> &rarr; Dividend: <code>" + res.paddedDividend + "</code> &bull; Remainder: <code>" + res.remainder + "</code></div>" +
      '<div class="total-banner">Transmitted Codeword (Data + CRC): <strong>' + res.codeword + "</strong></div>" +
      '<div class="xor-steps-box">' + senderSteps + "</div>" +
      '<div><div class="card-header-row" style="margin-bottom:4px;"><div><h4>Simulated Channel (Click any bit to flip / inject noise)</h4></div><button type="button" class="btn btn-ghost btn-sm" id="crcResetNoiseBtn">Reset Noise</button></div>' +
      '<div class="bit-flip-strip">' + bitButtons + "</div></div>" +
      '<div class="status-banner ' + (rx.valid ? "ok" : "err") + '">' +
      (rx.valid
        ? "Receiver Check PASSED — Modulo-2 Remainder = " + rx.remainder + " (no error detected)."
        : "ERROR DETECTED — Receiver Remainder = " + rx.remainder + " (non-zero!).") +
      "</div>";
  }

  function renderHamming(resetNoise) {
    const res = EC.encodeHamming($("hammingDataInput").value);
    const errEl = $("hammingError");
    if (!res.ok) {
      errEl.textContent = res.error;
      errEl.hidden = false;
      $("hammingOutput").innerHTML = "";
      return;
    }
    errEl.hidden = true;
    state.hammingEncoded = res;
    if (resetNoise || state.hammingReceivedBits.length !== res.codeword.length) {
      state.hammingReceivedBits = res.codeword;
    }

    const dec = EC.decodeHamming(state.hammingReceivedBits);
    const pSummary = res.parityChecks.map((p) =>
      '<div class="xor-row"><span><strong>P' + p.parityPos + "</strong> covers positions [" + p.coveredPositions.join(", ") + "] (" + p.dataOnes + " data ones)</span><strong>P" + p.parityPos + " = " + p.parityBit + "</strong></div>"
    ).join("");

    const bitButtons = state.hammingReceivedBits.split("").map((b, i) => {
      const flipped = b !== res.codeword[i];
      const isP = res.roles[i] === "parity";
      return '<button type="button" class="flip-bit' + (isP ? " is-parity" : "") + (flipped ? " is-flipped" : "") + '" data-ham-flip="' + i + '" title="Flip position ' + (i + 1) + '"><strong>' + b + "</strong><small>" + (isP ? "P" : "D") + (i + 1) + "</small></button>";
    }).join("");

    let banner = "";
    if (!dec.errorDetected) {
      banner = '<div class="status-banner ok">Syndrome = ' + dec.syndromeBits + " (0) — Clean frame! Extracted data: <strong>" + dec.extractedData + "</strong></div>";
    } else if (dec.outOfRange) {
      banner = '<div class="status-banner err">Syndrome = ' + dec.syndromeBits + " (" + dec.syndrome + ") — Multiple-bit error detected beyond codeword length.</div>";
    } else {
      banner = '<div class="status-banner err">Syndrome = ' + dec.syndromeBits + " (<strong>Position " + dec.syndrome + "</strong>) — Error located &amp; auto-corrected! Fixed codeword: <strong>" + dec.correctedCodeword + "</strong> &rarr; Data: <strong>" + dec.extractedData + "</strong></div>";
    }

    $("hammingOutput").innerHTML =
      '<div class="total-banner">Hamming(' + res.totalLen + "," + res.m + ") Codeword (<strong>" + res.r + " parity bits</strong>): <strong>" + res.codeword + "</strong></div>" +
      '<div class="xor-steps-box">' + pSummary + "</div>" +
      '<div><div class="card-header-row" style="margin-bottom:4px;"><div><h4>Received Frame (Click any bit to inject error)</h4></div><button type="button" class="btn btn-ghost btn-sm" id="hamResetNoiseBtn">Reset Noise</button></div>' +
      '<div class="bit-flip-strip">' + bitButtons + "</div></div>" +
      banner;
  }

  function renderParity(resetNoise) {
    const res = EC.computeParity($("parityDataInput").value, $("parityModeSelect").value);
    const errEl = $("parityError");
    if (!res.ok) {
      errEl.textContent = res.error;
      errEl.hidden = false;
      $("parityOutput").innerHTML = "";
      return;
    }
    errEl.hidden = true;
    state.parityEncoded = res;
    if (resetNoise || state.parityReceivedBits.length !== res.codeword.length) {
      state.parityReceivedBits = res.codeword;
    }
    const rx = EC.verifyParity(state.parityReceivedBits, res.mode);
    const bitButtons = state.parityReceivedBits.split("").map((b, i) => {
      const flipped = b !== res.codeword[i];
      const isP = i === res.dataBits.length;
      return '<button type="button" class="flip-bit' + (isP ? " is-parity" : "") + (flipped ? " is-flipped" : "") + '" data-par-flip="' + i + '"><strong>' + b + "</strong><small>" + (isP ? "PAR" : "D" + (i + 1)) + "</small></button>";
    }).join("");

    $("parityOutput").innerHTML =
      '<div class="total-banner">Ones in data: ' + res.onesCount + " &bull; Appended " + res.mode + " parity bit: <strong>" + res.parityBit + "</strong> &rarr; Frame: <strong>" + res.codeword + "</strong></div>" +
      '<div><div class="card-header-row" style="margin-bottom:4px;"><div><h4>Click 1 bit (detected) or 2 bits (missed!)</h4></div><button type="button" class="btn btn-ghost btn-sm" id="parResetNoiseBtn">Reset</button></div><div class="bit-flip-strip">' + bitButtons + "</div></div>" +
      '<div class="status-banner ' + (rx.valid ? "ok" : "err") + '">' + escapeHtml(rx.note) + "</div>";
  }

  function renderChecksum() {
    const res = EC.computeChecksum($("checksumInput").value);
    const errEl = $("checksumError");
    if (!res.ok) {
      errEl.textContent = res.error;
      errEl.hidden = false;
      $("checksumOutput").innerHTML = "";
      return;
    }
    errEl.hidden = true;
    state.checksumResult = res;

    const txBytes = res.transmitted.slice();
    if (state.checksumFlipBit) {
      const first = txBytes[0].split("");
      first[first.length - 1] = first[first.length - 1] === "0" ? "1" : "0";
      txBytes[0] = first.join("");
    }
    const rx = EC.verifyChecksum(txBytes);

    const stepsHtml = res.senderSteps.map((s) =>
      '<div class="xor-row"><span>' + escapeHtml(s.label) + (s.carry ? " (carry " + s.carry + " wrapped)" : "") + "</span><strong>" + s.wrappedBinary + " (" + s.decimal + ")</strong></div>"
    ).join("");

    $("checksumOutput").innerHTML =
      '<div class="xor-steps-box">' + stepsHtml + "</div>" +
      '<div class="total-banner">1&rsquo;s Complement Checksum: <strong>' + res.checksum + "</strong></div>" +
      '<div class="inline-form-row"><button type="button" class="btn btn-secondary btn-sm" id="checksumToggleNoiseBtn">' + (state.checksumFlipBit ? "Remove Noise from Byte 1" : "Inject 1-Bit Noise into Byte 1") + "</button></div>" +
      '<div class="status-banner ' + (rx.valid ? "ok" : "err") + '">' +
      (rx.valid
        ? "Receiver Check PASSED — Sum = " + rx.receiverSum + " → Complement = " + rx.finalComplement + "."
        : "ERROR DETECTED — Sum = " + rx.receiverSum + " → Complement = " + rx.finalComplement + " (non-zero!).") +
      "</div>";
  }

  function renderBitStuffing() {
    const res = FL.bitStuff($("bitStuffInput").value);
    const errEl = $("bitStuffError");
    if (!res.ok) {
      errEl.textContent = res.error;
      errEl.hidden = false;
      $("bitStuffOutput").innerHTML = "";
      return;
    }
    errEl.hidden = true;
    const strip = res.tokens.map((t) =>
      '<span class="flip-bit' + (t.stuffed ? " is-stuffed" : "") + '" style="min-width:28px;padding:6px 4px;"><strong>' + t.bit + "</strong><small>" + (t.stuffed ? "S" : "&nbsp;") + "</small></span>"
    ).join("");
    $("bitStuffOutput").innerHTML =
      '<div class="step-note">Stuffed <strong>' + res.stuffedCount + " zero(s)</strong> (highlighted amber). Flag: <code>" + res.flag + "</code></div>" +
      '<div class="bit-flip-strip">' + strip + "</div>" +
      '<div class="total-banner">Full HDLC Frame: <strong>' + res.flag + " " + res.stuffedPayload + " " + res.flag + "</strong></div>" +
      '<div class="capacity-steps">Destuffed recovery check: <code>' + res.destuffedPayload + "</code> (" + (res.destuffedPayload === res.original ? "EXACT MATCH" : "MISMATCH") + ")</div>";
  }

  function renderByteStuffing() {
    const res = FL.byteStuff($("byteStuffInput").value, "FLAG", "ESC");
    const errEl = $("byteStuffError");
    if (!res.ok) {
      errEl.textContent = res.error;
      errEl.hidden = false;
      $("byteStuffOutput").innerHTML = "";
      return;
    }
    errEl.hidden = true;
    const toks = res.frame.map((t) =>
      '<span class="frame-tok tok-' + t.role + '">' + escapeHtml(t.token) + "</span>"
    ).join("");
    $("byteStuffOutput").innerHTML =
      '<div class="step-note">Inserted <strong>' + res.escapedCount + " ESC token(s)</strong> before conflicting payload bytes.</div>" +
      '<div class="token-strip">' + toks + "</div>" +
      '<div class="capacity-steps">Destuffed recovery: <code>' + escapeHtml(res.recovered) + "</code></div>";
  }

  function renderCapacities() {
    const nyq = FL.computeNyquist($("nyqBandwidth").value, $("nyqLevels").value);
    $("nyqOutput").innerHTML = nyq.ok
      ? '<div class="capacity-result"><div class="cap-val">' + nyq.formatted + '</div></div><div class="capacity-steps">' + nyq.steps.map(escapeHtml).join("<br/>") + "</div>"
      : '<div class="input-feedback error-box">' + escapeHtml(nyq.error) + "</div>";

    const shan = FL.computeShannon($("shanBandwidth").value, $("shanSnr").value, $("shanUnit").value === "db");
    $("shanOutput").innerHTML = shan.ok
      ? '<div class="capacity-result"><div class="cap-val">' + shan.formatted + '</div></div><div class="capacity-steps">' + shan.steps.map(escapeHtml).join("<br/>") + "</div>"
      : '<div class="input-feedback error-box">' + escapeHtml(shan.error) + "</div>";
  }

  function sendBitsToLineCoding(bits) {
    const clean = bits.slice(0, 32);
    $("lcBitInput").value = clean;
    navigateTo("linecoding");
    renderLineCoding();
  }

  function sendBitsToCrc(bits) {
    $("crcDataInput").value = bits.slice(0, 32);
    setErrorLabTab("crc");
    navigateTo("errorlab");
    renderCrc(true);
  }

  function bindEvents() {
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => navigateTo(btn.dataset.section));
    });

    document.querySelectorAll("[data-goto]").forEach((btn) => {
      btn.addEventListener("click", () => navigateTo(btn.dataset.goto));
    });

    $("menuToggleBtn").addEventListener("click", () => setSidebarOpen(true));
    $("sidebarCloseBtn").addEventListener("click", () => setSidebarOpen(false));
    $("sidebarBackdrop").addEventListener("click", () => setSidebarOpen(false));

    $("themeToggleBtn").addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      applyTheme(current === "dark" ? "light" : "dark");
    });

    document.querySelectorAll("[data-preset-source]").forEach((el) => {
      const activate = () => loadPreset(el.dataset.presetSource, el.dataset.presetTarget, el.dataset.presetValue);
      el.addEventListener("click", activate);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate();
        }
      });
    });

    document.querySelectorAll("[data-ex-val]").forEach((btn) => {
      btn.addEventListener("click", () => {
        loadPreset(btn.dataset.exSrc, btn.dataset.exDst, btn.dataset.exVal);
      });
    });

    $("converterForm").addEventListener("submit", (e) => {
      e.preventDefault();
      runConversion({ save: true });
    });

    $("numberInput").addEventListener("input", () => {
      const raw = $("numberInput").value;
      const src = Number($("sourceBase").value);
      if (raw.trim() === "") {
        clearInputMessages();
        return;
      }
      const check = NC.validateInput(raw, src);
      if (check.valid) {
        clearInputMessages();
      } else {
        showInputError(check.error);
      }
    });

    $("sourceBase").addEventListener("change", () => {
      updateInputHints();
      if ($("numberInput").value.trim() !== "") {
        runConversion({ save: false });
      }
    });

    $("targetBase").addEventListener("change", () => {
      if ($("numberInput").value.trim() !== "") {
        runConversion({ save: true });
      }
    });

    $("swapBasesBtn").addEventListener("click", () => {
      const btn = $("swapBasesBtn");
      btn.classList.toggle("rotated");

      const oldSrc = $("sourceBase").value;
      const oldDst = $("targetBase").value;
      $("sourceBase").value = oldDst;
      $("targetBase").value = oldSrc;
      updateInputHints();

      if (state.lastConversion && state.lastConversion.ok && state.lastConversion.sourceBase === Number(oldSrc) && NC.validateInput($("numberInput").value, Number(oldSrc)).valid) {
        $("numberInput").value = state.lastConversion.result;
        runConversion({ save: true });
      } else if ($("numberInput").value.trim() !== "") {
        runConversion({ save: false });
      } else {
        renderEmptyResult();
      }
    });

    $("clearInputBtn").addEventListener("click", () => {
      $("numberInput").value = "";
      state.lastConversion = null;
      clearInputMessages();
      renderEmptyResult();
      $("numberInput").focus();
    });

    $("copyResultBtn").addEventListener("click", () => {
      if (state.lastConversion) copyText(state.lastConversion.result, "result");
    });
    $("copyGroupedBtn").addEventListener("click", () => {
      if (state.lastConversion) copyText(state.lastConversion.groupedResult, "grouped result");
    });

    document.querySelectorAll("[data-copy-base]").forEach((card) => {
      card.addEventListener("click", () => {
        if (!state.lastConversion) return;
        const b = Number(card.dataset.copyBase);
        const val = state.lastConversion.allBases[b];
        copyText(val, NC.getBaseMeta(b).name + " value");
      });
    });

    $("bitStrip").addEventListener("click", (e) => {
      const cell = e.target.closest(".bit-cell");
      if (!cell || !state.lastConversion) return;
      const bitIndex = BigInt(cell.dataset.bitIndex);
      const nextVal = state.lastConversion.decimalValue ^ (1n << bitIndex);
      applyBigIntToSimulator(nextVal);
    });

    $("bitResetBtn").addEventListener("click", () => applyBigIntToSimulator(0n));

    $("bitInvertBtn").addEventListener("click", () => {
      if (!state.lastConversion) return;
      const mask = (1n << BigInt(state.bitWidth)) - 1n;
      const inverted = state.lastConversion.decimalValue ^ mask;
      applyBigIntToSimulator(inverted);
    });

    $("methodTabs").addEventListener("click", (e) => {
      const tab = e.target.closest(".method-tab");
      if (!tab || !state.lastConversion) return;
      state.activeMethodIndex = Number(tab.dataset.methodIndex);
      state.showAllSteps = false;
      renderExplanation(state.lastConversion);
    });

    $("stepsContent").addEventListener("click", (e) => {
      if (e.target.closest("#toggleAllStepsBtn") && state.lastConversion) {
        state.showAllSteps = true;
        renderExplanation(state.lastConversion);
      }
    });

    // Legacy base-only Learning Center widget listeners removed

    document.querySelectorAll(".diff-card").forEach((card) => {
      card.addEventListener("click", () => {
        state.quizDifficulty = card.dataset.difficulty;
        document.querySelectorAll(".diff-card").forEach((c) => c.classList.toggle("active", c === card));
      });
    });

    document.querySelectorAll(".count-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        state.quizCount = Number(pill.dataset.qcount);
        document.querySelectorAll(".count-pill").forEach((p) => p.classList.toggle("active", p === pill));
      });
    });

    $("quizTopicSelect").addEventListener("change", (e) => {
      state.quizTopic = e.target.value;
    });

    // Simulator mode tabs (Bases / ASCII / IPv4)
    document.querySelectorAll("[data-sim-mode]").forEach((btn) => {
      btn.addEventListener("click", () => setSimMode(btn.dataset.simMode));
    });
    $("asciiConvertBtn").addEventListener("click", () => {
      renderAscii();
      const res = NC.convertAscii($("asciiInput").value);
      if (res.ok) { HM.add({ module: "Encoding", route: "ASCII", input: res.text, result: res.hexSpaced }); updateHistoryCounters(); }
    });
    $("asciiInput").addEventListener("input", renderAscii);
    $("ipv4ConvertBtn").addEventListener("click", () => {
      renderIpv4();
      const res = NC.convertIpv4($("ipv4Input").value);
      if (res.ok) { HM.add({ module: "Encoding", route: "IPv4", input: res.ip, result: res.binaryDotted }); updateHistoryCounters(); }
    });
    document.querySelectorAll("[data-ipv4]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("ipv4Input").value = btn.dataset.ipv4;
        renderIpv4();
      });
    });

    // Cross-module quick send buttons
    $("sendBitsToLineBtn").addEventListener("click", () => {
      if (state.lastConversion) sendBitsToLineCoding(state.lastConversion.allBases[2]);
    });
    $("sendBitsToCrcBtn").addEventListener("click", () => {
      if (state.lastConversion) sendBitsToCrc(state.lastConversion.allBases[2]);
    });
    $("asciiSendToWaveBtn").addEventListener("click", () => {
      const res = NC.convertAscii($("asciiInput").value);
      if (res.ok) sendBitsToLineCoding(res.binaryStream.slice(0, 32));
    });
    $("ipv4SendToWaveBtn").addEventListener("click", () => {
      const res = NC.convertIpv4($("ipv4Input").value);
      if (res.ok) sendBitsToLineCoding(res.octets[0].binary);
    });

    // Line Coding events
    ["lcBitInput", "lcSchemeSelect", "lcCompareSelect"].forEach((id) => {
      $(id).addEventListener("input", renderLineCoding);
      $(id).addEventListener("change", renderLineCoding);
    });
    document.querySelectorAll("[data-lc-bits]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("lcBitInput").value = btn.dataset.lcBits;
        renderLineCoding();
      });
    });
    $("lcInitToggleBtn").addEventListener("click", () => {
      state.lcInitialLevel = state.lcInitialLevel === 1 ? -1 : 1;
      $("lcInitToggleBtn").textContent = "Initial Level: " + (state.lcInitialLevel === 1 ? "+V" : "−V");
      renderLineCoding();
    });

    // Error Control Lab events
    document.querySelectorAll("[data-err-tab]").forEach((btn) => {
      btn.addEventListener("click", () => setErrorLabTab(btn.dataset.errTab));
    });
    $("crcComputeBtn").addEventListener("click", () => {
      renderCrc(true);
      if (state.crcSender) { HM.add({ module: "Error Lab", route: "CRC", input: state.crcSender.data + " ÷ " + state.crcSender.divisor, result: state.crcSender.codeword }); updateHistoryCounters(); }
    });
    document.querySelectorAll("[data-crc-data]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("crcDataInput").value = btn.dataset.crcData;
        $("crcDivInput").value = btn.dataset.crcDiv;
        renderCrc(true);
      });
    });
    $("crcOutput").addEventListener("click", (e) => {
      const bitBtn = e.target.closest("[data-crc-flip]");
      if (bitBtn) {
        const idx = Number(bitBtn.dataset.crcFlip);
        const arr = state.crcReceivedBits.split("");
        arr[idx] = arr[idx] === "0" ? "1" : "0";
        state.crcReceivedBits = arr.join("");
        renderCrc(false);
      } else if (e.target.closest("#crcResetNoiseBtn")) {
        renderCrc(true);
      }
    });

    $("hammingEncodeBtn").addEventListener("click", () => {
      renderHamming(true);
      if (state.hammingEncoded) { HM.add({ module: "Error Lab", route: "Hamming", input: state.hammingEncoded.data, result: state.hammingEncoded.codeword }); updateHistoryCounters(); }
    });
    document.querySelectorAll("[data-ham]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("hammingDataInput").value = btn.dataset.ham;
        renderHamming(true);
      });
    });
    $("hammingOutput").addEventListener("click", (e) => {
      const bitBtn = e.target.closest("[data-ham-flip]");
      if (bitBtn) {
        const idx = Number(bitBtn.dataset.hamFlip);
        const arr = state.hammingReceivedBits.split("");
        arr[idx] = arr[idx] === "0" ? "1" : "0";
        state.hammingReceivedBits = arr.join("");
        renderHamming(false);
      } else if (e.target.closest("#hamResetNoiseBtn")) {
        renderHamming(true);
      }
    });

    $("parityComputeBtn").addEventListener("click", () => renderParity(true));
    $("parityModeSelect").addEventListener("change", () => renderParity(true));
    $("parityOutput").addEventListener("click", (e) => {
      const bitBtn = e.target.closest("[data-par-flip]");
      if (bitBtn) {
        const idx = Number(bitBtn.dataset.parFlip);
        const arr = state.parityReceivedBits.split("");
        arr[idx] = arr[idx] === "0" ? "1" : "0";
        state.parityReceivedBits = arr.join("");
        renderParity(false);
      } else if (e.target.closest("#parResetNoiseBtn")) {
        renderParity(true);
      }
    });

    $("checksumComputeBtn").addEventListener("click", () => {
      state.checksumFlipBit = false;
      renderChecksum();
    });
    $("checksumOutput").addEventListener("click", (e) => {
      if (e.target.closest("#checksumToggleNoiseBtn")) {
        state.checksumFlipBit = !state.checksumFlipBit;
        renderChecksum();
      }
    });

    // Framing & Capacity events
    $("bitStuffBtn").addEventListener("click", () => {
      renderBitStuffing();
      const r = FL.bitStuff($("bitStuffInput").value);
      if (r.ok) { HM.add({ module: "Framing", route: "Bit Stuff", input: r.original, result: r.stuffedPayload }); updateHistoryCounters(); }
    });
    $("bitStuffInput").addEventListener("input", renderBitStuffing);
    $("byteStuffBtn").addEventListener("click", () => {
      renderByteStuffing();
      const r = FL.byteStuff($("byteStuffInput").value, "FLAG", "ESC");
      if (r.ok) { HM.add({ module: "Framing", route: "Byte Stuff", input: r.originalTokens.join(" "), result: r.frame.map((t) => t.token).join(" ") }); updateHistoryCounters(); }
    });
    ["nyqBandwidth", "nyqLevels", "shanBandwidth", "shanSnr", "shanUnit"].forEach((id) => {
      $(id).addEventListener("input", renderCapacities);
      $(id).addEventListener("change", renderCapacities);
    });

    $("startQuizBtn").addEventListener("click", startQuiz);

    $("quizOptions").addEventListener("click", (e) => {
      const btn = e.target.closest(".quiz-opt");
      if (!btn || btn.disabled) return;
      submitQuizOption(btn.dataset.option);
    });

    $("nextQuestionBtn").addEventListener("click", () => {
      if (!state.quizSession) return;
      const next = QM.nextQuestion(state.quizSession);
      if (next) {
        renderCurrentQuestion();
      } else {
        renderQuizSummary();
      }
    });

    $("quitQuizBtn").addEventListener("click", () => showQuizScreen("setup"));
    $("restartQuizBtn").addEventListener("click", startQuiz);
    $("changeDiffBtn").addEventListener("click", () => showQuizScreen("setup"));

    $("historySearch").addEventListener("input", renderHistory);
    $("historyBaseFilter").addEventListener("change", renderHistory);

    $("clearHistoryBtn").addEventListener("click", () => {
      $("clearHistoryConfirm").hidden = false;
    });
    $("cancelClearHistoryBtn").addEventListener("click", () => {
      $("clearHistoryConfirm").hidden = true;
    });
    $("confirmClearHistoryBtn").addEventListener("click", () => {
      HM.clear();
      $("clearHistoryConfirm").hidden = true;
      renderHistory();
      showToast("All conversion history cleared", "success");
    });

    $("historyTableBody").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-hist-action]");
      if (!btn) return;
      const id = btn.dataset.histId;
      const action = btn.dataset.histAction;
      const record = HM.loadAll().find((item) => item.id === id);

      if (action === "delete") {
        HM.remove(id);
        renderHistory();
        showToast("Record deleted", "success");
      } else if (action === "copy" && record) {
        copyText(record.result, "result");
      } else if (action === "load" && record) {
        loadPreset(record.sourceBase, record.targetBase, record.normalizedInput);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        setSidebarOpen(false);
        return;
      }

      if (state.activeSection === "quiz" && !$("quizActive").hidden && state.quizSession) {
        const currentQ = state.quizSession.questions[state.quizSession.currentIndex];
        if (currentQ && currentQ.selectedAnswer === null && ["1", "2", "3", "4"].includes(e.key)) {
          const idx = Number(e.key) - 1;
          const opt = currentQ.options[idx];
          if (opt !== undefined) {
            submitQuizOption(opt);
          }
        } else if (e.key === "Enter" && !$("nextQuestionBtn").hidden) {
          e.preventDefault();
          $("nextQuestionBtn").click();
        }
      }
    });
  }

  function init() {
    initTheme();
    updateInputHints();
    updateHistoryCounters();
    bindEvents();
    runConversion({ save: false });
    setSimMode("ascii");
    renderAscii();
    renderIpv4();
    renderLineCoding();
    renderCrc(true);
    renderHamming(true);
    renderParity(true);
    renderChecksum();
    renderBitStuffing();
    renderByteStuffing();
    renderCapacities();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
