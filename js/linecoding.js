/**
 * ============================================================================
 * SignalLab — Line Coding Waveform Engine (linecoding.js)
 * ============================================================================
 * Computes voltage levels and renders crisp, theme-aware SVG waveforms for:
 *   - Unipolar NRZ
 *   - Polar NRZ-L
 *   - Polar NRZ-I
 *   - Polar RZ
 *   - Manchester (IEEE 802.3 convention)
 *   - Differential Manchester
 *   - Bipolar-AMI
 * ============================================================================
 */
(function (global) {
  "use strict";

  const SCHEMES = {
    unipolar: {
      id: "unipolar",
      name: "Unipolar NRZ",
      short: "Unipolar",
      rule: "1 → +V, 0 → 0V (holds for full bit duration).",
      dcComponent: "High (non-zero average voltage)",
      selfSync: "Poor (long runs of 0s or 1s lose clock)",
      color: "var(--oct)"
    },
    nrzl: {
      id: "nrzl",
      name: "Polar NRZ-L",
      short: "NRZ-L",
      rule: "0 → +V, 1 → −V (voltage level directly represents bit value).",
      dcComponent: "Moderate (present on unbalanced runs)",
      selfSync: "Poor (long runs have no transitions)",
      color: "var(--bin)"
    },
    nrzi: {
      id: "nrzi",
      name: "Polar NRZ-I",
      short: "NRZ-I",
      rule: "1 → invert previous level, 0 → keep previous level.",
      dcComponent: "Moderate (lower than Unipolar)",
      selfSync: "Fair for 1s, poor for long runs of 0s",
      color: "var(--dec)"
    },
    rz: {
      id: "rz",
      name: "Polar RZ",
      short: "RZ",
      rule: "1 → +V then 0V, 0 → −V then 0V (returns to zero mid-bit).",
      dcComponent: "Low to moderate",
      selfSync: "Good (every bit has a transition)",
      color: "var(--hex)"
    },
    manchester: {
      id: "manchester",
      name: "Manchester (IEEE 802.3)",
      short: "Manchester",
      rule: "1 → −V to +V (rising mid-bit), 0 → +V to −V (falling mid-bit).",
      dcComponent: "None (zero DC component)",
      selfSync: "Excellent (guaranteed mid-bit transition)",
      color: "var(--bin)"
    },
    diff_manchester: {
      id: "diff_manchester",
      name: "Differential Manchester",
      short: "Diff. Manch.",
      rule: "Always transitions mid-bit; 0 → transition at bit start, 1 → no start transition.",
      dcComponent: "None (zero DC component)",
      selfSync: "Excellent (immune to polarity inversion)",
      color: "var(--dec)"
    },
    ami: {
      id: "ami",
      name: "Bipolar-AMI",
      short: "Bipolar-AMI",
      rule: "0 → 0V, 1 → alternates between +V and −V.",
      dcComponent: "None (alternating marks cancel out)",
      selfSync: "Fair for 1s, poor for long runs of 0s",
      color: "var(--hex)"
    }
  };

  const SCHEME_ORDER = [
    "nrzl",
    "nrzi",
    "manchester",
    "diff_manchester",
    "ami",
    "rz",
    "unipolar"
  ];

  function validateBits(raw) {
    const cleaned = String(raw || "").trim().replace(/\s+/g, "");
    if (!cleaned) {
      return { valid: false, error: "Please enter a binary bit stream (e.g. 10110010)." };
    }
    if (!/^[01]+$/.test(cleaned)) {
      return { valid: false, error: "Line coding accepts only binary digits (0 and 1)." };
    }
    if (cleaned.length > 32) {
      return { valid: false, error: "Please keep the waveform bit stream to 32 bits or fewer for clear visualization." };
    }
    return { valid: true, bits: cleaned };
  }

  /**
   * Encode a binary string into half-bit segments [{ bit, first, second, startTransition }].
   * Levels are +1 (+V), 0 (0V), -1 (-V).
   */
  function encode(bits, schemeId, options) {
    const opts = options || {};
    const initLevel = opts.initialLevel === -1 ? -1 : 1;
    const segments = [];
    let current = initLevel;
    let lastAmi = -1; // first '1' becomes +1

    for (let i = 0; i < bits.length; i++) {
      const b = bits[i];
      let first = 0;
      let second = 0;
      let note = "";

      if (schemeId === "unipolar") {
        first = b === "1" ? 1 : 0;
        second = first;
        note = b === "1" ? "+V" : "0V";
      } else if (schemeId === "nrzl") {
        first = b === "0" ? 1 : -1;
        second = first;
        note = b === "0" ? "+V" : "−V";
      } else if (schemeId === "nrzi") {
        if (b === "1") {
          current = -current;
          note = "Invert";
        } else {
          note = "Hold";
        }
        first = current;
        second = current;
      } else if (schemeId === "rz") {
        first = b === "1" ? 1 : -1;
        second = 0;
        note = b === "1" ? "+V→0" : "−V→0";
      } else if (schemeId === "manchester") {
        if (b === "1") {
          first = -1;
          second = 1;
          note = "↑ mid";
        } else {
          first = 1;
          second = -1;
          note = "↓ mid";
        }
      } else if (schemeId === "diff_manchester") {
        if (b === "0") {
          current = -current; // Transition at start of bit
          note = "Start flip";
        } else {
          note = "No flip";
        }
        first = current;
        current = -current; // Always transition mid-bit
        second = current;
      } else if (schemeId === "ami") {
        if (b === "0") {
          first = 0;
          second = 0;
          note = "0V";
        } else {
          lastAmi = -lastAmi;
          first = lastAmi;
          second = lastAmi;
          note = lastAmi > 0 ? "+V" : "−V";
        }
      }

      segments.push({ index: i, bit: b, first, second, note });
    }

    return segments;
  }

  /**
   * Build a clean, responsive inline SVG waveform plot.
   */
  function renderSvg(bits, schemeId, options) {
    const scheme = SCHEMES[schemeId] || SCHEMES.nrzl;
    const segments = encode(bits, scheme.id, options);
    const bitCount = segments.length;

    const slotW = bitCount <= 10 ? 74 : bitCount <= 16 ? 56 : bitCount <= 24 ? 42 : 34;
    const padL = 44;
    const padR = 20;
    const padT = 34;
    const padB = 34;
    const plotH = 110;
    const width = padL + bitCount * slotW + padR;
    const height = padT + plotH + padB;

    const yFor = (level) => {
      if (level > 0) return padT + 14;
      if (level < 0) return padT + plotH - 14;
      return padT + plotH / 2;
    };

    const yTop = yFor(1);
    const yZero = yFor(0);
    const yBot = yFor(-1);

    let grid = "";
    let labels = "";
    let pathParts = [];
    let midDots = "";

    // Horizontal reference voltage lines
    grid += '<line x1="' + padL + '" y1="' + yTop + '" x2="' + (width - padR) + '" y2="' + yTop + '" class="wf-ref"/>';
    grid += '<line x1="' + padL + '" y1="' + yZero + '" x2="' + (width - padR) + '" y2="' + yZero + '" class="wf-axis"/>';
    grid += '<line x1="' + padL + '" y1="' + yBot + '" x2="' + (width - padR) + '" y2="' + yBot + '" class="wf-ref"/>';

    // Y-axis labels
    labels += '<text x="' + (padL - 8) + '" y="' + (yTop + 4) + '" class="wf-ylabel" text-anchor="end">+V</text>';
    labels += '<text x="' + (padL - 8) + '" y="' + (yZero + 4) + '" class="wf-ylabel" text-anchor="end">0</text>';
    labels += '<text x="' + (padL - 8) + '" y="' + (yBot + 4) + '" class="wf-ylabel" text-anchor="end">−V</text>';

    let prevY = null;
    segments.forEach((seg, i) => {
      const x0 = padL + i * slotW;
      const xMid = x0 + slotW / 2;
      const x1 = x0 + slotW;
      const y1 = yFor(seg.first);
      const y2 = yFor(seg.second);

      // Vertical bit boundary line
      grid += '<line x1="' + x0 + '" y1="' + padT + '" x2="' + x0 + '" y2="' + (padT + plotH) + '" class="wf-grid"/>';

      // Bit label at top
      labels += '<text x="' + xMid + '" y="' + (padT - 10) + '" class="wf-bit' + (seg.bit === "1" ? " wf-bit-one" : "") + '" text-anchor="middle">' + seg.bit + "</text>";

      // Compact encoding note at bottom (hide if slots are very tight)
      if (slotW >= 42) {
        labels += '<text x="' + xMid + '" y="' + (height - 10) + '" class="wf-note" text-anchor="middle">' + seg.note + "</text>";
      }

      // Build stepped orthogonal polyline path
      if (prevY === null) {
        pathParts.push("M " + x0 + " " + y1);
      } else if (prevY !== y1) {
        pathParts.push("L " + x0 + " " + y1);
      }

      if (y1 !== y2) {
        pathParts.push("L " + xMid + " " + y1);
        pathParts.push("L " + xMid + " " + y2);
        pathParts.push("L " + x1 + " " + y2);
        midDots += '<circle cx="' + xMid + '" cy="' + ((y1 + y2) / 2) + '" r="3.2" fill="' + scheme.color + '" opacity="0.9"/>';
      } else {
        pathParts.push("L " + x1 + " " + y1);
      }

      prevY = y2;
    });

    // Closing vertical grid line
    const xEnd = padL + bitCount * slotW;
    grid += '<line x1="' + xEnd + '" y1="' + padT + '" x2="' + xEnd + '" y2="' + (padT + plotH) + '" class="wf-grid"/>';

    const svg =
      '<svg class="waveform-svg" viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="' + scheme.name + " waveform for " + bits + '">' +
      grid +
      labels +
      '<path d="' + pathParts.join(" ") + '" fill="none" stroke="' + scheme.color + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
      midDots +
      "</svg>";

    return { svg, scheme, segments };
  }

  global.LineCoding = {
    SCHEMES,
    SCHEME_ORDER,
    validateBits,
    encode,
    renderSvg
  };
})(window);
