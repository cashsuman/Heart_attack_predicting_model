/**
 * Heart Attack Risk Predictor — Main JS v2
 * Multi-step form, file upload, validation, fetch prediction, animate results.
 */

(() => {
    "use strict";

    // ─── DOM References ───────────────────────────────────────
    const form          = document.getElementById("prediction-form");
    const stepsWrapper  = document.getElementById("steps-wrapper");
    const steps         = Array.from(stepsWrapper.querySelectorAll(".step"));
    const btnPrev       = document.getElementById("btn-prev");
    const btnNext       = document.getElementById("btn-next");
    const btnSubmit     = document.getElementById("btn-submit");
    const progressFill  = document.getElementById("progress-fill");
    const dots          = Array.from(document.querySelectorAll(".step-dot"));
    const modalOverlay  = document.getElementById("modal-overlay");
    const modalLoading  = document.getElementById("modal-loading");
    const modalResult   = document.getElementById("modal-result");
    const modalClose    = document.getElementById("modal-close");
    const btnRetry      = document.getElementById("btn-retry");
    const reviewGrid    = document.getElementById("review-grid");
    const stressSlider  = document.getElementById("stress_level");
    const stressValue   = document.getElementById("stress-value");
    const topNav        = document.getElementById("top-nav");

    // Upload elements
    const uploadZone    = document.getElementById("upload-zone");
    const uploadInput   = document.getElementById("report-upload");
    const uploadPreview = document.getElementById("upload-preview");
    const previewThumb  = document.getElementById("preview-thumb");
    const previewName   = document.getElementById("preview-name");
    const previewSize   = document.getElementById("preview-size");
    const previewRemove = document.getElementById("preview-remove");

    // Report viewer in modal
    const reportSection = document.getElementById("report-section");
    const reportViewer  = document.getElementById("report-viewer");

    let currentStep = 0;
    const totalSteps = steps.length;
    let uploadedFile = null;
    let uploadedFileUrl = null;
    let currentPayload = null;
    let currentResultData = null;

    // ─── Feature Definitions ──────────────────────────────────
    const FEATURE_LABELS = {
        age: "Age",
        gender: "Gender",
        bmi: "BMI",
        family_history: "Family History",
        diabetes: "Diabetes",
        chest_pain_type: "Chest Pain Type",
        resting_bp: "Resting BP",
        cholesterol: "Cholesterol",
        fasting_blood_sugar: "Fasting Blood Sugar > 120",
        resting_ecg: "Resting ECG",
        max_heart_rate: "Max Heart Rate",
        exercise_angina: "Exercise Angina",
        oldpeak: "Oldpeak",
        st_slope: "ST Slope",
        num_major_vessels: "Major Vessels",
        thalassemia: "Thalassemia",
        smoking_status: "Smoking",
        alcohol_consumption: "Alcohol",
        physical_activity: "Physical Activity",
        stress_level: "Stress Level",
    };

    const BINARY_MAP = { "0": "No", "1": "Yes" };

    // ─── Navbar scroll effect ────────────────────────────────
    if (topNav) {
        window.addEventListener("scroll", () => {
            topNav.classList.toggle("scrolled", window.scrollY > 60);
        }, { passive: true });
    }

    // ─── Intersection Observer for reveal animations ─────────
    const revealElements = document.querySelectorAll(".reveal");
    if (revealElements.length > 0) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("visible");
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });

        revealElements.forEach((el) => observer.observe(el));
    }

    // ─── Stress Slider ────────────────────────────────────────
    if (stressSlider && stressValue) {
        stressSlider.addEventListener("input", () => {
            stressValue.textContent = stressSlider.value;
        });
    }

    // ─── File Upload Handling ─────────────────────────────────
    const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
    const ALLOWED_TYPES = [
        "application/pdf",
        "image/jpeg",
        "image/jpg",
        "image/png",
    ];

    function handleFile(file) {
        // Validate type
        if (!ALLOWED_TYPES.includes(file.type)) {
            showUploadError("Invalid file type. Please upload PDF, JPG, or PNG.");
            return;
        }

        // Validate size
        if (file.size > MAX_FILE_SIZE) {
            showUploadError("File too large. Maximum size is 10 MB.");
            return;
        }

        uploadedFile = file;

        // Show preview
        previewName.textContent = file.name;
        previewSize.textContent = formatFileSize(file.size);

        if (file.type.startsWith("image/")) {
            const reader = new FileReader();
            reader.onload = (e) => {
                previewThumb.innerHTML = `<img src="${e.target.result}" alt="Preview" />`;
            };
            reader.readAsDataURL(file);
        } else {
            // PDF icon
            previewThumb.innerHTML = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <polyline points="14 2 14 8 20 8"/>
                    <line x1="16" y1="13" x2="8" y2="13"/>
                    <line x1="16" y1="17" x2="8" y2="17"/>
                    <polyline points="10 9 9 9 8 9"/>
                </svg>`;
        }

        uploadPreview.classList.add("visible");
        uploadZone.style.display = "none";
    }

    function removeUploadedFile() {
        uploadedFile = null;
        uploadedFileUrl = null;
        uploadInput.value = "";
        previewThumb.innerHTML = "";
        previewName.textContent = "";
        previewSize.textContent = "";
        uploadPreview.classList.remove("visible");
        uploadZone.style.display = "";
    }

    function showUploadError(msg) {
        // Briefly show error on upload zone
        const zone = uploadZone;
        zone.style.borderColor = "var(--accent-red)";
        const origTitle = zone.querySelector(".upload-title");
        const origText = origTitle.textContent;
        origTitle.textContent = msg;
        origTitle.style.color = "var(--accent-red)";
        setTimeout(() => {
            zone.style.borderColor = "";
            origTitle.textContent = origText;
            origTitle.style.color = "";
        }, 3000);
    }

    function formatFileSize(bytes) {
        if (bytes === 0) return "0 Bytes";
        const k = 1024;
        const sizes = ["Bytes", "KB", "MB", "GB"];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
    }

    // Upload zone click
    if (uploadZone) {
        uploadZone.addEventListener("click", () => uploadInput.click());
    }

    // File input change
    if (uploadInput) {
        uploadInput.addEventListener("change", (e) => {
            if (e.target.files && e.target.files[0]) {
                handleFile(e.target.files[0]);
            }
        });
    }

    // Remove file
    if (previewRemove) {
        previewRemove.addEventListener("click", removeUploadedFile);
    }

    // Drag and drop
    if (uploadZone) {
        ["dragenter", "dragover"].forEach((evt) => {
            uploadZone.addEventListener(evt, (e) => {
                e.preventDefault();
                e.stopPropagation();
                uploadZone.classList.add("drag-over");
            });
        });

        ["dragleave", "drop"].forEach((evt) => {
            uploadZone.addEventListener(evt, (e) => {
                e.preventDefault();
                e.stopPropagation();
                uploadZone.classList.remove("drag-over");
            });
        });

        uploadZone.addEventListener("drop", (e) => {
            const files = e.dataTransfer.files;
            if (files && files[0]) {
                handleFile(files[0]);
            }
        });
    }

    // ─── Auto-Fill Logic ──────────────────────────────────────
    const autofillBtn = document.getElementById("autofill-btn");
    const autofillInput = document.getElementById("autofill-input");
    const autofillStatus = document.getElementById("autofill-status");

    if (autofillBtn && autofillInput) {
        autofillBtn.addEventListener("click", () => autofillInput.click());

        autofillInput.addEventListener("change", async (e) => {
            if (!e.target.files || !e.target.files[0]) return;
            const file = e.target.files[0];
            if (!file.name.toLowerCase().endsWith('.pdf')) {
                autofillStatus.textContent = "Only PDF files are supported.";
                autofillStatus.style.color = "var(--accent-red)";
                autofillStatus.style.display = "block";
                return;
            }

            autofillBtn.disabled = true;
            autofillBtn.innerHTML = "Extracting Data...";
            autofillStatus.style.display = "none";

            const fd = new FormData();
            fd.append("file", file);

            try {
                const res = await fetch("/extract_data", {
                    method: "POST",
                    body: fd
                });
                const result = await res.json();
                if (result.success && result.data) {
                    let fieldsFilled = 0;
                    for (const [key, val] of Object.entries(result.data)) {
                        const input = document.getElementById(key);
                        if (input) {
                            input.value = val;
                            // Trigger change event to clear errors
                            input.dispatchEvent(new Event('change', { bubbles: true }));
                            fieldsFilled++;
                        }
                    }
                    autofillStatus.textContent = `Successfully auto-filled ${fieldsFilled} fields!`;
                    autofillStatus.style.color = "var(--accent-green)";
                } else {
                    autofillStatus.textContent = result.error || "Failed to extract data.";
                    autofillStatus.style.color = "var(--accent-red)";
                }
            } catch (err) {
                autofillStatus.textContent = "Error: " + err.message;
                autofillStatus.style.color = "var(--accent-red)";
            } finally {
                autofillBtn.disabled = false;
                autofillBtn.innerHTML = `
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                    Auto-Fill from Medical Report (PDF)
                `;
                autofillStatus.style.display = "block";
            }
        });
    }

    // ─── Step Navigation ──────────────────────────────────────
    function goToStep(idx) {
        if (idx < 0 || idx >= totalSteps) return;

        // Validate current step before going forward (skip validation for upload step)
        const isUploadStep = currentStep === 3;
        if (idx > currentStep && !isUploadStep && !validateStep(currentStep)) return;

        steps[currentStep].classList.remove("active");
        currentStep = idx;
        steps[currentStep].classList.add("active");

        updateNav();
        updateProgress();
        updateDots();

        // Populate review if on last step
        if (currentStep === totalSteps - 1) populateReview();

        // Scroll form into view
        document.getElementById("form-section").scrollIntoView({ behavior: "smooth", block: "start" });
    }

    function updateNav() {
        btnPrev.disabled = currentStep === 0;
        if (currentStep === totalSteps - 1) {
            btnNext.style.display = "none";
            btnSubmit.style.display = "inline-flex";
        } else {
            btnNext.style.display = "inline-flex";
            btnSubmit.style.display = "none";
        }
    }

    function updateProgress() {
        const pct = ((currentStep + 1) / totalSteps) * 100;
        progressFill.style.width = pct + "%";
    }

    function updateDots() {
        dots.forEach((dot, i) => {
            dot.classList.toggle("active", i === currentStep);
            dot.classList.toggle("completed", i < currentStep);
        });
    }

    btnPrev.addEventListener("click", () => goToStep(currentStep - 1));
    btnNext.addEventListener("click", () => goToStep(currentStep + 1));

    // Allow clicking dots to navigate (only back or to completed)
    dots.forEach((dot) => {
        dot.addEventListener("click", () => {
            const target = parseInt(dot.dataset.step, 10);
            if (target <= currentStep) goToStep(target);
        });
    });

    // ─── Validation ───────────────────────────────────────────
    function validateStep(stepIdx) {
        const stepEl = steps[stepIdx];
        const fields = stepEl.querySelectorAll("input[required], select[required]");
        let valid = true;

        fields.forEach((field) => {
            const wrapper = field.closest(".field");
            if (!wrapper) return;
            if (!field.value || field.value === "") {
                wrapper.classList.add("error");
                valid = false;
            } else {
                wrapper.classList.remove("error");
            }
        });

        return valid;
    }

    // Remove error state on input
    form.addEventListener("input", (e) => {
        const wrapper = e.target.closest(".field");
        if (wrapper) wrapper.classList.remove("error");
    });

    form.addEventListener("change", (e) => {
        const wrapper = e.target.closest(".field");
        if (wrapper) wrapper.classList.remove("error");
    });

    // ─── Review ───────────────────────────────────────────────
    function populateReview() {
        reviewGrid.innerHTML = "";

        const allFields = form.querySelectorAll("input, select");
        const seen = new Set();
        // Skip file input from review
        const skipNames = new Set(["report"]);

        allFields.forEach((field) => {
            const name = field.name;
            if (!name || seen.has(name) || skipNames.has(name)) return;
            if (field.type === "file") return;
            seen.add(name);

            let displayValue = field.value || "—";

            // Map binary values
            if (["family_history", "diabetes", "fasting_blood_sugar", "exercise_angina"].includes(name)) {
                displayValue = BINARY_MAP[displayValue] || displayValue;
            }

            const label = FEATURE_LABELS[name] || name;

            const item = document.createElement("div");
            item.className = "review-item";
            item.innerHTML = `
                <div class="review-item-label">${label}</div>
                <div class="review-item-value">${displayValue}</div>
            `;
            reviewGrid.appendChild(item);
        });

        // Show uploaded file in review if present
        if (uploadedFile) {
            const item = document.createElement("div");
            item.className = "review-item";
            item.innerHTML = `
                <div class="review-item-label">Medical Report</div>
                <div class="review-item-value">${uploadedFile.name}</div>
            `;
            reviewGrid.appendChild(item);
        }
    }

    // ─── Form Submission ──────────────────────────────────────
    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        // Collect all form data
        const formData = new FormData(form);
        const payload = {};
        formData.forEach((value, key) => {
            if (key !== "report") {
                payload[key] = value;
            }
        });
        currentPayload = payload;

        // Show modal with loading
        showModal(true);

        try {
            // Upload file first if present
            if (uploadedFile) {
                const uploadFormData = new FormData();
                uploadFormData.append("file", uploadedFile);

                const uploadRes = await fetch("/upload", {
                    method: "POST",
                    body: uploadFormData,
                });

                const uploadResult = await uploadRes.json();
                if (uploadResult.success) {
                    uploadedFileUrl = uploadResult.file_url;
                    payload._uploaded_file = uploadResult.filename;
                    payload._uploaded_file_url = uploadResult.file_url;
                } else {
                    console.warn("File upload failed:", uploadResult.error);
                }
            }

            // Run prediction
            const response = await fetch("/predict", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            const result = await response.json();

            if (!result.success) {
                throw new Error(result.error || "Prediction failed");
            }

            // Short delay for UX
            await delay(1200);
            showResult(result);
        } catch (err) {
            await delay(500);
            showError(err.message);
        }
    });

    // ─── Modal Controls ───────────────────────────────────────
    function showModal(loading) {
        modalOverlay.classList.add("visible");
        document.body.style.overflow = "hidden";

        if (loading) {
            modalLoading.classList.remove("hidden");
            modalResult.classList.add("hidden");
        }
    }

    function hideModal() {
        modalOverlay.classList.remove("visible");
        document.body.style.overflow = "";
    }

    modalClose.addEventListener("click", hideModal);
    modalOverlay.addEventListener("click", (e) => {
        if (e.target === modalOverlay) hideModal();
    });

    btnRetry.addEventListener("click", () => {
        hideModal();
        form.reset();
        removeUploadedFile();
        if (stressValue) stressValue.textContent = "5";
        goToStep(0);
        window.scrollTo({ top: 0, behavior: "smooth" });
    });

    const btnDownload = document.getElementById("btn-download");
    if (btnDownload) {
        btnDownload.addEventListener("click", async () => {
            if (!currentResultData || !currentPayload) return;
            
            const btnOrigText = btnDownload.innerHTML;
            btnDownload.innerHTML = "Generating...";
            btnDownload.disabled = true;
            
            try {
                const payload = { ...currentPayload, ...currentResultData };
                const response = await fetch("/generate_report", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                });
                
                if (!response.ok) throw new Error("Network response was not ok");
                
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.style.display = "none";
                a.href = url;
                a.download = "cardiac_risk_report.pdf";
                document.body.appendChild(a);
                a.click();
                window.URL.revokeObjectURL(url);
            } catch (err) {
                console.error("Report generation failed", err);
                alert("Failed to generate report.");
            } finally {
                btnDownload.innerHTML = btnOrigText;
                btnDownload.disabled = false;
            }
        });
    }

    // ─── Show Result ──────────────────────────────────────────
    function showResult(result) {
        currentResultData = result;
        modalLoading.classList.add("hidden");
        modalResult.classList.remove("hidden");

        const isHighRisk = result.prediction === 1;
        const probability = result.risk_probability;

        // Badge
        const badge = document.getElementById("result-badge");
        const badgeIcon = document.getElementById("badge-icon");
        const badgeText = document.getElementById("badge-text");
        badge.className = "result-badge " + (isHighRisk ? "high-risk" : "low-risk");
        badgeIcon.textContent = isHighRisk ? "⚠️" : "✅";
        badgeText.textContent = result.risk_level;

        // Message
        document.getElementById("result-message").textContent = result.message;

        // Confidence
        document.getElementById("detail-confidence").textContent = result.confidence + "%";

        // Animate gauge
        animateGauge(probability, isHighRisk);

        // Show uploaded report if available
        if (uploadedFileUrl) {
            reportSection.classList.add("visible");
            reportViewer.innerHTML = "";

            const ext = uploadedFile.name.split(".").pop().toLowerCase();
            if (["jpg", "jpeg", "png"].includes(ext)) {
                reportViewer.innerHTML = `<img src="${uploadedFileUrl}" alt="Medical Report" />`;
            } else {
                reportViewer.innerHTML = `
                    <div class="report-viewer-pdf">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                            <polyline points="14 2 14 8 20 8"/>
                            <line x1="16" y1="13" x2="8" y2="13"/>
                            <line x1="16" y1="17" x2="8" y2="17"/>
                        </svg>
                        <div class="report-pdf-info">
                            <div class="report-pdf-name">${uploadedFile.name}</div>
                            <div class="report-pdf-type">PDF Document · ${formatFileSize(uploadedFile.size)}</div>
                        </div>
                        <a href="${uploadedFileUrl}" target="_blank" rel="noopener" class="report-viewer-link">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                            View
                        </a>
                    </div>`;
            }
        } else {
            reportSection.classList.remove("visible");
        }
    }

    function showError(message) {
        modalLoading.classList.add("hidden");
        modalResult.classList.remove("hidden");

        const badge = document.getElementById("result-badge");
        badge.className = "result-badge high-risk";
        document.getElementById("badge-icon").textContent = "❌";
        document.getElementById("badge-text").textContent = "Error";
        document.getElementById("result-message").textContent = "Something went wrong: " + message;
        document.getElementById("gauge-value").textContent = "—";

        const gaugeFill = document.getElementById("gauge-fill");
        gaugeFill.style.background = `conic-gradient(var(--accent-red) 0deg, transparent 0deg)`;

        reportSection.classList.remove("visible");
    }

    // ─── Gauge Animation ──────────────────────────────────────
    function animateGauge(targetPct, isHighRisk) {
        const gaugeValue = document.getElementById("gauge-value");
        const gaugeFill  = document.getElementById("gauge-fill");

        const color = isHighRisk ? "var(--accent-red)" : "var(--accent-green)";
        const midColor = isHighRisk
            ? "var(--accent-orange)"
            : "var(--accent-blue)";

        let current = 0;
        const duration = 1500;
        const startTime = performance.now();

        function tick(now) {
            const elapsed = now - startTime;
            const progress = Math.min(elapsed / duration, 1);

            // Ease out cubic
            const eased = 1 - Math.pow(1 - progress, 3);
            current = eased * targetPct;

            gaugeValue.textContent = Math.round(current);

            const deg = (current / 100) * 360;
            gaugeFill.style.background = `conic-gradient(
                ${midColor} 0deg,
                ${color} ${deg}deg,
                transparent ${deg}deg
            )`;

            if (progress < 1) {
                requestAnimationFrame(tick);
            }
        }

        requestAnimationFrame(tick);
    }

    // ─── Utility ──────────────────────────────────────────────
    function delay(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    // ─── Smooth scroll for CTA ────────────────────────────────
    const startBtn = document.getElementById("start-btn");
    if (startBtn) {
        startBtn.addEventListener("click", (e) => {
            e.preventDefault();
            document.getElementById("form-section").scrollIntoView({ behavior: "smooth" });
        });
    }

    // Initialize
    updateNav();
    updateProgress();
    updateDots();
})();
