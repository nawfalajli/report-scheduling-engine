function currency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2
  }).format(value || 0);
}

function percent(value) {
  return `${((value || 0) * 100).toFixed(1)}%`;
}

function monthKey(dateValue) {
  return String(dateValue).slice(0, 7);
}

function ensureBucket(map, key) {
  if (!map.has(key)) {
    map.set(key, {
      key,
      count: 0,
      units: 0,
      revenue: 0,
      cost: 0,
      profit: 0
    });
  }
  return map.get(key);
}

function aggregateRecords(records, keySelector) {
  const buckets = new Map();
  for (const record of records) {
    const key = keySelector(record);
    const bucket = ensureBucket(buckets, key);
    bucket.count += 1;
    bucket.units += record.units;
    bucket.revenue += record.revenue;
    bucket.cost += record.cost;
    bucket.profit += record.profit;
  }

  return Array.from(buckets.values())
    .map((bucket) => ({
      ...bucket,
      revenue: Number(bucket.revenue.toFixed(2)),
      cost: Number(bucket.cost.toFixed(2)),
      profit: Number(bucket.profit.toFixed(2)),
      margin: bucket.revenue > 0 ? Number((bucket.profit / bucket.revenue).toFixed(4)) : 0
    }))
    .sort((a, b) => b.revenue - a.revenue || b.count - a.count)
    .slice(0, 10);
}

function buildReport(dataset, options = {}) {
  const records = dataset.records || [];
  const summary = {
    totalRecords: records.length,
    totalUnits: 0,
    totalRevenue: 0,
    totalCost: 0,
    totalProfit: 0,
    averageRevenuePerRecord: 0,
    averageUnitsPerRecord: 0,
    grossMargin: 0
  };

  const regionMap = new Map();
  const productMap = new Map();
  const channelMap = new Map();
  const monthMap = new Map();

  let earliestDate = null;
  let latestDate = null;

  for (const record of records) {
    summary.totalUnits += record.units;
    summary.totalRevenue += record.revenue;
    summary.totalCost += record.cost;
    summary.totalProfit += record.profit;

    const date = new Date(record.date);
    if (!Number.isNaN(date.getTime())) {
      if (!earliestDate || date < earliestDate) earliestDate = date;
      if (!latestDate || date > latestDate) latestDate = date;
    }

    ensureBucket(regionMap, record.region);
    ensureBucket(productMap, record.product);
    ensureBucket(channelMap, record.channel);
    ensureBucket(monthMap, monthKey(record.date));

    const region = regionMap.get(record.region);
    const product = productMap.get(record.product);
    const channel = channelMap.get(record.channel);
    const month = monthMap.get(monthKey(record.date));

    for (const bucket of [region, product, channel, month]) {
      bucket.count += 1;
      bucket.units += record.units;
      bucket.revenue += record.revenue;
      bucket.cost += record.cost;
      bucket.profit += record.profit;
    }
  }

  summary.averageRevenuePerRecord = summary.totalRecords > 0 ? summary.totalRevenue / summary.totalRecords : 0;
  summary.averageUnitsPerRecord = summary.totalRecords > 0 ? summary.totalUnits / summary.totalRecords : 0;
  summary.grossMargin = summary.totalRevenue > 0 ? summary.totalProfit / summary.totalRevenue : 0;

  const normalizeBuckets = (map, { limit = 10, sortBy = "revenue" } = {}) =>
    Array.from(map.values())
      .map((bucket) => ({
        ...bucket,
        revenue: Number(bucket.revenue.toFixed(2)),
        cost: Number(bucket.cost.toFixed(2)),
        profit: Number(bucket.profit.toFixed(2)),
        margin: bucket.revenue > 0 ? Number((bucket.profit / bucket.revenue).toFixed(4)) : 0
      }))
      .sort((a, b) => {
        if (sortBy === "key") return String(a.key).localeCompare(String(b.key));
        return b.revenue - a.revenue || b.count - a.count;
      })
      .slice(0, limit);

  return {
    title: options.reportTitle || "Automated Sales Report",
    generatedAt: new Date().toISOString(),
    source: dataset.metadata || {},
    period: {
      start: earliestDate ? earliestDate.toISOString().slice(0, 10) : null,
      end: latestDate ? latestDate.toISOString().slice(0, 10) : null
    },
    summary: {
      ...summary,
      totalRevenue: Number(summary.totalRevenue.toFixed(2)),
      totalCost: Number(summary.totalCost.toFixed(2)),
      totalProfit: Number(summary.totalProfit.toFixed(2)),
      averageRevenuePerRecord: Number(summary.averageRevenuePerRecord.toFixed(2)),
      averageUnitsPerRecord: Number(summary.averageUnitsPerRecord.toFixed(2)),
      grossMargin: Number(summary.grossMargin.toFixed(4))
    },
    breakdowns: {
      regions: normalizeBuckets(regionMap),
      products: normalizeBuckets(productMap),
      channels: normalizeBuckets(channelMap),
      monthlyTrend: normalizeBuckets(monthMap, { limit: 24, sortBy: "key" })
    },
    sampleRecords: records.slice(0, Math.max(1, options.sampleRows || 10))
  };
}

module.exports = {
  buildReport,
  currency,
  percent
};
