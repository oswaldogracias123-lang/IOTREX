import { useState, useEffect, useMemo } from 'react';
import Header from '../components/Header';
import Nav from '../components/Nav';
import Footer from '../components/Footer';
import DashboardSubNav from '../components/DashboardSubNav';
import AudioVoiceButton from '../components/AudioVoiceButton';
import { useLanguage } from '../context/LanguageContext';
import './KisanHub.css';

const DEFAULT_CROPS = [
    {
        id: 'crop_tomato',
        name: 'Tomato',
        season: 'Rabi',
        acres: 1.0,
        yieldKg: 2500,
        ratePerKg: 26,
        subsidy: 2000,
        expenses: [
            { id: 1, date: '2026-11-05', category: 'Seeds', note: 'Certified Hybrid Vegetable Seeds (1 Acre)', amount: 2800, mode: 'Cash' },
            { id: 2, date: '2026-11-12', category: 'Fertilizer', note: 'DAP 18-46-0 (50 kg Bag — Govt. MRP)', amount: 1350, mode: 'UPI' },
            { id: 3, date: '2026-11-18', category: 'Bio-Spray', note: 'Organic Neem Oil 2% (1 Litre)', amount: 380, mode: 'Cash' }
        ]
    },
    {
        id: 'crop_chilli',
        name: 'Green Chilli',
        season: 'Rabi',
        acres: 1.5,
        yieldKg: 1600,
        ratePerKg: 42,
        subsidy: 1500,
        expenses: [
            { id: 11, date: '2026-11-06', category: 'Fertilizer', note: 'Urea (45 kg Bag — Govt. MRP)', amount: 242, mode: 'Cash' },
            { id: 12, date: '2026-11-15', category: 'Labor', note: 'Farm Labor (3 Days)', amount: 1500, mode: 'Credit' }
        ]
    }
];

const FALLBACK_GOVT_CROPS = [
    { id: 'tomato', name: 'Tomato', hi: 'टमाटर', mr: 'टोमॅटो', inPlantModel: true, modalPriceKg: 26, mspKg: null, defaultYieldKg: 2500, season: 'Rabi', market: 'Pune / Nashik APMC' },
    { id: 'bell_pepper', name: 'Bell Pepper (Capsicum)', hi: 'शिमला मिर्च', mr: 'ढोबळी मिरची', inPlantModel: true, modalPriceKg: 48, mspKg: null, defaultYieldKg: 1800, season: 'Rabi', market: 'Pune APMC' },
    { id: 'green_chilli', name: 'Green Chilli', hi: 'हरी मिर्च', mr: 'हिरवी मिरची', inPlantModel: false, modalPriceKg: 42, mspKg: null, defaultYieldKg: 1600, season: 'Rabi', market: 'Nashik APMC' },
    { id: 'potato', name: 'Potato', hi: 'आलू', mr: 'बटाटा', inPlantModel: true, modalPriceKg: 22, mspKg: null, defaultYieldKg: 3200, season: 'Rabi', market: 'Pune APMC' },
    { id: 'corn', name: 'Corn (Maize)', hi: 'मक्का', mr: 'मका', inPlantModel: true, modalPriceKg: 24, mspKg: 22.25, defaultYieldKg: 2200, season: 'Kharif', market: 'Aurangabad APMC' },
    { id: 'soybean', name: 'Soybean', hi: 'सोयाबीन', mr: 'सोयाबीन', inPlantModel: true, modalPriceKg: 49, mspKg: 48.92, defaultYieldKg: 900, season: 'Kharif', market: 'Latur APMC' },
    { id: 'grape', name: 'Grapes', hi: 'अंगूर', mr: 'द्राक्षे', inPlantModel: true, modalPriceKg: 75, mspKg: null, defaultYieldKg: 3500, season: 'Rabi', market: 'Nashik APMC' },
    { id: 'apple', name: 'Apple', hi: 'सेब', mr: 'सफरचंद', inPlantModel: true, modalPriceKg: 95, mspKg: null, defaultYieldKg: 2800, season: 'Rabi', market: 'Azadpur APMC' },
    { id: 'strawberry', name: 'Strawberry', hi: 'स्ट्रॉबेरी', mr: 'स्ट्रॉबेरी', inPlantModel: true, modalPriceKg: 160, mspKg: null, defaultYieldKg: 1200, season: 'Rabi', market: 'Mahabaleshwar' },
    { id: 'peach', name: 'Peach', hi: 'आड़ू', mr: 'पीच', inPlantModel: true, modalPriceKg: 85, mspKg: null, defaultYieldKg: 1800, season: 'Zaid', market: 'Azadpur APMC' },
    { id: 'cherry', name: 'Cherry', hi: 'चेरी', mr: 'चेरी', inPlantModel: true, modalPriceKg: 190, mspKg: null, defaultYieldKg: 800, season: 'Zaid', market: 'Delhi APMC' },
    { id: 'squash', name: 'Squash / Pumpkin', hi: 'कद्दू', mr: 'भोपळा', inPlantModel: true, modalPriceKg: 18, mspKg: null, defaultYieldKg: 3000, season: 'Zaid', market: 'Vashi APMC' },
    { id: 'blueberry', name: 'Blueberry', hi: 'ब्लूबेरी', mr: 'ब्लूबेरी', inPlantModel: true, modalPriceKg: 450, mspKg: null, defaultYieldKg: 450, season: 'Polyhouse', market: 'Mumbai Specialty' },
    { id: 'raspberry', name: 'Raspberry', hi: 'रास्पबेरी', mr: 'रास्पबेरी', inPlantModel: true, modalPriceKg: 420, mspKg: null, defaultYieldKg: 450, season: 'Polyhouse', market: 'Mumbai Specialty' },
    { id: 'onion', name: 'Onion', hi: 'प्याज', mr: 'कांदा', inPlantModel: false, modalPriceKg: 28, mspKg: null, defaultYieldKg: 3500, season: 'Rabi', market: 'Lasalgaon APMC' },
    { id: 'cotton', name: 'Cotton', hi: 'कपास', mr: 'कापूस', inPlantModel: false, modalPriceKg: 75, mspKg: 75.21, defaultYieldKg: 800, season: 'Kharif', market: 'Akola APMC' }
];

const FALLBACK_GOVT_INPUTS = [
    { id: 'urea', name: 'Urea (45 kg Bag — Govt. MRP)', hi: 'यूरिया (45 किलो बैग — सरकारी MRP)', mr: 'युरिया (४५ किलो गोणी — सरकारी दर)', category: 'Fertilizer', price: 242, source: 'Dept. of Fertilizers' },
    { id: 'dap', name: 'DAP 18-46-0 (50 kg Bag — Govt. MRP)', hi: 'डीएपी (50 किलो बैग — सरकारी MRP)', mr: 'डीएपी (५० किलो गोणी — सरकारी दर)', category: 'Fertilizer', price: 1350, source: 'Dept. of Fertilizers' },
    { id: 'mop', name: 'MOP Potash (50 kg Bag)', hi: 'पोटाश MOP (50 किलो बैग)', mr: 'पोटाश MOP (५० किलो गोणी)', category: 'Fertilizer', price: 1700, source: 'Dept. of Fertilizers' },
    { id: 'ssp', name: 'SSP Phosphate (50 kg Bag)', hi: 'एसएसपी खाद (50 किलो)', mr: 'एसएसपी खत (५० किलो)', category: 'Fertilizer', price: 450, source: 'Dept. of Fertilizers' },
    { id: 'npk19', name: 'NPK 19:19:19 (1 kg)', hi: 'एनपीके 19:19:19 (1 किलो)', mr: 'एनपीके १९:१९:१९ (१ किलो)', category: 'Fertilizer', price: 120, source: 'IFFCO' },
    { id: 'neem_oil', name: 'Organic Neem Oil 2% (1 L)', hi: 'जैविक नीम तेल 2% (1 लीटर)', mr: 'सेंद्रिय निंबोळी तेल २% (१ लिटर)', category: 'Bio-Spray', price: 380, source: 'ICAR IPM' },
    { id: 'trichoderma', name: 'Trichoderma Bio-Fungicide (1 kg)', hi: 'ट्राइकोडर्मा (1 किलो)', mr: 'ट्रायकोडर्मा (१ किलो)', category: 'Bio-Spray', price: 220, source: 'ICAR' },
    { id: 'seeds_veg', name: 'Certified Hybrid Seeds (1 Acre)', hi: 'प्रमाणित बीज (1 एकड़)', mr: 'प्रमाणित बियाणे (१ एकर)', category: 'Seeds', price: 2800, source: 'Mahabeej / NSC' },
    { id: 'labor_day', name: 'Farm Labor (1 Day)', hi: 'खेत मजदूरी (1 दिन)', mr: 'शेत मजुरी (१ दिवस)', category: 'Labor', price: 500, source: 'State Agri Wage' },
    { id: 'transport_trip', name: 'Mandi Transport (1 Trip)', hi: 'मंडी परिवहन (1 चक्कर)', mr: 'बाजार वाहतूक (१ फेरी)', category: 'Transport', price: 800, source: 'APMC Standard' }
];

const CATEGORY_COLORS = {
    Seeds: '#15803d',
    Fertilizer: '#65b32e',
    'Bio-Spray': '#0284c7',
    Labor: '#d97706',
    Electricity: '#7c3aed',
    Transport: '#0f766e'
};

function safeFiniteNum(val, fallback = 0, min = 0) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, n);
}

function escapeCsvCell(val) {
    let str = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(str)) {
        str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
}

function calcCropStats(crop) {
    const expenses = crop.expenses || [];
    const totalSpent = expenses.reduce((s, e) => s + safeFiniteNum(e.amount, 0, 0), 0);
    const unpaidCredit = expenses
        .filter(e => e.mode === 'Credit')
        .reduce((s, e) => s + safeFiniteNum(e.amount, 0, 0), 0);
    const yieldKg = safeFiniteNum(crop.yieldKg, 0, 0);
    const ratePerKg = safeFiniteNum(crop.ratePerKg, 0, 0);
    const subsidy = safeFiniteNum(crop.subsidy, 0, 0);
    const harvestIncome = yieldKg * ratePerKg;
    const totalEarned = harvestIncome + subsidy;
    const netProfit = totalEarned - totalSpent;
    const acres = safeFiniteNum(crop.acres, 1, 0.1);
    const profitPerAcre = Math.round(netProfit / acres);
    const costPerAcre = Math.round(totalSpent / acres);
    const minSellRate = yieldKg > 0 ? (totalSpent / yieldKg).toFixed(2) : '0.00';
    const roi = totalSpent > 0 ? ((netProfit / totalSpent) * 100).toFixed(0) : '0';
    return { totalSpent, unpaidCredit, harvestIncome, totalEarned, netProfit, profitPerAcre, costPerAcre, minSellRate, roi };
}

const KisanHub = () => {
    const { language } = useLanguage();
    const L = (en, hi, mr) => (language === 'hi' ? hi : language === 'mr' ? mr : en);

    const [govtCrops, setGovtCrops] = useState(FALLBACK_GOVT_CROPS);
    const [govtInputs, setGovtInputs] = useState(FALLBACK_GOVT_INPUTS);
    const [govtSource, setGovtSource] = useState('AGMARKNET (data.gov.in) • CACP MSP • Dept. of Fertilizers (GoI)');
    const [toastMsg, setToastMsg] = useState('');

    const [crops, setCrops] = useState(() => {
        try {
            const saved = JSON.parse(localStorage.getItem('iotrex_khata_crops_v2') || 'null');
            return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_CROPS;
        } catch (_e) {
            return DEFAULT_CROPS;
        }
    });
    const [selectedCropId, setSelectedCropId] = useState(() => {
        try {
            const saved = JSON.parse(localStorage.getItem('iotrex_khata_crops_v2') || 'null');
            return Array.isArray(saved) && saved[0]?.id ? saved[0].id : DEFAULT_CROPS[0].id;
        } catch (_e) {
            return DEFAULT_CROPS[0].id;
        }
    });

    const [rateListTab, setRateListTab] = useState('crops'); // 'crops' | 'inputs'
    const [customPrices, setCustomPrices] = useState({});
    const [newDate, setNewDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [newCat, setNewCat] = useState('Fertilizer');
    const [newMode, setNewMode] = useState('Cash');
    const [newNote, setNewNote] = useState('');
    const [newAmt, setNewAmt] = useState('');

    const flashToast = (msg) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg(''), 3000);
    };

    useEffect(() => {
        localStorage.setItem('iotrex_khata_crops_v2', JSON.stringify(crops));
    }, [crops]);

    useEffect(() => {
        fetch('/api/govt/market-rates')
            .then(r => (r.ok ? r.json() : null))
            .then(json => {
                if (json?.crops?.length) setGovtCrops(json.crops);
                if (json?.inputs?.length) setGovtInputs(json.inputs);
                if (json?.source) setGovtSource(json.source);
            })
            .catch(() => { });
    }, []);

    const activeCrop = crops.find(c => c.id === selectedCropId) || crops[0];
    const activeStats = useMemo(() => calcCropStats(activeCrop), [activeCrop]);

    const allFarmTotals = useMemo(
        () =>
            crops.reduce(
                (acc, c) => {
                    const st = calcCropStats(c);
                    acc.spent += st.totalSpent;
                    acc.earned += st.totalEarned;
                    acc.profit += st.netProfit;
                    acc.credit += st.unpaidCredit;
                    acc.acres += safeFiniteNum(c.acres, 0, 0);
                    return acc;
                },
                { spent: 0, earned: 0, profit: 0, credit: 0, acres: 0 }
            ),
        [crops]
    );

    const updateActiveCrop = (patch) => {
        setCrops(prev => prev.map(c => (c.id === activeCrop.id ? { ...c, ...patch } : c)));
    };

    // 1-Tap Add Crop from Govt / plant.pt Rate List (uses custom farmer price if entered!)
    const addGovtCropToKhata = (gCrop) => {
        const customVal = Number(customPrices[`crop_${gCrop.id}`]);
        const finalPrice = customVal > 0 ? customVal : gCrop.modalPriceKg;
        const displayName = language === 'hi' ? gCrop.hi : language === 'mr' ? gCrop.mr : gCrop.name;
        const existing = crops.find(c => c.name.toLowerCase() === gCrop.name.toLowerCase() || c.name === displayName);
        setCustomPrices(prev => ({ ...prev, [`crop_${gCrop.id}`]: '' }));
        if (existing) {
            setCrops(prev => prev.map(c => (c.id === existing.id ? { ...c, ratePerKg: finalPrice } : c)));
            setSelectedCropId(existing.id);
            flashToast(L(`Updated ${gCrop.name} rate to ₹${finalPrice}/kg`, `${gCrop.hi} का भाव ₹${finalPrice}/किलो अपडेट हुआ`, `${gCrop.mr} चा दर ₹${finalPrice}/किलो अपडेट झाला`));
            return;
        }
        const created = {
            id: `crop_${new Date().getTime()}_${gCrop.id}`,
            name: gCrop.name,
            season: gCrop.season || 'Rabi',
            acres: 1.0,
            yieldKg: gCrop.defaultYieldKg || 1500,
            ratePerKg: finalPrice,
            subsidy: 0,
            expenses: []
        };
        setCrops(prev => [...prev, created]);
        setSelectedCropId(created.id);
        flashToast(L(`Added ${gCrop.name} (₹${finalPrice}/kg) to your Khata`, `${gCrop.hi} (₹${finalPrice}/किलो) खाते में जोड़ा गया`, `${gCrop.mr} (₹${finalPrice}/किलो) खात्यात जोडले`));
    };

    // 1-Tap Add Govt Fertilizer / Input to Active Crop's Khata (uses custom farmer price if entered!)
    const addGovtInputToKhata = (inp) => {
        const customVal = Number(customPrices[`inp_${inp.id}`]);
        const finalPrice = customVal > 0 ? customVal : inp.price;
        const label = language === 'hi' ? inp.hi : language === 'mr' ? inp.mr : inp.name;
        const item = {
            id: `${new Date().getTime()}_${inp.id}_${(activeCrop.expenses || []).length}`,
            date: new Date().toISOString().slice(0, 10),
            category: inp.category,
            note: label,
            amount: finalPrice,
            mode: 'Cash'
        };
        updateActiveCrop({ expenses: [item, ...(activeCrop.expenses || [])] });
        setCustomPrices(prev => ({ ...prev, [`inp_${inp.id}`]: '' }));
        flashToast(L(`Added ${inp.name} (₹${finalPrice}) to ${activeCrop.name}`, `${activeCrop.name} में ${inp.hi} (₹${finalPrice}) जोड़ा गया`, `${activeCrop.name} मध्ये ${inp.mr} (₹${finalPrice}) जोडले`));
    };

    const handleDeleteCrop = (id) => {
        if (crops.length <= 1) return;
        const remaining = crops.filter(c => c.id !== id);
        setCrops(remaining);
        if (selectedCropId === id) setSelectedCropId(remaining[0].id);
    };

    const handleExpenseSubmit = (e) => {
        e.preventDefault();
        const amt = Number(newAmt);
        if (!amt || amt <= 0) return;
        const item = {
            id: Date.now() + Math.random(),
            date: newDate || new Date().toISOString().slice(0, 10),
            category: newCat,
            note: newNote || newCat,
            amount: amt,
            mode: newMode
        };
        updateActiveCrop({ expenses: [item, ...(activeCrop.expenses || [])] });
        setNewNote('');
        setNewAmt('');
    };

    const removeExpense = (expId) => {
        updateActiveCrop({ expenses: (activeCrop.expenses || []).filter(x => x.id !== expId) });
    };

    const exportAllCropsCsv = () => {
        const rows = [['Crop', 'Season', 'Date', 'Category', 'Payment Mode', 'Details', 'Amount (INR)']];
        crops.forEach(c => {
            (c.expenses || []).forEach(e => {
                rows.push([c.name, c.season, e.date || '', e.category, e.mode || 'Cash', e.note || '', e.amount]);
            });
        });
        rows.push([]);
        rows.push(['TOTAL ALL CROPS', `Crops: ${crops.length}`, `Acres: ${allFarmTotals.acres.toFixed(1)}`, `Spent: ${allFarmTotals.spent}`, `Earned: ${allFarmTotals.earned}`, `Net Profit: ${allFarmTotals.profit}`, `Udhar: ${allFarmTotals.credit}`]);
        const csv = rows.map(r => (r.length === 0 ? '' : r.map(escapeCsvCell).join(','))).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'IOTREX_Kisan_Khata_All_Crops.csv';
        a.click();
        URL.revokeObjectURL(url);
    };

    const categoryTotals = useMemo(
        () =>
            Object.keys(CATEGORY_COLORS)
                .map((cat) => {
                    const total = (activeCrop.expenses || [])
                        .filter(e => e.category === cat)
                        .reduce((s, e) => s + safeFiniteNum(e.amount, 0, 0), 0);
                    const pct = activeStats.totalSpent > 0 ? Math.round((total / activeStats.totalSpent) * 100) : 0;
                    return { cat, total, pct, color: CATEGORY_COLORS[cat] };
                })
                .filter(x => x.total > 0),
        [activeCrop, activeStats.totalSpent]
    );

    const voiceEn = `Welcome to Kisan Khata. Across your ${crops.length} crops, your total farm ${allFarmTotals.profit >= 0 ? 'profit' : 'loss'} is ${Math.abs(allFarmTotals.profit)} rupees. Right now you are viewing ${activeCrop.name}. You spent ${activeStats.totalSpent} rupees, you will earn ${activeStats.totalEarned} rupees, and your net ${activeStats.netProfit >= 0 ? 'profit' : 'loss'} is ${Math.abs(activeStats.netProfit)} rupees. Tap any crop or government fertilizer below to add it to your Khata with one click.`;
    const voiceHi = `किसान खाता में आपका स्वागत है। आपकी ${crops.length} फसलों में कुल ${allFarmTotals.profit >= 0 ? 'लाभ' : 'नुकसान'} ${Math.abs(allFarmTotals.profit)} रुपये है। अभी ${activeCrop.name} चुना है: आपका खर्च ${activeStats.totalSpent} रुपये, कमाई ${activeStats.totalEarned} रुपये, और शुद्ध ${activeStats.netProfit >= 0 ? 'लाभ' : 'नुकसान'} ${Math.abs(activeStats.netProfit)} रुपये है। नीचे किसी भी फसल या सरकारी खाद पर एक क्लिक करके खाते में जोड़ें।`;
    const voiceMr = `किसान खात्यामध्ये आपले स्वागत आहे. तुमच्या ${crops.length} पिकांमध्ये एकूण ${allFarmTotals.profit >= 0 ? 'नफा' : 'तोटा'} ${Math.abs(allFarmTotals.profit)} रुपये आहे. सध्या ${activeCrop.name} निवडले आहे: तुमचा खर्च ${activeStats.totalSpent} रुपये, उत्पन्न ${activeStats.totalEarned} रुपये, आणि निव्वळ ${activeStats.netProfit >= 0 ? 'नफा' : 'तोटा'} ${Math.abs(activeStats.netProfit)} रुपये आहे. खाली कोणत्याही पिकावर किंवा सरकारी खतावर क्लिक करून एका बटनात खात्यात जोडा.`;

    return (
        <div className="kisan-hub-page">
            <Header />
            <Nav />
            <DashboardSubNav />

            <div className="dashboard" data-no-translate="true">
                {toastMsg && <div className="khata-toast">{toastMsg}</div>}

                {/* TOP SIMPLE FARM SUMMARY */}
                <div className="overview">
                    <div className="head">
                        <div>
                            <h1>{L('KISAN KHATA — EASY FARM ACCOUNT BOOK', 'किसान खाता — आसान कृषि हिसाब बही', 'किसान खाते — सोपी शेती हिशोब वही')}</h1>
                            <p className="subtext">
                                {L(
                                    '1-Tap Govt. Mandi Rates (AGMARKNET) & Fertilizer MRPs — Built so every farmer can track spending & profit easily',
                                    '1-क्लिक सरकारी मंडी भाव (AGMARKNET) और सरकारी खाद MRP — हर किसान के लिए बिल्कुल आसान हिसाब',
                                    '१-क्लिक सरकारी बाजारभाव (AGMARKNET) आणि सरकारी खत दर — प्रत्येक शेतकऱ्यासाठी अगदी सोपा हिशोब'
                                )}
                            </p>
                        </div>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            <AudioVoiceButton
                                text={voiceEn}
                                hindiText={voiceHi}
                                marathiText={voiceMr}
                                label={L('Listen Full Guide', 'पूरा हिसाब सुनें', 'संपूर्ण हिशोब ऐका')}
                            />
                            <button type="button" className="kisan-secondary-btn" onClick={exportAllCropsCsv}>
                                {L('Download Excel', 'एक्सेल डाउनलोड', 'एक्सेल डाउनलोड')}
                            </button>
                            <button type="button" className="kisan-secondary-btn" onClick={() => window.print()}>
                                {L('Print', 'प्रिंट', 'प्रिंट')}
                            </button>
                        </div>
                    </div>

                    <div className="kisan-kpi-strip">
                        <div className="status">
                            <h2>{L('TOTAL FARM PROFIT (ALL CROPS)', 'कुल खेत लाभ (सभी फसलें)', 'एकूण शेती नफा (सर्व पिके)')}</h2>
                            <p className="unit" style={{ color: allFarmTotals.profit >= 0 ? '#3f8c20' : '#c0392b' }}>
                                {allFarmTotals.profit >= 0 ? '+' : '-'}₹{Math.abs(allFarmTotals.profit).toLocaleString('en-IN')}
                            </p>
                            <p className="t1">{crops.length} {L('Crops', 'फसलें', 'पिके')} • {allFarmTotals.acres.toFixed(1)} {L('Acres', 'एकड़', 'एकर')}</p>
                        </div>
                        <div className="kisan-box">
                            <h2>{L('TOTAL MONEY SPENT', 'कुल पैसा खर्च', 'एकूण खर्च')}</h2>
                            <p className="unit" style={{ color: '#124500' }}>₹{allFarmTotals.spent.toLocaleString('en-IN')}</p>
                            <p className="t1">
                                {L('Unpaid Udhar:', 'बकाया उधार:', 'बाकी उधार:')} <strong style={{ color: allFarmTotals.credit > 0 ? '#c0392b' : '#2f6d16' }}>₹{allFarmTotals.credit.toLocaleString('en-IN')}</strong>
                            </p>
                        </div>
                        <div className="kisan-box">
                            <h2>{L('TOTAL EXPECTED INCOME', 'कुल संभावित आय', 'एकूण अपेक्षित उत्पन्न')}</h2>
                            <p className="unit">₹{allFarmTotals.earned.toLocaleString('en-IN')}</p>
                            <p className="t1">{L('Harvest + Govt. Subsidy', 'उपज + सरकारी सब्सिडी', 'उत्पादन + सरकारी अनुदान')}</p>
                        </div>
                    </div>

                    {/* MY ACTIVE CROPS */}
                    <div className="step-label-bar">
                        <span>{L('STEP 1: TAP YOUR CROP TO VIEW OR EDIT ITS KHATA', 'चरण 1: हिसाब देखने के लिए अपनी फसल पर टैप करें', 'पायरी १: हिशोब पाहण्यासाठी तुमच्या पिकावर क्लिक करा')}</span>
                    </div>
                    <div className="crop-cards-grid">
                        {crops.map((c) => {
                            const st = calcCropStats(c);
                            const isSelected = c.id === activeCrop.id;
                            return (
                                <div
                                    key={c.id}
                                    className={`crop-select-card ${isSelected ? 'is-active' : ''}`}
                                    onClick={() => setSelectedCropId(c.id)}
                                >
                                    <div className="crop-card-top">
                                        <div>
                                            <strong>{c.name}</strong>
                                            <span className="crop-card-meta">{c.acres} {L('acres', 'एकड़', 'एकर')} • ₹{c.ratePerKg}/kg</span>
                                        </div>
                                        {crops.length > 1 && (
                                            <button type="button" className="crop-del-btn" onClick={(e) => { e.stopPropagation(); handleDeleteCrop(c.id); }}>✕</button>
                                        )}
                                    </div>
                                    <div className="crop-card-profit" style={{ color: st.netProfit >= 0 ? '#2f6d16' : '#c0392b' }}>
                                        {st.netProfit >= 0 ? '+' : '-'}₹{Math.abs(st.netProfit).toLocaleString('en-IN')}
                                    </div>
                                    <div className="crop-card-sub">
                                        {L('Spent', 'खर्च', 'खर्च')}: ₹{st.totalSpent.toLocaleString('en-IN')}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* STEP 2: 1-TAP GOVT. RATE LIST (NAME — PRICE — ADD TO KHATA) */}
                <div className="overview">
                    <div className="head">
                        <div>
                            <h1>{L('STEP 2: 1-TAP GOVT. MANDI & FERTILIZER RATE LIST', 'चरण 2: 1-क्लिक सरकारी मंडी भाव एवं खाद मूल्य सूची', 'पायरी २: १-क्लिक सरकारी बाजारभाव आणि खत दर यादी')}</h1>
                            <p className="subtext">{govtSource}</p>
                        </div>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                className={`kisan-tab-btn ${rateListTab === 'crops' ? 'active' : ''}`}
                                style={{ padding: '8px 14px' }}
                                onClick={() => setRateListTab('crops')}
                            >
                                {L(`AI & Mandi Crops (${govtCrops.length})`, `फसलें एवं मंडी भाव (${govtCrops.length})`, `पिके आणि बाजारभाव (${govtCrops.length})`)}
                            </button>
                            <button
                                type="button"
                                className={`kisan-tab-btn ${rateListTab === 'inputs' ? 'active' : ''}`}
                                style={{ padding: '8px 14px' }}
                                onClick={() => setRateListTab('inputs')}
                            >
                                {L(`Govt. Fertilizers & Costs (${govtInputs.length})`, `सरकारी खाद व खर्च (${govtInputs.length})`, `सरकारी खते व खर्च (${govtInputs.length})`)}
                            </button>
                        </div>
                    </div>

                    {rateListTab === 'crops' ? (
                        <div className="govt-rate-list">
                            {govtCrops.map((gc) => {
                                const cropLabel = language === 'hi' ? `${gc.hi} (${gc.name})` : language === 'mr' ? `${gc.mr} (${gc.name})` : gc.name;
                                const key = `crop_${gc.id}`;
                                return (
                                    <div key={gc.id} className="govt-rate-row">
                                        <div className="govt-rate-info">
                                            <strong>{cropLabel}</strong>
                                            <span>
                                                {gc.market}
                                                {gc.mspKg ? ` • Govt. MSP: ₹${gc.mspKg}/kg` : ''}
                                                {gc.inPlantModel ? ' • Plant AI Model' : ''}
                                            </span>
                                        </div>
                                        <div className="govt-rate-price">₹{gc.modalPriceKg} / kg</div>
                                        <input
                                            type="number"
                                            min="1"
                                            className="govt-own-price-input"
                                            value={customPrices[key] || ''}
                                            onChange={(e) => setCustomPrices(prev => ({ ...prev, [key]: e.target.value }))}
                                            placeholder={L('Own ₹/kg (optional)', 'अपना ₹/किलो', 'तुमचा ₹/किलो')}
                                        />
                                        <button type="button" className="kisan-primary-btn" onClick={() => addGovtCropToKhata(gc)}>
                                            + {L('Add to Khata', 'खाते में जोड़ें', 'खात्यात जोडा')}
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="govt-rate-list">
                            <p className="t1" style={{ marginBottom: '10px', fontWeight: 700, color: '#124500' }}>
                                {L(`Clicking "+ Add to Khata" adds the Govt. MRP (or your own price) directly to: ${activeCrop.name}`, `"+ खाते में जोड़ें" दबाने पर सरकारी MRP (या आपकी कीमत) सीधे ${activeCrop.name} में जुड़ जाएगी`, `"+ खात्यात जोडा" दाबल्यास सरकारी दर (किंवा तुमची किंमत) थेट ${activeCrop.name} मध्ये जोडली जाईल`)}
                            </p>
                            {govtInputs.map((inp) => {
                                const inpLabel = language === 'hi' ? inp.hi : language === 'mr' ? inp.mr : inp.name;
                                const key = `inp_${inp.id}`;
                                return (
                                    <div key={inp.id} className="govt-rate-row">
                                        <div className="govt-rate-info">
                                            <strong>{inpLabel}</strong>
                                            <span>{inp.category} • {inp.source}</span>
                                        </div>
                                        <div className="govt-rate-price">₹{inp.price.toLocaleString('en-IN')}</div>
                                        <input
                                            type="number"
                                            min="1"
                                            className="govt-own-price-input"
                                            value={customPrices[key] || ''}
                                            onChange={(e) => setCustomPrices(prev => ({ ...prev, [key]: e.target.value }))}
                                            placeholder={L('Own ₹ (optional)', 'अपनी कीमत ₹', 'तुमची किंमत ₹')}
                                        />
                                        <button type="button" className="kisan-primary-btn" onClick={() => addGovtInputToKhata(inp)}>
                                            + {L('Add to Khata', 'खाते में जोड़ें', 'खात्यात जोडा')}
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* STEP 3: EASY BIG-BUTTON PROFIT BOARD FOR ACTIVE CROP */}
                <div className="overview">
                    <div className="head">
                        <div>
                            <h1>{L('STEP 3:', 'चरण 3:', 'पायरी ३:')} {activeCrop.name} — {L('YOUR PROFIT & EXPENSE BOOK', 'आपका लाभ और खर्च बही', 'तुमचा नफा आणि खर्च वही')}</h1>
                            <p className="subtext">
                                {L('Use + / - buttons to adjust your harvest or selling price — profit updates automatically.', '+ / - बटन से अपनी उपज या मंडी भाव बदलें — लाभ अपने आप दिखेगा।', '+ / - बटणाने उत्पादन किंवा विक्री दर बदला — नफा आपोआप दिसेल.')}
                            </p>
                        </div>
                    </div>

                    {/* Easy Big +/- Stepper Controls */}
                    <div className="easy-stepper-grid">
                        <div className="stepper-box">
                            <label>{L('FARM AREA (ACRES)', 'खेत (एकड़)', 'शेत (एकर)')}</label>
                            <div className="stepper-controls">
                                <button type="button" onClick={() => updateActiveCrop({ acres: Math.max(0.5, Number((safeFiniteNum(activeCrop.acres, 1, 0.1) - 0.5).toFixed(1))) })}>−</button>
                                <input type="number" step="0.5" value={activeCrop.acres} onChange={(e) => updateActiveCrop({ acres: safeFiniteNum(e.target.value, 0.1, 0.1) })} />
                                <button type="button" onClick={() => updateActiveCrop({ acres: Number((safeFiniteNum(activeCrop.acres, 1, 0.1) + 0.5).toFixed(1)) })}>+</button>
                            </div>
                        </div>
                        <div className="stepper-box">
                            <label>{L('HARVEST (KG)', 'कुल उपज (किलो)', 'एकूण उत्पादन (किलो)')}</label>
                            <div className="stepper-controls">
                                <button type="button" onClick={() => updateActiveCrop({ yieldKg: Math.max(100, safeFiniteNum(activeCrop.yieldKg, 0, 0) - 100) })}>−</button>
                                <input type="number" value={activeCrop.yieldKg} onChange={(e) => updateActiveCrop({ yieldKg: safeFiniteNum(e.target.value, 0, 0) })} />
                                <button type="button" onClick={() => updateActiveCrop({ yieldKg: safeFiniteNum(activeCrop.yieldKg, 0, 0) + 100 })}>+</button>
                            </div>
                        </div>
                        <div className="stepper-box">
                            <label>{L('SELLING RATE (₹/KG)', 'मंडी भाव (₹/किलो)', 'विक्री दर (₹/किलो)')}</label>
                            <div className="stepper-controls">
                                <button type="button" onClick={() => updateActiveCrop({ ratePerKg: Math.max(1, safeFiniteNum(activeCrop.ratePerKg, 1, 0) - 2) })}>−</button>
                                <input type="number" value={activeCrop.ratePerKg} onChange={(e) => updateActiveCrop({ ratePerKg: safeFiniteNum(e.target.value, 0, 0) })} />
                                <button type="button" onClick={() => updateActiveCrop({ ratePerKg: safeFiniteNum(activeCrop.ratePerKg, 0, 0) + 2 })}>+</button>
                            </div>
                        </div>
                        <div className="stepper-box">
                            <label>{L('GOVT. SUBSIDY (₹)', 'सरकारी सब्सिडी (₹)', 'सरकारी अनुदान (₹)')}</label>
                            <div className="stepper-controls">
                                <button type="button" onClick={() => updateActiveCrop({ subsidy: Math.max(0, safeFiniteNum(activeCrop.subsidy, 0, 0) - 500) })}>−</button>
                                <input type="number" value={activeCrop.subsidy} onChange={(e) => updateActiveCrop({ subsidy: safeFiniteNum(e.target.value, 0, 0) })} />
                                <button type="button" onClick={() => updateActiveCrop({ subsidy: safeFiniteNum(activeCrop.subsidy, 0, 0) + 500 })}>+</button>
                            </div>
                        </div>
                    </div>

                    {/* 4 Big Plain-Language Money Cards */}
                    <div className="khata-summary-grid">
                        <div className="khata-stat">
                            <span>{L('Money Spent', 'कुल खर्च', 'एकूण खर्च')}</span>
                            <strong>₹{activeStats.totalSpent.toLocaleString('en-IN')}</strong>
                            <p className="t1">₹{activeStats.costPerAcre.toLocaleString('en-IN')} / {L('acre', 'एकड़', 'एकर')}</p>
                        </div>
                        <div className="khata-stat">
                            <span>{L('Money Earned', 'कुल कमाई', 'एकूण उत्पन्न')}</span>
                            <strong>₹{activeStats.totalEarned.toLocaleString('en-IN')}</strong>
                            <p className="t1">{activeCrop.yieldKg} kg × ₹{activeCrop.ratePerKg}</p>
                        </div>
                        <div className={`khata-stat ${activeStats.netProfit >= 0 ? 'profit-pos' : 'profit-neg'}`}>
                            <span>{L('Your Net Profit', 'आपका शुद्ध लाभ', 'तुमचा निव्वळ नफा')}</span>
                            <strong>{activeStats.netProfit >= 0 ? '+' : '-'}₹{Math.abs(activeStats.netProfit).toLocaleString('en-IN')}</strong>
                            <p className="t1">₹{activeStats.profitPerAcre.toLocaleString('en-IN')} / {L('acre', 'एकड़', 'एकर')} ({activeStats.roi}%)</p>
                        </div>
                        <div className="khata-stat">
                            <span>{L('Safe Selling Rate', 'न्यूनतम सुरक्षित भाव', 'किमान सुरक्षित दर')}</span>
                            <strong>₹{activeStats.minSellRate} / kg</strong>
                            <p className="t1">{activeCrop.ratePerKg >= Number(activeStats.minSellRate) ? L('Good — In Profit', 'अच्छा — लाभ में', 'उत्तम — नफ्यात') : L('Loss Risk!', 'नुकसान का खतरा!', 'तोट्याचा धोका!')}</p>
                        </div>
                    </div>

                    {/* Custom Expense Entry */}
                    <form onSubmit={handleExpenseSubmit} className="khata-form-row" style={{ marginTop: '14px' }}>
                        <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
                        <select value={newCat} onChange={(e) => setNewCat(e.target.value)}>
                            <option value="Seeds">{L('Seeds', 'बीज', 'बियाणे')}</option>
                            <option value="Fertilizer">{L('Fertilizer', 'खाद', 'खते')}</option>
                            <option value="Bio-Spray">{L('Bio-Spray', 'दवा / स्प्रे', 'फवारणी')}</option>
                            <option value="Labor">{L('Labor', 'मजदूरी', 'मजुरी')}</option>
                            <option value="Electricity">{L('Electricity', 'बिजली', 'वीज')}</option>
                            <option value="Transport">{L('Transport', 'परिवहन', 'वाहतूक')}</option>
                        </select>
                        <select value={newMode} onChange={(e) => setNewMode(e.target.value)}>
                            <option value="Cash">{L('Cash', 'नकद', 'रोख')}</option>
                            <option value="UPI">UPI</option>
                            <option value="Credit">{L('Credit (Udhar)', 'उधार', 'उधार')}</option>
                        </select>
                        <input value={newNote} onChange={(e) => setNewNote(e.target.value)} placeholder={L('Other expense note...', 'अन्य खर्च लिखें...', 'इतर खर्च लिहा...')} />
                        <input type="number" value={newAmt} onChange={(e) => setNewAmt(e.target.value)} placeholder={L('Amount (₹)', 'राशि (₹)', 'रक्कम (₹)')} />
                        <button type="submit" className="kisan-primary-btn">+ {L('Add', 'जोड़ें', 'जोडा')}</button>
                    </form>

                    {/* Expense Table */}
                    <table className="khata-table">
                        <thead>
                            <tr>
                                <th>{L('Date', 'दिनांक', 'दिनांक')}</th>
                                <th>{L('Category', 'श्रेणी', 'प्रकार')}</th>
                                <th>{L('Payment', 'भुगतान', 'पैसे')}</th>
                                <th>{L('Item', 'विवरण', 'तपशील')}</th>
                                <th>{L('Price (₹)', 'कीमत (₹)', 'किंमत (₹)')}</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {(activeCrop.expenses || []).length === 0 ? (
                                <tr>
                                    <td colSpan="6" style={{ textAlign: 'center', color: '#64748b', padding: '16px' }}>
                                        {L('No expenses yet — tap any item in Step 2 above to add in 1 click!', 'अभी कोई खर्च नहीं है — ऊपर चरण 2 से किसी भी खाद/खर्च पर 1 क्लिक करें!', 'अजून कोणताही खर्च नाही — वरील पायरी २ मधून एका क्लिकवर खर्च जोडा!')}
                                    </td>
                                </tr>
                            ) : (
                                (activeCrop.expenses || []).map((item) => (
                                    <tr key={item.id}>
                                        <td>{item.date || '--'}</td>
                                        <td><strong>{item.category}</strong></td>
                                        <td><span className={`pay-badge pay-${(item.mode || 'cash').toLowerCase()}`}>{item.mode || 'Cash'}</span></td>
                                        <td>{item.note}</td>
                                        <td><strong>₹{Number(item.amount).toLocaleString('en-IN')}</strong></td>
                                        <td>
                                            <button type="button" onClick={() => removeExpense(item.id)} style={{ background: '#fbe6e6', color: '#a11f1f', border: '1px solid #f5b7b1', borderRadius: 0, padding: '4px 10px', cursor: 'pointer', fontSize: '12px' }}>✕</button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>

                    {/* Category Spending Bars */}
                    {categoryTotals.length > 0 && (
                        <div className="khata-analytics-box" style={{ marginTop: '16px' }}>
                            <h3>{L('WHERE YOUR MONEY WENT', 'आपका पैसा कहाँ खर्च हुआ', 'तुमचा पैसा कुठे खर्च झाला')}</h3>
                            {categoryTotals.map((c) => (
                                <div key={c.cat} className="khata-bar-row">
                                    <div className="khata-bar-meta">
                                        <span>{c.cat}</span>
                                        <strong>₹{c.total.toLocaleString('en-IN')} ({c.pct}%)</strong>
                                    </div>
                                    <div className="khata-bar-track">
                                        <div className="khata-bar-fill" style={{ width: `${c.pct}%`, backgroundColor: c.color }} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <Footer />
        </div>
    );
};

export default KisanHub;
