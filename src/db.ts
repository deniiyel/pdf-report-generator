import { DatabaseSync } from "node:sqlite";
import path from "node:path";

const dbPath = path.join(__dirname, "../report.db");
export const db = new DatabaseSync(dbPath);

// Create reports table for Stage 4/5 tracking
db.exec(`
  CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    path TEXT NOT NULL,
    date_key TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

export interface ReportData {
  totalOrders: number;
  totalRevenue: number;
  topProducts: Array<{ product: string; revenue: number }>;
  dailyOrders: Array<{ date: string; count: number }>;
  allOrders: Array<{ id: number; customer: string; product: string; amount: number; created_at: string }>;
}

export function getReportData(): ReportData {
  const totalOrders = (db.prepare("SELECT COUNT(*) as count FROM orders").get() as any).count;
  const totalRevenue = (db.prepare("SELECT SUM(amount) as total FROM orders").get() as any).total || 0;

  const topProducts = db.prepare(`
    SELECT product, SUM(amount) as revenue
    FROM orders
    GROUP BY product
    ORDER BY revenue DESC
    LIMIT 5
  `).all() as any;

  const dailyOrders = db.prepare(`
    SELECT created_at as date, COUNT(*) as count
    FROM orders
    GROUP BY created_at
    ORDER BY date DESC
    LIMIT 7
  `).all() as any;

  const allOrders = db.prepare(`
    SELECT id, customer, product, amount, created_at
    FROM orders
    ORDER BY id ASC
  `).all() as any;

  return {
    totalOrders,
    totalRevenue: parseFloat(totalRevenue.toFixed(2)),
    topProducts,
    dailyOrders,
    allOrders,
  };
}