/**
 * SignalLab — Digital-to-Analog Modulation Engine (modulation.js)
 * Generates crisp mathematical sine-wave SVG plots for ASK, FSK, and PSK (BPSK).
 */
(function (global) {
  "use strict";

  const SCHEMES = {
    ask: {
      id: "ask",
      name: "ASK — Amplitude Shift Keying",
      rule: "1 → High amplitude sine wave, 0 → Zero / low amplitude carrier.",
      formula: "s(t) = A · sin(2πfᶜt)",
      noise: "Low immunity (amplitude noise distorts signal)",
      color: "var(--accent)"
    },
    fsk: {
      id: "fsk",
      name: "FSK — Frequency Shift Keying",
      rule: "1 → Higher carrier frequency (f₁), 0 → Lower carrier frequency (f₀).",
      noise: "Good immunity (frequency unaffected by amplitude spikes)",
      color: "var(--emerald)"
    },
    psk: {
      id: "psk",
      name: "PSK / BPSK — Phase Shift Keying",
      rule: "1 → 0° phase sine wave, 0 → 180° inverted phase sine wave.",
      noise: "Excellent immunity (constant amplitude & frequency)",
      color: "var(--purple)"
    }
  };

  function renderSvg(bits, schemeId) {
    const scheme = SCHEMES[schemeId] || SCHEMES.ask;
    const n = bits.length;
    const slotW = n <= 8 ? 92 : n <= 12 ? 68 : 52;
    const padL = 36, padR = 16, padT = 32, padB = 26, plotH = 110;
    const width = padL + n * slotW + padR;
    const height = padT + plotH + padB;
    const yMid = padT + plotH / 2;
    const amp = plotH * 0.37;
    const samplesPerBit = 40;

    let grid = `<line x1="${padL}" y1="${yMid}" x2="${width - padR}" y2="${yMid}" class="wf-axis"/>`;
    let labels = "";
    const pts = [];

    for (let i = 0; i < n; i++) {
      const bit = bits[i];
      const x0 = padL + i * slotW;
      const xm = x0 + slotW / 2;
      grid += `<line x1="${x0}" y1="${padT}" x2="${x0}" y2="${padT + plotH}" class="wf-grid"/>`;
      labels += `<text x="${xm}" y="${padT - 10}" class="wf-bit${bit === "1" ? " wf-bit-one" : ""}" text-anchor="middle">${bit}</text>`;

      const subLabel = scheme.id === "ask" ? (bit === "1" ? "High A" : "0 A")
        : scheme.id === "fsk" ? (bit === "1" ? "f₁ (3×)" : "f₀ (1×)")
        : (bit === "1" ? "0°" : "180°");
      labels += `<text x="${xm}" y="${height - 8}" class="wf-note" text-anchor="middle">${subLabel}</text>`;

      for (let s = 0; s <= samplesPerBit; s++) {
        const u = s / samplesPerBit; // 0..1 within bit slot
        const x = x0 + u * slotW;
        let val = 0;
        if (scheme.id === "ask") {
          val = bit === "1" ? Math.sin(2 * Math.PI * 2 * u) : 0;
        } else if (scheme.id === "fsk") {
          const cycles = bit === "1" ? 3 : 1;
          val = Math.sin(2 * Math.PI * cycles * u);
        } else {
          // BPSK: 1 -> 0 deg, 0 -> 180 deg phase shift
          const phase = bit === "1" ? 0 : Math.PI;
          val = Math.sin(2 * Math.PI * 2 * u + phase);
        }
        const y = yMid - val * amp;
        pts.push((i === 0 && s === 0 ? "M " : "L ") + x.toFixed(1) + " " + y.toFixed(1));
      }
    }

    const xEnd = padL + n * slotW;
    grid += `<line x1="${xEnd}" y1="${padT}" x2="${xEnd}" y2="${padT + plotH}" class="wf-grid"/>`;

    const svg = `<svg class="waveform-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${scheme.name} modulation for ${bits}">${grid}${labels}<path d="${pts.join(" ")}" fill="none" stroke="${scheme.color}" stroke-width="2.6" stroke-linejoin="round"/></svg>`;
    return { svg, scheme };
  }

  global.Modulation = { SCHEMES, renderSvg };
})(window);
