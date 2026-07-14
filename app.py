"""
Heart Attack Prediction - Flask Web Application
Serves a premium UI for the heart attack prediction ML model.
"""

import os
import uuid
import warnings
import numpy as np
import joblib
import re
import fitz
from fpdf import FPDF
import io
# pyrefly: ignore [missing-import]
from flask import Flask, render_template, request, jsonify, send_from_directory, send_file

# Suppress sklearn version warnings
warnings.filterwarnings("ignore", category=UserWarning)

app = Flask(__name__)

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
UPLOAD_FOLDER = os.path.join(os.path.dirname(__file__), "static", "uploads")
ALLOWED_EXTENSIONS = {"pdf", "png", "jpg", "jpeg"}
MAX_CONTENT_LENGTH = 10 * 1024 * 1024  # 10 MB

app.config["MAX_CONTENT_LENGTH"] = MAX_CONTENT_LENGTH

# Ensure uploads directory exists
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# ---------------------------------------------------------------------------
# Load model artifacts once at startup
# ---------------------------------------------------------------------------
MODEL_PATH = os.path.join(
    os.path.dirname(__file__),
    "colab",
    "Heart_attack_predicting_model",
    "heart_attack_prediction_artifacts (1).joblib",
)

artifacts = joblib.load(MODEL_PATH)
model = artifacts["model"]
scaler = artifacts["scaler"]
encoders = artifacts["encoders"]
feature_names = artifacts["feature_names"]

# Features that need label-encoding (categorical)
CATEGORICAL_FEATURES = list(encoders.keys())

# Features that are purely numeric
NUMERIC_FEATURES = [f for f in feature_names if f not in CATEGORICAL_FEATURES]


def allowed_file(filename):
    """Check if a filename has an allowed extension."""
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@app.route("/")
def index():
    """Serve the main prediction form page."""
    return render_template("index.html")


@app.route("/upload", methods=["POST"])
def upload_file():
    """Accept a file upload (medical report), save it, return its URL."""
    try:
        if "file" not in request.files:
            return jsonify({"success": False, "error": "No file provided"}), 400

        file = request.files["file"]

        if file.filename == "":
            return jsonify({"success": False, "error": "No file selected"}), 400

        if not allowed_file(file.filename):
            return jsonify({"success": False, "error": "Invalid file type. Allowed: PDF, JPG, PNG"}), 400

        # Generate a unique filename to prevent collisions
        ext = file.filename.rsplit(".", 1)[1].lower()
        unique_name = f"{uuid.uuid4().hex}.{ext}"
        save_path = os.path.join(UPLOAD_FOLDER, unique_name)
        file.save(save_path)

        file_url = f"/static/uploads/{unique_name}"

        return jsonify({
            "success": True,
            "filename": unique_name,
            "original_name": file.filename,
            "file_url": file_url,
        })

    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/predict", methods=["POST"])
def predict():
    """Accept form data, preprocess, run model, return JSON result."""
    try:
        data = request.get_json()

        # Build feature vector in the correct order
        feature_vector = []
        for feat in feature_names:
            raw_value = data.get(feat, "")

            if feat in CATEGORICAL_FEATURES:
                # Encode using the saved LabelEncoder
                encoder = encoders[feat]
                try:
                    encoded = encoder.transform([str(raw_value)])[0]
                except ValueError:
                    # If the value is unknown, default to 0
                    encoded = 0
                feature_vector.append(encoded)
            else:
                # Numeric feature
                try:
                    feature_vector.append(float(raw_value))
                except (ValueError, TypeError):
                    feature_vector.append(0.0)

        # Reshape and scale
        features_array = np.array(feature_vector).reshape(1, -1)
        features_scaled = scaler.transform(features_array)

        # Predict
        prediction = int(model.predict(features_scaled)[0])
        probabilities = model.predict_proba(features_scaled)[0]
        confidence = float(max(probabilities) * 100)
        risk_probability = float(probabilities[1] * 100)  # probability of class 1

        result = {
            "success": True,
            "prediction": prediction,
            "risk_probability": round(risk_probability, 1),
            "confidence": round(confidence, 1),
            "risk_level": "High Risk" if prediction == 1 else "Low Risk",
            "message": (
                "The model indicates a higher risk of heart attack. "
                "Please consult a cardiologist for professional evaluation."
                if prediction == 1
                else "The model indicates a lower risk of heart attack. "
                "Continue maintaining a healthy lifestyle."
            ),
        }
        return jsonify(result)

    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/extract_data", methods=["POST"])
def extract_data():
    """Extract data from a medical report PDF to auto-fill the form."""
    try:
        if "file" not in request.files:
            return jsonify({"success": False, "error": "No file provided"}), 400

        file = request.files["file"]
        if file.filename == "":
            return jsonify({"success": False, "error": "No file selected"}), 400

        if not file.filename.lower().endswith(".pdf"):
            return jsonify({"success": False, "error": "Only PDF files are supported for auto-fill currently."}), 400

        # Read PDF content
        pdf_bytes = file.read()
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        text = ""
        for page in doc:
            text += page.get_text() + "\n"
        
        doc.close()

        # Simple regex heuristics to extract data
        extracted = {}
        
        # Age (e.g., Age: 45)
        age_match = re.search(r'Age[\s:]+(\d{1,3})', text, re.IGNORECASE)
        if age_match: extracted['age'] = age_match.group(1)

        # Gender (e.g., Gender: Male/Female)
        gender_match = re.search(r'Gender[\s:]+(Male|Female|M|F)', text, re.IGNORECASE)
        if gender_match:
            g = gender_match.group(1).lower()
            extracted['gender'] = 'Male' if g.startswith('m') else 'Female'

        # Cholesterol (e.g., Cholesterol: 200)
        chol_match = re.search(r'Cholesterol[\s:]+(\d{2,3})', text, re.IGNORECASE)
        if chol_match: extracted['cholesterol'] = chol_match.group(1)

        # Resting BP (e.g., BP: 120/80 or Blood Pressure: 120)
        bp_match = re.search(r'(?:Blood Pressure|BP)[\s:]+(\d{2,3})', text, re.IGNORECASE)
        if bp_match: extracted['resting_bp'] = bp_match.group(1)
        
        # Max Heart Rate (e.g., Heart Rate: 150)
        hr_match = re.search(r'(?:Max Heart Rate|Heart Rate|HR)[\s:]+(\d{2,3})', text, re.IGNORECASE)
        if hr_match: extracted['max_heart_rate'] = hr_match.group(1)

        return jsonify({"success": True, "data": extracted})

    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/generate_report", methods=["POST"])
def generate_report():
    """Generate a PDF report based on form data and prediction."""
    try:
        data = request.get_json()
        
        pdf = FPDF()
        pdf.add_page()
        
        # Header
        pdf.set_font("helvetica", "B", 18)
        pdf.set_text_color(248, 113, 113) # Red-ish
        pdf.cell(0, 15, "CardioPredict AI - Health Report", ln=True, align="C")
        
        pdf.set_font("helvetica", "", 12)
        pdf.set_text_color(100, 100, 100)
        pdf.cell(0, 10, "Confidential Cardiac Risk Assessment", ln=True, align="C")
        pdf.ln(10)
        
        # Risk Result
        pdf.set_font("helvetica", "B", 14)
        pdf.set_text_color(0, 0, 0)
        pdf.cell(0, 10, f"Overall Risk Level: {data.get('risk_level', 'N/A')}", ln=True)
        pdf.set_font("helvetica", "", 12)
        pdf.cell(0, 10, f"Risk Probability: {data.get('risk_probability', 'N/A')}%", ln=True)
        pdf.multi_cell(0, 10, f"Recommendation: {data.get('message', '')}")
        pdf.ln(10)
        
        # Patient Data
        pdf.set_font("helvetica", "B", 14)
        pdf.cell(0, 10, "Provided Health Metrics", ln=True)
        pdf.set_font("helvetica", "", 11)
        
        # Print all the input fields nicely
        exclude_keys = ['risk_level', 'risk_probability', 'message', 'confidence', 'prediction', 'success']
        for key, value in data.items():
            if key not in exclude_keys and not key.startswith('_'):
                pretty_key = key.replace('_', ' ').title()
                pdf.cell(0, 8, f"{pretty_key}: {value}", ln=True)

        pdf.ln(10)
        pdf.set_font("helvetica", "I", 9)
        pdf.set_text_color(150, 150, 150)
        pdf.multi_cell(0, 6, "Disclaimer: This tool is for educational purposes only. It is not a substitute for professional medical advice, diagnosis, or treatment. Always consult your physician.")

        # Output PDF to bytes
        pdf_output = pdf.output() # fpdf2 returns bytearray
        
        return send_file(
            io.BytesIO(pdf_output),
            mimetype="application/pdf",
            as_attachment=True,
            download_name="cardiac_risk_report.pdf"
        )
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


# ---------------------------------------------------------------------------
# Run
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    print("\n  [Heart] Heart Attack Prediction App")
    print("  --------------------------------")
    print("  Running at: http://localhost:5000\n")
    app.run(debug=True, port=5000)
