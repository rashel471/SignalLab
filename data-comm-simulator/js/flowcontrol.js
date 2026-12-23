/**
 * SignalLab — Framing & ARQ Flow Control Engine (flowcontrol.js)
 * HDLC Bit Stuffing, Byte Stuffing, and Stop-and-Wait ARQ sequence SVG generator.
 */
(function (global) {
  "use strict";

  const HDLC_FLAG = "01111110";

  function bitStuff(raw) {
    const bits = String(raw || "").trim().replace(/\s+/g, "");
    if (!bits || !/^[01]+$/.test(bits)) return { ok: false, error: "Enter a binary payload (0 and 1 only)." };
    const tokens = [];
    let ones = 0, stuffedCount = 0;
    for (const b of bits) {
      tokens.push({ bit: b, stuffed: false });
      if (b === "1") {
        ones++;
        if (ones === 5) { tokens.push({ bit: "0", stuffed: true }); stuffedCount++; ones = 0; }
      } else ones = 0;
    }
    const stuffed = tokens.map((t) => t.bit).join("");
    let destuffed = "", c = 0;
    for (let i = 0; i < stuffed.length; i++) {
      destuffed += stuffed[i];
      if (stuffed[i] === "1") {
        c++;
        if (c === 5 && stuffed[i + 1] === "0") { i++; c = 0; }
      } else c = 0;
    }
    return { ok: true, flag: HDLC_FLAG, original: bits, tokens, stuffed, framed: `${HDLC_FLAG} ${stuffed} ${HDLC_FLAG}`, stuffedCount, destuffed };
  }

  function byteStuff(raw, flagTok, escTok) {
    const flag = (flagTok || "FLAG").toUpperCase();
    const esc = (escTok || "ESC").toUpperCase();
    const parts = String(raw || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return { ok: false, error: "Enter space-separated tokens (e.g. A B FLAG C ESC D)." };
    const frame = [{ token: flag, role: "flag" }];
    let escaped = 0;
    parts.forEach((t) => {
      const up = t.toUpperCase();
      if (up === flag || up === esc) {
        frame.push({ token: esc, role: "esc" });
        frame.push({ token: up, role: "escaped" });
        escaped++;
      } else frame.push({ token: t, role: "data" });
    });
    frame.push({ token: flag, role: "flag" });
    return { ok: true, frame, escaped, recovered: parts.join(" ") };
  }

  /**
   * Generate an SVG sequence diagram for Stop-and-Wait ARQ scenarios.
   * scenario: "clean" | "lost-frame" | "lost-ack"
   */
  function renderStopAndWaitSvg(scenario) {
    const xS = 95, xR = 465;
    let height = 270;
    const events = [];

    if (scenario === "clean") {
      height = 240;
      events.push({ type: "arrow", from: "S", to: "R", y1: 68, y2: 112, label: "Frame 0 (Data)", color: "var(--accent)" });
      events.push({ type: "arrow", from: "R", to: "S", y1: 122, y2: 166, label: "ACK 1", color: "var(--emerald)" });
      events.push({ type: "arrow", from: "S", to: "R", y1: 176, y2: 218, label: "Frame 1 (Next Data)", color: "var(--accent)" });
    } else if (scenario === "lost-frame") {
      height = 310;
      events.push({ type: "lost", from: "S", to: "mid", y1: 66, y2: 102, label: "Frame 0 (Lost!)", color: "var(--rose)" });
      events.push({ type: "note", side: "S", y: 132, label: "Timer expires → Timeout!" });
      events.push({ type: "arrow", from: "S", to: "R", y1: 166, y2: 210, label: "Frame 0 (Retransmit)", color: "var(--amber)" });
      events.push({ type: "arrow", from: "R", to: "S", y1: 222, y2: 266, label: "ACK 1", color: "var(--emerald)" });
    } else {
      height = 345;
      events.push({ type: "arrow", from: "S", to: "R", y1: 62, y2: 100, label: "Frame 0 (Delivered)", color: "var(--accent)" });
      events.push({ type: "lost", from: "R", to: "mid", y1: 112, y2: 146, label: "ACK 1 (Lost!)", color: "var(--rose)" });
      events.push({ type: "note", side: "S", y: 174, label: "No ACK → Timeout!" });
      events.push({ type: "arrow", from: "S", to: "R", y1: 204, y2: 244, label: "Frame 0 (Duplicate!)", color: "var(--amber)" });
      events.push({ type: "note", side: "R", y: 254, label: "Discard dup, resend ACK 1" });
      events.push({ type: "arrow", from: "R", to: "S", y1: 268, y2: 308, label: "ACK 1", color: "var(--emerald)" });
    }

    let body = "";
    events.forEach((ev) => {
      if (ev.type === "arrow") {
        const ax = ev.from === "S" ? xS : xR;
        const bx = ev.to === "R" ? xR : xS;
        const mx = (ax + bx) / 2;
        const my = (ev.y1 + ev.y2) / 2 - 7;
        const dx = bx > ax ? -10 : 10;
        body += `<line x1="${ax}" y1="${ev.y1}" x2="${bx}" y2="${ev.y2}" stroke="${ev.color}" stroke-width="2.6"/>`;
        body += `<polygon points="${bx},${ev.y2} ${bx + dx},${ev.y2 - 7} ${bx + dx},${ev.y2 + 3}" fill="${ev.color}"/>`;
        body += `<text x="${mx}" y="${my}" class="seq-label" fill="${ev.color}" text-anchor="middle">${ev.label}</text>`;
      } else if (ev.type === "lost") {
        const ax = ev.from === "S" ? xS : xR;
        const bx = 285;
        body += `<line x1="${ax}" y1="${ev.y1}" x2="${bx}" y2="${ev.y2}" stroke="${ev.color}" stroke-width="2.5" stroke-dasharray="6 4"/>`;
        body += `<text x="${bx}" y="${ev.y2 + 6}" fill="${ev.color}" font-size="18" font-weight="800" text-anchor="middle">✕</text>`;
        body += `<text x="${(ax + bx) / 2}" y="${(ev.y1 + ev.y2) / 2 - 7}" class="seq-label" fill="${ev.color}" text-anchor="middle">${ev.label}</text>`;
      } else if (ev.type === "note") {
        const nx = ev.side === "S" ? xS : xR;
        body += `<rect x="${nx - 82}" y="${ev.y - 13}" width="164" height="22" rx="6" fill="var(--bg-elevated)" stroke="var(--border-strong)"/>`;
        body += `<text x="${nx}" y="${ev.y + 2}" class="seq-note" text-anchor="middle">${ev.label}</text>`;
      }
    });

    return `<svg class="seq-svg" viewBox="0 0 560 ${height}" role="img" aria-label="Stop-and-Wait ARQ ${scenario} diagram">
      <rect x="${xS - 54}" y="12" width="108" height="32" rx="8" fill="var(--accent-soft)" stroke="var(--accent)"/>
      <text x="${xS}" y="33" class="seq-actor" text-anchor="middle">Sender</text>
      <rect x="${xR - 54}" y="12" width="108" height="32" rx="8" fill="var(--emerald-soft)" stroke="var(--emerald)"/>
      <text x="${xR}" y="33" class="seq-actor" text-anchor="middle">Receiver</text>
      <line x1="${xS}" y1="44" x2="${xS}" y2="${height - 14}" stroke="var(--border-strong)" stroke-width="2" stroke-dasharray="5 5"/>
      <line x1="${xR}" y1="44" x2="${xR}" y2="${height - 14}" stroke="var(--border-strong)" stroke-width="2" stroke-dasharray="5 5"/>
      ${body}
    </svg>`;
  }

  global.FlowControl = { HDLC_FLAG, bitStuff, byteStuff, renderStopAndWaitSvg };
})(window);
