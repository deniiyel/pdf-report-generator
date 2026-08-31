# Dynamic PDF Report Generator API

A high-performance backend REST API built with Express.js, Node.js, SQLite, and Playwright to aggregate analytical data and produce dynamic, multi-page PDF reports.

## Features

- **Data Aggregation**: Efficiently queries SQLite database (eport.db) using native 
ode:sqlite.
- **Headless PDF Generation**: Converts dynamic HTML templates into polished multi-page A4 PDFs via Playwright Chromium.
- **Print Optimization**: Enforces standard page margin defaults (20mm top/bottom, 15mm left/right) and uses CSS reak-inside: avoid on table rows to prevent awkward page cuts.
- **Idempotent Caching**: Implements daily report caching to eliminate duplicate PDF rendering runs. Overridable via {"force": true} payload.

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| **GET** | /health | Server health check |
| **POST** | /reports | Generate or retrieve cached report for the current date |
| **GET** | /reports/:id | Fetch report metadata |
| **GET** | /reports/:id/file | Download generated PDF file artifact |

---

## Architectural Reflections (Stage 6)

### 1. Latency & Resource Utilization Under Load
**Question**: *Why is HTML-to-PDF generation resource-intensive, and how would you scale this in production?*

- **Resource Impact**: Spawning a headless browser instance (Chromium) requires significant memory (RAM) and CPU cycles to render HTML, layout CSS elements, and calculate layout page breaks. Under heavy concurrent traffic, launching multiple browser processes can quickly exhaust system resources, leading to high latency or process crashes.
- **Production Scaling Strategy**: 
  1. **Job Queue & Background Workers**: Move PDF generation out of the request/response HTTP loop using a message broker (e.g., BullMQ with Redis). The HTTP API enqueues a generation job and immediately returns an asynchronous status response.
  2. **Browser Context Reuse**: Instead of launching a new browser executable per request (chromium.launch()), maintain a running browser instance pool and create/destroy lightweight browser contexts (rowser.newContext()) or page instances per job.
  3. **Dedicated Microservice Cluster**: Isolate Playwright/Puppeteer rendering instances into dedicated containerized worker instances auto-scaled based on CPU/Memory thresholds.

### 2. Idempotency & Concurrency Guarantees
**Question**: *How does your idempotency design handle concurrent duplicate requests?*

- **Current Implementation**: The API performs a lookup on date_key (YYYY-MM-DD) in the SQLite database before invoking Playwright. If a record exists for today, it returns the cached report path (HTTP 200), skipping browser execution.
- **Race Condition Handling in Concurrent Environments**:
  - In a multi-worker server setup, two identical request payloads arriving simultaneously at millisecond accuracy might both miss the initial cache check and initiate duplicate PDF rendering jobs.
  - **Resolution**: Enforce a UNIQUE(date_key) constraint on the eports database table. Using a transactional database operation (or an advisory lock / Redis mutex on date_key), the first request acquires the lock and creates the record. Subsequent concurrent requests fail to acquire the lock, wait for the first process to finish, and return the newly created artifact ID.
