/**
 * ============================================================================
 * SignalLab — Number System Conversion Engine (converter.js)
 * ============================================================================
 * Pure, dependency-free BigInt conversion library supporting:
 *   - Binary (Base 2)
 *   - Octal (Base 8)
 *   - Decimal (Base 10)
 *   - Hexadecimal (Base 16)
 *
 * Uses JavaScript BigInt for all integer arithmetic so arbitrarily large
 * integers convert accurately with zero floating-point precision errors.
 * ============================================================================
 */
(function (global) {
  "use strict";

  const DIGITS = "0123456789ABCDEF";
  const SUPPORTED_BASES = [2, 8, 10, 16];

  const BASE_META = {
    2: {
      base: 2,
      name: "Binary",
      short: "BIN",
      badgeClass: "badge-bin",
      digitsLabel: "0 and 1",
      digitsCompact: "0–1",
      placeholder: "e.g. 1101",
      regex: /^[01]+$/
    },
    8: {
      base: 8,
      name: "Octal",
      short: "OCT",
      badgeClass: "badge-oct",
      digitsLabel: "0–7",
      digitsCompact: "0–7",
      placeholder: "e.g. 755",
      regex: /^[0-7]+$/
    },
    10: {
      base: 10,
      name: "Decimal",
      short: "DEC",
      badgeClass: "badge-dec",
      digitsLabel: "0–9",
      digitsCompact: "0–9",
      placeholder: "e.g. 25",
      regex: /^[0-9]+$/
    },
    16: {
      base: 16,
      name: "Hexadecimal",
      short: "HEX",
      badgeClass: "badge-hex",
      digitsLabel: "0–9 and A–F (case-insensitive)",
      digitsCompact: "0–9, A–F",
      placeholder: "e.g. 1F4 or dead",
      regex: /^[0-9A-Fa-f]+$/
    }
  };

  function toSuperscript(num) {
    const map = {
      "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴",
      "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹"
    };
    return String(num).split("").map((ch) => map[ch] || ch).join("");
  }

  function getBaseMeta(base) {
    const b = Number(base);
    if (!BASE_META[b]) {
      throw new Error("Unsupported base: " + base);
    }
    return BASE_META[b];
  }

  function stripLeadingZeros(str) {
    const trimmed = str.replace(/^0+/, "");
    return trimmed.length === 0 ? "0" : trimmed;
  }

  function formatGrouped(str, base) {
    const b = Number(base);
    const clean = String(str).toUpperCase();
    if (clean === "0") return "0";
    if (b === 10) {
      return clean.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }
    const groupSize = b === 8 ? 3 : 4;
    const parts = [];
    for (let i = clean.length; i > 0; i -= groupSize) {
      parts.unshift(clean.slice(Math.max(0, i - groupSize), i));
    }
    return parts.join(" ");
  }

  function validateInput(rawInput, sourceBase) {
    const meta = getBaseMeta(sourceBase);
    const raw = typeof rawInput === "string" ? rawInput.trim() : "";

    if (raw.length === 0) {
      return {
        valid: false,
        error: "Please enter a " + meta.name + " integer to convert."
      };
    }

    if (raw.startsWith("-") || raw.startsWith("+")) {
      return {
        valid: false,
        error: "Only non-negative integer conversion is supported. Please remove the '" + raw[0] + "' sign."
      };
    }

    if (raw.includes(".") || raw.includes(",")) {
      return {
        valid: false,
        error: "Fractional numbers and separators are not supported. Please enter a whole " + meta.name + " integer (digits only)."
      };
    }

    if (/\s/.test(raw)) {
      return {
        valid: false,
        error: "Spaces are not allowed inside the number. Please enter a continuous sequence of " + meta.name + " digits."
      };
    }

    const upper = raw.toUpperCase();
    for (let i = 0; i < upper.length; i++) {
      const ch = upper[i];
      const digitVal = DIGITS.indexOf(ch);
      if (digitVal === -1 || digitVal >= meta.base) {
        let extra = "";
        if (meta.base === 16 && /^[G-Z]$/.test(ch)) {
          extra = " Hexadecimal letters stop at F (= 15).";
        } else if (meta.base === 2 && /^[2-9]$/.test(ch)) {
          extra = " Binary only uses 0 and 1.";
        } else if (meta.base === 8 && (ch === "8" || ch === "9")) {
          extra = " Octal digits stop at 7.";
        }
        return {
          valid: false,
          error: "Invalid digit '" + ch + "' at position " + (i + 1) + " for " + meta.name + " (Base " + meta.base + "). Allowed digits: " + meta.digitsLabel + "." + extra
        };
      }
    }

    const normalized = stripLeadingZeros(upper);
    return {
      valid: true,
      error: null,
      normalized,
      hadLeadingZeros: normalized !== upper
    };
  }

  function parseToBigInt(normalizedStr, base) {
    const b = BigInt(base);
    let total = 0n;
    const upper = normalizedStr.toUpperCase();
    for (let i = 0; i < upper.length; i++) {
      const digit = BigInt(DIGITS.indexOf(upper[i]));
      total = total * b + digit;
    }
    return total;
  }

  function formatFromBigInt(bigValue, targetBase) {
    if (bigValue === 0n) return "0";
    return bigValue.toString(Number(targetBase)).toUpperCase();
  }

  function buildRepeatedDivisionStage(decimalValue, targetBase, title) {
    const b = BigInt(targetBase);
    const meta = getBaseMeta(targetBase);
    const steps = [];

    if (decimalValue === 0n) {
      steps.push({
        index: 1,
        dividend: "0",
        divisor: targetBase,
        quotient: "0",
        remainder: 0,
        remainderChar: "0"
      });
    } else {
      let current = decimalValue;
      let idx = 1;
      while (current > 0n) {
        const quotient = current / b;
        const remainder = Number(current % b);
        steps.push({
          index: idx++,
          dividend: current.toString(10),
          divisor: targetBase,
          quotient: quotient.toString(10),
          remainder,
          remainderChar: DIGITS[remainder]
        });
        current = quotient;
      }
    }

    const result = steps.map((s) => s.remainderChar).reverse().join("");
    return {
      type: "division",
      title: title || ("Repeated Division by " + targetBase),
      targetBase,
      steps,
      result,
      note: steps.length === 1 && decimalValue === 0n
        ? "Zero is 0 in every positional number system."
        : "Read the remainders from bottom to top (most significant digit first) to get " + result + " in " + meta.name + "."
    };
  }

  function buildPositionalExpansionStage(sourceStr, sourceBase, title) {
    const b = BigInt(sourceBase);
    const len = sourceStr.length;
    const terms = [];
    let total = 0n;

    for (let i = 0; i < len; i++) {
      const ch = sourceStr[i];
      const digitNum = DIGITS.indexOf(ch);
      const digitBig = BigInt(digitNum);
      const power = len - 1 - i;
      const weight = b ** BigInt(power);
      const contribution = digitBig * weight;
      total += contribution;

      terms.push({
        digitChar: ch,
        digitValue: digitNum,
        base: sourceBase,
        power,
        powerSup: toSuperscript(power),
        weight: weight.toString(10),
        contribution: contribution.toString(10)
      });
    }

    return {
      type: "expansion",
      title: title || ("Positional Weight Expansion (Base " + sourceBase + " → Base 10)"),
      sourceBase,
      terms,
      total: total.toString(10),
      note: "Each digit is multiplied by " + sourceBase + " raised to its right-to-left position index (starting at 0), then summed."
    };
  }

  function buildBinaryToPowerGroupingStage(binaryStr, targetBase, title) {
    const groupSize = targetBase === 8 ? 3 : 4;
    const padLen = (groupSize - (binaryStr.length % groupSize)) % groupSize;
    const padded = "0".repeat(padLen) + binaryStr;
    const groups = [];

    for (let i = 0; i < padded.length; i += groupSize) {
      const bits = padded.slice(i, i + groupSize);
      const decVal = parseInt(bits, 2);
      const targetChar = DIGITS[decVal];
      const paddedCount = i === 0 ? padLen : 0;
      groups.push({
        fromBits: bits,
        paddedCount,
        toChar: targetChar,
        decimalValue: decVal,
        note: targetBase === 16 && decVal >= 10 ? "= " + decVal : ""
      });
    }

    const rawResult = groups.map((g) => g.toChar).join("");
    const result = stripLeadingZeros(rawResult);

    return {
      type: "grouping",
      direction: "bin-to-radix",
      title: title || ("Group Binary Bits in " + groupSize + "s (Right → Left)"),
      groupSize,
      padLen,
      groups,
      result,
      note: padLen > 0
        ? "Added " + padLen + " leading padding zero" + (padLen > 1 ? "s" : "") + " on the left so every group has exactly " + groupSize + " bits, since " + targetBase + " = 2" + toSuperscript(groupSize) + "."
        : "Every group divides cleanly into " + groupSize + " bits because " + targetBase + " = 2" + toSuperscript(groupSize) + "."
    };
  }

  function buildPowerToBinaryStage(sourceStr, sourceBase, title) {
    const groupSize = sourceBase === 8 ? 3 : 4;
    const groups = [];

    for (let i = 0; i < sourceStr.length; i++) {
      const ch = sourceStr[i];
      const decVal = DIGITS.indexOf(ch);
      const bits = decVal.toString(2).padStart(groupSize, "0");
      groups.push({
        fromChar: ch,
        decimalValue: decVal,
        toBits: bits,
        note: sourceBase === 16 && decVal >= 10 ? "= " + decVal : ""
      });
    }

    const joined = groups.map((g) => g.toBits).join("");
    const result = stripLeadingZeros(joined);

    return {
      type: "grouping",
      direction: "radix-to-bin",
      title: title || ("Expand Each " + getBaseMeta(sourceBase).name + " Digit to " + groupSize + " Bits"),
      groupSize,
      groups,
      joined,
      result,
      note: result !== joined
        ? "Concatenate all groups (" + joined + "), then drop leading zeros to get " + result + "."
        : "Concatenate all " + groupSize + "-bit groups together to form the final binary value."
    };
  }

  function buildExplanationMethods(normalizedInput, sourceBase, targetBase, decimalValue, result) {
    const src = Number(sourceBase);
    const dst = Number(targetBase);

    if (src === dst) {
      return [
        {
          id: "identity",
          label: "Direct Identity",
          description: "Source and target number systems are identical, so no conversion is required.",
          stages: [
            {
              type: "identity",
              title: "No Radix Change Needed",
              value: normalizedInput,
              base: src,
              result
            }
          ]
        }
      ];
    }

    if (src === 10) {
      return [
        {
          id: "division",
          label: "Repeated Division",
          description: "Divide the decimal value repeatedly by " + dst + " and collect remainders from bottom to top.",
          stages: [
            buildRepeatedDivisionStage(decimalValue, dst, "Repeated Division by " + dst)
          ]
        }
      ];
    }

    if (dst === 10) {
      return [
        {
          id: "expansion",
          label: "Positional Expansion",
          description: "Multiply each digit by its place weight (" + src + "ⁿ) and sum every term.",
          stages: [
            buildPositionalExpansionStage(normalizedInput, src, "Expand Base " + src + " Positional Weights")
          ]
        }
      ];
    }

    if (src === 2 && (dst === 8 || dst === 16)) {
      const groupSize = dst === 8 ? 3 : 4;
      return [
        {
          id: "direct-group",
          label: groupSize + "-Bit Grouping",
          description: "Direct shortcut: group binary digits into chunks of " + groupSize + " from right to left.",
          stages: [
            buildBinaryToPowerGroupingStage(normalizedInput, dst)
          ]
        },
        {
          id: "via-decimal",
          label: "Via Decimal",
          description: "Two-step method: convert Binary → Decimal first, then Decimal → " + getBaseMeta(dst).name + ".",
          stages: [
            buildPositionalExpansionStage(normalizedInput, 2, "Step 1: Binary → Decimal"),
            buildRepeatedDivisionStage(decimalValue, dst, "Step 2: Decimal → " + getBaseMeta(dst).name)
          ]
        }
      ];
    }

    if ((src === 8 || src === 16) && dst === 2) {
      const groupSize = src === 8 ? 3 : 4;
      return [
        {
          id: "direct-expand",
          label: groupSize + "-Bit Expansion",
          description: "Direct shortcut: replace each " + getBaseMeta(src).name + " digit with its exact " + groupSize + "-bit binary equivalent.",
          stages: [
            buildPowerToBinaryStage(normalizedInput, src)
          ]
        },
        {
          id: "via-decimal",
          label: "Via Decimal",
          description: "Two-step method: convert " + getBaseMeta(src).name + " → Decimal first, then Decimal → Binary.",
          stages: [
            buildPositionalExpansionStage(normalizedInput, src, "Step 1: " + getBaseMeta(src).name + " → Decimal"),
            buildRepeatedDivisionStage(decimalValue, 2, "Step 2: Decimal → Binary")
          ]
        }
      ];
    }

    const bridgeBinary = formatFromBigInt(decimalValue, 2);
    const srcBits = src === 8 ? 3 : 4;
    const dstBits = dst === 8 ? 3 : 4;
    return [
      {
        id: "via-binary",
        label: "Via Binary (Bridge)",
        description: "Fast CS shortcut: expand " + getBaseMeta(src).name + " to " + srcBits + "-bit binary groups, then regroup into " + dstBits + "-bit " + getBaseMeta(dst).name + " digits.",
        stages: [
          buildPowerToBinaryStage(normalizedInput, src, "Step 1: " + getBaseMeta(src).name + " → Binary (" + srcBits + " bits per digit)"),
          buildBinaryToPowerGroupingStage(bridgeBinary, dst, "Step 2: Binary → " + getBaseMeta(dst).name + " (Group by " + dstBits + " bits)")
        ]
      },
      {
        id: "via-decimal",
        label: "Via Decimal",
        description: "Classic method: convert " + getBaseMeta(src).name + " → Decimal, then divide repeatedly by " + dst + ".",
        stages: [
          buildPositionalExpansionStage(normalizedInput, src, "Step 1: " + getBaseMeta(src).name + " → Decimal"),
          buildRepeatedDivisionStage(decimalValue, dst, "Step 2: Decimal → " + getBaseMeta(dst).name)
        ]
      }
    ];
  }

  function convert(rawInput, sourceBase, targetBase) {
    const src = Number(sourceBase);
    const dst = Number(targetBase);

    const validation = validateInput(rawInput, src);
    if (!validation.valid) {
      return { ok: false, error: validation.error };
    }

    const decimalValue = parseToBigInt(validation.normalized, src);
    const result = formatFromBigInt(decimalValue, dst);

    const allBases = {
      2: formatFromBigInt(decimalValue, 2),
      8: formatFromBigInt(decimalValue, 8),
      10: formatFromBigInt(decimalValue, 10),
      16: formatFromBigInt(decimalValue, 16)
    };

    const bitLength = decimalValue === 0n ? 1 : allBases[2].length;
    const methods = buildExplanationMethods(validation.normalized, src, dst, decimalValue, result);

    return {
      ok: true,
      rawInput: String(rawInput).trim(),
      normalizedInput: validation.normalized,
      hadLeadingZeros: validation.hadLeadingZeros,
      sourceBase: src,
      targetBase: dst,
      decimalValue,
      result,
      groupedResult: formatGrouped(result, dst),
      allBases,
      bitLength,
      methods
    };
  }

  function buildCompactExplanation(normalizedInput, sourceBase, targetBase) {
    const conv = convert(normalizedInput, sourceBase, targetBase);
    if (!conv.ok) return "";
    const method = conv.methods[0];
    const lines = [];

    method.stages.forEach((stage) => {
      if (stage.type === "division") {
        const preview = stage.steps.slice(0, 6).map(
          (s) => s.dividend + " ÷ " + s.divisor + " = " + s.quotient + " rem " + s.remainderChar
        );
        if (stage.steps.length > 6) preview.push("… (" + stage.steps.length + " total steps)");
        lines.push(stage.title + ":\n" + preview.join("\n") + "\nRead bottom→top = " + stage.result);
      } else if (stage.type === "expansion") {
        const expr = stage.terms.map(
          (t) => (t.base === 16 && t.digitValue >= 10 ? t.digitChar + "(" + t.digitValue + ")" : t.digitChar) + "×" + t.base + t.powerSup
        ).join(" + ");
        const sums = stage.terms.map((t) => t.contribution).join(" + ");
        lines.push(stage.title + ":\n" + expr + "\n= " + sums + " = " + stage.total);
      } else if (stage.type === "grouping") {
        if (stage.direction === "bin-to-radix") {
          const map = stage.groups.map((g) => g.fromBits + "→" + g.toChar).join("  ");
          lines.push(stage.title + ":\n" + map + "\nResult = " + stage.result);
        } else {
          const map = stage.groups.map((g) => g.fromChar + "→" + g.toBits).join("  ");
          lines.push(stage.title + ":\n" + map + "\nResult = " + stage.result);
        }
      }
    });

    return lines.join("\n\n");
  }

  /**
   * Encode ASCII text into 8-bit binary, decimal, and uppercase hex per character.
   */
  function convertAscii(rawText) {
    const text = String(rawText || "");
    if (text.length === 0) {
      return { ok: false, error: "Please enter at least one ASCII character (e.g. GUB or Hi!)." };
    }
    if (text.length > 32) {
      return { ok: false, error: "Please enter 32 characters or fewer for readable encoding breakdown." };
    }

    const chars = [];
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const code = text.charCodeAt(i);
      if (code > 127) {
        return { ok: false, error: "Character '" + ch + "' (code " + code + ") is outside standard 7-bit ASCII (0–127)." };
      }
      chars.push({
        char: ch === " " ? "SPACE" : ch,
        rawChar: ch,
        decimal: code,
        binary: code.toString(2).padStart(8, "0"),
        hex: code.toString(16).toUpperCase().padStart(2, "0")
      });
    }

    return {
      ok: true,
      text,
      chars,
      binaryStream: chars.map((c) => c.binary).join(""),
      binarySpaced: chars.map((c) => c.binary).join(" "),
      hexSpaced: chars.map((c) => c.hex).join(" "),
      decimalSpaced: chars.map((c) => c.decimal).join(" ")
    };
  }

  /**
   * Validate and convert dotted-decimal IPv4 address into 32-bit binary, hex, class & scope.
   */
  function convertIpv4(rawIp) {
    const ip = String(rawIp || "").trim();
    const parts = ip.split(".");
    if (parts.length !== 4) {
      return { ok: false, error: "Enter a valid IPv4 address with 4 octets separated by dots (e.g. 192.168.1.1)." };
    }

    const octets = [];
    for (let i = 0; i < 4; i++) {
      if (!/^\d{1,3}$/.test(parts[i])) {
        return { ok: false, error: "Octet " + (i + 1) + " ('" + parts[i] + "') must be an integer between 0 and 255." };
      }
      const n = Number(parts[i]);
      if (n < 0 || n > 255) {
        return { ok: false, error: "Octet " + (i + 1) + " (" + n + ") is out of range. Each octet must be 0–255." };
      }
      octets.push({
        decimal: n,
        binary: n.toString(2).padStart(8, "0"),
        hex: n.toString(16).toUpperCase().padStart(2, "0")
      });
    }

    const first = octets[0].decimal;
    const second = octets[1].decimal;
    let ipClass = "E";
    let defaultMask = "Reserved";
    if (first <= 127) { ipClass = "A"; defaultMask = "255.0.0.0 (/8)"; }
    else if (first <= 191) { ipClass = "B"; defaultMask = "255.255.0.0 (/16)"; }
    else if (first <= 223) { ipClass = "C"; defaultMask = "255.255.255.0 (/24)"; }
    else if (first <= 239) { ipClass = "D"; defaultMask = "Multicast"; }

    let scope = "Public";
    if (first === 10 || (first === 172 && second >= 16 && second <= 31) || (first === 192 && second === 168)) {
      scope = "Private (RFC 1918)";
    } else if (first === 127) {
      scope = "Loopback";
    } else if (first === 169 && second === 254) {
      scope = "Link-Local (APIPA)";
    } else if (first >= 224 && first <= 239) {
      scope = "Multicast";
    } else if (first >= 240) {
      scope = "Reserved / Experimental";
    }

    return {
      ok: true,
      ip: octets.map((o) => o.decimal).join("."),
      octets,
      binaryDotted: octets.map((o) => o.binary).join("."),
      binaryRaw: octets.map((o) => o.binary).join(""),
      hexCompact: "0x" + octets.map((o) => o.hex).join(""),
      hexDotted: octets.map((o) => o.hex).join("."),
      ipClass,
      defaultMask,
      scope
    };
  }

  global.NumberConverter = {
    DIGITS,
    SUPPORTED_BASES,
    BASE_META,
    getBaseMeta,
    toSuperscript,
    stripLeadingZeros,
    formatGrouped,
    validateInput,
    parseToBigInt,
    formatFromBigInt,
    convert,
    buildCompactExplanation,
    convertAscii,
    convertIpv4
  };
})(window);
