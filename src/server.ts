import express, { Request, Response } from "express";
import path from "node:path";
import fs from "node:fs";
import { db, getReportData } from "./db";
import { generatePDF } from "./generator";

const app = express();
app.use(express.json());

// Stage 0: Health Check
app.get("/health", (req: Request, res: Response) => {
  res.json({ status: "ok" });
});

// Stage 4 & 5: Generate Report (Idempotent by Day)
app.post("/reports", async (req: Request, res: Response) => {
  const force = req.body?.force === true;
  const todayStr = new Date().toISOString().split("T")[0];

  // Return cached report if already generated today (unless forced)
  if (!force) {
    const existing = db
      .prepare("SELECT * FROM reports WHERE date_key = ? ORDER BY id DESC LIMIT 1")
      .get(todayStr) as any;

    if (existing && fs.existsSync(existing.path)) {
      return res.status(200).json({
        id: existing.id,
        file: `/reports/${existing.id}/file`,
        cached: true,
      });
    }
  }

  // Generate new PDF artifact
  const timestamp = Date.now();
  const filename = `report-${todayStr}-${timestamp}.pdf`;
  const relativePath = path.join("reports", filename);
  const absolutePath = path.join(__dirname, "..", relativePath);

  const reportData = getReportData();
  await generatePDF(reportData, absolutePath);

  const stmt = db.prepare("INSERT INTO reports (path, date_key, created_at) VALUES (?, ?, ?)");
  const result = stmt.run(relativePath, todayStr, new Date().toISOString());
  const reportId = result.lastInsertRowid;

  return res.status(201).json({
    id: reportId,
    file: `/reports/${reportId}/file`,
    cached: false,
  });
});

// Stage 4: Fetch Metadata
app.get("/reports/:id", (req: Request, res: Response) => {
  const report = db.prepare("SELECT * FROM reports WHERE id = ?").get(req.params.id) as any;
  if (!report) {
    return res.status(404).json({ error: "Report not found" });
  }
  return res.json({
    id: report.id,
    file: `/reports/${report.id}/file`,
    created_at: report.created_at,
  });
});

// Stage 4: Download PDF File
app.get("/reports/:id/file", (req: Request, res: Response) => {
  const report = db.prepare("SELECT * FROM reports WHERE id = ?").get(req.params.id) as any;
  if (!report) {
    return res.status(404).json({ error: "Report not found" });
  }

  const absolutePath = path.join(__dirname, "..", report.path);
  if (!fs.existsSync(absolutePath)) {
    return res.status(404).json({ error: "File missing on disk" });
  }

  return res.sendFile(absolutePath);
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});