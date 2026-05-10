import google.generativeai as genai
import logging

logger = logging.getLogger(__name__)

class ReconciliationAgent:
    def __init__(self, api_key: str):
        genai.configure(api_key=api_key)
        self.model = genai.GenerativeModel('gemini-2.5-pro')

    def find_matches(self, open_bills: list, bank_statement_lines: list):
        """
        Uses Gemini to analyze open vendor bills and bank statement lines to find matches.
        """
        logger.info(f"Finding matches for {len(open_bills)} bills and {len(bank_statement_lines)} statement lines...")
        prompt = f"""
        You are a financial reconciliation expert. I am providing you with a list of open vendor bills and a list of un-reconciled bank statement lines.
        Your task is to match the bank statement payments to the vendor bills based on amounts, dates, and references/names.

        Open Vendor Bills:
        {open_bills}

        Bank Statement Lines:
        {bank_statement_lines}

        Please return a JSON array of matched objects. Each object should have:
        - "bill_id": The ID of the matched vendor bill.
        - "statement_line_ref": The reference of the bank statement line.
        - "confidence": A score from 0 to 1 indicating how confident you are in this match.
        - "reason": A brief explanation of why they match.
        """

        response = self.model.generate_content(
            prompt,
            generation_config=genai.GenerationConfig(
                response_mime_type="application/json",
            ),
        )
        
        import json
        matches = json.loads(response.text)
        logger.info(f"Successfully found {len(matches)} matches.")
        return matches
