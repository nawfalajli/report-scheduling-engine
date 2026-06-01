const { currency, percent } = require("./report-engine");

function pad(value, width) {
  const text = String(value);
  if (text.length >= width) return text.slice(0, width);
  return text + " ".repeat(width - text.length);
}

function row(columns, widths) {
  return columns
    .map((column, index) => pad(column, widths[index] || String(column).length))
    .join(" | ");
}

function separator(widths) {
  return widths.map((width) => "-".repeat(width)).join("-+-");
}

function buildReportLines(report) {
  const lines = [];
  lines.push(report.title);
  lines.push(`Generated: ${report.generatedAt}`);
  if (report.source && report.source.name) lines.push(`Source: ${report.source.name}`);
  if (report.period.start || report.period.end) {
    lines.push(`Period: ${report.period.start || "n/a"} to ${report.period.end || "n/a"}`);
  }
  lines.push("");
  lines.push("Summary");
  lines.push(row(["Metric", "Value"], [32, 24]));
  lines.push(separator([32, 24]));
  lines.push(row(["Total records", report.summary.totalRecords], [32, 24]));
  lines.push(row(["Total units", report.summary.totalUnits], [32, 24]));
  lines.push(row(["Total revenue", currency(report.summary.totalRevenue)], [32, 24]));
  lines.push(row(["Total cost", currency(report.summary.totalCost)], [32, 24]));
  lines.push(row(["Total profit", currency(report.summary.totalProfit)], [32, 24]));
  lines.push(row(["Gross margin", percent(report.summary.grossMargin)], [32, 24]));
  lines.push(row(["Avg revenue/record", currency(report.summary.averageRevenuePerRecord)], [32, 24]));
  lines.push(row(["Avg units/record", report.summary.averageUnitsPerRecord.toFixed(2)], [32, 24]));

  const sections = [
    ["Top Regions", "Name", report.breakdowns.regions],
    ["Top Products", "Name", report.breakdowns.products],
    ["Top Channels", "Name", report.breakdowns.channels],
    ["Monthly Trend", "Month", report.breakdowns.monthlyTrend]
  ];

  for (const [title, firstColumnLabel, items] of sections) {
    lines.push("");
    lines.push(title);
    lines.push(row([firstColumnLabel, "Records", "Units", "Revenue", "Profit", "Margin"], [18, 9, 9, 14, 14, 10]));
    lines.push(separator([18, 9, 9, 14, 14, 10]));
    for (const item of items) {
      lines.push(
        row(
          [
            item.key,
            item.count,
            item.units,
            currency(item.revenue),
            currency(item.profit),
            percent(item.margin)
          ],
          [18, 9, 9, 14, 14, 10]
        )
      );
    }
  }

  lines.push("");
  lines.push("Sample Records");
  lines.push(row(["ID", "Date", "Region", "Product", "Channel", "Units", "Revenue"], [12, 12, 12, 16, 12, 8, 14]));
  lines.push(separator([12, 12, 12, 16, 12, 8, 14]));
  for (const record of report.sampleRecords) {
    lines.push(
      row(
        [
          record.id,
          record.date,
          record.region,
          record.product,
          record.channel,
          record.units,
          currency(record.revenue)
        ],
        [12, 12, 12, 16, 12, 8, 14]
      )
    );
  }

  return lines;
}

function buildPlainTextReport(report) {
  return buildReportLines(report).join("\n");
}

module.exports = {
  buildReportLines,
  buildPlainTextReport,
  pad,
  row,
  separator
};
