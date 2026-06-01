const fs = require("fs");
const path = require("path");
const { buildReportLines } = require("./report-format");

function escapePdfText(text) {
  return String(text)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/\r/g, "")
    .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, "?");
}

function chunkLines(lines, maxLinesPerPage) {
  const chunks = [];
  for (let i = 0; i < lines.length; i += maxLinesPerPage) {
    chunks.push(lines.slice(i, i + maxLinesPerPage));
  }
  return chunks;
}

function buildPageContent(lines, pageNumber, totalPages, title) {
  const segments = [];
  const pushLine = (text, fontSize = 10, lineHeight = 14) => {
    segments.push({ text, fontSize, lineHeight });
  };

  pushLine(title, 16, 22);
  pushLine(`Generated page ${pageNumber} of ${totalPages}`, 9, 16);
  pushLine("");
  for (const line of lines) {
    pushLine(line, 9, 13);
  }

  const startY = 760;
  let y = startY;
  const content = ["BT"];
  let currentFontSize = null;

  for (const segment of segments) {
    if (currentFontSize !== segment.fontSize) {
      content.push(`/F1 ${segment.fontSize} Tf`);
      currentFontSize = segment.fontSize;
    }
    if (segment.text === "") {
      y -= segment.lineHeight;
      content.push(`0 -${segment.lineHeight} Td`);
      continue;
    }

    if (content.length === 1) {
      content.push(`50 ${y} Td`);
    } else if (y === startY) {
      content.push(`50 ${y} Td`);
    } else {
      content.push(`0 -${segment.lineHeight} Td`);
    }

    content.push(`(${escapePdfText(segment.text)}) Tj`);
    y -= segment.lineHeight;
  }

  content.push("ET");
  return content.join("\n");
}

function buildPdfBuffer(lines, options = {}) {
  const pageWidth = 612;
  const pageHeight = 792;
  const margins = { top: 40, bottom: 40, left: 50, right: 50 };
  const bodyLines = lines.slice();
  const maxLinesPerPage = Math.max(25, Math.floor((pageHeight - margins.top - margins.bottom) / 13) - 4);
  const pages = chunkLines(bodyLines, maxLinesPerPage);
  const title = options.title || "Automated Report";

  const objectStrings = [];
  const catalogId = 1;
  const pagesId = 2;
  const fontId = 3;
  const pageObjectIds = [];
  const contentObjectIds = [];

  let nextObjectId = 4;
  for (let i = 0; i < pages.length; i += 1) {
    pageObjectIds.push(nextObjectId++);
    contentObjectIds.push(nextObjectId++);
  }

  objectStrings[catalogId] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objectStrings[pagesId] = `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageObjectIds.length} >>`;
  objectStrings[fontId] = `<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>`;

  pages.forEach((pageLines, index) => {
    const pageObjectId = pageObjectIds[index];
    const contentObjectId = contentObjectIds[index];
    const content = buildPageContent(pageLines, index + 1, pages.length, title);
    const streamLength = Buffer.byteLength(content, "utf8");

    objectStrings[contentObjectId] = `<< /Length ${streamLength} >>\nstream\n${content}\nendstream`;
    objectStrings[pageObjectId] = `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentObjectId} 0 R >>`;
  });

  const header = "%PDF-1.4\n";
  const parts = [header];
  const offsets = [0];
  let currentOffset = Buffer.byteLength(header, "utf8");

  for (let objectId = 1; objectId < objectStrings.length; objectId += 1) {
    const objectString = `${objectId} 0 obj\n${objectStrings[objectId]}\nendobj\n`;
    offsets[objectId] = currentOffset;
    parts.push(objectString);
    currentOffset += Buffer.byteLength(objectString, "utf8");
  }

  const xrefOffset = currentOffset;
  const xrefLines = ["xref", `0 ${objectStrings.length}`];
  xrefLines.push("0000000000 65535 f ");
  for (let objectId = 1; objectId < objectStrings.length; objectId += 1) {
    const offset = String(offsets[objectId]).padStart(10, "0");
    xrefLines.push(`${offset} 00000 n `);
  }

  const trailer = [
    "trailer",
    `<< /Size ${objectStrings.length} /Root ${catalogId} 0 R >>`,
    "startxref",
    String(xrefOffset),
    "%%EOF"
  ].join("\n");

  parts.push(`${xrefLines.join("\n")}\n${trailer}`);

  return Buffer.from(parts.join(""), "utf8");
}

function writeReportPdf(report, filePath) {
  const absolutePath = path.isAbsolute(filePath) ? filePath : path.resolve(process.cwd(), filePath);
  const lines = buildReportLines(report);
  const buffer = buildPdfBuffer(lines, { title: report.title });

  fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
  fs.writeFileSync(absolutePath, buffer);
  return absolutePath;
}

module.exports = {
  buildPdfBuffer,
  writeReportPdf,
  escapePdfText
};
