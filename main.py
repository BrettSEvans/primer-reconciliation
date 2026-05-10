import os
import logging
import json
from dotenv import load_dotenv
from config.logging_config import setup_logging
from agents.document_agent import DocumentAgent
from agents.odoo_agent import OdooAgent
from agents.reconciliation_agent import ReconciliationAgent

def main():
    load_dotenv()
    
    # 0. Setup Logging
    logger = setup_logging()
    
    # 1. Initialize Agents
    gemini_key = os.getenv("GEMINI_API_KEY")
    doc_agent = DocumentAgent(api_key=gemini_key)
    recon_agent = ReconciliationAgent(api_key=gemini_key)
    
    # Initialize Odoo Agent
    odoo_agent = OdooAgent(
        host=os.getenv("ODOO_URL", "localhost").replace("http://", "").split(":")[0],
        port=int(os.getenv("ODOO_URL", "8069").split(":")[-1]),
        db=os.getenv("ODOO_DB", "odoo"),
        user=os.getenv("ODOO_USERNAME", "admin"),
        password=os.getenv("ODOO_PASSWORD", "admin")
    )

    logger.info("Agents initialized.")
    logger.info("Starting reconciliation workflow.")
    
    # 1. Scan data/invoices folder
    logger.info("Extraction started: scanning invoices.")
    invoices = []
    for file in os.listdir('data/invoices'):
        if file.endswith(('.pdf', '.png', '.jpg')):
            logger.info(f"Extracting invoice data from {file}.")
            invoice_data = doc_agent.extract_invoice_data(f"data/invoices/{file}")
            invoices.append(invoice_data)
            logger.info(f"Odoo sync started: creating vendor bill for {file}.")
            odoo_agent.create_vendor_bill(invoice_data)
            
    # 2. Scan data/bank_statements folder
    logger.info("Extraction started: scanning bank statements.")
    statement_lines = []
    for file in os.listdir('data/bank_statements'):
        if file.endswith(('.csv', '.xlsx')):
            logger.info(f"Extracting bank statement lines from {file}.")
            lines = doc_agent.process_csv_bank_statement(f"data/bank_statements/{file}")
            statement_lines.extend(lines)
            
            # Fetch the Bank journal dynamically to avoid hardcoded IDs
            bank_journal = odoo_agent.odoo.env['account.journal'].search([('type', '=', 'bank')], limit=1)
            journal_id = bank_journal[0] if bank_journal else 7
            
            logger.info(f"Odoo sync started: creating bank statement for {file}.")
            odoo_agent.create_bank_statement(lines, journal_id=journal_id)
            
    # 3. Fetch open bills from Odoo
    logger.info("Odoo sync started: fetching open bills.")
    open_bills = odoo_agent.get_open_bills()
    
    # 4. Reconcile
    logger.info("AI matching started: comparing open bills to statement lines.")
    matches = recon_agent.find_matches(open_bills, statement_lines)
    for match in matches:
        logger.info(f"Match found: {match}")
        if match.get('confidence', 0) > 0.8:
            odoo_agent.reconcile_statement_line_with_invoice(match.get('statement_line_id', ''), match.get('bill_id', ''))
            pass
    # Write reconciliation matches to a JSON report
    import json
    report_path = os.path.join("data", "report.json")
    try:
        with open(report_path, "w") as f:
            json.dump(matches, f, indent=2)
        logger.info(f"Reconciliation report written to {report_path}")
    except Exception as e:
        logger.error(f"Failed to write report: {e}")

if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        logging.error(f"Application crashed: {e}", exc_info=True)
