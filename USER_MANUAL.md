# Primer Reconciliation – End‑User Manual

## 1. Overview
This web app lets you upload invoices and bank statements, run an automated reconciliation process, and view the results directly in the browser.

## 2. Starting the Application
1. **Activate the virtual environment** (if not already active)
   ```bash
   source venv/bin/activate
   ```
2. **Run the backend**
   ```bash
   uvicorn server:app --host 0.0.0.0 --port 8000
   ```
3. **Run the frontend** (in a separate terminal)
   ```bash
   cd frontend
   npm install   # only first time
   npm run dev   # usually http://localhost:5173
   ```
4. Open the frontend URL in any modern browser.

## 3. Using the UI
### Upload Documents
- Click the **Drop Invoices & Statements** box.
- Select files:
  - **PDF / PNG / JPG** → treated as invoices.
  - **CSV** → treated as bank statements.
- A log entry appears for each successful upload.

Run the Reconciliation
- Press **Run Reconciliation**.
- The pipeline runs in the background; progress is shown in the **Log Streamer** panel.

View the Report
- After the pipeline finishes, click **Load Report**.
- The JSON reconciliation report (`data/report.json`) is fetched and displayed in a formatted block.

## 4. UI Elements
- **Live Log Streamer** – real‑time logs from the backend.
- **Matches Pending Approval** – AI‑matched invoice/statement pairs (future functionality).
- **Pipeline Status** – visual stepper indicating extraction, Odoo sync, and AI matching stages.

## 5. Troubleshooting
- Ensure the backend is reachable on port `8000` (CORS is pre‑configured).
- Check the log panel for error messages if uploads or the pipeline fail.
- Verify the `data` folder exists and is writable; the report is saved as `data/report.json`.

---
*This manual provides the essential steps for end users to operate the Primer Reconciliation site.*