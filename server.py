from fastapi import FastAPI, UploadFile, File, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
import uvicorn
import asyncio
import os
import logging
import json

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

logger = logging.getLogger("PrimerReconciliation")

@app.get("/")
def read_root():
    return {"status": "ok"}

@app.post("/api/run")
async def run_pipeline(background_tasks: BackgroundTasks):
    from main import main as run_main
    background_tasks.add_task(run_main)
    return {"message": "Pipeline started"}

@app.post("/api/upload/invoice")
async def upload_invoice(file: UploadFile = File(...)):
    os.makedirs("data/invoices", exist_ok=True)
    path = f"data/invoices/{file.filename}"
    with open(path, "wb") as f:
        f.write(await file.read())
    return {"filename": file.filename}

@app.post("/api/upload/statement")
async def upload_statement(file: UploadFile = File(...)):
    os.makedirs("data/bank_statements", exist_ok=True)
    path = f"data/bank_statements/{file.filename}"
    with open(path, "wb") as f:
        f.write(await file.read())
    return {"filename": file.filename}

async def log_generator():
    log_file = "logs/app.log"
    if not os.path.exists(log_file):
        yield "data: Waiting for logs...\n\n"
        while not os.path.exists(log_file):
            await asyncio.sleep(1)
            
    with open(log_file, "r") as f:
        f.seek(0, 2) # go to end
        while True:
            line = f.readline()
            if not line:
                await asyncio.sleep(0.5)
                continue
            yield f"data: {line}\n\n"

@app.get("/api/logs")
async def stream_logs():
    return StreamingResponse(log_generator(), media_type="text/event-stream")

@app.get("/api/report")
async def get_report():
    report_path = os.path.join("data", "report.json")
    if not os.path.exists(report_path):
        return JSONResponse({"error": "Report not found"}, status_code=404)
    with open(report_path) as f:
        data = json.load(f)
    return data

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
