/**
 * SignalLab — Zero-dependency static server (default port 8001).
 * Runs alongside the existing Number System Simulator (port 8000).
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");

const PORT = Number(process.env.PORT) || 8001;
const ROOT = __dirname;
const AUTO_OPEN = process.argv.includes("--open");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".md": "text/markdown; charset=utf-8"
};

const server = http.createServer((req, res) => {
  const rawPath = (req.url || "/").split("?")[0];
  let safePath;
  try { safePath = decodeURIComponent(rawPath); } catch (_e) { res.writeHead(400); return res.end("Bad Request"); }
  let filePath = path.join(ROOT, safePath === "/" ? "index.html" : safePath);
  if (!filePath.startsWith(ROOT)) { res.writeHead(403); return res.end("Forbidden"); }

  fs.stat(filePath, (err, st) => {
    if (!err && st.isDirectory()) filePath = path.join(filePath, "index.html");
    fs.readFile(filePath, (re, data) => {
      if (re) { res.writeHead(404); return res.end("404 Not Found"); }
      res.writeHead(200, { "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream" });
      res.end(data);
    });
  });
});

server.on("error", (err) => {
  const url = `http://localhost:${PORT}`;
  if (err.code === "EADDRINUSE") {
    console.log(`SignalLab already running at ${url}`);
    if (AUTO_OPEN) exec(`start "" "${url}"`);
    process.exit(0);
  }
  console.error(err.message);
  process.exit(1);
});

server.listen(PORT, "127.0.0.1", () => {
  const url = `http://localhost:${PORT}`;
  console.log(`\n  SignalLab — Data Communication Simulator\n  Open: ${url}\n  Press Ctrl+C to stop.\n`);
  if (AUTO_OPEN) exec(`start "" "${url}"`);
});
