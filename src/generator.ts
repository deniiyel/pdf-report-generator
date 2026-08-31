import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { ReportData } from "./db";

export async function generatePDF(data: ReportData, outputPath: string): Promise<string> {
  const reportsDir = path.dirname(outputPath);
  if (!fs.existsSync(reportsDir)) {
    fs.mkdirSync(reportsDir, { recursive: true });
  }

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>Sales Summary Report</title>
      <style>
        body { font-family: Arial, sans-serif; margin: 40px; color: #333; }
        h1 { color: #1e293b; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; }
        .summary-grid { display: flex; gap: 20px; margin-bottom: 30px; }
        .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; flex: 1; }
        .card-title { font-size: 12px; color: #64748b; text-transform: uppercase; font-weight: bold; }
        .card-value { font-size: 24px; font-weight: bold; color: #0f172a; margin-top: 4px; }
        table { width: 100%; border-collapse: collapse; margin-top: 15px; }
        th, td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-size: 12px; }
        th { background-color: #f1f5f9; font-weight: bold; }
        /* Prevent awkward PDF page splits */
        tr { break-inside: avoid; }
        thead { display: table-header-group; }
      </style>
    </head>
    <body>
      <h1>Sales Summary Report</h1>
      <p>Generated on: ${new Date().toLocaleDateString()}</p>

      <div class="summary-grid">
        <div class="card">
          <div class="card-title">Total Orders</div>
          <div class="card-value">${data.totalOrders}</div>
        </div>
        <div class="card">
          <div class="card-title">Total Revenue</div>
          <div class="card-value">$${data.totalRevenue.toLocaleString()}</div>
        </div>
      </div>

      <h2>Top 5 Products by Revenue</h2>
      <table>
        <thead>
          <tr>
            <th>Product</th>
            <th>Revenue</th>
          </tr>
        </thead>
        <tbody>
          ${data.topProducts
            .map(
              (p) => `
            <tr>
              <td>${p.product}</td>
              <td>$${Number(p.revenue).toFixed(2)}</td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>

      <h2>Complete Orders Breakdown</h2>
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Customer</th>
            <th>Product</th>
            <th>Amount</th>
            <th>Date</th>
          </tr>
        </thead>
        <tbody>
          ${data.allOrders
            .map(
              (o) => `
            <tr>
              <td>#${o.id}</td>
              <td>${o.customer}</td>
              <td>${o.product}</td>
              <td>$${o.amount.toFixed(2)}</td>
              <td>${o.created_at}</td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </body>
    </html>
  `;

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.setContent(htmlContent, { waitUntil: "networkidle" });
  await page.pdf({
    path: outputPath,
    format: "A4",
    printBackground: true,
    margin: { top: "20mm", bottom: "20mm", left: "15mm", right: "15mm" },
  });

  await browser.close();
  return outputPath;
}