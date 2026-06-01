const fs = require("fs");
const path = require("path");
const { getConfig } = require("./config");
const { loadDataset } = require("./dataset-loader");
const { buildReport } = require("./report-engine");
const { buildPlainTextReport } = require("./report-format");
const { writeReportPdf } = require("./pdf-writer");
const { sendReportEmail } = require("./emailer");
const { createScheduler } = require("./scheduler");

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function timestampForFile(date = new Date()) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mi = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${yyyy}${mm}${dd}-${hh}${mi}${ss}`;
}

async function runOnce(config) {
  ensureDir(config.outputDir);
  const dataset = loadDataset(config.datasetPath);
  const report = buildReport(dataset, {
    reportTitle: config.reportTitle,
    sampleRows: config.sampleRows
  });

  const stamp = timestampForFile();
  const baseName = `${config.reportTitle.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-+|-+$/g, "") || "report"}-${stamp}`;
  const pdfPath = path.join(config.outputDir, `${baseName}.pdf`);
  const jsonPath = path.join(config.outputDir, `${baseName}.json`);

  const writtenPdfPath = writeReportPdf(report, pdfPath);
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2), "utf8");
  fs.writeFileSync(path.join(config.outputDir, `${baseName}.txt`), buildPlainTextReport(report), "utf8");

  console.log(`[report] PDF written: ${writtenPdfPath}`);
  console.log(`[report] JSON written: ${jsonPath}`);

  if (!config.noEmail && (config.mail.to.length || config.mail.cc.length)) {
    const emailResult = await sendReportEmail({
      report,
      attachmentPath: writtenPdfPath,
      config
    });
    console.log(`[report] Email transport: ${emailResult.transport}`);
    if (emailResult.path) {
      console.log(`[report] Email saved to: ${emailResult.path}`);
    }
  } else {
    console.log("[report] Email skipped.");
  }

  console.log(
    `[report] Summary: ${report.summary.totalRecords} records, ${report.summary.totalRevenue.toFixed(2)} revenue, ${report.summary.totalProfit.toFixed(2)} profit`
  );

  return {
    pdfPath: writtenPdfPath,
    jsonPath,
    report
  };
}

async function main() {
  const config = getConfig();

  if (config.mode === "schedule") {
    console.log(`[scheduler] Dataset: ${config.datasetPath}`);
    console.log(`[scheduler] Output: ${config.outputDir}`);
    console.log(`[scheduler] Mode: ${config.schedule.mode}`);

    const scheduler = createScheduler({
      schedule: config.schedule,
      task: () => runOnce(config)
    });

    scheduler.start();
    return;
  }

  await runOnce(config);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = {
  main,
  runOnce,
  timestampForFile,
  ensureDir
};
