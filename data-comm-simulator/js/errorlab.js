/**
 * SignalLab — Error Detection & Correction Engine (errorlab.js)
 * Exact implementations: CRC (modulo-2 XOR), Hamming Code, 1D/2D Parity, Checksum.
 */
(function (global) {
  "use strict";

  const clean = (raw) => String(raw || "").trim().replace(/\s+/g, "");
  const isPow2 = (n) => n > 0 && (n & (n - 1)) === 0;

  /* --- 1. CRC (Modulo-2 XOR Division) --- */
  function mod2Divide(dividend, divisor) {
    const dLen = divisor.length;
    const work = dividend.split("");
    const steps = [];
    for (let i = 0; i <= work.length - dLen; i++) {
      const before = work.slice(i, i + dLen).join("");
      const applied = work[i] === "1";
      const mask = applied ? divisor : "0".repeat(dLen);
      let out = "";
      for (let j = 0; j < dLen; j++) {
        const b = work[i + j] === mask[j] ? "0" : "1";
        work[i + j] = b;
        out += b;
      }
      steps.push({ step: i + 1, offset: i, before, mask, applied, out });
    }
    return { remainder: work.slice(work.length - (dLen - 1)).join(""), steps };
  }

  function computeCRC(rawData, rawDiv) {
    const data = clean(rawData), divisor = clean(rawDiv);
    if (!/^[01]+$/.test(data)) return { ok: false, error: "Data bits must contain only 0 and 1." };
    if (!/^[01]+$/.test(divisor) || divisor.length < 2 || divisor[0] !== "1") {
      return { ok: false, error: "Generator divisor must be 2+ binary bits starting with 1." };
    }
    const padZeros = divisor.length - 1;
    const dividend = data + "0".repeat(padZeros);
    const res = mod2Divide(dividend, divisor);
    return { ok: true, data, divisor, padZeros, dividend, remainder: res.remainder, codeword: data + res.remainder, steps: res.steps };
  }

  function verifyCRC(rxBits, divisor) {
    const res = mod2Divide(clean(rxBits), clean(divisor));
    return { remainder: res.remainder, steps: res.steps, valid: /^0+$/.test(res.remainder) };
  }

  /* --- 2. Hamming Code (Even Parity, 1-indexed left -> right) --- */
  function encodeHamming(rawData) {
    const data = clean(rawData);
    if (!/^[01]+$/.test(data) || data.length > 16) {
      return { ok: false, error: "Enter 1–16 binary data bits (0 and 1 only)." };
    }
    const m = data.length;
    let r = 0;
    while (Math.pow(2, r) < m + r + 1) r++;
    const n = m + r;
    const arr = new Array(n + 1).fill("0");
    const roles = new Array(n + 1).fill("data");

    let di = 0;
    for (let p = 1; p <= n; p++) {
      if (isPow2(p)) roles[p] = "parity";
      else arr[p] = data[di++];
    }

    const checks = [];
    for (let i = 0; i < r; i++) {
      const pPos = 1 << i;
      const covers = [];
      let ones = 0;
      for (let p = 1; p <= n; p++) {
        if ((p & pPos) !== 0) {
          covers.push(p);
          if (p !== pPos && arr[p] === "1") ones++;
        }
      }
      arr[pPos] = ones % 2 === 0 ? "0" : "1";
      checks.push({ parityPos: pPos, covers, dataOnes: ones, bit: arr[pPos] });
    }
    return { ok: true, data, m, r, n, codeword: arr.slice(1).join(""), roles: roles.slice(1), checks };
  }

  function decodeHamming(rx) {
    const bits = clean(rx);
    const n = bits.length;
    const arr = [null].concat(bits.split(""));
    let r = 0;
    while ((1 << r) <= n) r++;
    let syndrome = 0;
    const sBits = [];

    for (let i = 0; i < r; i++) {
      const pPos = 1 << i;
      let ones = 0;
      for (let p = 1; p <= n; p++) {
        if ((p & pPos) !== 0 && arr[p] === "1") ones++;
      }
      const s = ones % 2;
      if (s === 1) syndrome += pPos;
      sBits.unshift(s);
    }

    let corrected = bits;
    if (syndrome > 0 && syndrome <= n) {
      const copy = bits.split("");
      copy[syndrome - 1] = copy[syndrome - 1] === "0" ? "1" : "0";
      corrected = copy.join("");
    }
    let extracted = "";
    for (let p = 1; p <= n; p++) if (!isPow2(p)) extracted += corrected[p - 1];
    return { syndrome, syndromeBits: sBits.join(""), errorDetected: syndrome !== 0, outOfRange: syndrome > n, corrected, extracted };
  }

  /* --- 3. 2D Even Parity Matrix --- */
  function compute2DParity(rows) {
    const matrix = rows.map((r) => r.split(""));
    const numCols = matrix[0].length;
    const rowParities = matrix.map((r) => (r.filter((b) => b === "1").length % 2 === 0 ? "0" : "1"));
    const colParities = [];
    for (let c = 0; c < numCols; c++) {
      let ones = 0;
      for (let r = 0; r < matrix.length; r++) if (matrix[r][c] === "1") ones++;
      colParities.push(ones % 2 === 0 ? "0" : "1");
    }
    const cornerOnes = rowParities.filter((b) => b === "1").length;
    const corner = cornerOnes % 2 === 0 ? "0" : "1";
    return { matrix, rowParities, colParities, corner };
  }

  /* --- 4. 8-Bit 1's Complement Checksum --- */
  function onesComp(s) {
    return s.split("").map((b) => (b === "0" ? "1" : "0")).join("");
  }

  function sumBytes(bytes) {
    let acc = 0;
    const steps = [];
    bytes.forEach((b, i) => {
      const val = parseInt(b, 2);
      const raw = acc + val;
      if (raw > 255) {
        const carry = raw >> 8;
        const wrapped = (raw & 0xFF) + carry;
        steps.push({ label: `Add ${b} (${val})`, carry: carry.toString(2), result: wrapped.toString(2).padStart(8, "0"), dec: wrapped });
        acc = wrapped;
      } else {
        steps.push({ label: i === 0 ? `Load ${b} (${val})` : `Add ${b} (${val})`, carry: null, result: raw.toString(2).padStart(8, "0"), dec: raw });
        acc = raw;
      }
    });
    return { sum: acc.toString(2).padStart(8, "0"), steps };
  }

  function computeChecksum(raw) {
    const tokens = String(raw || "").trim().split(/[\s,]+/).filter(Boolean);
    if (!tokens.length) return { ok: false, error: "Enter space-separated binary bytes (up to 8 bits each)." };
    const bytes = [];
    for (const t of tokens) {
      if (!/^[01]{1,8}$/.test(t)) return { ok: false, error: `Invalid byte '${t}'. Use 1–8 binary bits.` };
      bytes.push(t.padStart(8, "0"));
    }
    const sender = sumBytes(bytes);
    const checksum = onesComp(sender.sum);
    return { ok: true, bytes, steps: sender.steps, checksum, transmitted: bytes.concat([checksum]) };
  }

  function verifyChecksum(bytes) {
    const rx = sumBytes(bytes);
    const comp = onesComp(rx.sum);
    return { sum: rx.sum, complement: comp, valid: comp === "00000000" };
  }

  global.ErrorLab = { computeCRC, verifyCRC, encodeHamming, decodeHamming, compute2DParity, computeChecksum, verifyChecksum };
})(window);
