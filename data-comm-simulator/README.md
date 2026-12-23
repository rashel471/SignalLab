# SignalLab — Data Communication Simulator

A clean, standalone, zero-dependency **Data Communication Simulator** built with **HTML5, CSS3, Inline SVG, and Vanilla JavaScript**.

Lives in its own folder (`data-comm-simulator/`) so your original **Computer Architecture / Number System Conversion Simulator** in the parent folder remains **100% intact**.

---

## How to Run

Inside `data-comm-simulator/`:
1. **Double-click** `start.bat` — launches **http://localhost:8001** (separate port so both projects can run side-by-side!).
2. **Or run `npm run dev`** in PowerShell inside `data-comm-simulator/`.
3. **Or double-click** `index.html` directly (works 100% offline over `file://`).

---

## Included Data Communication Modules

1. **Line Coding Lab (`js/linecoding.js`):** 7 digital-to-digital SVG waveforms (**Manchester, Differential Manchester, Polar NRZ-L, Polar NRZ-I, Bipolar-AMI, Polar RZ, Unipolar NRZ**), initial-level toggle, and side-by-side comparison.
2. **Modulation Lab (`js/modulation.js`):** Real mathematical sine-wave SVG plots for **ASK**, **FSK**, and **PSK / BPSK**.
3. **Error Control Lab (`js/errorlab.js`):**
   - **CRC** (modulo-2 XOR division steps + click-any-bit noise injection)
   - **Hamming Code** (parity coverage + syndrome auto-correction)
   - **2D Even Parity Matrix** (4×4 clickable grid pinpointing row & column errors)
   - **8-Bit 1's-Complement Checksum** (end-around carry + noise toggle)
4. **Framing & ARQ (`js/flowcontrol.js`):** **HDLC Bit Stuffing / Destuffing** (`01111110`), **Byte Stuffing**, and **Stop-and-Wait ARQ** sequence diagrams (*Clean Delivery*, *Lost Frame*, *Lost ACK*).
5. **Capacity & Delay (`js/capacity.js`):** **Nyquist** ($2B\log_2 L$), **Shannon** ($B\log_2(1+\text{SNR})$ in dB/linear), and **Transmission / Propagation Delay + Stop-and-Wait Efficiency**.
6. **Reference Guide & Quiz (`js/quiz.js`):** OSI 7-layer mapping, comparison matrix, and **20 pure Data Communication questions** with topic filters and keyboard shortcuts (`1–4`, `Enter`).
7. **About Project:** Dedicated Data Communication credits for **MD RASHEL ALI** (`221002471`), Green University of Bangladesh (`[Supervisor Name]` editable placeholder).

---

## Project Structure

```text
data-comm-simulator/
├── index.html
├── css/style.css
├── js/
│   ├── linecoding.js
│   ├── modulation.js
│   ├── errorlab.js
│   ├── flowcontrol.js
│   ├── capacity.js
│   ├── quiz.js
│   └── app.js
├── server.js       # Runs on port 8001
├── package.json
├── start.bat
└── README.md
```
