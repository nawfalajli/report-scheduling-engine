const fs = require("fs");
const path = require("path");

function normalizeDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeRecord(record, index) {
  if (!record || typeof record !== "object") {
    throw new Error(`Dataset record at index ${index} is not an object.`);
  }

  const normalized = {
    id: String(record.id || `ROW-${index + 1}`),
    date: normalizeDate(record.date) || normalizeDate(new Date()) || new Date().toISOString().slice(0, 10),
    region: String(record.region || "Unknown"),
    product: String(record.product || "Unknown"),
    channel: String(record.channel || "Unknown"),
    units: Math.max(0, Math.round(toNumber(record.units, 0))),
    revenue: Math.max(0, toNumber(record.revenue, 0)),
    cost: Math.max(0, toNumber(record.cost, 0))
  };

  normalized.profit = Number((normalized.revenue - normalized.cost).toFixed(2));
  return normalized;
}

function loadDataset(filePath) {
  const absolutePath = path.isAbsolute(filePath) ? filePath : path.resolve(process.cwd(), filePath);

  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Dataset file not found: ${absolutePath}`);
  }

  const parsed = JSON.parse(fs.readFileSync(absolutePath, "utf8"));
  const records = Array.isArray(parsed) ? parsed : Array.isArray(parsed.records) ? parsed.records : null;

  if (!records) {
    throw new Error("Dataset JSON must be an array or an object with a `records` array.");
  }

  const metadata = Array.isArray(parsed)
    ? { name: path.basename(absolutePath), source: absolutePath }
    : {
        name: parsed.name || path.basename(absolutePath),
        source: parsed.source || absolutePath,
        generatedAt: parsed.generatedAt || null,
        description: parsed.description || ""
      };

  return {
    metadata,
    records: records.map(normalizeRecord)
  };
}

module.exports = {
  loadDataset,
  normalizeRecord
};
