/**
 * Simple zero-dependency local static server for SignalLab.
 * Runs with: npm run dev  OR  node server.js  OR  start.bat
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");

const PORT = Number(process.env.PORT) || 5173;
const ROOT = __dirname;
const AUTO_OPEN = process.argv.includes("--open");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".md": "text/markdown; charset=utf-8"
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  let safePath;
  try {
    safePath = decodeURIComponent(urlPath);
  } catch (_err) {
    res.writeHead(400, { "Content-Type": "text/plain" });
    res.end("Bad Request");
    return;
  }

  let filePath = path.join(ROOT, safePath === "/" ? "index.html" : safePath);

  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403, { "Content-Type": "text/plain" });
    res.end("Forbidden");
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (!err && stats.isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }

    fs.readFile(filePath, (readErr, data) => {
      if (readErr) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("404 Not Found: " + safePath);
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
      res.end(data);
    });
  });
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    const url = `http://localhost:${PORT}`;
    console.log("");
    console.log(`  Port ${PORT} is already running — your app is ready at: ${url}`);
    console.log("");
    if (AUTO_OPEN) exec(`start "" "${url}"`);
    process.exit(0);
  }
  console.error("Server error:", err.message);
  process.exit(1);
});

server.listen(PORT, "127.0.0.1", () => {
  const url = `http://localhost:${PORT}`;
  console.log("");
  console.log("  Number System Conversion & Visualization Simulator");
  console.log(`  Open in browser: ${url}`);
  console.log("  Press Ctrl+C to stop.");
  console.log("");
  if (AUTO_OPEN) exec(`start "" "${url}"`);
});
