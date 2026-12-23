/**
 * SignalLab — Digital-to-Digital Line Coding Engine (linecoding.js)
 * Renders crisp, theme-aware SVG waveforms for 7 standard schemes.
 */
(function (global) {
  "use strict";

  const SCHEMES = {
    manchester: {
      id: "manchester",
      name: "Manchester (IEEE 802.3)",
      rule: "1 → −V to +V (rising mid-bit), 0 → +V to −V (falling mid-bit).",
      dc: "None (0V avg)",
      sync: "Excellent",
      bandwidth: "2× Baud",
      color: "var(--accent)"
    },
    diff_manchester: {
      id: "diff_manchester",
      name: "Differential Manchester",
      rule: "Always flips mid-bit; 0 flips at bit start, 1 does not flip at bit start.",
      dc: "None (0V avg)",
      sync: "Excellent",
      bandwidth: "2× Baud",
      color: "var(--purple)"
    },
    nrzl: {
      id: "nrzl",
      name: "Polar NRZ-L",
      rule: "0 → +V, 1 → −V (voltage level directly represents the bit).",
      dc: "Moderate",
      sync: "Poor",
      bandwidth: "1× Baud",
      color: "var(--emerald)"
    },
    nrzi: {
      id: "nrzi",
      name: "Polar NRZ-I",
      rule: "1 → invert previous level, 0 → hold previous level.",
      dc: "Low–Moderate",
      sync: "Fair (1s only)",
      bandwidth: "1× Baud",
      color: "var(--amber)"
    },
    ami: {
      id: "ami",
      name: "Bipolar-AMI",
      rule: "0 → 0V, 1 → alternates between +V and −V.",
      dc: "None",
      sync: "Fair (1s only)",
      bandwidth: "1× Baud",
      color: "var(--cyan)"
    },
    rz: {
      id: "rz",
      name: "Polar RZ",
      rule: "1 → +V then 0V, 0 → −V then 0V (returns to zero mid-bit).",
      dc: "Low",
      sync: "Good",
      bandwidth: "2× Baud",
      color: "var(--rose)"
    },
    unipolar: {
      id: "unipolar",
      name: "Unipolar NRZ",
      rule: "1 → +V, 0 → 0V (single polarity, holds full bit interval).",
      dc: "High",
      sync: "Poor",
      bandwidth: "1× Baud",
      color: "var(--amber)"
    }
  };

  function validateBits(raw, maxLen) {
    const limit = maxLen || 24;
    const cleaned = String(raw || "").trim().replace(/\s+/g, "");
    if (!cleaned) return { valid: false, error: "Enter a binary bit stream (e.g. 10110010)." };
    if (!/^[01]+$/.test(cleaned)) return { valid: false, error: "Use only binary digits: 0 and 1." };
    if (cleaned.length > limit) return { valid: false, error: "Keep the stream to " + limit + " bits or fewer for clear waveform display." };
    return { valid: true, bits: cleaned };
  }

  function encode(bits, schemeId, initialLevel) {
    let current = initialLevel === -1 ? -1 : 1;
    let lastAmi = -1;
    const segments = [];

    for (let i = 0; i < bits.length; i++) {
      const b = bits[i];
      let first = 0, second = 0, note = "";

      if (schemeId === "unipolar") {
        first = second = b === "1" ? 1 : 0;
        note = b === "1" ? "+V" : "0V";
      } else if (schemeId === "nrzl") {
        first = second = b === "0" ? 1 : -1;
        note = b === "0" ? "+V" : "−V";
      } else if (schemeId === "nrzi") {
        if (b === "1") { current = -current; note = "Flip"; }
        else { note = "Hold"; }
        first = second = current;
      } else if (schemeId === "rz") {
        first = b === "1" ? 1 : -1;
        second = 0;
        note = b === "1" ? "+→0" : "−→0";
      } else if (schemeId === "manchester") {
        if (b === "1") { first = -1; second = 1; note = "↑"; }
        else { first = 1; second = -1; note = "↓"; }
      } else if (schemeId === "diff_manchester") {
        if (b === "0") { current = -current; note = "Flip"; }
        else { note = "No"; }
        first = current;
        current = -current;
        second = current;
      } else if (schemeId === "ami") {
        if (b === "0") { first = second = 0; note = "0V"; }
        else { lastAmi = -lastAmi; first = second = lastAmi; note = lastAmi > 0 ? "+V" : "−V"; }
      }

      segments.push({ bit: b, first, second, note });
    }
    return segments;
  }

  function renderSvg(bits, schemeId, initialLevel) {
    const scheme = SCHEMES[schemeId] || SCHEMES.manchester;
    const segments = encode(bits, scheme.id, initialLevel);
    const n = segments.length;
    const slotW = n <= 10 ? 74 : n <= 16 ? 54 : 40;
    const padL = 44, padR = 18, padT = 32, padB = 30, plotH = 104;
    const width = padL + n * slotW + padR;
    const height = padT + plotH + padB;

    const yFor = (lvl) => lvl > 0 ? padT + 14 : lvl < 0 ? padT + plotH - 14 : padT + plotH / 2;
    const yTop = yFor(1), yZero = yFor(0), yBot = yFor(-1);

    let grid = "";
    grid += `<line x1="${padL}" y1="${yTop}" x2="${width - padR}" y2="${yTop}" class="wf-ref"/>`;
    grid += `<line x1="${padL}" y1="${yZero}" x2="${width - padR}" y2="${yZero}" class="wf-axis"/>`;
    grid += `<line x1="${padL}" y1="${yBot}" x2="${width - padR}" y2="${yBot}" class="wf-ref"/>`;

    let labels = "";
    labels += `<text x="${padL - 8}" y="${yTop + 4}" class="wf-ylabel" text-anchor="end">+V</text>`;
    labels += `<text x="${padL - 8}" y="${yZero + 4}" class="wf-ylabel" text-anchor="end">0</text>`;
    labels += `<text x="${padL - 8}" y="${yBot + 4}" class="wf-ylabel" text-anchor="end">−V</text>`;

    const path = [];
    let dots = "";
    let prevY = null;

    segments.forEach((seg, i) => {
      const x0 = padL + i * slotW, xm = x0 + slotW / 2, x1 = x0 + slotW;
      const y1 = yFor(seg.first), y2 = yFor(seg.second);
      grid += `<line x1="${x0}" y1="${padT}" x2="${x0}" y2="${padT + plotH}" class="wf-grid"/>`;
      labels += `<text x="${xm}" y="${padT - 10}" class="wf-bit${seg.bit === "1" ? " wf-bit-one" : ""}" text-anchor="middle">${seg.bit}</text>`;
      if (slotW >= 40) labels += `<text x="${xm}" y="${height - 9}" class="wf-note" text-anchor="middle">${seg.note}</text>`;

      if (prevY === null) path.push(`M ${x0} ${y1}`);
      else if (prevY !== y1) path.push(`L ${x0} ${y1}`);

      if (y1 !== y2) {
        path.push(`L ${xm} ${y1} L ${xm} ${y2} L ${x1} ${y2}`);
        dots += `<circle cx="${xm}" cy="${(y1 + y2) / 2}" r="3.4" fill="${scheme.color}"/>`;
      } else {
        path.push(`L ${x1} ${y1}`);
      }
      prevY = y2;
    });

    const xEnd = padL + n * slotW;
    grid += `<line x1="${xEnd}" y1="${padT}" x2="${xEnd}" y2="${padT + plotH}" class="wf-grid"/>`;

    const svg = `<svg class="waveform-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${scheme.name} waveform for ${bits}">${grid}${labels}<path d="${path.join(" ")}" fill="none" stroke="${scheme.color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${dots}</svg>`;
    return { svg, scheme };
  }

  global.LineCoding = { SCHEMES, validateBits, encode, renderSvg };
})(window);
