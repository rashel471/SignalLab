# SignalLab — Data Communication & Signal Visualization Simulator

An interactive, browser-based educational simulator built with **HTML5, CSS3, and Vanilla JavaScript** (zero frameworks, zero external dependencies, runs 100% locally in any browser).

Originally created for **Computer Architecture** (`v1.0-computer-arch`) and expanded for **Data Communication** with live SVG waveforms, error detection/correction labs, framing, and channel capacity calculators.

---

## Easiest Ways to Run (Pick Any One)

All commands run inside `d:\Number System Conversion Simulator`:

1. **Double-click** `start.bat` — starts `http://localhost:5173` and opens your browser automatically.
2. **Or run `npm run dev`** in PowerShell (zero packages to install):
   ```powershell
   npm run dev
   ```
   Then open **http://localhost:5173**.
3. **Or with Python:**
   ```powershell
   python -m http.server 5173
   ```
   Then open **http://localhost:5173**.
4. **Or double-click** `index.html` directly (works offline over `file://`).

---

## Separate Your Computer Architecture & Data Communication Versions (Git)

Run these commands once in PowerShell to keep the previous *Computer Architecture* commit tagged permanently while storing this new *Data Communication* version on its own branch:

```powershell
# 1. Tag the previous Computer Architecture commit (before these edits)
git tag v1.0-computer-arch HEAD
git push origin v1.0-computer-arch

# 2. Switch to a dedicated Data Communication branch and commit
git checkout -b data-communication
git add .
git commit -m "Adapt simulator for Data Communication (Line Coding, Error Lab, Framing, Capacity)"
git push -u origin data-communication
```

---

## Modules & Features

| Module | File(s) | Capabilities |
| :--- | :--- | :--- |
| **Base / ASCII / IPv4 Converter** | `js/converter.js` | All 12 `BigInt` base conversions + step-by-step proofs, **ASCII Text → 8-bit Binary/Hex**, **IPv4 Dotted-Decimal → 32-bit Binary/Hex/Class/Mask** |
| **Line Coding Waveform Lab** | `js/linecoding.js` | Crisp SVG waveforms for **Unipolar NRZ, Polar NRZ-L, Polar NRZ-I, Polar RZ, Manchester (IEEE 802.3), Differential Manchester, Bipolar-AMI**, initial-level toggle, & **side-by-side comparison** |
| **Error Control Lab** | `js/errorcontrol.js` | **CRC** (modulo-2 XOR division steps), **Hamming Code** (syndrome & single-bit auto-correction), **Even/Odd Parity**, **8-bit 1's-Complement Checksum** — all with **interactive click-to-flip noise injection** |
| **Framing & Channel Capacity** | `js/framing.js` | **HDLC Bit Stuffing / Destuffing** (`01111110`), **Byte Stuffing** (`FLAG`/`ESC`), **Nyquist** ($2B\log_2 L$), and **Shannon** ($B\log_2(1+\text{SNR})$) calculators |
| **Practice Quiz** | `js/quiz.js` | Dynamic questions with topic filter (`All Topics`, `Base Conversions`, `Line Coding`, `Error Control`, `Framing & Capacity`), keyboard shortcuts (`1–4`, `Enter`) |
| **Conversion History** | `js/history.js` | Persistent `localStorage` log with search, base filter, reload, copy, delete, and inline clear confirmation |
| **Learning Center** | `index.html` | Radix tables, live RGB Hex demo, Unix `chmod`, **Line Coding comparison matrix**, and **OSI 7-layer mapping** |

---

## Project Structure

```text
Number System Conversion Simulator/
├── index.html          # Main app
├── css/
│   └── style.css       # Dark/Light theme, waveforms, error lab & responsive styles
├── js/
│   ├── converter.js    # BigInt base engine + ASCII + IPv4
│   ├── linecoding.js   # SVG waveform generator (7 schemes)
│   ├── errorcontrol.js # Parity, Checksum, CRC XOR & Hamming Code
│   ├── framing.js      # Bit/Byte stuffing + Nyquist & Shannon
│   ├── history.js      # localStorage conversion history
│   ├── quiz.js         # Topic-filtered dynamic quiz engine
│   └── main.js         # UI controller & cross-module links
├── server.js           # Zero-dependency Node static server
├── package.json        # Enables `npm run dev`
├── start.bat           # One-click Windows launcher
└── README.md           # Documentation
```

---

## Quick Verification Checklist

- **CRC:** Data `1101011011`, Divisor `10011` → Remainder `1110`; flip any bit → Receiver detects non-zero remainder.
- **Hamming(7,4):** Data `1011` → Codeword `0110011`; flip bit 5 → Syndrome `101` (Position 5) auto-corrects back to `1011`.
- **Line Coding:** `10110010` comparing **Manchester** vs **Polar NRZ-L** shows mid-bit clock transitions.
- **Bit Stuffing:** `0111111011111011` highlights stuffed `0`s after every 5 consecutive `1`s and recovers the original payload.
- **Shannon:** `B = 3000 Hz`, `SNR = 30 dB` → `~29.901 Kbps`.
- **ASCII:** `GUB` → `01000111 01010101 01000010` (`47 55 42`).
- **IPv4:** `192.168.1.1` → `11000000.10101000.00000001.00000001` (Class C, Private RFC 1918).
