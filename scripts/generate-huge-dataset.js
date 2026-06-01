const fs = require("fs");
const path = require("path");

function parseArgs(argv) {
  const result = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;

    let key = token.slice(2);
    let value = true;
    const equalsIndex = key.indexOf("=");
    if (equalsIndex !== -1) {
      value = key.slice(equalsIndex + 1);
      key = key.slice(0, equalsIndex);
    } else if (argv[i + 1] && !argv[i + 1].startsWith("--")) {
      value = argv[i + 1];
      i += 1;
    }
    result[key] = value;
  }
  return result;
}

function hashSeed(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6D2B79F5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(list, rng) {
  return list[Math.floor(rng() * list.length) % list.length];
}

function padNumber(number, width) {
  return String(number).padStart(width, "0");
}

function formatDate(date) {
  const yyyy = date.getFullYear();
  const mm = padNumber(date.getMonth() + 1, 2);
  const dd = padNumber(date.getDate(), 2);
  return `${yyyy}-${mm}-${dd}`;
}

function buildDataset(count) {
  const rng = mulberry32(hashSeed(`report-engine-${count}`));
  const startDate = new Date("2024-01-01T00:00:00.000Z");
  const regions = ["North America", "Europe", "APAC", "Latin America", "Middle East", "Africa", "Nordics", "Benelux"];
  const channels = ["Direct", "Online", "Retail", "Partner", "Marketplace"];
  const products = [
    { name: "Alpha Cloud", base: 220 },
    { name: "Atlas Analytics", base: 310 },
    { name: "Beacon CRM", base: 190 },
    { name: "Cipher Security", base: 280 },
    { name: "Delta Finance", base: 340 },
    { name: "Echo Support", base: 120 },
    { name: "Falcon AI", base: 410 },
    { name: "Gamma HR", base: 160 },
    { name: "Helix Ops", base: 260 },
    { name: "Ion Commerce", base: 230 },
    { name: "Jade Inventory", base: 150 },
    { name: "Krypton Insights", base: 370 },
    { name: "Lumen Billing", base: 205 },
    { name: "Matrix Data", base: 295 },
    { name: "Nimbus Field", base: 180 },
    { name: "Orion Forecast", base: 390 },
    { name: "Pulse Mobile", base: 175 },
    { name: "Quantum Desk", base: 250 },
    { name: "Rivet Workflow", base: 215 },
    { name: "Summit Portal", base: 285 }
  ];

  const records = [];
  for (let index = 0; index < count; index += 1) {
    const product = pick(products, rng);
    const region = pick(regions, rng);
    const channel = pick(channels, rng);
    const units = 1 + Math.floor(rng() * 9) + (index % 3);
    const seasonalBoost = 0.88 + rng() * 0.28;
    const revenue = Number((product.base * units * seasonalBoost).toFixed(2));
    const costRatio = 0.53 + rng() * 0.22;
    const cost = Number((revenue * costRatio).toFixed(2));
    const date = new Date(startDate);
    date.setDate(date.getDate() + Math.floor(rng() * 730));
    date.setMinutes(Math.floor(rng() * 1440));

    records.push({
      id: `TX-${padNumber(index + 1, 6)}`,
      date: formatDate(date),
      region,
      product: product.name,
      channel,
      units,
      revenue,
      cost
    });
  }

  records.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

  return {
    name: "Huge Sales Dataset",
    description: "Deterministic large example dataset for the report engine.",
    generatedAt: new Date().toISOString(),
    source: "scripts/generate-huge-dataset.js",
    records
  };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const count = Number(args.count || args.rows || 5000);
  const outputPath = path.resolve(process.cwd(), args.output || "data/huge-dataset.json");
  const dataset = buildDataset(Number.isFinite(count) && count > 0 ? Math.floor(count) : 5000);

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(dataset, null, 2)}\n`, "utf8");

  console.log(`Generated ${dataset.records.length} records at ${outputPath}`);
}

if (require.main === module) {
  main();
}

module.exports = {
  buildDataset,
  main
};
