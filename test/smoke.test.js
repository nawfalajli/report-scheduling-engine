const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { loadDataset } = require("../src/dataset-loader");
const { buildReport } = require("../src/report-engine");
const { writeReportPdf } = require("../src/pdf-writer");

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function ensureDataset() {
  const datasetPath = path.resolve(process.cwd(), "data/huge-dataset.json");
  if (!fs.existsSync(datasetPath)) {
    execFileSync(process.execPath, ["scripts/generate-huge-dataset.js"], {
      stdio: "inherit"
    });
  }
  return datasetPath;
}

function main() {
  const datasetPath = ensureDataset();
  const dataset = loadDataset(datasetPath);
  const report = buildReport(dataset, {
    reportTitle: "Smoke Test Report",
    sampleRows: 5
  });

  const tempDir = path.resolve(process.cwd(), "output", "smoke-test");
  fs.mkdirSync(tempDir, { recursive: true });
  const pdfPath = path.join(tempDir, "smoke-test-report.pdf");
  const writtenPdf = writeReportPdf(report, pdfPath);

  assert(fs.existsSync(writtenPdf), "PDF file was not created.");
  assert(fs.statSync(writtenPdf).size > 1000, "PDF file is unexpectedly small.");
  assert(report.summary.totalRecords > 0, "Report summary is empty.");

  console.log(`Smoke test passed: ${writtenPdf}`);
}

if (require.main === module) {
  main();
}

