/**
 * SignalLab — Channel Capacity & Latency Engine (capacity.js)
 * Nyquist Bit Rate, Shannon Capacity, Transmission & Propagation Delay.
 */
(function (global) {
  "use strict";

  function formatRate(bps) {
    if (!Number.isFinite(bps)) return "—";
    if (bps >= 1e9) return (bps / 1e9).toFixed(3) + " Gbps";
    if (bps >= 1e6) return (bps / 1e6).toFixed(3) + " Mbps";
    if (bps >= 1e3) return (bps / 1e3).toFixed(3) + " Kbps";
    return bps.toFixed(2) + " bps";
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec)) return "—";
    if (sec >= 1) return sec.toFixed(3) + " s";
    if (sec >= 1e-3) return (sec * 1e3).toFixed(3) + " ms";
    if (sec >= 1e-6) return (sec * 1e6).toFixed(3) + " µs";
    return (sec * 1e9).toFixed(2) + " ns";
  }

  function computeNyquist(B, L) {
    const bw = Number(B), levels = Number(L);
    if (!Number.isFinite(bw) || bw <= 0) return { ok: false, error: "Bandwidth must be > 0 Hz." };
    if (!Number.isFinite(levels) || levels < 2) return { ok: false, error: "Signal levels (L) must be ≥ 2." };
    const bitsPerSym = Math.log2(levels);
    const bps = 2 * bw * bitsPerSym;
    return {
      ok: true,
      formatted: formatRate(bps),
      steps: [
        `C = 2 × B × log₂(L)`,
        `log₂(${levels}) = ${bitsPerSym.toFixed(4)} bits/symbol`,
        `C = 2 × ${bw.toLocaleString()} × ${bitsPerSym.toFixed(4)} = ${Math.round(bps).toLocaleString()} bps`
      ]
    };
  }

  function computeShannon(B, snr, isDb) {
    const bw = Number(B), raw = Number(snr);
    if (!Number.isFinite(bw) || bw <= 0) return { ok: false, error: "Bandwidth must be > 0 Hz." };
    if (!Number.isFinite(raw) || (!isDb && raw < 0)) return { ok: false, error: "Enter a valid non-negative SNR." };
    const lin = isDb ? Math.pow(10, raw / 10) : raw;
    const eff = Math.log2(1 + lin);
    const bps = bw * eff;
    const steps = [];
    if (isDb) steps.push(`SNR(linear) = 10^(${raw}/10) = ${lin.toFixed(3)}`);
    steps.push(`C = B × log₂(1 + SNR)`);
    steps.push(`C = ${bw.toLocaleString()} × ${eff.toFixed(4)} = ${Math.round(bps).toLocaleString()} bps`);
    return { ok: true, formatted: formatRate(bps), steps };
  }

  function computeLatency(frameBits, bandwidthMbps, distanceKm, speedKmPerSec) {
    const bits = Number(frameBits);
    const bwBps = Number(bandwidthMbps) * 1e6;
    const dist = Number(distanceKm);
    const speed = Number(speedKmPerSec);

    if (bits <= 0 || bwBps <= 0 || dist < 0 || speed <= 0) {
      return { ok: false, error: "Enter positive values for frame size, bandwidth, and speed." };
    }

    const tt = bits / bwBps; // transmission delay (s)
    const tp = dist / speed; // propagation delay (s)
    const total = tt + tp;
    const a = tt > 0 ? tp / tt : 0; // propagation/transmission ratio
    const util = (1 / (1 + 2 * a)) * 100; // Stop-and-Wait efficiency

    return {
      ok: true,
      tt: formatTime(tt),
      tp: formatTime(tp),
      total: formatTime(total),
      ratioA: a.toFixed(3),
      utilization: util.toFixed(2) + "%",
      steps: [
        `Tₜ (Transmission) = ${bits.toLocaleString()} bits ÷ ${bandwidthMbps} Mbps = ${formatTime(tt)}`,
        `Tₚ (Propagation) = ${dist.toLocaleString()} km ÷ ${speed.toLocaleString()} km/s = ${formatTime(tp)}`,
        `Total Delay = Tₜ + Tₚ = ${formatTime(total)}`,
        `Stop-and-Wait Efficiency η = 1 / (1 + 2a) where a = Tₚ/Tₜ = ${a.toFixed(3)} → ${util.toFixed(2)}%`
      ]
    };
  }

  global.CapacityLab = { formatRate, formatTime, computeNyquist, computeShannon, computeLatency };
})(window);
