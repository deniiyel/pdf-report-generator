import { DatabaseSync } from "node:sqlite";
import path from "node:path";

const dbPath = path.join(__dirname, "../report.db");
const db = new DatabaseSync(dbPath);

db.exec(`
  DROP TABLE IF EXISTS orders;
  CREATE TABLE orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer TEXT NOT NULL,
    product TEXT NOT NULL,
    amount REAL NOT NULL,
    created_at TEXT NOT NULL
  );
`);

const products = ["Keyboard", "Mouse", "Monitor", "Headphones", "Desk Mat", "USB-C Hub"];
const customers = ["Alice", "Bob", "Charlie", "David", "Emma", "Fiona", "George"];

const insertStmt = db.prepare(`
  INSERT INTO orders (customer, product, amount, created_at)
  VALUES (?, ?, ?, ?)
`);

db.exec("BEGIN TRANSACTION;");
for (let i = 0; i < 200; i++) {
  const customer = customers[Math.floor(Math.random() * customers.length)];
  const product = products[Math.floor(Math.random() * products.length)];
  const amount = parseFloat((Math.random() * 195 + 5).toFixed(2));

  const daysAgo = Math.floor(Math.random() * 30);
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  const dateStr = date.toISOString().split("T")[0];

  insertStmt.run(customer, product, amount, dateStr);
}
db.exec("COMMIT;");

const countResult = db.prepare("SELECT COUNT(*) as count FROM orders;").get() as { count: number };
console.log(`Database seeded successfully! Total orders: ${countResult.count}`);