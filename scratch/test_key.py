import os
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()
api_key = os.getenv("GEMINI_API_KEY")
genai.configure(api_key=api_key)
model = genai.GenerativeModel('gemini-1.5-flash')

print(f"Testing key: {api_key[:5]}...{api_key[-5:]}")

try:
    response = model.generate_content("Hi")
    print("Key is valid!")
    print(response.text)
except Exception as e:
    print(f"Error: {e}")
