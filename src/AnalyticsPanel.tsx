import { useMemo } from "react";
import type { Order } from "./types";

const peso = (n: number) => `\u20B1${Math.round(n).toLocaleString("en-PH")}`;

interface AnalyticsPanelProps {
  orders: Order[];
}

interface DayBucket {
  key: string;
  label: string;
  isToday: boolean;
}

function last7Days(): DayBucket[] {
  const now = new Date();
  const days: DayBucket[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
    days.push({
      key,
      label: d.toLocaleDateString("en-PH", { weekday: "short" }),
      isToday: i === 0,
    });
  }
  return days;
}

function dayKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function AnalyticsPanel({ orders }: AnalyticsPanelProps) {
  const {
    days,
    todayRevenue,
    todayOrderCount,
    weekRevenue,
    weekOrderCount,
    avgOrderValue,
    ordersPerDay,
    revenuePerDay,
    bestSellers,
    maxOrdersInDay,
    maxItemQty,
  } = useMemo(() => {
    const buckets = last7Days();
    const todayKey = buckets[buckets.length - 1].key;
    const weekKeys = new Set(buckets.map((b) => b.key));

    const countedOrders = orders.filter((o) => o.status !== "Cancelled");

    const ordersPerDayMap = new Map<string, number>();
    const revenuePerDayMap = new Map<string, number>();
    for (const b of buckets) {
      ordersPerDayMap.set(b.key, 0);
      revenuePerDayMap.set(b.key, 0);
    }

    // Orders-per-day reflects raw order volume for the day (incl. cancelled).
    for (const o of orders) {
      const k = dayKey(o.createdAt);
      if (ordersPerDayMap.has(k)) {
        ordersPerDayMap.set(k, (ordersPerDayMap.get(k) ?? 0) + 1);
      }
    }

    // Revenue only counts non-cancelled orders.
    const itemQtyMap = new Map<string, number>();
    let weekRevenueSum = 0;
    let weekOrderCountSum = 0;
    let todayRevenueSum = 0;
    let todayOrderCountSum = 0;

    for (const o of countedOrders) {
      const k = dayKey(o.createdAt);
      if (revenuePerDayMap.has(k)) {
        revenuePerDayMap.set(k, (revenuePerDayMap.get(k) ?? 0) + o.total);
      }
      if (weekKeys.has(k)) {
        weekRevenueSum += o.total;
        weekOrderCountSum += 1;
      }
      if (k === todayKey) {
        todayRevenueSum += o.total;
        todayOrderCountSum += 1;
      }
      for (const line of o.items) {
        itemQtyMap.set(line.name, (itemQtyMap.get(line.name) ?? 0) + line.qty);
      }
    }

    const bestSellersArr = Array.from(itemQtyMap.entries())
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6);

    const ordersPerDayArr = buckets.map((b) => ({
      ...b,
      value: ordersPerDayMap.get(b.key) ?? 0,
    }));
    const revenuePerDayArr = buckets.map((b) => ({
      ...b,
      value: revenuePerDayMap.get(b.key) ?? 0,
    }));

    return {
      days: buckets,
      todayRevenue: todayRevenueSum,
      todayOrderCount: todayOrderCountSum,
      weekRevenue: weekRevenueSum,
      weekOrderCount: weekOrderCountSum,
      avgOrderValue: weekOrderCountSum ? weekRevenueSum / weekOrderCountSum : 0,
      ordersPerDay: ordersPerDayArr,
      revenuePerDay: revenuePerDayArr,
      bestSellers: bestSellersArr,
      maxOrdersInDay: Math.max(1, ...ordersPerDayArr.map((d) => d.value)),
      maxItemQty: Math.max(1, ...bestSellersArr.map((d) => d.qty)),
    };
  }, [orders]);

  if (orders.length === 0) {
    return (
      <div className="fw-dash-empty">
        <p>No orders yet. Sales analytics will show up here once may orders na.</p>
      </div>
    );
  }

  return (
    <div className="fw-analytics">
      <div className="fw-stat-grid">
        <div className="fw-stat-card">
          <span className="fw-stat-label">Today&apos;s revenue</span>
          <span className="fw-stat-value">{peso(todayRevenue)}</span>
          <span className="fw-stat-sub">
            {todayOrderCount} order{todayOrderCount === 1 ? "" : "s"} today
          </span>
        </div>
        <div className="fw-stat-card">
          <span className="fw-stat-label">This week&apos;s revenue</span>
          <span className="fw-stat-value">{peso(weekRevenue)}</span>
          <span className="fw-stat-sub">
            {weekOrderCount} order{weekOrderCount === 1 ? "" : "s"} &middot; last 7 days
          </span>
        </div>
        <div className="fw-stat-card">
          <span className="fw-stat-label">Avg. order value</span>
          <span className="fw-stat-value">{peso(avgOrderValue)}</span>
          <span className="fw-stat-sub">last 7 days</span>
        </div>
        <div className="fw-stat-card">
          <span className="fw-stat-label">Top seller</span>
          <span className="fw-stat-value fw-stat-value-sm">
            {bestSellers[0]?.name ?? "\u2014"}
          </span>
          <span className="fw-stat-sub">
            {bestSellers[0] ? `${bestSellers[0].qty} sold` : "no sales yet"}
          </span>
        </div>
      </div>

      <div className="fw-chart-card">
        <h3 className="fw-h3">Orders per day</h3>
        <p className="fw-chart-caption">Last 7 days, including cancelled orders.</p>
        <div className="fw-chart-bars">
          {ordersPerDay.map((d) => (
            <div className="fw-chart-bar-col" key={d.key}>
              <span className="fw-chart-bar-value">{d.value}</span>
              <div
                className={`fw-chart-bar${d.isToday ? " fw-chart-bar-today" : ""}`}
                style={{ height: `${(d.value / maxOrdersInDay) * 100}%` }}
              />
              <span className="fw-chart-bar-label">{d.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="fw-chart-card">
        <h3 className="fw-h3">Revenue per day</h3>
        <p className="fw-chart-caption">Last 7 days &middot; excludes cancelled orders.</p>
        <div className="fw-chart-bars">
          {revenuePerDay.map((d) => (
            <div className="fw-chart-bar-col" key={d.key}>
              <span className="fw-chart-bar-value">{peso(d.value)}</span>
              <div
                className={`fw-chart-bar fw-chart-bar-alt${
                  d.isToday ? " fw-chart-bar-today" : ""
                }`}
                style={{
                  height: `${
                    (d.value / Math.max(1, ...revenuePerDay.map((r) => r.value))) * 100
                  }%`,
                }}
              />
              <span className="fw-chart-bar-label">{d.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="fw-chart-card">
        <h3 className="fw-h3">Best-selling items</h3>
        <p className="fw-chart-caption">By quantity sold &middot; excludes cancelled orders.</p>
        {bestSellers.length === 0 ? (
          <p className="fw-chart-caption">No items sold yet.</p>
        ) : (
          <div className="fw-hbar-list">
            {bestSellers.map((it) => (
              <div className="fw-hbar-row" key={it.name}>
                <span className="fw-hbar-label">{it.name}</span>
                <div className="fw-hbar-track">
                  <div
                    className="fw-hbar-fill"
                    style={{ width: `${(it.qty / maxItemQty) * 100}%` }}
                  />
                </div>
                <span className="fw-hbar-value">{it.qty}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default AnalyticsPanel;
