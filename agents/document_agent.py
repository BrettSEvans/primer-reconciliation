import os
import logging
import google.generativeai as genai
from pydantic import BaseModel, Field
from typing import List, Optional

class LineItem(BaseModel):
    description: str = Field(description="Description of the item")
    quantity: float = Field(description="Quantity of the item")
    unit_price: float = Field(description="Unit price of the item")
    total: float = Field(description="Total price for the line item")

class InvoiceData(BaseModel):
    vendor_name: str = Field(description="Name of the vendor or supplier")
    invoice_number: str = Field(description="Invoice or receipt number")
    date: str = Field(description="Date of the invoice in YYYY-MM-DD format")
    total_amount: float = Field(description="Total amount of the invoice")
    tax_amount: Optional[float] = Field(description="Total tax amount if present")
    currency: str = Field(description="Currency code like USD, EUR")
    line_items: List[LineItem] = Field(description="List of line items in the invoice")

class DocumentAgent:
    def __init__(self, api_key: str):
        genai.configure(api_key=api_key)
        self.model = genai.GenerativeModel('gemini-2.5-pro')
        self.logger = logging.getLogger(__name__)

    def extract_invoice_data(self, file_path: str) -> InvoiceData:
        """Uploads a file to Gemini and extracts structured invoice data."""
        self.logger.info(f"Uploading file {file_path} to Gemini...")
        
        # Upload the file to Gemini API
        sample_file = genai.upload_file(path=file_path)
        
        prompt = """
        Analyze this document and extract the invoice or receipt information.
        Pay close attention to the vendor name, invoice number, date, total amount, and any line items.
        Return the result using the structured schema.
        """
        
        # Generate content with structured output
        response = self.model.generate_content(
            [sample_file, prompt],
            generation_config=genai.GenerationConfig(
                response_mime_type="application/json",
                response_schema=InvoiceData,
            ),
        )
        
        # Parse the JSON response into our Pydantic model
        import json
        data = json.loads(response.text)
        return InvoiceData(**data)

    def process_csv_bank_statement(self, file_path: str):
        """Placeholder for processing CSV/Excel bank statements."""
        import pandas as pd
        if file_path.endswith('.csv'):
            df = pd.read_csv(file_path)
        else:
            df = pd.read_excel(file_path)
        
        # Here we could either use Gemini to map columns or just assume a standard format.
        # For simplicity, returning the raw dataframe or a list of dicts.
        return df.to_dict(orient='records')
