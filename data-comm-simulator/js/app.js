/**
 * SignalLab — Main UI Controller (app.js)
 * Wires navigation, theme toggle, Line Coding, Modulation, Error Control,
 * 2D Parity Matrix, Framing, Stop-and-Wait ARQ, Capacity & Latency, and Quiz.
 */
(function () {
  "use strict";

  const LC = window.LineCoding;
  const MOD = window.Modulation;
  const ERR = window.ErrorLab;
  const FLOW = window.FlowControl;
  const CAP = window.CapacityLab;
  const QUIZ = window.CommQuiz;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const META = {
    home: ["Overview", "End-to-end interactive Data Communication simulator"],
    linecoding: ["Line Coding Lab", "7 digital-to-digital baseband encoding waveforms"],
    modulation: ["Modulation Lab", "Real-time ASK, FSK & BPSK carrier sine waves"],
    errorlab: ["Error Control Lab", "CRC XOR, Hamming auto-correction, 2D Parity & Checksum"],
    framing: ["Framing & ARQ", "HDLC Bit/Byte Stuffing & Stop-and-Wait sequence diagrams"],
    capacity: ["Capacity & Delay", "Nyquist, Shannon, Transmission/Propagation delay & efficiency"],
    reference: ["Reference Guide", "OSI 7-layer mapping, Line Coding & Modulation comparison"],
    quiz: ["Practice Quiz", "20 curated Data Communication exam questions"],
    about: ["About Project", "SignalLab overview & developer information"]
  };

  const state = {
    lcInit: 1,
    crcRes: null, crcRx: "",
    hamRes: null, hamRx: "",
    p2dOrig: ["1011", "0110", "1101", "0011"],
    p2dCurr: ["1011", "0110", "1101", "0011"],
    csFlip: false,
    arq: "clean",
    quiz: null
  };

  /* --- Navigation & Theme --- */
  function goto(view) {
    if (!META[view]) return;
    document.querySelectorAll(".view").forEach((el) => el.classList.toggle("active", el.id === `view-${view}`));
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
    $("pageTitle").textContent = META[view][0];
    $("pageSub").textContent = META[view][1];
    $("sidebar").classList.remove("open");
    $("backdrop").classList.remove("open");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    $("themeText").textContent = t === "dark" ? "Light Mode" : "Dark Mode";
    try { localStorage.setItem("signallab_theme", t); } catch (_e) {}
  }

  /* --- Hero preview waveform --- */
  function renderHeroPreview() {
    $("heroPreviewSvg").innerHTML = LC.renderSvg("10110010", "manchester", 1).svg;
  }

  /* --- Line Coding --- */
  function renderLineCoding() {
    const v = LC.validateBits($("lcBits").value, 24);
    const err = $("lcErr");
    if (!v.valid) { err.hidden = false; err.textContent = v.error; $("lcOut").innerHTML = ""; return; }
    err.hidden = true;
    const p = $("lcPrimary").value, c = $("lcCompare").value;
    const schemes = c !== "none" && c !== p ? [p, c] : [p];
    $("lcOut").innerHTML = schemes.map((id) => {
      const r = LC.renderSvg(v.bits, id, state.lcInit);
      const s = r.scheme;
      return `<div class="card">
        <div class="card-head"><div><h3>${esc(s.name)}</h3><p class="sub" style="margin:2px 0 0;">${esc(s.rule)}</p></div><span class="badge">${v.bits.length} bits</span></div>
        <div class="meta-row"><span>DC: ${esc(s.dc)}</span><span>Sync: ${esc(s.sync)}</span><span>BW: ${esc(s.bandwidth)}</span></div>
        <div class="wf-box">${r.svg}</div>
      </div>`;
    }).join("");
  }

  /* --- Modulation (ASK/FSK/PSK) --- */
  function renderModulation() {
    const v = LC.validateBits($("modBits").value, 16);
    const err = $("modErr");
    if (!v.valid) { err.hidden = false; err.textContent = v.error; $("modOut").innerHTML = ""; return; }
    err.hidden = true;
    const mode = $("modView").value;
    const list = mode === "all" ? ["ask", "fsk", "psk"] : [mode];
    $("modOut").innerHTML = list.map((id) => {
      const r = MOD.renderSvg(v.bits, id);
      const s = r.scheme;
      return `<div class="card">
        <div class="card-head"><div><h3>${esc(s.name)}</h3><p class="sub" style="margin:2px 0 0;">${esc(s.rule)}</p></div><code>${esc(s.formula)}</code></div>
        <div class="meta-row"><span>Noise Immunity: ${esc(s.noise)}</span></div>
        <div class="wf-box">${r.svg}</div>
      </div>`;
    }).join("");
  }

  /* --- Error Control Labs --- */
  function setErrTab(tab) {
    document.querySelectorAll("[data-err]").forEach((b) => b.classList.toggle("active", b.dataset.err === tab));
    ["crc", "hamming", "parity2d", "checksum"].forEach((k) => { $(`panel-${k}`).hidden = k !== tab; });
  }

  function renderCrc(reset) {
    const res = ERR.computeCRC($("crcData").value, $("crcDiv").value);
    const err = $("crcErr");
    if (!res.ok) { err.hidden = false; err.textContent = res.error; $("crcOut").innerHTML = ""; return; }
    err.hidden = true;
    state.crcRes = res;
    if (reset || state.crcRx.length !== res.codeword.length) state.crcRx = res.codeword;
    const rx = ERR.verifyCRC(state.crcRx, res.divisor);

    const steps = res.steps.slice(0, 16).map((s) =>
      `<div class="step-row"><span>Step ${s.step} (pos ${s.offset}): <code>${s.before}</code> &oplus; <code>${s.mask}</code></span><strong>&rarr; ${s.out}</strong></div>`
    ).join("");
    const strip = state.crcRx.split("").map((b, i) => {
      const fl = b !== res.codeword[i];
      const par = i >= res.data.length;
      return `<button type="button" class="bit-btn${par ? " parity" : ""}${fl ? " flipped" : ""}" data-crc-flip="${i}"><strong>${b}</strong><small>${par ? "R" : "D"}${i + 1}</small></button>`;
    }).join("");

    $("crcOut").innerHTML =
      `<div class="banner">Dividend: <code>${res.dividend}</code> &bull; Remainder: <code>${res.remainder}</code> &bull; Codeword: <code>${res.codeword}</code></div>
       <div class="steps-box">${steps}</div>
       <div class="card-head" style="margin:6px 0 0;"><strong>Channel Noise Simulator (click any bit)</strong><button class="btn btn-ghost btn-sm" id="crcResetBtn" type="button">Reset</button></div>
       <div class="bit-strip">${strip}</div>
       <div class="banner ${rx.valid ? "ok" : "err"}">${rx.valid ? `PASS — Receiver remainder = ${rx.remainder} (no error).` : `ERROR DETECTED — Receiver remainder = ${rx.remainder} (non-zero!).`}</div>`;
  }

  function renderHamming(reset) {
    const res = ERR.encodeHamming($("hamData").value);
    const err = $("hamErr");
    if (!res.ok) { err.hidden = false; err.textContent = res.error; $("hamOut").innerHTML = ""; return; }
    err.hidden = true;
    state.hamRes = res;
    if (reset || state.hamRx.length !== res.codeword.length) state.hamRx = res.codeword;
    const dec = ERR.decodeHamming(state.hamRx);

    const cov = res.checks.map((c) =>
      `<div class="step-row"><span><strong>P${c.parityPos}</strong> covers [${c.covers.join(", ")}] (${c.dataOnes} ones)</span><strong>P${c.parityPos} = ${c.bit}</strong></div>`
    ).join("");
    const strip = state.hamRx.split("").map((b, i) => {
      const fl = b !== res.codeword[i];
      const par = res.roles[i] === "parity";
      return `<button type="button" class="bit-btn${par ? " parity" : ""}${fl ? " flipped" : ""}" data-ham-flip="${i}"><strong>${b}</strong><small>${par ? "P" : "D"}${i + 1}</small></button>`;
    }).join("");

    let status = "";
    if (!dec.errorDetected) status = `<div class="banner ok">Syndrome = ${dec.syndromeBits} (0) — Clean frame! Data: <strong>${dec.extracted}</strong></div>`;
    else if (dec.outOfRange) status = `<div class="banner err">Syndrome = ${dec.syndromeBits} (${dec.syndrome}) — Multi-bit error out of range.</div>`;
    else status = `<div class="banner err">Syndrome = ${dec.syndromeBits} (<strong>Position ${dec.syndrome}</strong>) — Auto-corrected to <strong>${dec.corrected}</strong> &rarr; Data: <strong>${dec.extracted}</strong></div>`;

    $("hamOut").innerHTML =
      `<div class="banner">Hamming(${res.n},${res.m}) Codeword (${res.r} parity bits): <code>${res.codeword}</code></div>
       <div class="steps-box">${cov}</div>
       <div class="card-head" style="margin:6px 0 0;"><strong>Received Frame (click any bit to flip)</strong><button class="btn btn-ghost btn-sm" id="hamResetBtn" type="button">Reset</button></div>
       <div class="bit-strip">${strip}</div>${status}`;
  }

  function render2DParity() {
    const cleanP = ERR.compute2DParity(state.p2dOrig);
    const currP = ERR.compute2DParity(state.p2dCurr);
    const badRows = [], badCols = [];
    for (let r = 0; r < 4; r++) if (currP.rowParities[r] !== cleanP.rowParities[r]) badRows.push(r);
    for (let c = 0; c < 4; c++) if (currP.colParities[c] !== cleanP.colParities[c]) badCols.push(c);

    let cells = "";
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const b = state.p2dCurr[r][c];
        const fl = b !== state.p2dOrig[r][c];
        cells += `<button type="button" class="p2d-cell${fl ? " flipped" : ""}" data-p2d="${r},${c}">${b}</button>`;
      }
      const rErr = badRows.includes(r);
      cells += `<div class="p2d-cell par${rErr ? " err" : ""}">${cleanP.rowParities[r]}</div>`;
    }
    for (let c = 0; c < 4; c++) {
      const cErr = badCols.includes(c);
      cells += `<div class="p2d-cell par${cErr ? " err" : ""}">${cleanP.colParities[c]}</div>`;
    }
    cells += `<div class="p2d-cell par">${cleanP.corner}</div>`;

    let msg = `<div class="banner ok">All row and column even parities match! Zero errors detected.</div>`;
    if (badRows.length === 1 && badCols.length === 1) {
      msg = `<div class="banner err">PINPOINTED — Single-bit error detected at <strong>Row ${badRows[0] + 1}, Column ${badCols[0] + 1}</strong>!</div>`;
    } else if (badRows.length > 0 || badCols.length > 0) {
      msg = `<div class="banner err">Multi-bit error detected (Bad rows: ${badRows.map((x) => x + 1).join(",") || "none"}; Bad cols: ${badCols.map((x) => x + 1).join(",") || "none"}).</div>`;
    }

    $("p2dOut").innerHTML = `<div style="overflow-x:auto;"><div class="p2d-grid">${cells}</div></div>${msg}`;
  }

  function renderChecksum() {
    const res = ERR.computeChecksum($("csInput").value);
    const err = $("csErr");
    if (!res.ok) { err.hidden = false; err.textContent = res.error; $("csOut").innerHTML = ""; return; }
    err.hidden = true;
    const tx = res.transmitted.slice();
    if (state.csFlip) {
      const b0 = tx[0].split("");
      b0[7] = b0[7] === "0" ? "1" : "0";
      tx[0] = b0.join("");
    }
    const rx = ERR.verifyChecksum(tx);
    const steps = res.steps.map((s) =>
      `<div class="step-row"><span>${esc(s.label)}${s.carry ? ` (carry ${s.carry} wrapped)` : ""}</span><strong>${s.result} (${s.dec})</strong></div>`
    ).join("");
    $("csOut").innerHTML =
      `<div class="steps-box">${steps}</div>
       <div class="banner">1&rsquo;s Complement Checksum: <code>${res.checksum}</code></div>
       <div><button class="btn btn-secondary btn-sm" id="csNoiseBtn" type="button">${state.csFlip ? "Remove Noise" : "Flip 1 Bit in Byte 1"}</button></div>
       <div class="banner ${rx.valid ? "ok" : "err"}">${rx.valid ? `PASS — Sum ${rx.sum} → Complement ${rx.complement}` : `ERROR DETECTED — Sum ${rx.sum} → Complement ${rx.complement}`}</div>`;
  }

  /* --- Framing & ARQ --- */
  function renderBitStuff() {
    const res = FLOW.bitStuff($("bitStuffIn").value);
    const err = $("bitStuffErr");
    if (!res.ok) { err.hidden = false; err.textContent = res.error; $("bitStuffOut").innerHTML = ""; return; }
    err.hidden = true;
    const strip = res.tokens.map((t) => `<span class="bit-btn${t.stuffed ? " stuffed" : ""}" style="min-width:28px;padding:6px 4px;"><strong>${t.bit}</strong><small>${t.stuffed ? "S" : "&nbsp;"}</small></span>`).join("");
    $("bitStuffOut").innerHTML =
      `<div class="muted">Stuffed <strong>${res.stuffedCount}</strong> zero(s) (amber) after 5 consecutive 1s.</div>
       <div class="bit-strip">${strip}</div>
       <div class="banner">HDLC Frame: <code>${res.framed}</code></div>
       <div class="muted">Destuffed recovery: <code>${res.destuffed}</code> (EXACT MATCH)</div>`;
  }

  function renderByteStuff() {
    const res = FLOW.byteStuff($("byteStuffIn").value, "FLAG", "ESC");
    const err = $("byteStuffErr");
    if (!res.ok) { err.hidden = false; err.textContent = res.error; $("byteStuffOut").innerHTML = ""; return; }
    err.hidden = true;
    const toks = res.frame.map((t) => `<span class="tok ${t.role}">${esc(t.token)}</span>`).join("");
    $("byteStuffOut").innerHTML =
      `<div class="muted">Inserted <strong>${res.escaped}</strong> ESC token(s) before conflicting payload bytes.</div>
       <div class="tok-strip">${toks}</div>
       <div class="muted">Recovered payload: <code>${esc(res.recovered)}</code></div>`;
  }

  function renderArq() {
    document.querySelectorAll("[data-arq]").forEach((b) => b.classList.toggle("active", b.dataset.arq === state.arq));
    $("arqOut").innerHTML = FLOW.renderStopAndWaitSvg(state.arq);
  }

  /* --- Capacity & Latency --- */
  function renderCapacity() {
    const nyq = CAP.computeNyquist($("nyqB").value, $("nyqL").value);
    $("nyqOut").innerHTML = nyq.ok
      ? `<div class="cap-box"><div class="cap-val">${nyq.formatted}</div></div><div class="steps-box">${nyq.steps.map(esc).join("<br/>")}</div>`
      : `<div class="error-msg">${esc(nyq.error)}</div>`;

    const sh = CAP.computeShannon($("shB").value, $("shSnr").value, $("shUnit").value === "db");
    $("shOut").innerHTML = sh.ok
      ? `<div class="cap-box"><div class="cap-val">${sh.formatted}</div></div><div class="steps-box">${sh.steps.map(esc).join("<br/>")}</div>`
      : `<div class="error-msg">${esc(sh.error)}</div>`;

    const lat = CAP.computeLatency($("latBits").value, $("latBw").value, $("latDist").value, $("latSpeed").value);
    $("latOut").innerHTML = lat.ok
      ? `<div class="grid-4" style="margin-top:8px;">
           <div class="stat-card"><small>Transmission (Tₜ)</small><div class="stat-label" style="font-family:var(--font-mono);font-size:1.15rem;">${lat.tt}</div></div>
           <div class="stat-card"><small>Propagation (Tₚ)</small><div class="stat-label" style="font-family:var(--font-mono);font-size:1.15rem;">${lat.tp}</div></div>
           <div class="stat-card"><small>Total Delay</small><div class="stat-label" style="font-family:var(--font-mono);font-size:1.15rem;">${lat.total}</div></div>
           <div class="stat-card"><small>Stop-and-Wait &eta;</small><div class="stat-label" style="font-family:var(--font-mono);font-size:1.15rem;color:var(--accent);">${lat.utilization}</div></div>
         </div>
         <div class="steps-box">${lat.steps.map(esc).join("<br/>")}</div>`
      : `<div class="error-msg">${esc(lat.error)}</div>`;
  }

  /* --- Quiz --- */
  function startQuiz() {
    state.quiz = QUIZ.createSession($("quizTopic").value);
    $("quizSetup").hidden = true;
    $("quizDone").hidden = true;
    $("quizActive").hidden = false;
    renderQuestion();
  }

  function renderQuestion() {
    const s = state.quiz, q = s.questions[s.current];
    $("qProgress").textContent = `Question ${s.current + 1} / ${s.questions.length} • ${q.topicLabel}`;
    $("qScore").textContent = s.score;
    $("qStreak").textContent = s.streak;
    $("qPrompt").innerHTML = q.q;
    $("qOpts").innerHTML = q.opts.map((o, i) => `<button type="button" class="q-opt" data-opt="${esc(o)}"><span class="k">${i + 1}</span><span>${esc(o)}</span></button>`).join("");
    $("qFeedback").hidden = true;
    $("qNextBtn").hidden = true;
  }

  function pickOption(opt) {
    const s = state.quiz, q = s.questions[s.current];
    if (!q || q.chosen !== null) return;
    q.chosen = opt;
    q.correct = opt === q.a;
    if (q.correct) { s.score++; s.streak++; if (s.streak > s.bestStreak) s.bestStreak = s.streak; }
    else s.streak = 0;

    document.querySelectorAll(".q-opt").forEach((btn) => {
      btn.disabled = true;
      if (btn.dataset.opt === q.a) btn.classList.add("correct");
      else if (btn.dataset.opt === opt && !q.correct) btn.classList.add("wrong");
    });
    $("qScore").textContent = s.score;
    $("qStreak").textContent = s.streak;
    const fb = $("qFeedback");
    fb.hidden = false;
    fb.className = "banner " + (q.correct ? "ok" : "err");
    fb.style.marginTop = "14px";
    fb.textContent = (q.correct ? "Correct! " : `Incorrect (Answer: ${q.a}). `) + q.exp;
    $("qNextBtn").hidden = false;
    $("qNextBtn").textContent = s.current + 1 === s.questions.length ? "Finish Quiz" : "Next →";
  }

  /* --- Events --- */
  function bind() {
    document.querySelectorAll(".nav-item").forEach((b) => b.addEventListener("click", () => goto(b.dataset.view)));
    document.querySelectorAll("[data-goto]").forEach((b) => b.addEventListener("click", () => goto(b.dataset.goto)));
    $("menuBtn").addEventListener("click", () => { $("sidebar").classList.add("open"); $("backdrop").classList.add("open"); });
    $("closeSidebarBtn").addEventListener("click", () => { $("sidebar").classList.remove("open"); $("backdrop").classList.remove("open"); });
    $("backdrop").addEventListener("click", () => { $("sidebar").classList.remove("open"); $("backdrop").classList.remove("open"); });
    $("themeBtn").addEventListener("click", () => applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark"));

    // Line Coding
    ["lcBits", "lcPrimary", "lcCompare"].forEach((id) => { $(id).addEventListener("input", renderLineCoding); $(id).addEventListener("change", renderLineCoding); });
    document.querySelectorAll("[data-lc]").forEach((b) => b.addEventListener("click", () => { $("lcBits").value = b.dataset.lc; renderLineCoding(); }));
    $("lcInitBtn").addEventListener("click", () => { state.lcInit = state.lcInit === 1 ? -1 : 1; $("lcInitBtn").textContent = `Initial: ${state.lcInit === 1 ? "+V" : "−V"}`; renderLineCoding(); });
    $("lcSendModBtn").addEventListener("click", () => {
      const v = LC.validateBits($("lcBits").value, 24);
      if (v.valid) { $("modBits").value = v.bits.slice(0, 16); goto("modulation"); renderModulation(); }
    });

    // Modulation
    ["modBits", "modView"].forEach((id) => { $(id).addEventListener("input", renderModulation); $(id).addEventListener("change", renderModulation); });
    document.querySelectorAll("[data-mod]").forEach((b) => b.addEventListener("click", () => { $("modBits").value = b.dataset.mod; renderModulation(); }));

    // Error Control
    document.querySelectorAll("[data-err]").forEach((b) => b.addEventListener("click", () => setErrTab(b.dataset.err)));
    $("crcBtn").addEventListener("click", () => renderCrc(true));
    document.querySelectorAll("[data-crc-d]").forEach((b) => b.addEventListener("click", () => { $("crcData").value = b.dataset.crcD; $("crcDiv").value = b.dataset.crcG; renderCrc(true); }));
    $("crcOut").addEventListener("click", (e) => {
      const f = e.target.closest("[data-crc-flip]");
      if (f) { const i = Number(f.dataset.crcFlip), a = state.crcRx.split(""); a[i] = a[i] === "0" ? "1" : "0"; state.crcRx = a.join(""); renderCrc(false); }
      else if (e.target.closest("#crcResetBtn")) renderCrc(true);
    });

    $("hamBtn").addEventListener("click", () => renderHamming(true));
    document.querySelectorAll("[data-ham]").forEach((b) => b.addEventListener("click", () => { $("hamData").value = b.dataset.ham; renderHamming(true); }));
    $("hamOut").addEventListener("click", (e) => {
      const f = e.target.closest("[data-ham-flip]");
      if (f) { const i = Number(f.dataset.hamFlip), a = state.hamRx.split(""); a[i] = a[i] === "0" ? "1" : "0"; state.hamRx = a.join(""); renderHamming(false); }
      else if (e.target.closest("#hamResetBtn")) renderHamming(true);
    });

    $("p2dOut").addEventListener("click", (e) => {
      const c = e.target.closest("[data-p2d]");
      if (!c) return;
      const [r, col] = c.dataset.p2d.split(",").map(Number);
      const row = state.p2dCurr[r].split("");
      row[col] = row[col] === "0" ? "1" : "0";
      state.p2dCurr[r] = row.join("");
      render2DParity();
    });
    $("p2dResetBtn").addEventListener("click", () => { state.p2dCurr = state.p2dOrig.slice(); render2DParity(); });

    $("csBtn").addEventListener("click", () => { state.csFlip = false; renderChecksum(); });
    $("csOut").addEventListener("click", (e) => { if (e.target.closest("#csNoiseBtn")) { state.csFlip = !state.csFlip; renderChecksum(); } });

    // Framing & ARQ
    $("bitStuffBtn").addEventListener("click", renderBitStuff);
    $("bitStuffIn").addEventListener("input", renderBitStuff);
    $("byteStuffBtn").addEventListener("click", renderByteStuff);
    document.querySelectorAll("[data-arq]").forEach((b) => b.addEventListener("click", () => { state.arq = b.dataset.arq; renderArq(); }));

    // Capacity & Latency
    ["nyqB", "nyqL", "shB", "shSnr", "shUnit", "latBits", "latBw", "latDist", "latSpeed"].forEach((id) => {
      $(id).addEventListener("input", renderCapacity);
      $(id).addEventListener("change", renderCapacity);
    });

    // Quiz
    $("quizStartBtn").addEventListener("click", startQuiz);
    $("qOpts").addEventListener("click", (e) => { const b = e.target.closest(".q-opt"); if (b && !b.disabled) pickOption(b.dataset.opt); });
    $("qNextBtn").addEventListener("click", () => {
      if (state.quiz.current + 1 < state.quiz.questions.length) { state.quiz.current++; renderQuestion(); }
      else {
        $("quizActive").hidden = true; $("quizDone").hidden = false;
        const pct = Math.round((state.quiz.score / state.quiz.questions.length) * 100);
        $("qSummaryTitle").textContent = `Score: ${state.quiz.score} / ${state.quiz.questions.length} (${pct}%)`;
        $("qSummaryMsg").textContent = `Best streak: ${state.quiz.bestStreak}. ` + (pct >= 80 ? "Great command of Data Communication!" : "Review the Reference Guide and try again.");
      }
    });
    $("qQuitBtn").addEventListener("click", () => { $("quizActive").hidden = true; $("quizSetup").hidden = false; });
    $("qRestartBtn").addEventListener("click", startQuiz);
    $("qTopicsBtn").addEventListener("click", () => { $("quizDone").hidden = true; $("quizSetup").hidden = false; });

    document.addEventListener("keydown", (e) => {
      if (!$("quizActive").hidden && state.quiz) {
        const q = state.quiz.questions[state.quiz.current];
        if (q && q.chosen === null && ["1", "2", "3", "4"].includes(e.key)) {
          const opt = q.opts[Number(e.key) - 1];
          if (opt !== undefined) pickOption(opt);
        } else if (e.key === "Enter" && !$("qNextBtn").hidden) {
          $("qNextBtn").click();
        }
      }
    });
  }

  function init() {
    let saved = "dark";
    try { saved = localStorage.getItem("signallab_theme") || "dark"; } catch (_e) {}
    applyTheme(saved);
    renderHeroPreview();
    renderLineCoding();
    renderModulation();
    renderCrc(true);
    renderHamming(true);
    render2DParity();
    renderChecksum();
    renderBitStuff();
    renderByteStuff();
    renderArq();
    renderCapacity();
    bind();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
