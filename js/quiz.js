/**
 * ============================================================================
 * SignalLab — Pure Data Communication Quiz Engine (quiz.js)
 * ============================================================================
 * 20 curated university-level Data Communication questions covering:
 *   - Line Coding & Signal Encoding
 *   - Error Detection & Correction (Parity, Checksum, CRC, Hamming)
 *   - Framing, ARQ & Channel Capacity (Bit/Byte Stuffing, Nyquist, Shannon)
 *   - Data Encoding (ASCII & IPv4)
 * ============================================================================
 */
(function (global) {
  "use strict";

  const TOPICS = {
    all: "All Data Comm Topics",
    linecoding: "Line Coding & Signals",
    errorcontrol: "Error Control (Parity / CRC / Hamming)",
    framing: "Framing, ARQ & Capacity",
    encoding: "ASCII & IPv4 Encoding"
  };

  const QUESTION_BANK = [
    // Line Coding & Signals (6)
    {
      topic: "linecoding",
      topicLabel: "Line Coding",
      promptHtml: "Which line coding scheme guarantees a <strong>mid-bit transition</strong> for every bit and has zero DC component?",
      correctAnswer: "Manchester",
      options: ["Manchester", "Unipolar NRZ", "Polar NRZ-L", "Bipolar-AMI"],
      explanation: "Manchester (and Differential Manchester) always transitions at the middle of every bit interval, providing self-synchronization and 0V average DC bias."
    },
    {
      topic: "linecoding",
      topicLabel: "Line Coding",
      promptHtml: "In <strong>Bipolar-AMI</strong>, how is a binary <code>1</code> transmitted?",
      correctAnswer: "Alternating +V and −V",
      options: ["Alternating +V and −V", "Always 0V", "Always +V", "Mid-bit rising edge"],
      explanation: "In Alternate Mark Inversion (AMI), 0 is encoded as 0V while successive 1s alternate polarity (+V, −V, +V, −V)."
    },
    {
      topic: "linecoding",
      topicLabel: "Line Coding",
      promptHtml: "In <strong>Polar NRZ-I</strong>, what happens when the next input bit is <code>1</code>?",
      correctAnswer: "Invert the signal level",
      options: ["Invert the signal level", "Hold the previous level", "Return to 0V", "Drop to −V always"],
      explanation: "NRZ-I (Non-Return-to-Zero Inverted) encodes 1 as a voltage transition/inversion and 0 as holding the current level."
    },
    {
      topic: "linecoding",
      topicLabel: "Line Coding",
      promptHtml: "In <strong>Differential Manchester</strong>, a transition at the <em>start</em> of a bit interval represents which bit?",
      correctAnswer: "0",
      options: ["0", "1", "Error flag", "Idle line"],
      explanation: "Differential Manchester always transitions mid-bit for clocking; an extra transition at the start encodes 0, while no start transition encodes 1."
    },
    {
      topic: "linecoding",
      topicLabel: "Line Coding",
      promptHtml: "Which scheme suffers the <strong>worst DC component</strong> because it only uses +V and 0V?",
      correctAnswer: "Unipolar NRZ",
      options: ["Unipolar NRZ", "Manchester", "Bipolar-AMI", "Differential Manchester"],
      explanation: "Unipolar NRZ never goes negative, creating a strong non-zero average (DC component) that cannot traverse AC-coupled channels."
    },
    {
      topic: "linecoding",
      topicLabel: "Line Coding",
      promptHtml: "Which line coding scheme returns the voltage to <strong>0V halfway</strong> through every bit slot?",
      correctAnswer: "Polar RZ",
      options: ["Polar RZ", "Polar NRZ-L", "Unipolar NRZ", "Polar NRZ-I"],
      explanation: "Return-to-Zero (RZ) uses +V→0V for 1 and −V→0V for 0, giving a transition per bit at the cost of higher bandwidth."
    },

    // Error Control (6)
    {
      topic: "errorcontrol",
      topicLabel: "Error Control",
      promptHtml: "For <strong>even parity</strong>, what parity bit must be appended to <code>1011001</code>?",
      correctAnswer: "0",
      options: ["0", "1", "10", "11"],
      explanation: "Count the 1s in 1011001 → there are 4 ones (already even). So the even parity bit is 0."
    },
    {
      topic: "errorcontrol",
      topicLabel: "Error Control",
      promptHtml: "In CRC, if the generator polynomial (divisor) has <strong>5 bits</strong>, how many <code>0</code> bits are appended to the data?",
      correctAnswer: "4",
      options: ["4", "5", "6", "3"],
      explanation: "CRC appends (divisor length − 1) zeros to the data word before performing modulo-2 XOR division."
    },
    {
      topic: "errorcontrol",
      topicLabel: "Error Control",
      promptHtml: "Which error-control method can both <strong>detect and automatically correct</strong> a single-bit error?",
      correctAnswer: "Hamming Code",
      options: ["Hamming Code", "Single Parity Bit", "CRC-8", "Internet Checksum"],
      explanation: "Hamming Code places redundant parity bits at powers of 2 (1, 2, 4, 8...) so the syndrome points directly to the flipped bit position."
    },
    {
      topic: "errorcontrol",
      topicLabel: "Error Control",
      promptHtml: "For a Hamming code protecting <strong>4 data bits</strong>, how many redundant parity bits (<code>r</code>) are required?",
      correctAnswer: "3",
      options: ["3", "2", "4", "5"],
      explanation: "Using 2ʳ ≥ m + r + 1 with m = 4: when r = 3, 2³ = 8 ≥ 4 + 3 + 1 = 8 → Hamming(7,4)."
    },
    {
      topic: "errorcontrol",
      topicLabel: "Error Control",
      promptHtml: "At a CRC receiver, which remainder means the frame arrived with <strong>no detected error</strong>?",
      correctAnswer: "All zeros (0)",
      options: ["All zeros (0)", "All ones (1)", "Same as divisor", "1010"],
      explanation: "Dividing the intact codeword by the same generator polynomial using modulo-2 XOR yields remainder 0."
    },
    {
      topic: "errorcontrol",
      topicLabel: "Error Control",
      promptHtml: "How many simultaneous bit flips can a single-bit <strong>parity check</strong> FAIL to detect?",
      correctAnswer: "Any even number (2, 4, ...)",
      options: ["Any even number (2, 4, ...)", "Any odd number (1, 3, ...)", "Only 1 bit", "None"],
      explanation: "Flipping 2 bits preserves the even/odd count of 1s, so single-bit parity misses even-numbered bit errors."
    },

    // Framing, ARQ & Capacity (5)
    {
      topic: "framing",
      topicLabel: "Framing & Capacity",
      promptHtml: "In HDLC <strong>bit stuffing</strong>, a <code>0</code> is inserted immediately after how many consecutive <code>1</code>s?",
      correctAnswer: "5",
      options: ["5", "4", "6", "7"],
      explanation: "The HDLC flag is 01111110 (six consecutive 1s). Stuffing a 0 after five 1s prevents data from mimicking the flag."
    },
    {
      topic: "framing",
      topicLabel: "Framing & Capacity",
      promptHtml: "What is the standard 8-bit <strong>HDLC frame flag</strong> byte?",
      correctAnswer: "01111110",
      options: ["01111110", "11111111", "01010101", "10000001"],
      explanation: "HDLC frames begin and end with the unique delimiter byte 01111110 (hex 7E)."
    },
    {
      topic: "framing",
      topicLabel: "Framing & Capacity",
      promptHtml: "Which formula calculates the maximum bit rate of a <strong>noiseless</strong> channel (Nyquist)?",
      correctAnswer: "2B log₂(L)",
      options: ["2B log₂(L)", "B log₂(1 + SNR)", "B × L", "2B / SNR"],
      explanation: "Nyquist's theorem states C = 2 × B × log₂(L), where B is bandwidth (Hz) and L is the number of signal levels."
    },
    {
      topic: "framing",
      topicLabel: "Framing & Capacity",
      promptHtml: "By <strong>Nyquist</strong>, what is the max bit rate for <code>B = 3000 Hz</code> and <code>L = 4</code> signal levels?",
      correctAnswer: "12,000 bps",
      options: ["12,000 bps", "6,000 bps", "24,000 bps", "9,000 bps"],
      explanation: "C = 2 × 3000 × log₂(4) = 6000 × 2 = 12,000 bps."
    },
    {
      topic: "framing",
      topicLabel: "Framing & Capacity",
      promptHtml: "An SNR of <strong>30 dB</strong> corresponds to what <em>linear</em> power ratio?",
      correctAnswer: "1,000",
      options: ["1,000", "300", "30", "100"],
      explanation: "SNR(linear) = 10^(dB / 10) = 10^(30 / 10) = 10³ = 1,000."
    },

    // ASCII & IPv4 Encoding (3)
    {
      topic: "encoding",
      topicLabel: "ASCII & IPv4",
      promptHtml: "An IPv4 address starting with <code>192.168.x.x</code> belongs to which classful class?",
      correctAnswer: "Class C",
      options: ["Class C", "Class A", "Class B", "Class D"],
      explanation: "Class C covers first octets 192–223 (default mask 255.255.255.0 /24). 192.168.0.0/16 is private RFC 1918 space."
    },
    {
      topic: "encoding",
      topicLabel: "ASCII & IPv4",
      promptHtml: "What is the 8-bit ASCII binary code for uppercase <code>'A'</code> (decimal 65)?",
      correctAnswer: "01000001",
      options: ["01000001", "01100001", "01000010", "00110001"],
      explanation: "65 = 64 + 1 = 01000001₂ (41₁₆). Lowercase 'a' is 97 = 01100001₂."
    },
    {
      topic: "encoding",
      topicLabel: "ASCII & IPv4",
      promptHtml: "How many total bits make up one complete <strong>IPv4 address</strong>?",
      correctAnswer: "32 bits",
      options: ["32 bits", "16 bits", "64 bits", "128 bits"],
      explanation: "IPv4 consists of four 8-bit octets (4 × 8 = 32 bits). IPv6 uses 128 bits."
    }
  ];

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function createSession(questionCount, topicId) {
    const topic = TOPICS[topicId] ? topicId : "all";
    const pool = topic === "all"
      ? QUESTION_BANK
      : QUESTION_BANK.filter((q) => q.topic === topic);
    const total = Math.min(Number(questionCount) || 10, pool.length);

    const questions = shuffle(pool).slice(0, total).map((item, idx) => ({
      index: idx + 1,
      kind: "concept",
      topicLabel: item.topicLabel,
      promptHtml: item.promptHtml,
      reviewLabel: item.topicLabel,
      correctAnswer: item.correctAnswer,
      options: shuffle(item.options),
      explanation: item.explanation,
      selectedAnswer: null,
      isCorrect: false
    }));

    return {
      topic,
      topicLabel: TOPICS[topic],
      questions,
      currentIndex: 0,
      score: 0,
      streak: 0,
      bestStreak: 0,
      finished: false
    };
  }

  function answerCurrent(session, chosenOption) {
    const q = session.questions[session.currentIndex];
    if (!q || q.selectedAnswer !== null) return null;

    q.selectedAnswer = chosenOption;
    q.isCorrect = chosenOption === q.correctAnswer;

    if (q.isCorrect) {
      session.score += 1;
      session.streak += 1;
      if (session.streak > session.bestStreak) session.bestStreak = session.streak;
    } else {
      session.streak = 0;
    }
    return q;
  }

  function nextQuestion(session) {
    if (session.currentIndex + 1 >= session.questions.length) {
      session.finished = true;
      return null;
    }
    session.currentIndex += 1;
    return session.questions[session.currentIndex];
  }

  function summarize(session) {
    const total = session.questions.length;
    const pct = total > 0 ? Math.round((session.score / total) * 100) : 0;

    let badge = "Keep Practicing";
    let title = "Good Effort — Try Another Round!";
    let message = "Review the Data Communication labs and Reference tables for any topic you missed.";

    if (pct === 100) {
      badge = "Perfect Score";
      title = "Data Comm Master!";
      message = "Every single answer was spot-on!";
    } else if (pct >= 80) {
      badge = "Excellent";
      title = "Strong Fluency!";
      message = "You have a solid grasp of Physical & Data Link Layer concepts.";
    } else if (pct >= 60) {
      badge = "Solid Progress";
      title = "Well Done!";
      message = "Review the explanations below to lock in the tricky questions.";
    }

    return { score: session.score, total, percent: pct, bestStreak: session.bestStreak, badge, title, message };
  }

  global.QuizManager = { TOPICS, QUESTION_BANK, createSession, answerCurrent, nextQuestion, summarize };
})(window);
