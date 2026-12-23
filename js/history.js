/**
 * ============================================================================
 * SignalLab — Data Communication Lab Activity History (history.js)
 * ============================================================================
 * Logs lab runs across Line Coding, Error Lab (CRC/Hamming/Parity/Checksum),
 * Framing (Bit/Byte Stuffing), and Encoding (ASCII/IPv4/Bases) in localStorage.
 * ============================================================================
 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "dc_sim_history_v1";
  const MAX_ENTRIES = 100;
  let memoryFallback = [];

  function loadAll() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return memoryFallback.slice();
    }
  }

  function saveAll(entries) {
    const trimmed = entries.slice(0, MAX_ENTRIES);
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch (_err) {
      memoryFallback = trimmed.slice();
    }
    return trimmed;
  }

  function createId() {
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  function formatTimestamp(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return isoString;
    return date.toLocaleString(undefined, {
      year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
    });
  }

  /**
   * Add a Data Communication lab activity record.
   * Accepts { module, route, input, result } (also stays compatible with legacy conversion objects).
   */
  function add(entry) {
    const entries = loadAll();
    const moduleName = entry.module || "Encoding";
    const route = entry.route || (entry.sourceBase ? ("Base " + entry.sourceBase + " → Base " + entry.targetBase) : moduleName);
    const input = String(entry.input !== undefined ? entry.input : (entry.normalizedInput || ""));
    const result = String(entry.result || "");

    const latest = entries[0];
    if (latest && latest.module === moduleName && latest.input === input && latest.result === result) {
      return { entries, added: false, record: latest };
    }

    const record = {
      id: createId(),
      module: moduleName,
      route,
      input,
      result,
      timestamp: new Date().toISOString()
    };

    entries.unshift(record);
    const saved = saveAll(entries);
    return { entries: saved, added: true, record };
  }

  function remove(id) {
    return saveAll(loadAll().filter((item) => item.id !== id));
  }

  function clear() {
    try { global.localStorage.removeItem(STORAGE_KEY); } catch (_err) {}
    memoryFallback = [];
    return [];
  }

  function filter(query, moduleFilter) {
    const entries = loadAll();
    const q = (query || "").trim().toUpperCase();
    const mf = moduleFilter && moduleFilter !== "all" ? moduleFilter : null;

    return entries.filter((item) => {
      if (mf && item.module !== mf) return false;
      if (!q) return true;
      return (
        String(item.input).toUpperCase().includes(q) ||
        String(item.result).toUpperCase().includes(q) ||
        String(item.route).toUpperCase().includes(q)
      );
    });
  }

  function count() {
    return loadAll().length;
  }

  global.HistoryManager = {
    STORAGE_KEY,
    loadAll,
    add,
    remove,
    clear,
    filter,
    count,
    formatTimestamp
  };
})(window);
