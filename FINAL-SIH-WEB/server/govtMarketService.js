// Official Govt. of India Agricultural Market & Costing Service
// Primary Live Source: AGMARKNET via data.gov.in Open API (resource 9ef84268-d588-465a-a308-a864a43d0070)
// Official Benchmarks: CACP MSP (2025-26) & Dept. of Fertilizers Official MRPs (fert.nic.in)

const AGMARKNET_RESOURCE_ID = '9ef84268-d588-465a-a308-a864a43d0070';

// Crops extracted from trained plant.pt (PlantDoc YOLO11n) + major Indian farmer crops
const OFFICIAL_CROP_BENCHMARKS = [
    { id: 'tomato', name: 'Tomato', hi: 'टमाटर', mr: 'टोमॅटो', commodity: 'Tomato', inPlantModel: true, modalPriceKg: 26, mspKg: null, defaultYieldKg: 2500, season: 'Rabi', market: 'Pune / Nashik APMC' },
    { id: 'bell_pepper', name: 'Bell Pepper (Capsicum)', hi: 'शिमला मिर्च', mr: 'ढोबळी मिरची', commodity: 'Capsicum', inPlantModel: true, modalPriceKg: 48, mspKg: null, defaultYieldKg: 1800, season: 'Rabi', market: 'Pune APMC' },
    { id: 'green_chilli', name: 'Green Chilli', hi: 'हरी मिर्च', mr: 'हिरवी मिरची', commodity: 'Green Chilli', inPlantModel: false, modalPriceKg: 42, mspKg: null, defaultYieldKg: 1600, season: 'Rabi', market: 'Nashik APMC' },
    { id: 'potato', name: 'Potato', hi: 'आलू', mr: 'बटाटा', commodity: 'Potato', inPlantModel: true, modalPriceKg: 22, mspKg: null, defaultYieldKg: 3200, season: 'Rabi', market: 'Agra / Pune APMC' },
    { id: 'corn', name: 'Corn (Maize)', hi: 'मक्का', mr: 'मका', commodity: 'Maize', inPlantModel: true, modalPriceKg: 24, mspKg: 22.25, defaultYieldKg: 2200, season: 'Kharif', market: 'Aurangabad APMC' },
    { id: 'soybean', name: 'Soybean', hi: 'सोयाबीन', mr: 'सोयाबीन', commodity: 'Soyabean', inPlantModel: true, modalPriceKg: 49, mspKg: 48.92, defaultYieldKg: 900, season: 'Kharif', market: 'Latur / Indore APMC' },
    { id: 'grape', name: 'Grapes', hi: 'अंगूर', mr: 'द्राक्षे', commodity: 'Grapes', inPlantModel: true, modalPriceKg: 75, mspKg: null, defaultYieldKg: 3500, season: 'Rabi', market: 'Nashik / Sangli APMC' },
    { id: 'apple', name: 'Apple', hi: 'सेब', mr: 'सफरचंद', commodity: 'Apple', inPlantModel: true, modalPriceKg: 95, mspKg: null, defaultYieldKg: 2800, season: 'Rabi', market: 'Azadpur / Shimla APMC' },
    { id: 'strawberry', name: 'Strawberry', hi: 'स्ट्रॉबेरी', mr: 'स्ट्रॉबेरी', commodity: 'Strawberry', inPlantModel: true, modalPriceKg: 160, mspKg: null, defaultYieldKg: 1200, season: 'Rabi', market: 'Mahabaleshwar / Pune' },
    { id: 'peach', name: 'Peach', hi: 'आड़ू', mr: 'पीच', commodity: 'Peach', inPlantModel: true, modalPriceKg: 85, mspKg: null, defaultYieldKg: 1800, season: 'Zaid', market: 'Azadpur APMC' },
    { id: 'cherry', name: 'Cherry', hi: 'चेरी', mr: 'चेरी', commodity: 'Cherry', inPlantModel: true, modalPriceKg: 190, mspKg: null, defaultYieldKg: 800, season: 'Zaid', market: 'Srinagar / Delhi APMC' },
    { id: 'squash', name: 'Squash / Pumpkin', hi: 'कद्दू / स्क्वैश', mr: 'भोपळा / स्क्वॅश', commodity: 'Pumpkin', inPlantModel: true, modalPriceKg: 18, mspKg: null, defaultYieldKg: 3000, season: 'Zaid', market: 'Vashi Mumbai APMC' },
    { id: 'blueberry', name: 'Blueberry', hi: 'ब्लूबेरी', mr: 'ब्लूबेरी', commodity: 'Blueberry', inPlantModel: true, modalPriceKg: 450, mspKg: null, defaultYieldKg: 450, season: 'Polyhouse', market: 'Mumbai / Pune Specialty' },
    { id: 'raspberry', name: 'Raspberry', hi: 'रास्पबेरी', mr: 'रास्पबेरी', commodity: 'Raspberry', inPlantModel: true, modalPriceKg: 420, mspKg: null, defaultYieldKg: 450, season: 'Polyhouse', market: 'Mumbai / Pune Specialty' },
    { id: 'onion', name: 'Onion', hi: 'प्याज', mr: 'कांदा', commodity: 'Onion', inPlantModel: false, modalPriceKg: 28, mspKg: null, defaultYieldKg: 3500, season: 'Rabi', market: 'Lasalgaon APMC' },
    { id: 'cotton', name: 'Cotton', hi: 'कपास', mr: 'कापूस', commodity: 'Cotton', inPlantModel: false, modalPriceKg: 75, mspKg: 75.21, defaultYieldKg: 800, season: 'Kharif', market: 'Akola / Nagpur APMC' }
];

// Official Govt. of India Dept. of Fertilizers MRPs (fert.nic.in) & Standard Indian Farm Input Costs
const OFFICIAL_INPUT_COSTS = [
    { id: 'urea', name: 'Urea (45 kg Bag — Govt. MRP)', hi: 'यूरिया (45 किलो बैग — सरकारी MRP)', mr: 'युरिया (४५ किलो गोणी — सरकारी दर)', category: 'Fertilizer', price: 242, source: 'Dept. of Fertilizers (GoI)' },
    { id: 'dap', name: 'DAP 18-46-0 (50 kg Bag — Govt. MRP)', hi: 'डीएपी (50 किलो बैग — सरकारी MRP)', mr: 'डीएपी (५० किलो गोणी — सरकारी दर)', category: 'Fertilizer', price: 1350, source: 'Dept. of Fertilizers (GoI)' },
    { id: 'mop', name: 'MOP Potash (50 kg Bag)', hi: 'पोटाश MOP (50 किलो बैग)', mr: 'पोटाश MOP (५० किलो गोणी)', category: 'Fertilizer', price: 1700, source: 'Dept. of Fertilizers (GoI)' },
    { id: 'ssp', name: 'SSP Phosphate (50 kg Bag)', hi: 'सिंगल सुपर फॉस्फेट SSP (50 किलो)', mr: 'सिंगल सुपर फॉस्फेट SSP (५० किलो)', category: 'Fertilizer', price: 450, source: 'Dept. of Fertilizers (GoI)' },
    { id: 'npk19', name: 'NPK 19:19:19 Water Soluble (1 kg)', hi: 'एनपीके 19:19:19 घुलनशील (1 किलो)', mr: 'एनपीके १९:१९:१९ विद्राव्य (१ किलो)', category: 'Fertilizer', price: 120, source: 'IFFCO / Govt. Cooperative' },
    { id: 'neem_oil', name: 'Organic Neem Oil 2% (1 Litre)', hi: 'जैविक नीम तेल 2% (1 लीटर)', mr: 'सेंद्रिय निंबोळी तेल २% (१ लिटर)', category: 'Bio-Spray', price: 380, source: 'ICAR IPM Standard' },
    { id: 'trichoderma', name: 'Trichoderma Viride Bio-Fungicide (1 kg)', hi: 'ट्राइकोडर्मा जैव-फफूंदनाशी (1 किलो)', mr: 'ट्रायकोडर्मा जैव-बुरशीनाशक (१ किलो)', category: 'Bio-Spray', price: 220, source: 'ICAR Bio-Control' },
    { id: 'sticky_traps', name: 'Yellow & Blue Sticky Traps (Pack of 20)', hi: 'पीले और नीले चिपचिपे जाल (20 पैक)', mr: 'पिवळे व निळे चिकट सापळे (२० नग)', category: 'Bio-Spray', price: 320, source: 'IPM Standard' },
    { id: 'seeds_veg', name: 'Certified Hybrid Vegetable Seeds (1 Acre)', hi: 'प्रमाणित हाइब्रिड बीज (1 एकड़)', mr: 'प्रमाणित संकरित बियाणे (१ एकर)', category: 'Seeds', price: 2800, source: 'NSC / Mahabeej Govt. Rate' },
    { id: 'labor_day', name: 'Farm Labor (1 Person / Day)', hi: 'खेत मजदूरी (1 व्यक्ति / दिन)', mr: 'शेत मजुरी (१ माणूस / दिवस)', category: 'Labor', price: 500, source: 'State Agri Wage Benchmark' },
    { id: 'transport_trip', name: 'Mandi Tempo / Transport (1 Trip)', hi: 'मंडी परिवहन / टेम्पो (1 चक्कर)', mr: 'बाजार वाहतूक / टेम्पो (१ फेरी)', category: 'Transport', price: 800, source: 'Local APMC Standard' }
];

let cachedResponse = null;
let cachedAt = 0;
let cachedTtlMs = 15 * 60 * 1000;
let inFlightPromise = null;
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const FALLBACK_CACHE_TTL_MS = 60 * 1000; // 60 seconds when live sync fails/unavailable

async function fetchAgmarknetLive(apiKey) {
    const url = `https://api.data.gov.in/resource/${AGMARKNET_RESOURCE_ID}?api-key=${encodeURIComponent(apiKey)}&format=json&limit=200`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timeout);
        if (!res.ok) throw new Error(`AGMARKNET HTTP ${res.status}`);
        const json = await res.json();
        return Array.isArray(json.records) ? json.records : [];
    } finally {
        clearTimeout(timeout);
    }
}

export async function getGovtMarketData() {
    if (cachedResponse && (Date.now() - cachedAt) < cachedTtlMs) {
        return cachedResponse;
    }

    if (inFlightPromise) {
        return inFlightPromise;
    }

    inFlightPromise = (async () => {
        const apiKey = process.env.DATA_GOV_API_KEY || '';
        let liveRecords = [];
        let liveSynced = false;

        if (apiKey) {
            try {
                liveRecords = await fetchAgmarknetLive(apiKey);
                if (liveRecords.length > 0) liveSynced = true;
            } catch (err) {
                console.warn('[GovtMarket] AGMARKNET fetch notice:', err.message);
            }
        }

        // Merge live AGMARKNET modal prices (Rs/Quintal -> Rs/Kg) into our plant.pt + Indian crops list
        const crops = OFFICIAL_CROP_BENCHMARKS.map((crop) => {
            if (liveRecords.length > 0) {
                const match = liveRecords.find((r) => {
                    const comm = String(r.commodity || '').trim().toLowerCase();
                    if (!comm) return false;
                    return comm.includes(crop.commodity.toLowerCase()) || crop.commodity.toLowerCase().includes(comm);
                });
                if (match && Number(match.modal_price) > 0) {
                    const modalKg = Math.max(1, Math.round(Number(match.modal_price) / 100));
                    return {
                        ...crop,
                        modalPriceKg: modalKg,
                        market: `${match.market || crop.market}${match.state ? `, ${match.state}` : ''}`,
                        arrivalDate: match.arrival_date || new Date().toISOString().slice(0, 10),
                        isLiveAgmarknet: true
                    };
                }
            }
            return {
                ...crop,
                arrivalDate: new Date().toISOString().slice(0, 10),
                isLiveAgmarknet: false
            };
        });

        const payload = {
            status: 'ok',
            source: liveSynced
                ? 'Live AGMARKNET (data.gov.in) + CACP MSP + Dept. of Fertilizers (GoI)'
                : 'Official Govt. Benchmarks (AGMARKNET / CACP MSP / Dept. of Fertilizers — add DATA_GOV_API_KEY for live APMC feed)',
            liveSynced,
            updatedAt: new Date().toISOString(),
            crops,
            inputs: OFFICIAL_INPUT_COSTS
        };

        cachedResponse = payload;
        cachedAt = Date.now();
        cachedTtlMs = liveSynced ? CACHE_TTL_MS : FALLBACK_CACHE_TTL_MS;
        return payload;
    })();

    try {
        return await inFlightPromise;
    } finally {
        inFlightPromise = null;
    }
}
