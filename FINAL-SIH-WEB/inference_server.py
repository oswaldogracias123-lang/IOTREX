import base64
import binascii
import hmac
import io
import os
import platform
import threading
import time
from pathlib import Path
from typing import Optional

import anyio
import cv2
import numpy as np
from fastapi import FastAPI, File, UploadFile, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from PIL import Image, ImageOps, UnidentifiedImageError
from ultralytics import YOLO

Image.MAX_IMAGE_PIXELS = 25_000_000
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
INFERENCE_LOCK = threading.Lock()

def _resolve_model_path(stem: str) -> tuple[Path, bool]:
    base_dir = Path(__file__).parent
    ncnn_dir = base_dir / f"{stem}_ncnn_model"
    pt_file = base_dir / f"{stem}.pt"
    prefer_ncnn = (
        os.getenv("IOTREX_PREFER_NCNN", "").strip().lower() in ("1", "true", "yes")
        or platform.machine().lower() in ("aarch64", "armv7l", "arm64_rpi")
        or not pt_file.exists()
    )
    if prefer_ncnn and ncnn_dir.exists():
        return ncnn_dir, True
    return pt_file, False


MODEL_PATH, MODEL_IS_NCNN = _resolve_model_path("best")
PLANT_MODEL_PATH, PLANT_IS_NCNN = _resolve_model_path("plant")
ENDANGERED_MODEL_PATH, ENDANGERED_IS_NCNN = _resolve_model_path("endangered")
INFERENCE_BACKEND = "ncnn" if MODEL_IS_NCNN else "pytorch"
CONF_THRESHOLD = 0.28
PLANT_CONF_THRESHOLD = 0.35
ENDANGERED_SPECIES_MIN_CONF = 0.55
IMG_SIZE = 640
PLANT_IMG_SIZE = 640
AI_SERVER_KEY = os.getenv("AI_SERVER_KEY", "").strip()
ALLOWED_ORIGINS = [
    o.strip() for o in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,https://iotrex.in,https://www.iotrex.in,https://iotrex-web.vercel.app,https://iotrex.onrender.com"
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

print(f"Loading YOLO11 pest model ({INFERENCE_BACKEND}) from {MODEL_PATH}...")
model = YOLO(str(MODEL_PATH), task="detect")
CLASS_NAMES = model.names   # dict: {0: "...", ...}
print(f"Pest model loaded successfully. {len(CLASS_NAMES)} classes available.")

plant_model = None
PLANT_CLASS_NAMES = {}
if PLANT_MODEL_PATH.exists():
    print(f"Loading YOLO11 PlantDoc model ({'ncnn' if PLANT_IS_NCNN else 'pytorch'}) from {PLANT_MODEL_PATH}...")
    plant_model = YOLO(str(PLANT_MODEL_PATH), task="detect")
    PLANT_CLASS_NAMES = plant_model.names
    print(f"PlantDoc model loaded successfully. {len(PLANT_CLASS_NAMES)} classes available.")

endangered_model = None
ENDANGERED_CLASS_NAMES = {}
if ENDANGERED_MODEL_PATH.exists():
    print(f"Loading YOLO11 Endangered Flora model ({'ncnn' if ENDANGERED_IS_NCNN else 'pytorch'}) from {ENDANGERED_MODEL_PATH}...")
    endangered_model = YOLO(str(ENDANGERED_MODEL_PATH), task="detect")
    ENDANGERED_CLASS_NAMES = endangered_model.names
    print(f"Endangered Flora model loaded successfully. {len(ENDANGERED_CLASS_NAMES)} classes available.")

ENDANGERED_IUCN_META = {
    "Santalum_album": ("Indian Sandalwood", "Santalum album", "Vulnerable (VU)"),
    "Pterocarpus_santalinus": ("Red Sanders", "Pterocarpus santalinus", "Endangered (EN)"),
    "Rauvolfia_serpentina": ("Sarpagandha", "Rauvolfia serpentina", "Endangered (EN)"),
    "Aquilaria_malaccensis": ("Agarwood", "Aquilaria malaccensis", "Critically Endangered (CR)"),
    "Nepenthes_khasiana": ("Indian Pitcher Plant", "Nepenthes khasiana", "Endangered (EN)"),
    "Saussurea_costus": ("Kuth / Costus", "Saussurea costus", "Critically Endangered (CR)"),
    "Gloriosa_superba": ("Flame Lily", "Gloriosa superba", "Endangered (Regional)"),
    "Nardostachys_jatamansi": ("Jatamansi", "Nardostachys jatamansi", "Critically Endangered (CR)"),
    "Chlorophytum_borivilianum": ("Safed Musli", "Chlorophytum borivilianum", "Critically Endangered (CR)"),
    "Cycas_beddomei": ("Beddome's Cycad", "Cycas beddomei", "Endangered (EN)"),
    "Vanda_coerulea": ("Blue Vanda Orchid", "Vanda coerulea", "Endangered (EN)"),
    "Taxus_wallichiana": ("Himalayan Yew", "Taxus wallichiana", "Endangered (EN)"),
}

HEALTHY_PLANTDOC_CLASSES = {
    "apple leaf", "bell_pepper leaf", "blueberry leaf", "cherry leaf",
    "peach leaf", "potato leaf", "raspberry leaf", "soyabean leaf",
    "strawberry leaf", "tomato leaf", "grape leaf"
}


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


def _auto_white_balance_grow_light(image: Image.Image) -> Image.Image:
    """
    Neutralizes heavy blue/purple/red LED grow-light color casts (Gray-World white balance)
    so YOLO11 and OpenCV ExG foliage analysis can accurately detect leaves under grow lights.
    Leaves normally-lit daylight images untouched.
    """
    arr = np.array(image, dtype=np.float32)
    if arr.ndim != 3 or arr.shape[2] < 3:
        return image
    r_mean, g_mean, b_mean = float(arr[:, :, 0].mean()), float(arr[:, :, 1].mean()), float(arr[:, :, 2].mean())
    if (b_mean - g_mean) > 12.0 or (r_mean - g_mean) > 18.0:
        avg = (r_mean + g_mean + b_mean) / 3.0
        balanced = np.empty_like(arr)
        balanced[:, :, 0] = np.clip(arr[:, :, 0] * (avg / max(r_mean, 1.0)), 0, 255)
        balanced[:, :, 1] = np.clip(arr[:, :, 1] * (avg / max(g_mean, 1.0)), 0, 255)
        balanced[:, :, 2] = np.clip(arr[:, :, 2] * (avg / max(b_mean, 1.0)), 0, 255)
        return Image.fromarray(balanced.astype(np.uint8))
    return image


def analyze_plant_canopy_cv(image: Image.Image, crop_name: Optional[str] = None):
    """
    Dedicated Plant-Only Computer Vision detector (strictly separated from the IP102 pest model).
    Detects plant canopy foliage, chlorophyll health, chlorosis (yellowing), and necrotic lesions.
    Returns NULL / empty detections when no real plant foliage is in view.
    """
    start = time.time()
    work_img = _auto_white_balance_grow_light(image)
    if max(work_img.size) > 640:
        work_img = work_img.copy()
        work_img.thumbnail((640, 640), Image.Resampling.LANCZOS)
    rgb = np.array(work_img)
    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
    img_h, img_w = bgr.shape[:2]
    total_px = float(max(1, img_h * img_w))

    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)

    # 1. Strict real chlorophyll green mask (OpenCV H: 40-86 = true green; excludes yellow lamps/walls H: 20-38)
    hsv_green = cv2.inRange(hsv, np.array([40, 55, 40]), np.array([86, 255, 255]))
    # Scientific Excess Green Index (ExG = 2G - R - B > 22, G > R + 12, G > B + 10)
    # Rejects 100% of warm yellow lights, beige walls, wood, and skin where R >= G!
    b_ch, g_ch, r_ch = cv2.split(bgr.astype(np.int16))
    exg = (2 * g_ch) - r_ch - b_ch
    exg_mask = ((exg > 22) & ((g_ch - r_ch) > 12) & ((g_ch - b_ch) > 10)).astype(np.uint8) * 255
    green_mask = cv2.bitwise_and(hsv_green, exg_mask)

    # 2. Chlorotic / yellowing leaf mask (only valid strictly adjacent to verified ExG green foliage)
    yellow_mask = cv2.inRange(hsv, np.array([20, 60, 65]), np.array([38, 255, 255]))
    # 3. Necrotic / brown blight spots (only valid inside verified plant canopy region)
    brown_mask = cv2.inRange(hsv, np.array([6, 55, 30]), np.array([18, 230, 150]))

    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    green_clean = cv2.morphologyEx(green_mask, cv2.MORPH_OPEN, kernel)
    green_clean = cv2.morphologyEx(green_clean, cv2.MORPH_CLOSE, kernel)

    green_px = int(cv2.countNonZero(green_clean))
    green_ratio = green_px / total_px

    # Texture check on green region (flat painted walls have very low Laplacian variance; real leaves have veins/edges)
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    lap_var = float(cv2.Laplacian(gray, cv2.CV_64F).var()) if green_px > 0 else 0.0

    bounding_boxes = []
    detections = []
    lesions = []
    annotated = bgr.copy()

    # Strict plant-presence gate: require >= 6% true ExG chlorophyll green + real foliage texture
    if green_ratio < 0.06 or lap_var < 15.0:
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
    ok, buf = cv2.imencode(".jpg", annotated, [cv2.IMWRITE_JPEG_QUALITY, 72])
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


def _extract_yolo_boxes(results, class_names, img_w, img_h):
    detections = []
    bounding_boxes = []
    lesions = []
    if results.boxes is not None:
        for box in results.boxes:
            cls_id = int(box.cls.item())
            conf_val = float(box.conf.item())
            xyxy = [round(v, 1) for v in box.xyxy[0].tolist()]
            raw_name = class_names.get(cls_id, f"Class_{cls_id}")
            formatted_name = format_disease_name(raw_name)
            conf_pct = round(conf_val * 100, 1)

            x1, y1, x2, y2 = xyxy
            norm_x = round(max(0, min(100, (x1 / img_w) * 100)), 2)
            norm_y = round(max(0, min(100, (y1 / img_h) * 100)), 2)
            norm_w = round(max(0, min(100, ((x2 - x1) / img_w) * 100)), 2)
            norm_h = round(max(0, min(100, ((y2 - y1) / img_h) * 100)), 2)

            detections.append({
                "class_id": cls_id,
                "class_name": formatted_name,
                "raw_name": raw_name,
                "confidence": conf_val,
                "confidence_pct": conf_pct,
                "bbox": xyxy,
            })
            bounding_boxes.append({
                "x": norm_x, "y": norm_y, "width": norm_w, "height": norm_h,
                "label": formatted_name, "conf": conf_pct
            })
            lesions.append({
                "location": f"Region ({int(x1)}, {int(y1)}) - [{int(x2 - x1)}x{int(y2 - y1)}px]",
                "confidence": conf_pct,
                "disease": formatted_name,
                "boundingBox": {"x": norm_x, "y": norm_y, "width": norm_w, "height": norm_h}
            })
    detections.sort(key=lambda d: d["confidence"], reverse=True)
    return detections, bounding_boxes, lesions


def _draw_clean_boxes(image: Image.Image, detections: list, mode: str = "pest"):
    """
    Draws crisp, pixel-locked bounding boxes with smart collision-avoiding label pills
    so multiple clustered pests or plants NEVER overlap each other's text.
    """
    try:
        bgr = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
        img_h, img_w = bgr.shape[:2]
        placed_labels = []  # list of (lx1, ly1, lx2, ly2)

        def overlaps(rect, others):
            ax1, ay1, ax2, ay2 = rect
            for bx1, by1, bx2, by2 in others:
                if ax1 < bx2 + 3 and ax2 + 3 > bx1 and ay1 < by2 + 3 and ay2 + 3 > by1:
                    return True
            return False

        font = cv2.FONT_HERSHEY_SIMPLEX
        font_scale = max(0.42, min(0.62, img_w / 1150.0))
        thickness = max(1, int(round(font_scale * 2.5)))
        box_thick = max(2, int(round(img_w / 320.0)))

        for idx, det in enumerate(detections):
            bbox = det.get("bbox")
            if not bbox or len(bbox) != 4:
                continue
            x1, y1, x2, y2 = [int(round(v)) for v in bbox]
            x1, y1 = max(0, x1), max(0, y1)
            x2, y2 = min(img_w - 1, x2), min(img_h - 1, y2)

            lbl_name = det.get("class_name") or det.get("label") or "Detected"
            conf_pct = int(round(det.get("confidence_pct") or (det.get("confidence", 0) * 100)))
            text = f"#{idx + 1} {lbl_name} {conf_pct}%"

            if mode == "pest":
                color = (48, 59, 239)  # vivid red (BGR)
            else:
                raw_low = (det.get("raw_name") or lbl_name).lower()
                is_healthy = raw_low in HEALTHY_PLANTDOC_CLASSES or ("healthy" in raw_low)
                color = (94, 197, 34) if is_healthy else (11, 158, 245)  # emerald or amber

            cv2.rectangle(bgr, (x1, y1), (x2, y2), color, box_thick)

            (tw, th), baseline = cv2.getTextSize(text, font, font_scale, thickness)
            pad_x, pad_y = 6, 4
            pill_w = tw + pad_x * 2
            pill_h = th + pad_y * 2

            # Try candidate label positions: above box, inside top, below box, then stagger upward/downward
            candidates = [
                (x1, y1 - pill_h - 2),
                (x1, y1 + 2),
                (x1, y2 + 2),
                (max(0, x2 - pill_w), y1 - pill_h - 2),
                (max(0, x2 - pill_w), y2 + 2),
            ]
            chosen = None
            for cx, cy in candidates:
                cx = max(2, min(img_w - pill_w - 2, cx))
                cy = max(2, min(img_h - pill_h - 2, cy))
                rect = (cx, cy, cx + pill_w, cy + pill_h)
                if not overlaps(rect, placed_labels):
                    chosen = rect
                    break

            if chosen is None:
                # Stagger vertically until a free slot is found
                cx = max(2, min(img_w - pill_w - 2, x1))
                cy = max(2, y1 - pill_h - 2)
                for step in range(1, 12):
                    for try_y in (cy - step * (pill_h + 3), cy + step * (pill_h + 3)):
                        if 2 <= try_y <= img_h - pill_h - 2:
                            rect = (cx, try_y, cx + pill_w, try_y + pill_h)
                            if not overlaps(rect, placed_labels):
                                chosen = rect
                                break
                    if chosen:
                        break
                if chosen is None:
                    chosen = (cx, max(2, min(img_h - pill_h - 2, cy)), cx + pill_w, max(2, min(img_h - pill_h - 2, cy)) + pill_h)

            placed_labels.append(chosen)
            lx1, ly1, lx2, ly2 = chosen
            cv2.rectangle(bgr, (lx1, ly1), (lx2, ly2), color, -1)
            cv2.putText(bgr, text, (lx1 + pad_x, ly2 - pad_y - 1), font, font_scale, (255, 255, 255), thickness, cv2.LINE_AA)

        ok, buf = cv2.imencode(".jpg", bgr, [cv2.IMWRITE_JPEG_QUALITY, 78])
        if ok:
            return f"data:image/jpeg;base64,{base64.b64encode(buf).decode('utf-8')}"
    except Exception as e:
        print(f"Clean box draw warning: {e}")
    return None


def _encode_annotated_results(results, image: Optional[Image.Image] = None, detections: Optional[list] = None, mode: str = "plant"):
    if image is not None and detections:
        drawn = _draw_clean_boxes(image, detections, mode=mode)
        if drawn:
            return drawn
    try:
        annotated_bgr = results.plot()
        ok, buf = cv2.imencode(".jpg", annotated_bgr, [cv2.IMWRITE_JPEG_QUALITY, 75])
        if ok:
            return f"data:image/jpeg;base64,{base64.b64encode(buf).decode('utf-8')}"
    except Exception:
        pass
    return None


def analyze_unified_plant_yolo(image: Image.Image, crop_name: Optional[str] = None):
    """
    Option B: Smart Confidence-Ranked Unified Engine combining plant.pt (29 PlantDoc classes)
    + endangered.pt (12 IUCN Endangered Indian flora + 6 universal disease symptoms).
    Falls back to OpenCV canopy health analysis if neither YOLO model detects a known class.
    """
    if plant_model is None and endangered_model is None:
        return analyze_plant_canopy_cv(image, crop_name=crop_name)

    start = time.time()
    infer_image = _auto_white_balance_grow_light(image)
    img_w, img_h = infer_image.size

    plant_res, plant_dets, plant_boxes, plant_lesions = None, [], [], []
    if plant_model is not None:
        plant_res = plant_model.predict(
            source=infer_image, imgsz=PLANT_IMG_SIZE, conf=PLANT_CONF_THRESHOLD, iou=0.45, agnostic_nms=True, verbose=False
        )[0]
        plant_dets, plant_boxes, plant_lesions = _extract_yolo_boxes(plant_res, PLANT_CLASS_NAMES, img_w, img_h)

    end_res, end_dets, end_boxes, end_lesions = None, [], [], []
    if endangered_model is not None:
        end_res = endangered_model.predict(
            source=infer_image, imgsz=PLANT_IMG_SIZE, conf=PLANT_CONF_THRESHOLD, iou=0.45, agnostic_nms=True, verbose=False
        )[0]
        end_dets, end_boxes, end_lesions = _extract_yolo_boxes(end_res, ENDANGERED_CLASS_NAMES, img_w, img_h)

    end_species_dets = [d for d in end_dets if not d["raw_name"].startswith("Disease_")]
    end_disease_dets = [d for d in end_dets if d["raw_name"].startswith("Disease_")]

    top_plant = plant_dets[0] if plant_dets else None
    top_end_species = end_species_dets[0] if end_species_dets else None
    top_end_disease = end_disease_dets[0] if end_disease_dets else None

    # Smart Confidence-Ranked Selection:
    # Choose Endangered Flora if strong endangered species match (>=0.55) beats or nearly ties plant.pt
    use_endangered = (
        top_end_species is not None
        and top_end_species["confidence"] >= ENDANGERED_SPECIES_MIN_CONF
        and (top_plant is None or top_end_species["confidence"] >= top_plant["confidence"] - 0.05)
    )

    if use_endangered:
        raw_sp = top_end_species["raw_name"]
        common, sci, iucn = ENDANGERED_IUCN_META.get(raw_sp, (top_end_species["class_name"], raw_sp.replace("_", " "), "Protected Species"))
        detected_crop = f"{common} ({sci}) [IUCN: {iucn}]"
        conf_pct = top_end_species["confidence_pct"]

        if top_end_disease and top_end_disease["confidence"] >= 0.40:
            disease_label = top_end_disease["class_name"]
            health_index = max(35, min(80, round(85 - top_end_disease["confidence"] * 40)))
            disease_risk = "HIGH" if top_end_disease["confidence"] >= 0.65 else "MEDIUM"
            treatment_advice = (
                f"Conservation Alert ({iucn}): {disease_label} detected on {common}. "
                "Use gentle organic bio-control (Neem extract 1–2% or Trichoderma) and avoid harsh synthetic chemicals."
            )
        else:
            disease_label = f"Healthy {common} [{iucn}]"
            health_index = 94
            disease_risk = "LOW"
            treatment_advice = (
                f"IUCN Conservation Specimen ({iucn}) detected with {conf_pct}% confidence. "
                "Foliage appears healthy. Maintain native shade/humidity and protect from over-harvesting."
            )

        return {
            "success": True,
            "inference_ms": round((time.time() - start) * 1000, 1),
            "model_source": "endangered.pt",
            "is_endangered": True,
            "iucn_status": iucn,
            "crop_name": detected_crop,
            "disease": disease_label,
            "disease_name": disease_label,
            "confidence": conf_pct,
            "confidence_score": conf_pct,
            "health_index": health_index,
            "health_score": f"{health_index}/100",
            "disease_risk": disease_risk,
            "severity_level": disease_risk,
            "diagnosis": f"Endangered Flora Identified: {detected_crop}",
            "analysis": f"Unified AI matched IUCN protected species {common} ({sci}) at {conf_pct}% confidence.",
            "treatment_advice": treatment_advice,
            "lesions": end_lesions,
            "bounding_boxes": end_boxes,
            "detections": end_dets,
            "detected_count": len(end_dets),
            "annotated_image": _encode_annotated_results(end_res, image=image, detections=end_dets, mode="plant"),
            "isMock": False,
            "model_ready": True
        }

    if top_plant is not None:
        raw_lbl = top_plant["raw_name"].strip()
        raw_lower = raw_lbl.lower()
        is_healthy = raw_lower in HEALTHY_PLANTDOC_CLASSES
        unique_crops = list(dict.fromkeys(format_disease_name(d["raw_name"].split()[0].replace("_", " ")) for d in plant_dets))
        crop_prefix = ", ".join(unique_crops[:3]) if unique_crops else format_disease_name(raw_lbl.split()[0].replace("_", " "))
        unique_diseases = list(dict.fromkeys(d["class_name"] for d in plant_dets))
        conf_pct = top_plant["confidence_pct"]

        # Extra safety net: if plant.pt says healthy leaf, check if endangered.pt spotted a strong universal disease
        if is_healthy and top_end_disease and top_end_disease["confidence"] >= 0.55:
            primary_disease = f"{crop_prefix} — {top_end_disease['class_name']}"
            health_index = max(40, min(80, round(85 - top_end_disease["confidence"] * 38)))
            disease_risk = "MEDIUM"
            treatment_advice = "Isolate symptomatic leaves, improve canopy ventilation, and apply 2% Neem oil or Trichoderma bio-fungicide."
        elif is_healthy and len(unique_diseases) == 1:
            primary_disease = f"Healthy {crop_prefix} Leaf"
            health_index = max(85, min(98, round(86 + top_plant["confidence"] * 12)))
            disease_risk = "LOW"
            treatment_advice = f"{crop_prefix} foliage looks healthy ({conf_pct}% confidence). Maintain regular drip irrigation and bi-weekly Jeevamrut."
        else:
            primary_disease = ", ".join(unique_diseases[:3])
            health_index = max(25, min(75, round(82 - top_plant["confidence"] * 45)))
            disease_risk = "HIGH" if conf_pct >= 65 or len(plant_dets) >= 2 else "MEDIUM"
            agronomy = generate_agronomic_analysis(primary_disease, conf_pct, len(plant_dets), health_index)
            treatment_advice = agronomy["treatment"]

        return {
            "success": True,
            "inference_ms": round((time.time() - start) * 1000, 1),
            "model_source": "plant.pt",
            "is_endangered": False,
            "crop_name": crop_name or crop_prefix,
            "disease": primary_disease,
            "disease_name": primary_disease,
            "detected_count": len(plant_dets),
            "confidence": conf_pct,
            "confidence_score": conf_pct,
            "health_index": health_index,
            "health_score": f"{health_index}/100",
            "disease_risk": disease_risk,
            "severity_level": disease_risk,
            "diagnosis": f"{primary_disease} ({len(plant_dets)} detected, {conf_pct}% match)",
            "analysis": f"PlantDoc YOLO11n identified {crop_prefix} canopy across {len(plant_dets)} region(s) at {conf_pct}% confidence.",
            "treatment_advice": treatment_advice,
            "lesions": plant_lesions,
            "bounding_boxes": plant_boxes,
            "detections": plant_dets,
            "annotated_image": _encode_annotated_results(plant_res, image=image, detections=plant_dets, mode="plant"),
            "isMock": False,
            "model_ready": True
        }

    if top_end_disease is not None and top_end_disease["confidence"] >= 0.42:
        conf_pct = top_end_disease["confidence_pct"]
        primary_disease = top_end_disease["class_name"]
        health_index = max(35, min(78, round(82 - top_end_disease["confidence"] * 40)))
        disease_risk = "HIGH" if conf_pct >= 65 else "MEDIUM"
        return {
            "success": True,
            "inference_ms": round((time.time() - start) * 1000, 1),
            "model_source": "endangered.pt",
            "is_endangered": False,
            "crop_name": crop_name,
            "disease": primary_disease,
            "disease_name": primary_disease,
            "detected_count": len(end_dets),
            "confidence": conf_pct,
            "confidence_score": conf_pct,
            "health_index": health_index,
            "health_score": f"{health_index}/100",
            "disease_risk": disease_risk,
            "severity_level": disease_risk,
            "diagnosis": f"{primary_disease} ({conf_pct}% match)",
            "analysis": f"Universal pathology model detected {primary_disease} at {conf_pct}% confidence.",
            "treatment_advice": "Prune affected leaves, avoid evening overhead watering, and apply organic Neem oil (2%) or Copper bio-fungicide.",
            "lesions": end_lesions,
            "bounding_boxes": end_boxes,
            "detections": end_dets,
            "annotated_image": _encode_annotated_results(end_res, image=image, detections=end_dets, mode="plant"),
            "isMock": False,
            "model_ready": True
        }

    # Neither YOLO model detected a known class -> fall back cleanly to OpenCV Canopy Health analyzer
    return analyze_plant_canopy_cv(image, crop_name=crop_name)


def process_pil_image(image: Image.Image, crop_name: Optional[str] = None, ai_type: str = "pest"):
    # Strictly separate Plant Health Unified Engine (plant.pt + endangered.pt) from IP102 Pest YOLO11 (best.pt)
    if ai_type != "pest":
        return analyze_unified_plant_yolo(image, crop_name=crop_name)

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

    annotated_b64 = _draw_clean_boxes(image, detections, mode="pest") if pest_count > 0 else None
    if annotated_b64 is None:
        try:
            bgr_raw = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
            success, buffer = cv2.imencode(".jpg", bgr_raw, [cv2.IMWRITE_JPEG_QUALITY, 75])
            if success:
                annotated_b64 = f"data:image/jpeg;base64,{base64.b64encode(buffer).decode('utf-8')}"
        except Exception as e:
            print(f"Annotation plot warning: {e}")

    inference_ms = round((time.time() - start) * 1000, 1)

    if pest_count > 0:
        top = detections[0]
        unique_pests = list(dict.fromkeys(d["class_name"] for d in detections))
        detected_pest = ", ".join(unique_pests[:3])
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


@app.get("/health")
def health():
    return {
        "status": "online",
        "model": "YOLO11-Unified-Pest+PlantDoc+Endangered",
        "pest_classes": len(CLASS_NAMES),
        "plant_classes": len(PLANT_CLASS_NAMES),
        "endangered_classes": len(ENDANGERED_CLASS_NAMES),
        "weights": {
            "pest": str(MODEL_PATH.name),
            "plant": str(PLANT_MODEL_PATH.name) if plant_model else None,
            "endangered": str(ENDANGERED_MODEL_PATH.name) if endangered_model else None,
        }
    }


def _decode_safe_image(image_bytes: bytes) -> Image.Image:
    if not image_bytes or len(image_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413 if image_bytes and len(image_bytes) > MAX_UPLOAD_BYTES else 400,
            detail="Image payload is empty or exceeds 10 MB limit"
        )
    try:
        with io.BytesIO(image_bytes) as bio, Image.open(bio) as raw_img:
            transposed = ImageOps.exif_transpose(raw_img)
            rgb_img = transposed.convert("RGB")
            if max(rgb_img.size) > 1920:
                rgb_img.thumbnail((1920, 1920), Image.Resampling.LANCZOS)
            return rgb_img
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as exc:
        raise HTTPException(status_code=400, detail=f"Invalid or corrupt image: {exc}")


def _run_locked_inference(image: Image.Image, crop_name: Optional[str] = None, ai_type: str = "pest"):
    try:
        with INFERENCE_LOCK:
            return process_pil_image(image, crop_name=crop_name, ai_type=ai_type)
    finally:
        try:
            image.close()
        except Exception:
            pass


def _decode_and_infer_bytes(image_bytes: bytes, crop_name: Optional[str] = None, ai_type: str = "pest"):
    image = _decode_safe_image(image_bytes)
    return _run_locked_inference(image, crop_name=crop_name, ai_type=ai_type)


def _decode_and_infer_base64(b64_str: str, crop_name: Optional[str] = None, ai_type: str = "pest"):
    if "," in b64_str:
        b64_str = b64_str.split(",", 1)[1]
    try:
        image_bytes = base64.b64decode(b64_str, validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(status_code=400, detail="Malformed base64 image payload")
    return _decode_and_infer_bytes(image_bytes, crop_name=crop_name, ai_type=ai_type)


@app.post("/predict")
async def predict(file: UploadFile = File(...), x_ai_key: Optional[str] = Header(default=None)):
    verify_ai_key(x_ai_key)
    try:
        image_bytes = await file.read(MAX_UPLOAD_BYTES + 1)
    finally:
        await file.close()
    return await anyio.to_thread.run_sync(_decode_and_infer_bytes, image_bytes, None, "pest")


@app.post("/predict/base64")
async def predict_base64(payload: Base64PredictRequest, x_ai_key: Optional[str] = Header(default=None)):
    verify_ai_key(x_ai_key)
    b64_str = payload.image or ""
    if len(b64_str) > 14_000_000:
        raise HTTPException(status_code=413, detail="Base64 image exceeds maximum allowed size")
    return await anyio.to_thread.run_sync(
        _decode_and_infer_base64, b64_str, payload.cropName or None, payload.ai_type or "pest"
    )


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", "8001"))
    uvicorn.run(app, host="0.0.0.0", port=port)

