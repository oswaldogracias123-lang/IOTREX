import base64
import hmac
import io
import os
import time
from pathlib import Path
from typing import Optional

import cv2
import numpy as np
from fastapi import FastAPI, File, UploadFile, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from PIL import Image
from ultralytics import YOLO

MODEL_PATH = Path(__file__).parent / "best.pt"
CONF_THRESHOLD = 0.30
IMG_SIZE = 896
AI_SERVER_KEY = os.getenv("AI_SERVER_KEY", "").strip()
ALLOWED_ORIGINS = [
    o.strip() for o in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,https://iotrex-web.vercel.app,https://iotrex.onrender.com"
    ).split(",") if o.strip()
]

app = FastAPI(title="EnviroX YOLO11 Plant Pathology & Pest Detection Service")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-AI-Key"],
)


def verify_ai_key(x_ai_key: Optional[str]):
    if AI_SERVER_KEY:
        if not x_ai_key or not hmac.compare_digest(x_ai_key, AI_SERVER_KEY):
            raise HTTPException(status_code=401, detail="Invalid or missing X-AI-Key")

print(f"Loading YOLO11 plant model from {MODEL_PATH}...")
model = YOLO(str(MODEL_PATH))
CLASS_NAMES = model.names   # dict: {0: "...", ...}
print(f"Model loaded successfully. {len(CLASS_NAMES)} classes available.")


class Base64PredictRequest(BaseModel):
    image: str
    cropName: Optional[str] = None
    ai_type: Optional[str] = "pest"


def format_disease_name(raw_name: str) -> str:
    cleaned = raw_name.replace("_", " ").replace("-", " ").strip()
    return " ".join(w.capitalize() for w in cleaned.split())


def generate_agronomic_analysis(disease_name: str, confidence: float, count: int, health_score: Optional[int]) -> dict:
    if count == 0 or not disease_name:
        return {
            "diagnosis": "No Pathological Lesions or Active Pests Detected",
            "analysis": (
                "The neural model scanned the frame against agricultural pathology and pest "
                "categories and found zero active lesions or pest clusters."
            ),
            "treatment": "Maintain routine crop monitoring and standard IPM schedule."
        }

    is_pest = any(p in disease_name.lower() for p in ["aphid", "mite", "thrip", "worm", "caterpillar", "fly", "beetle", "bug", "moth", "roller"])
    lesion_plural = f"{count} active lesion/infestation site{'s' if count > 1 else ''}"
    
    if is_pest:
        diagnosis = f"{disease_name} infestation detected ({lesion_plural})"
        analysis = (
            f"Foliar scan identified {lesion_plural} with {confidence:.1f}% confidence. "
            f"Active pest clusters threaten leaf photosynthetic capacity and risk systemic vector transmission. "
            f"Immediate mechanical or biological countermeasure advised."
        )
        treatment = "Deploy yellow/blue sticky traps and apply cold-pressed neem oil (2ml/L) or targeted biocontrol agents."
    else:
        diagnosis = f"{disease_name} pathology detected ({lesion_plural})"
        analysis = (
            f"Pathological tissue analysis confirms {disease_name} symptoms across {lesion_plural} "
            f"with {confidence:.1f}% confidence. Folio necrosis or cellular degradation observed."
        )
        treatment = "Isolate affected canopy zones, reduce ambient canopy humidity, and apply approved bio-fungicidal spray."

    return {
        "diagnosis": diagnosis,
        "analysis": analysis,
        "treatment": treatment
    }


def analyze_plant_canopy_cv(image: Image.Image, crop_name: Optional[str] = None):
    """
    Dedicated Plant-Only Computer Vision detector (strictly separated from the IP102 pest model).
    Detects plant canopy foliage, chlorophyll health, chlorosis (yellowing), and necrotic lesions.
    Returns NULL / empty detections when no real plant foliage is in view.
    """
    start = time.time()
    rgb = np.array(image)
    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
    img_h, img_w = bgr.shape[:2]
    total_px = float(max(1, img_h * img_w))

    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)

    # 1. Healthy green chlorophyll foliage mask (OpenCV H: 0-179)
    green_mask = cv2.inRange(hsv, np.array([32, 38, 30]), np.array([92, 255, 255]))
    # 2. Chlorotic / yellowing leaf mask (only valid near green foliage)
    yellow_mask = cv2.inRange(hsv, np.array([18, 45, 55]), np.array([31, 255, 255]))
    # 3. Necrotic / brown blight spots (only valid inside plant canopy region)
    brown_mask = cv2.inRange(hsv, np.array([6, 45, 25]), np.array([17, 230, 155]))

    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    green_clean = cv2.morphologyEx(green_mask, cv2.MORPH_OPEN, kernel)
    green_clean = cv2.morphologyEx(green_clean, cv2.MORPH_CLOSE, kernel)

    green_px = int(cv2.countNonZero(green_clean))
    green_ratio = green_px / total_px

    bounding_boxes = []
    detections = []
    lesions = []
    annotated = bgr.copy()

    # Strict plant-presence gate: require at least 4.5% real green plant foliage in frame
    if green_ratio < 0.045:
        annotated_b64 = None
        ok, buf = cv2.imencode(".jpg", annotated, [cv2.IMWRITE_JPEG_QUALITY, 80])
        if ok:
            annotated_b64 = f"data:image/jpeg;base64,{base64.b64encode(buf).decode('utf-8')}"
        return {
            "success": True,
            "inference_ms": round((time.time() - start) * 1000, 1),
            "crop_name": crop_name,
            "disease": None,
            "disease_name": None,
            "confidence": None,
            "confidence_score": None,
            "health_index": None,
            "health_score": None,
            "disease_risk": None,
            "severity_level": None,
            "diagnosis": "No Plant Canopy Detected",
            "analysis": "No green plant foliage detected in the current camera frame.",
            "treatment_advice": "Position the camera directly over plant foliage to run live plant health diagnostics.",
            "lesions": [],
            "bounding_boxes": [],
            "detections": [],
            "annotated_image": annotated_b64,
            "isMock": False,
            "model_ready": True
        }

    # Dilate green foliage to define the canopy ROI so background wood/walls are never flagged as lesions
    canopy_roi = cv2.dilate(green_clean, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25)), iterations=1)
    yellow_in_canopy = cv2.bitwise_and(yellow_mask, canopy_roi)
    brown_in_canopy = cv2.bitwise_and(brown_mask, canopy_roi)

    yellow_clean = cv2.morphologyEx(yellow_in_canopy, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    brown_clean = cv2.morphologyEx(brown_in_canopy, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))

    yellow_px = int(cv2.countNonZero(yellow_clean))
    brown_px = int(cv2.countNonZero(brown_clean))
    canopy_px = float(max(1, green_px + yellow_px + brown_px))

    yellow_pct = (yellow_px / canopy_px) * 100.0
    brown_pct = (brown_px / canopy_px) * 100.0
    stress_pct = yellow_pct + brown_pct

    # Health score from healthy chlorophyll ratio
    health_index = int(max(25, min(98, round(98 - (yellow_pct * 1.1) - (brown_pct * 1.8)))))

    if brown_pct >= 8.0:
        primary_disease = "Foliar Blight / Necrotic Spots"
        disease_risk = "HIGH"
        severity_level = "HIGH"
        treatment_advice = "Prune heavily spotted leaves, improve canopy airflow, and apply organic copper or neem bio-fungicide."
    elif yellow_pct >= 14.0:
        primary_disease = "Leaf Chlorosis / Nutrient Stress"
        disease_risk = "MEDIUM"
        severity_level = "MEDIUM"
        treatment_advice = "Check soil nitrogen, iron, and magnesium levels; apply Jeevamrut or diluted Epsom salt foliar spray."
    elif stress_pct >= 7.0:
        primary_disease = "Mild Canopy Stress"
        disease_risk = "LOW"
        severity_level = "LOW"
        treatment_advice = "Monitor soil moisture and light exposure; maintain balanced organic nutrition."
    else:
        primary_disease = "Healthy Plant Canopy"
        disease_risk = "LOW"
        severity_level = "LOW"
        treatment_advice = "Chlorophyll density is strong and uniform. Maintain regular irrigation and monitoring."

    # Find top plant canopy contours (green foliage)
    contours, _ = cv2.findContours(green_clean, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    contours = sorted(contours, key=cv2.contourArea, reverse=True)
    min_canopy_area = total_px * 0.02

    for cnt in contours[:3]:
        area = cv2.contourArea(cnt)
        if area < min_canopy_area:
            continue
        x, y, w, h = cv2.boundingRect(cnt)
        conf_pct = round(min(98.0, 72.0 + (area / total_px) * 80.0), 1)
        label = primary_disease if primary_disease == "Healthy Plant Canopy" else "Plant Canopy"

        cv2.rectangle(annotated, (x, y), (x + w, y + h), (34, 197, 94), 2)
        cv2.putText(annotated, f"{label} {int(conf_pct)}%", (x + 4, max(20, y - 6)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.55, (34, 197, 94), 2, cv2.LINE_AA)

        norm_x = round((x / img_w) * 100.0, 2)
        norm_y = round((y / img_h) * 100.0, 2)
        norm_w = round((w / img_w) * 100.0, 2)
        norm_h = round((h / img_h) * 100.0, 2)

        bounding_boxes.append({
            "x": norm_x, "y": norm_y, "width": norm_w, "height": norm_h,
            "label": label, "conf": conf_pct
        })
        detections.append({
            "class_id": 0, "class_name": label, "raw_name": "plant_canopy",
            "confidence": round(conf_pct / 100.0, 3), "confidence_pct": conf_pct,
            "bbox": [x, y, x + w, y + h]
        })

    # Find chlorosis / necrosis lesion boxes inside canopy
    for mask_img, lbl, color_bgr in [
        (brown_clean, "Necrotic Lesion", (48, 59, 239)),
        (yellow_clean, "Chlorosis Patch", (11, 158, 245))
    ]:
        l_cnts, _ = cv2.findContours(mask_img, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        l_cnts = sorted(l_cnts, key=cv2.contourArea, reverse=True)
        for cnt in l_cnts[:2]:
            area = cv2.contourArea(cnt)
            if area < total_px * 0.008:
                continue
            x, y, w, h = cv2.boundingRect(cnt)
            conf_pct = round(min(94.0, 65.0 + (area / canopy_px) * 120.0), 1)
            cv2.rectangle(annotated, (x, y), (x + w, y + h), color_bgr, 2)
            cv2.putText(annotated, f"{lbl} {int(conf_pct)}%", (x + 4, max(20, y - 6)),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, color_bgr, 2, cv2.LINE_AA)
            norm_x = round((x / img_w) * 100.0, 2)
            norm_y = round((y / img_h) * 100.0, 2)
            norm_w = round((w / img_w) * 100.0, 2)
            norm_h = round((h / img_h) * 100.0, 2)
            bounding_boxes.append({
                "x": norm_x, "y": norm_y, "width": norm_w, "height": norm_h,
                "label": lbl, "conf": conf_pct
            })
            lesions.append({
                "location": f"Region ({x}, {y}) - [{w}x{h}px]",
                "confidence": conf_pct,
                "disease": lbl,
                "boundingBox": {"x": norm_x, "y": norm_y, "width": norm_w, "height": norm_h}
            })

    annotated_b64 = None
    ok, buf = cv2.imencode(".jpg", annotated, [cv2.IMWRITE_JPEG_QUALITY, 80])
    if ok:
        annotated_b64 = f"data:image/jpeg;base64,{base64.b64encode(buf).decode('utf-8')}"

    top_conf = detections[0]["confidence_pct"] if detections else 88.0
    return {
        "success": True,
        "inference_ms": round((time.time() - start) * 1000, 1),
        "crop_name": crop_name,
        "disease": primary_disease,
        "disease_name": primary_disease,
        "confidence": top_conf,
        "confidence_score": top_conf,
        "health_index": health_index,
        "health_score": f"{health_index}/100",
        "disease_risk": disease_risk,
        "severity_level": severity_level,
        "diagnosis": f"{primary_disease} (Canopy coverage {round(green_ratio * 100, 1)}%)",
        "analysis": f"Foliar analysis measured {round(100 - stress_pct, 1)}% healthy chlorophyll, {round(yellow_pct, 1)}% chlorosis, and {round(brown_pct, 1)}% necrotic tissue.",
        "treatment_advice": treatment_advice,
        "lesions": lesions,
        "bounding_boxes": bounding_boxes,
        "detections": detections,
        "annotated_image": annotated_b64,
        "isMock": False,
        "model_ready": True
    }


def process_pil_image(image: Image.Image, crop_name: Optional[str] = None, ai_type: str = "pest"):
    # Strictly separate Plant Health detection from the IP102 Pest YOLO11 model
    if ai_type != "pest":
        return analyze_plant_canopy_cv(image, crop_name=crop_name)

    start = time.time()
    img_w, img_h = image.size

    results = model.predict(
        source=image,
        imgsz=IMG_SIZE,
        conf=CONF_THRESHOLD,
        iou=0.45,
        agnostic_nms=True,
        verbose=False,
    )[0]

    detections = []
    lesions = []
    bounding_boxes = []

    if results.boxes is not None:
        for box in results.boxes:
            cls_id = int(box.cls.item())
            conf_val = float(box.conf.item())
            xyxy = [round(v, 1) for v in box.xyxy[0].tolist()]
            raw_name = CLASS_NAMES.get(cls_id, f"Class_{cls_id}")
            formatted_name = format_disease_name(raw_name)
            conf_pct = round(conf_val * 100, 1)

            x1, y1, x2, y2 = xyxy
            norm_x = round(max(0, min(100, (x1 / img_w) * 100)), 2)
            norm_y = round(max(0, min(100, (y1 / img_h) * 100)), 2)
            norm_w = round(max(0, min(100, ((x2 - x1) / img_w) * 100)), 2)
            norm_h = round(max(0, min(100, ((y2 - y1) / img_h) * 100)), 2)

            bbox_obj = {
                "x": norm_x,
                "y": norm_y,
                "width": norm_w,
                "height": norm_h,
                "pixel_coords": [int(x1), int(y1), int(x2), int(y2)]
            }

            detections.append({
                "class_id": cls_id,
                "class_name": formatted_name,
                "raw_name": raw_name,
                "confidence": conf_val,
                "confidence_pct": conf_pct,
                "bbox": xyxy,
            })

            lesions.append({
                "location": f"Region ({int(x1)}, {int(y1)}) - [{int(x2 - x1)}x{int(y2 - y1)}px]",
                "confidence": conf_pct,
                "disease": formatted_name,
                "boundingBox": bbox_obj
            })

            bounding_boxes.append({
                "x": norm_x,
                "y": norm_y,
                "width": norm_w,
                "height": norm_h,
                "label": formatted_name,
                "conf": conf_pct
            })

    # Sort strongest first
    detections.sort(key=lambda d: d["confidence"], reverse=True)
    lesions.sort(key=lambda d: d["confidence"], reverse=True)

    pest_count = len(detections)

    annotated_b64 = None
    try:
        annotated_bgr = results.plot()
        success, buffer = cv2.imencode(".jpg", annotated_bgr)
        if success:
            annotated_b64 = f"data:image/jpeg;base64,{base64.b64encode(buffer).decode('utf-8')}"
    except Exception as e:
        print(f"Annotation plot warning: {e}")

    inference_ms = round((time.time() - start) * 1000, 1)

    if ai_type == "pest":
        if pest_count > 0:
            top = detections[0]
            detected_pest = top["class_name"]
            confidence = top["confidence_pct"]
            severity_level = "HIGH" if pest_count >= 3 or confidence > 85 else "MEDIUM"
            agronomy = generate_agronomic_analysis(detected_pest, confidence, pest_count, None)
            treatment_action = agronomy["treatment"]
        else:
            detected_pest = None
            confidence = None
            severity_level = "LOW"
            treatment_action = "No pests detected. Maintain regular canopy inspection."

        return {
            "success": True,
            "inference_ms": inference_ms,
            "target_crop": crop_name,
            "detected_pest": detected_pest,
            "pest_count": pest_count,
            "ai_confidence": confidence,
            "severity_level": severity_level,
            "recommended_action": treatment_action,
            "bounding_boxes": bounding_boxes,
            "boxes": bounding_boxes,
            "detections": detections,
            "annotated_image": annotated_b64,
            "detected_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            "isMock": False,
            "model_ready": True
        }
    else: # plant / disease
        if pest_count > 0:
            top = detections[0]
            primary_disease = top["class_name"]
            confidence = top["confidence_pct"]
            health_index = max(20, min(95, round(100 - (pest_count * 12 + (confidence / 100.0) * 20))))
            disease_risk = "HIGH" if confidence > 75 or pest_count >= 2 else "MEDIUM"
            severity_level = "HIGH" if pest_count >= 3 or confidence > 85 else "MEDIUM"
            agronomy = generate_agronomic_analysis(primary_disease, confidence, pest_count, health_index)
            treatment_advice = agronomy["treatment"]
        else:
            primary_disease = None
            confidence = None
            health_index = None
            disease_risk = None
            severity_level = None
            agronomy = generate_agronomic_analysis("", 0.0, 0, None)
            treatment_advice = agronomy["treatment"]

        return {
            "success": True,
            "inference_ms": inference_ms,
            "crop_name": crop_name,
            "disease": primary_disease,
            "disease_name": primary_disease,
            "confidence": confidence,
            "confidence_score": confidence,
            "health_index": health_index,
            "health_score": f"{health_index}/100" if health_index is not None else None,
            "disease_risk": disease_risk,
            "severity_level": severity_level,
            "diagnosis": agronomy["diagnosis"],
            "analysis": agronomy["analysis"],
            "treatment_advice": treatment_advice,
            "lesions": lesions,
            "bounding_boxes": bounding_boxes,
            "annotated_image": annotated_b64,
            "isMock": False,
            "model_ready": True
        }


@app.get("/health")
def health():
    return {
        "status": "online",
        "model": "YOLO11-102Class-PlantPathology",
        "classes_count": len(CLASS_NAMES),
        "weights": str(MODEL_PATH.name)
    }


@app.post("/predict")
async def predict(file: UploadFile = File(...), x_ai_key: Optional[str] = Header(default=None)):
    verify_ai_key(x_ai_key)
    image_bytes = await file.read()
    image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    return process_pil_image(image, ai_type="pest")


@app.post("/predict/base64")
async def predict_base64(payload: Base64PredictRequest, x_ai_key: Optional[str] = Header(default=None)):
    verify_ai_key(x_ai_key)
    b64_str = payload.image
    if "," in b64_str:
        b64_str = b64_str.split(",", 1)[1]
    image_bytes = base64.b64decode(b64_str)
    image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    return process_pil_image(image, crop_name=payload.cropName or None, ai_type=payload.ai_type or "pest")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)

