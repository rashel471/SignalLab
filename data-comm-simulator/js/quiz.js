/**
 * SignalLab — Pure Data Communication Quiz Engine (quiz.js)
 * 20 carefully crafted questions across 4 Data Communication topic areas.
 */
(function (global) {
  "use strict";

  const BANK = [
    // Line Coding & Modulation
    { topic: "signals", topicLabel: "Signals", q: "Which line coding scheme guarantees a <strong>mid-bit transition</strong> for every bit and has zero DC component?", a: "Manchester", opts: ["Manchester", "Unipolar NRZ", "Polar NRZ-L", "Polar RZ"], exp: "Manchester (and Differential Manchester) always transitions at the middle of every bit slot, giving strong clock sync and 0V average DC bias." },
    { topic: "signals", topicLabel: "Signals", q: "In <strong>Bipolar-AMI</strong>, successive binary <code>1</code> bits are encoded as:", a: "Alternating +V and −V", opts: ["Alternating +V and −V", "Always +V", "Always 0V", "Rising mid-bit edge"], exp: "AMI maps 0 → 0V and alternates 1s between +V and −V so DC bias cancels out." },
    { topic: "signals", topicLabel: "Signals", q: "In <strong>Polar NRZ-I</strong>, what happens when the input bit is <code>1</code>?", a: "Invert the previous level", opts: ["Invert the previous level", "Hold previous level", "Return to 0V", "Always jump to −V"], exp: "NRZ-I (Inverted) transitions only on 1s and holds steady on 0s." },
    { topic: "signals", topicLabel: "Signals", q: "In <strong>Differential Manchester</strong>, a transition at the <em>start</em> of a bit represents:", a: "0", opts: ["0", "1", "Stop bit", "Error flag"], exp: "Every bit flips mid-bit for clocking; an extra flip at the bit boundary encodes 0, while no start flip encodes 1." },
    { topic: "signals", topicLabel: "Signals", q: "Which digital-to-analog modulation technique shifts the carrier wave by <strong>180°</strong>?", a: "BPSK (Phase Shift Keying)", opts: ["BPSK (Phase Shift Keying)", "ASK", "FSK", "Unipolar NRZ"], exp: "BPSK encodes 1 at 0° phase and 0 at 180° inverted phase while keeping amplitude and frequency constant." },
    { topic: "signals", topicLabel: "Signals", q: "Which modulation scheme changes the <strong>frequency</strong> of the carrier wave between f₀ and f₁?", a: "FSK", opts: ["FSK", "ASK", "PSK", "PCM"], exp: "Frequency Shift Keying (FSK) assigns a lower frequency to 0 and a higher frequency to 1, improving noise immunity over ASK." },

    // Error Control
    { topic: "error", topicLabel: "Error Control", q: "For <strong>even parity</strong>, what parity bit is appended to <code>1011001</code>?", a: "0", opts: ["0", "1", "10", "11"], exp: "1011001 contains 4 ones (already even), so the even parity bit is 0." },
    { topic: "error", topicLabel: "Error Control", q: "In CRC, if the generator divisor has <strong>5 bits</strong>, how many zeros are appended to the data?", a: "4", opts: ["4", "5", "6", "3"], exp: "CRC always appends (k − 1) zeros where k is the length of the generator polynomial." },
    { topic: "error", topicLabel: "Error Control", q: "Which receiver CRC remainder indicates <strong>no detected error</strong>?", a: "All zeros (0)", opts: ["All zeros (0)", "All ones (1)", "Equal to divisor", "1010"], exp: "Intact codewords are exact multiples of the generator polynomial in modulo-2 arithmetic, yielding remainder 0." },
    { topic: "error", topicLabel: "Error Control", q: "Which error-control method can both <strong>locate and auto-correct</strong> a single-bit error?", a: "Hamming Code", opts: ["Hamming Code", "Single Parity Bit", "CRC-8", "Checksum"], exp: "Hamming Code computes a syndrome from power-of-2 parity bits pointing directly to the corrupted bit index." },
    { topic: "error", topicLabel: "Error Control", q: "For <code>m = 4</code> data bits in Hamming Code, how many parity bits <code>r</code> are required?", a: "3", opts: ["3", "2", "4", "5"], exp: "2ʳ ≥ m + r + 1 → 2³ = 8 ≥ 4 + 3 + 1 = 8, producing Hamming(7,4)." },
    { topic: "error", topicLabel: "Error Control", q: "How many simultaneous bit flips can a <strong>single-bit parity check</strong> miss?", a: "Any even number (2, 4…)", opts: ["Any even number (2, 4…)", "Any odd number (1, 3…)", "Always 1 bit", "None"], exp: "An even number of flips preserves the even/odd count of 1s." },

    // Framing & Flow Control
    { topic: "framing", topicLabel: "Framing & ARQ", q: "What is the unique 8-bit <strong>HDLC frame flag</strong> byte?", a: "01111110", opts: ["01111110", "11111111", "01010101", "10000001"], exp: "HDLC frames start and end with 01111110 (0x7E) to mark frame boundaries." },
    { topic: "framing", topicLabel: "Framing & ARQ", q: "In HDLC <strong>bit stuffing</strong>, a <code>0</code> is inserted after how many consecutive <code>1</code>s?", a: "5", opts: ["5", "4", "6", "7"], exp: "Inserting 0 after five 1s stops payload data from ever containing six consecutive 1s like the flag." },
    { topic: "framing", topicLabel: "Framing & ARQ", q: "In <strong>Stop-and-Wait ARQ</strong>, if an ACK is lost and the sender retransmits, what does the receiver do?", a: "Discard duplicate & resend ACK", opts: ["Discard duplicate & resend ACK", "Crash session", "Store duplicate twice", "Ignore frame"], exp: "Sequence numbers let the receiver spot the duplicate frame, drop it, and re-send the ACK." },
    { topic: "framing", topicLabel: "Framing & ARQ", q: "In <strong>byte stuffing</strong>, which token precedes a payload byte matching FLAG?", a: "ESC", opts: ["ESC", "ACK", "SYN", "NAK"], exp: "Prefixing an ESC control byte tells the receiver to treat the following byte as literal data, not a delimiter." },

    // Capacity & Latency
    { topic: "capacity", topicLabel: "Capacity & Delay", q: "Which theorem defines the max bit rate of a <strong>noiseless</strong> channel?", a: "Nyquist: 2B log₂(L)", opts: ["Nyquist: 2B log₂(L)", "Shannon: B log₂(1 + SNR)", "Ohm's Law", "CRC Modulo-2"], exp: "Nyquist sets the noiseless bound C = 2B log₂(L) based on bandwidth B and signal levels L." },
    { topic: "capacity", topicLabel: "Capacity & Delay", q: "Using <strong>Nyquist</strong>, find C for <code>B = 3000 Hz</code> and <code>L = 4</code> levels:", a: "12,000 bps", opts: ["12,000 bps", "6,000 bps", "24,000 bps", "9,000 bps"], exp: "C = 2 × 3000 × log₂(4) = 6000 × 2 = 12,000 bps." },
    { topic: "capacity", topicLabel: "Capacity & Delay", q: "An SNR of <strong>30 dB</strong> equals what <em>linear</em> power ratio?", a: "1,000", opts: ["1,000", "300", "30", "100"], exp: "SNR(linear) = 10^(dB/10) = 10^(30/10) = 10³ = 1,000." },
    { topic: "capacity", topicLabel: "Capacity & Delay", q: "<strong>Transmission delay</strong> (Tₜ) is computed using:", a: "Frame Size / Bandwidth", opts: ["Frame Size / Bandwidth", "Distance / Speed", "Bandwidth × SNR", "Distance × Bandwidth"], exp: "Tₜ = L / B measures the time to push all frame bits onto the link." }
  ];

  function shuffle(arr) {
    const c = arr.slice();
    for (let i = c.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [c[i], c[j]] = [c[j], c[i]];
    }
    return c;
  }

  function createSession(topic) {
    const filtered = topic && topic !== "all" ? BANK.filter((x) => x.topic === topic) : BANK;
    const questions = shuffle(filtered).slice(0, 10).map((item, idx) => ({
      index: idx + 1,
      topicLabel: item.topicLabel,
      q: item.q,
      a: item.a,
      opts: shuffle(item.opts),
      exp: item.exp,
      chosen: null,
      correct: false
    }));
    return { questions, current: 0, score: 0, streak: 0, bestStreak: 0 };
  }

  global.CommQuiz = { createSession, totalBank: BANK.length };
})(window);
