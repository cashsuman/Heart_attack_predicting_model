# Heart Attack Risk Predictor 🫀

An AI-powered web application that provides advanced cardiac risk assessment using a machine learning model trained on clinical data. 

**Author:** Karamvir Suman

## Features ✨
- **Machine Learning Integration:** Uses a Random Forest classifier (via `scikit-learn`) to evaluate over 20+ cardiovascular and lifestyle metrics for an instant, confident risk score.
- **Premium Glassmorphism UI:** A modern, interactive multi-step form built with Vanilla HTML/JS/CSS with animated mesh gradients and micro-animations.
- **Auto-Fill from Medical Reports:** Effortlessly populate the prediction form by uploading your medical report as a PDF. The application extracts clinical metrics automatically.
- **Downloadable PDF Reports:** Generate a professional, downloadable PDF summary of your health assessment and predictions for easy sharing with medical professionals.

## Tech Stack 🛠️
- **Backend:** Python, Flask
- **Machine Learning:** `scikit-learn`, `joblib`, `numpy`, `pandas`
- **Data Extraction & Generation:** `PyMuPDF` (PDF parsing), `fpdf2` (PDF generation)
- **Frontend:** HTML5, Vanilla JavaScript, CSS3

## Installation 🚀

1. **Clone the repository:**
   ```bash
   git clone https://github.com/cashsuman/Heart_attack_predicting_model.git
   cd Heart_attack_predicting_model
   ```

2. **Create and activate a virtual environment (optional but recommended):**
   ```bash
   python -m venv .venv
   
   # Windows
   .venv\Scripts\activate
   
   # Mac/Linux
   source .venv/bin/activate
   ```

3. **Install the dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Run the Flask application:**
   ```bash
   python app.py
   ```

5. **Open your browser:**
   Navigate to `http://localhost:5000` to access the application.

## Usage 📋
1. Upload a medical PDF report using the "Auto-Fill" button at the beginning of the form to automatically fill in known metrics.
2. Manually step through the Personal, Cardiac, and Lifestyle sections to verify and fill in any missing data.
3. Review your answers and submit the form to receive an AI prediction alongside a confidence score.
4. Download the generated PDF report to save your results.

## Disclaimer ⚠️
This tool is for educational and informational purposes only. It is **not** a substitute for professional medical advice, diagnosis, or treatment. Always consult your physician.
