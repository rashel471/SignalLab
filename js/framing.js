/**
 * ============================================================================
 * SignalLab — Framing & Channel Capacity Engine (framing.js)
 * ============================================================================
 * Implements:
 *   - HDLC Bit Stuffing & Destuffing (Flag: 01111110)
 *   - Byte (Character) Stuffing & Destuffing (FLAG / ESC)
 *   - Nyquist Maximum Bit Rate: C = 2 * B * log2(L)
 *   - Shannon Channel Capacity: C = B * log2(1 + SNR)
 * ============================================================================
 */
(function (global) {
  "use strict";

  const HDLC_FLAG = "01111110";

  function formatBitRate(bps) {
    if (!Number.isFinite(bps)) return "—";
    if (bps >= 1e9) return (bps / 1e9).toFixed(3) + " Gbps";
    if (bps >= 1e6) return (bps / 1e6).toFixed(3) + " Mbps";
    if (bps >= 1e3) return (bps / 1e3).toFixed(3) + " Kbps";
    return bps.toFixed(2) + " bps";
  }

  /* --------------------------------------------------------------------------
   * Bit Stuffing & Destuffing
   * -------------------------------------------------------------------------- */
  function bitStuff(rawBits) {
    const bits = String(rawBits || "").trim().replace(/\s+/g, "");
    if (!bits || !/^[01]+$/.test(bits)) {
      return { ok: false, error: "Please enter a binary payload containing only 0 and 1." };
    }

    const tokens = [];
    let consecutiveOnes = 0;
    let stuffedCount = 0;

    for (let i = 0; i < bits.length; i++) {
      const b = bits[i];
      tokens.push({ bit: b, stuffed: false });
      if (b === "1") {
        consecutiveOnes++;
        if (consecutiveOnes === 5) {
          tokens.push({ bit: "0", stuffed: true });
          stuffedCount++;
          consecutiveOnes = 0;
        }
      } else {
        consecutiveOnes = 0;
      }
    }

    const stuffedPayload = tokens.map((t) => t.bit).join("");
    const destuffedPayload = bitDestuff(stuffedPayload);

    return {
      ok: true,
      flag: HDLC_FLAG,
      original: bits,
      tokens,
      stuffedPayload,
      framed: HDLC_FLAG + stuffedPayload + HDLC_FLAG,
      stuffedCount,
      destuffedPayload
    };
  }

  function bitDestuff(stuffedBits) {
    let out = "";
    let consecutiveOnes = 0;
    for (let i = 0; i < stuffedBits.length; i++) {
      const b = stuffedBits[i];
      out += b;
      if (b === "1") {
        consecutiveOnes++;
        if (consecutiveOnes === 5 && stuffedBits[i + 1] === "0") {
          i++; // Skip the stuffed 0
          consecutiveOnes = 0;
        }
      } else {
        consecutiveOnes = 0;
      }
    }
    return out;
  }

  /* --------------------------------------------------------------------------
   * Byte (Character) Stuffing & Destuffing
   * -------------------------------------------------------------------------- */
  function byteStuff(rawMessage, flagToken, escToken) {
    const flag = (flagToken || "FLAG").trim().toUpperCase();
    const esc = (escToken || "ESC").trim().toUpperCase();
    if (!flag || !esc || flag === esc) {
      return { ok: false, error: "FLAG and ESC tokens must be non-empty and different." };
    }

    const parts = String(rawMessage || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) {
      return { ok: false, error: "Enter space-separated bytes/tokens (e.g. A B FLAG C ESC D)." };
    }

    const frame = [{ token: flag, role: "flag" }];
    let escapedCount = 0;

    parts.forEach((rawTok) => {
      const tok = rawTok.toUpperCase();
      if (tok === flag || tok === esc) {
        frame.push({ token: esc, role: "esc" });
        frame.push({ token: tok, role: "escaped" });
        escapedCount++;
      } else {
        frame.push({ token: rawTok, role: "data" });
      }
    });

    frame.push({ token: flag, role: "flag" });

    // Prove destuffing recovers original tokens
    const recovered = [];
    for (let i = 1; i < frame.length - 1; i++) {
      if (frame[i].role === "esc" && i + 1 < frame.length - 1) {
        recovered.push(frame[i + 1].token);
        i++;
      } else {
        recovered.push(frame[i].token);
      }
    }

    return {
      ok: true,
      flag,
      esc,
      originalTokens: parts,
      frame,
      escapedCount,
      recovered: recovered.join(" ")
    };
  }

  /* --------------------------------------------------------------------------
   * Nyquist & Shannon Channel Capacity
   * -------------------------------------------------------------------------- */
  function computeNyquist(bandwidthHz, levels) {
    const B = Number(bandwidthHz);
    const L = Number(levels);
    if (!Number.isFinite(B) || B <= 0) {
      return { ok: false, error: "Bandwidth (B) must be greater than 0 Hz." };
    }
    if (!Number.isFinite(L) || L < 2) {
      return { ok: false, error: "Signal levels (L) must be at least 2." };
    }
    const log2L = Math.log2(L);
    const bps = 2 * B * log2L;
    return {
      ok: true,
      bandwidthHz: B,
      levels: L,
      bitsPerSymbol: log2L,
      bps,
      formatted: formatBitRate(bps),
      steps: [
        "Formula: C = 2 × B × log₂(L)",
        "log₂(" + L + ") = " + log2L.toFixed(4) + " bits/symbol",
        "C = 2 × " + B.toLocaleString() + " × " + log2L.toFixed(4) + " = " + Math.round(bps).toLocaleString() + " bps"
      ]
    };
  }

  function computeShannon(bandwidthHz, snrValue, isDb) {
    const B = Number(bandwidthHz);
    const rawSnr = Number(snrValue);
    if (!Number.isFinite(B) || B <= 0) {
      return { ok: false, error: "Bandwidth (B) must be greater than 0 Hz." };
    }
    if (!Number.isFinite(rawSnr) || (!isDb && rawSnr < 0)) {
      return { ok: false, error: isDb ? "Enter a valid SNR in dB." : "Linear SNR ratio cannot be negative." };
    }

    const snrLinear = isDb ? Math.pow(10, rawSnr / 10) : rawSnr;
    const snrDb = isDb ? rawSnr : (rawSnr === 0 ? -Infinity : 10 * Math.log10(rawSnr));
    const factor = Math.log2(1 + snrLinear);
    const bps = B * factor;

    const steps = [];
    if (isDb) {
      steps.push("Convert dB → Linear: SNR = 10^(" + rawSnr + " / 10) = " + snrLinear.toFixed(3));
    }
    steps.push("Formula: C = B × log₂(1 + SNR)");
    steps.push("log₂(1 + " + snrLinear.toFixed(3) + ") = " + factor.toFixed(4) + " bits/Hz");
    steps.push("C = " + B.toLocaleString() + " × " + factor.toFixed(4) + " = " + Math.round(bps).toLocaleString() + " bps");

    return {
      ok: true,
      bandwidthHz: B,
      snrLinear,
      snrDb,
      spectralEfficiency: factor,
      bps,
      formatted: formatBitRate(bps),
      steps
    };
  }

  global.FramingLab = {
    HDLC_FLAG,
    formatBitRate,
    bitStuff,
    bitDestuff,
    byteStuff,
    computeNyquist,
    computeShannon
  };
})(window);
