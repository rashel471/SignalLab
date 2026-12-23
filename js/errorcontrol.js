/**
 * ============================================================================
 * SignalLab — Error Detection & Correction Engine (errorcontrol.js)
 * ============================================================================
 * Implements exact step-by-step algorithms for:
 *   1. Parity Bit (Even & Odd)
 *   2. 8-bit Internet Checksum (1's complement with end-around carry)
 *   3. CRC (Cyclic Redundancy Check) with modulo-2 XOR long division
 *   4. Hamming Code (even parity, 1-indexed from left: 1, 2, 4, 8...)
 * ============================================================================
 */
(function (global) {
  "use strict";

  const CRC_PRESETS = [
    { label: "CRC-4 (10011)", value: "10011" },
    { label: "Simple (1101)", value: "1101" },
    { label: "CRC-8 (100000111)", value: "100000111" },
    { label: "CRC-5-USB (100101)", value: "100101" }
  ];

  function cleanBits(raw) {
    return String(raw || "").trim().replace(/\s+/g, "");
  }

  /* --------------------------------------------------------------------------
   * 1. Parity Bit (Even / Odd)
   * -------------------------------------------------------------------------- */
  function computeParity(rawBits, mode) {
    const bits = cleanBits(rawBits);
    if (!/^[01]+$/.test(bits)) {
      return { ok: false, error: "Please enter a valid binary data word (0 and 1 only)." };
    }
    const ones = (bits.match(/1/g) || []).length;
    const isEvenMode = mode !== "odd";
    const parityBit = isEvenMode ? (ones % 2 === 0 ? "0" : "1") : (ones % 2 === 0 ? "1" : "0");
    return {
      ok: true,
      mode: isEvenMode ? "even" : "odd",
      dataBits: bits,
      onesCount: ones,
      parityBit,
      codeword: bits + parityBit
    };
  }

  function verifyParity(rawCodeword, mode) {
    const bits = cleanBits(rawCodeword);
    if (!/^[01]+$/.test(bits) || bits.length < 2) {
      return { ok: false, error: "Invalid codeword." };
    }
    const ones = (bits.match(/1/g) || []).length;
    const isEvenMode = mode !== "odd";
    const valid = isEvenMode ? ones % 2 === 0 : ones % 2 === 1;
    return {
      ok: true,
      codeword: bits,
      onesCount: ones,
      mode: isEvenMode ? "even" : "odd",
      valid,
      note: valid
        ? "Parity check passed (" + ones + " ones is " + (isEvenMode ? "even" : "odd") + "). Note: an even number of simultaneous bit flips can still evade single-bit parity."
        : "Error detected! Received " + ones + " ones, violating " + (isEvenMode ? "even" : "odd") + " parity."
    };
  }

  /* --------------------------------------------------------------------------
   * 2. 8-Bit 1's Complement Checksum
   * -------------------------------------------------------------------------- */
  function onesComplement8(byteStr) {
    return byteStr.split("").map((b) => (b === "0" ? "1" : "0")).join("");
  }

  function addWithEndAroundCarry(bytes) {
    const steps = [];
    let acc = 0;

    for (let i = 0; i < bytes.length; i++) {
      const val = parseInt(bytes[i], 2);
      const rawSum = acc + val;
      if (rawSum > 255) {
        const carry = rawSum >> 8;
        const wrapped = (rawSum & 0xFF) + carry;
        steps.push({
          label: i === 0 ? "Start" : ("Add " + bytes[i] + " (" + val + ")"),
          rawBinary: rawSum.toString(2),
          wrappedBinary: wrapped.toString(2).padStart(8, "0"),
          carry: carry.toString(2),
          decimal: wrapped
        });
        acc = wrapped;
      } else {
        steps.push({
          label: i === 0 ? ("Load " + bytes[i] + " (" + val + ")") : ("Add " + bytes[i] + " (" + val + ")"),
          rawBinary: rawSum.toString(2).padStart(8, "0"),
          wrappedBinary: rawSum.toString(2).padStart(8, "0"),
          carry: null,
          decimal: rawSum
        });
        acc = rawSum;
      }
    }

    const sumBin = acc.toString(2).padStart(8, "0");
    return { sumBin, sumDec: acc, steps };
  }

  function computeChecksum(rawInput) {
    const tokens = String(rawInput || "").trim().split(/[\s,]+/).filter(Boolean);
    if (tokens.length === 0) {
      return { ok: false, error: "Enter one or more 8-bit binary bytes separated by spaces (e.g. 10110011 10101011)." };
    }
    const bytes = [];
    for (let i = 0; i < tokens.length; i++) {
      if (!/^[01]{1,8}$/.test(tokens[i])) {
        return { ok: false, error: "Invalid byte '" + tokens[i] + "'. Use 1–8 binary bits per segment separated by spaces." };
      }
      bytes.push(tokens[i].padStart(8, "0"));
    }

    const sender = addWithEndAroundCarry(bytes);
    const checksum = onesComplement8(sender.sumBin);
    return {
      ok: true,
      bytes,
      senderSum: sender.sumBin,
      senderSteps: sender.steps,
      checksum,
      transmitted: bytes.concat([checksum])
    };
  }

  function verifyChecksum(receivedBytes) {
    const receiver = addWithEndAroundCarry(receivedBytes);
    const finalComplement = onesComplement8(receiver.sumBin);
    const valid = finalComplement === "00000000";
    return {
      ok: true,
      receivedBytes,
      receiverSum: receiver.sumBin,
      receiverSteps: receiver.steps,
      finalComplement,
      valid
    };
  }

  /* --------------------------------------------------------------------------
   * 3. CRC (Cyclic Redundancy Check — Modulo-2 XOR Division)
   * -------------------------------------------------------------------------- */
  function mod2Divide(dividend, divisor) {
    const dLen = divisor.length;
    const work = dividend.split("");
    const steps = [];

    for (let i = 0; i <= work.length - dLen; i++) {
      const currentBit = work[i];
      const windowBefore = work.slice(i, i + dLen).join("");
      const applied = currentBit === "1";
      const xorPattern = applied ? divisor : "0".repeat(dLen);

      let resultWindow = "";
      for (let j = 0; j < dLen; j++) {
        const resBit = work[i + j] === xorPattern[j] ? "0" : "1";
        work[i + j] = resBit;
        resultWindow += resBit;
      }

      steps.push({
        step: i + 1,
        offset: i,
        windowBefore,
        xorPattern,
        applied,
        resultWindow
      });
    }

    const remainder = work.slice(work.length - (dLen - 1)).join("");
    return { remainder, steps };
  }

  function computeCRC(rawData, rawDivisor) {
    const data = cleanBits(rawData);
    const divisor = cleanBits(rawDivisor);

    if (!/^[01]+$/.test(data)) {
      return { ok: false, error: "Data bits must contain only 0 and 1." };
    }
    if (!/^[01]+$/.test(divisor) || divisor.length < 2 || divisor[0] !== "1") {
      return { ok: false, error: "Generator divisor must be at least 2 bits, contain only 0/1, and start with 1." };
    }
    if (data.length > 32) {
      return { ok: false, error: "Please enter 32 data bits or fewer for readable XOR steps." };
    }
    if (divisor.length > data.length + 8) {
      return { ok: false, error: "Generator divisor is too long for this data word." };
    }

    const zerosToAppend = divisor.length - 1;
    const paddedDividend = data + "0".repeat(zerosToAppend);
    const division = mod2Divide(paddedDividend, divisor);

    return {
      ok: true,
      data,
      divisor,
      zerosToAppend,
      paddedDividend,
      remainder: division.remainder,
      codeword: data + division.remainder,
      steps: division.steps
    };
  }

  function verifyCRC(rawReceived, rawDivisor) {
    const received = cleanBits(rawReceived);
    const divisor = cleanBits(rawDivisor);
    if (!/^[01]+$/.test(received) || !/^[01]+$/.test(divisor) || divisor.length < 2) {
      return { ok: false, error: "Invalid received frame or divisor." };
    }
    const division = mod2Divide(received, divisor);
    const valid = /^0+$/.test(division.remainder);
    return {
      ok: true,
      received,
      divisor,
      remainder: division.remainder,
      steps: division.steps,
      valid
    };
  }

  /* --------------------------------------------------------------------------
   * 4. Hamming Code (Even Parity, 1-indexed positions left -> right)
   * -------------------------------------------------------------------------- */
  function isPowerOfTwo(n) {
    return n > 0 && (n & (n - 1)) === 0;
  }

  function encodeHamming(rawData) {
    const data = cleanBits(rawData);
    if (!/^[01]+$/.test(data)) {
      return { ok: false, error: "Data bits must contain only 0 and 1." };
    }
    if (data.length > 16) {
      return { ok: false, error: "Please enter 16 data bits or fewer for clear Hamming visualization." };
    }

    const m = data.length;
    let r = 0;
    while (Math.pow(2, r) < m + r + 1) {
      r++;
    }
    const totalLen = m + r;
    const arr = new Array(totalLen + 1).fill("0"); // 1-indexed
    const roles = new Array(totalLen + 1).fill("data");

    let dataIdx = 0;
    for (let pos = 1; pos <= totalLen; pos++) {
      if (isPowerOfTwo(pos)) {
        roles[pos] = "parity";
      } else {
        arr[pos] = data[dataIdx++];
      }
    }

    const parityChecks = [];
    for (let i = 0; i < r; i++) {
      const pPos = Math.pow(2, i);
      const coveredPositions = [];
      let ones = 0;

      for (let pos = 1; pos <= totalLen; pos++) {
        if ((pos & pPos) !== 0) {
          coveredPositions.push(pos);
          if (pos !== pPos && arr[pos] === "1") ones++;
        }
      }

      const pBit = ones % 2 === 0 ? "0" : "1";
      arr[pPos] = pBit;
      parityChecks.push({
        parityPos: pPos,
        coveredPositions,
        dataOnes: ones,
        parityBit: pBit
      });
    }

    const codeword = arr.slice(1).join("");
    return {
      ok: true,
      data,
      m,
      r,
      totalLen,
      codeword,
      roles: roles.slice(1),
      parityChecks
    };
  }

  function decodeHamming(rawCodeword) {
    const bits = cleanBits(rawCodeword);
    if (!/^[01]+$/.test(bits) || bits.length < 3) {
      return { ok: false, error: "Invalid Hamming codeword." };
    }
    const totalLen = bits.length;
    const arr = [null].concat(bits.split(""));

    let r = 0;
    while (Math.pow(2, r) <= totalLen) {
      r++;
    }

    const checks = [];
    let syndrome = 0;

    for (let i = 0; i < r; i++) {
      const pPos = Math.pow(2, i);
      const covered = [];
      let ones = 0;
      for (let pos = 1; pos <= totalLen; pos++) {
        if ((pos & pPos) !== 0) {
          covered.push(pos);
          if (arr[pos] === "1") ones++;
        }
      }
      const syndromeBit = ones % 2;
      if (syndromeBit === 1) syndrome += pPos;
      checks.push({
        parityPos: pPos,
        coveredPositions: covered,
        onesCount: ones,
        syndromeBit
      });
    }

    const syndromeBits = checks.slice().reverse().map((c) => c.syndromeBit).join("");
    let correctedCodeword = bits;
    if (syndrome > 0 && syndrome <= totalLen) {
      const fixed = bits.split("");
      fixed[syndrome - 1] = fixed[syndrome - 1] === "0" ? "1" : "0";
      correctedCodeword = fixed.join("");
    }

    // Extract original data bits from corrected codeword
    let extractedData = "";
    for (let pos = 1; pos <= totalLen; pos++) {
      if (!isPowerOfTwo(pos)) {
        extractedData += correctedCodeword[pos - 1];
      }
    }

    return {
      ok: true,
      received: bits,
      checks,
      syndrome,
      syndromeBits,
      errorDetected: syndrome !== 0,
      outOfRange: syndrome > totalLen,
      correctedCodeword,
      extractedData
    };
  }

  global.ErrorControl = {
    CRC_PRESETS,
    computeParity,
    verifyParity,
    computeChecksum,
    verifyChecksum,
    computeCRC,
    verifyCRC,
    encodeHamming,
    decodeHamming
  };
})(window);
