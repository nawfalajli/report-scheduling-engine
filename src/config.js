const fs = require("fs");
const path = require("path");

function parseArgs(argv) {
  const args = {};
  const booleanFlags = new Set(["once", "schedule", "email", "no-email"]);

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;

    let key = token.slice(2);
    let value = true;
    const equalsIndex = key.indexOf("=");

    if (equalsIndex !== -1) {
      value = key.slice(equalsIndex + 1);
      key = key.slice(0, equalsIndex);
    } else if (!booleanFlags.has(key) && argv[i + 1] && !argv[i + 1].startsWith("--")) {
      value = argv[i + 1];
      i += 1;
    }

    args[key] = value;
  }

  return args;
}

function loadDotEnv(filePath = path.resolve(process.cwd(), ".env")) {
  if (!fs.existsSync(filePath)) {
    return;
  }

  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) continue;

    const key = trimmed.slice(0, separatorIndex).trim();
    let value = trimmed.slice(separatorIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!Object.prototype.hasOwnProperty.call(process.env, key)) {
      process.env[key] = value;
    }
  }
}

function toBoolean(value, defaultValue = false) {
  if (value === undefined || value === null || value === "") {
    return defaultValue;
  }

  if (typeof value === "boolean") {
    return value;
  }

  const normalized = String(value).trim().toLowerCase();
  return ["1", "true", "yes", "on"].includes(normalized);
}

function toNumber(value, defaultValue) {
  if (value === undefined || value === null || value === "") {
    return defaultValue;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : defaultValue;
}

function toList(value) {
  if (!value) return [];
  return String(value)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function resolvePathMaybe(inputPath, fallback) {
  const candidate = inputPath || fallback;
  return path.isAbsolute(candidate) ? candidate : path.resolve(process.cwd(), candidate);
}

function getConfig(argv = process.argv.slice(2)) {
  loadDotEnv();
  const args = parseArgs(argv);

  const mode = args.once ? "once" : args.schedule ? "schedule" : process.env.SCHEDULE_MODE || "once";
  const datasetPath = resolvePathMaybe(args.dataset || process.env.DATASET_PATH, "data/huge-dataset.json");
  const outputDir = resolvePathMaybe(args["output-dir"] || process.env.OUTPUT_DIR, "output");

  const scheduleMode = String(process.env.SCHEDULE_MODE || args["schedule-mode"] || mode || "interval").toLowerCase();
  const schedule = {
    mode: scheduleMode === "daily" ? "daily" : "interval",
    everyMinutes: toNumber(args["interval-minutes"] || process.env.SCHEDULE_EVERY_MINUTES, 60),
    dailyTime: String(args["daily-time"] || process.env.SCHEDULE_TIME || "08:00"),
    runImmediately: mode !== "schedule" ? true : toBoolean(args["run-immediately"], true)
  };

  const smtpSecureRaw = args["smtp-secure"] ?? process.env.SMTP_SECURE;
  const smtpPort = toNumber(args["smtp-port"] || process.env.SMTP_PORT, 465);

  return {
    mode,
    datasetPath,
    outputDir,
    reportTitle: String(args["report-title"] || process.env.REPORT_TITLE || "Automated Sales Report"),
    sampleRows: toNumber(args["sample-rows"] || process.env.SAMPLE_ROWS, 10),
    noEmail: toBoolean(args["no-email"] ?? process.env.NO_EMAIL, false),
    mail: {
      from: String(args["mail-from"] || process.env.MAIL_FROM || "reports@example.com"),
      to: toList(args["mail-to"] || process.env.MAIL_TO),
      cc: toList(args["mail-cc"] || process.env.MAIL_CC),
      subject: String(args["mail-subject"] || process.env.MAIL_SUBJECT || "Automated report"),
      host: String(args["smtp-host"] || process.env.SMTP_HOST || ""),
      port: smtpPort,
      secure: toBoolean(smtpSecureRaw, smtpPort === 465),
      user: String(args["smtp-user"] || process.env.SMTP_USER || ""),
      pass: String(args["smtp-pass"] || process.env.SMTP_PASS || "")
    },
    schedule
  };
}

module.exports = {
  getConfig,
  parseArgs,
  loadDotEnv,
  toBoolean,
  toNumber,
  toList,
  resolvePathMaybe
};
