// Utilidades compartidas de catálogo, precios y envíos.
// Se usan del lado servidor (Admin SDK) para que el cliente nunca reciba
// costos, márgenes ni pueda manipular los totales de un pedido.

const MP_REAL_FEE = 0.0781; // 6.45% + IVA (misma fórmula que usa la tienda)
const BLUE_RATE_URL = 'https://dolarapi.com/v1/dolares/blue';
const FALLBACK_SHIPPING_RATE = { base: 6500, perKg: 1200 };

function roundPrice(v) {
    return v < 100 ? v : Math.ceil(v / 100) * 100;
}

function calcPriceFromUSD(costUSD, margin, usdRateARS) {
    const costARS = Number(costUSD) * (Number(usdRateARS) || 0);
    if (!costARS) return null;
    const basePrice = costARS * (1 + (Number(margin) || 0) / 100);
    return roundPrice(basePrice / (1 - MP_REAL_FEE));
}

async function getUsdRate() {
    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        try {
            const resp = await fetch(BLUE_RATE_URL, { signal: controller.signal });
            if (!resp.ok) return null;
            const data = await resp.json();
            const venta = Number(data && data.venta);
            return Number.isFinite(venta) && venta > 0 ? venta : null;
        } finally {
            clearTimeout(timer);
        }
    } catch (e) {
        return null;
    }
}

// Precio de lista final: si el producto es en USD, se recalcula con la cotización blue.
function effectivePrice(raw, usdRate) {
    const p = raw || {};
    let price = Number(p.price) || 0;
    if (p.costCurrency === 'USD' && Number(p.cost) > 0 && usdRate) {
        const dynamic = calcPriceFromUSD(p.cost, Number(p.margin) || 30, usdRate);
        if (dynamic != null) price = dynamic;
    }
    return price;
}

function validTiers(raw) {
    const p = raw || {};
    if (!Array.isArray(p.tiers)) return [];
    return p.tiers
        .filter(t => t && Number(t.minQty) >= 2 && Number(t.price) > 0)
        .map(t => ({ minQty: Number(t.minQty), price: Number(t.price) }))
        .sort((a, b) => a.minQty - b.minQty);
}

// El tramo mayorista alcanzado gana sobre la oferta; si no hay tramo, rige la oferta.
function unitPriceForQty(raw, qty, usdRate) {
    const tiers = validTiers(raw);
    let best = null;
    tiers.forEach(t => { if (qty >= t.minQty) best = t; });
    if (best) return { price: best.price, tier: best };
    const base = effectivePrice(raw, usdRate);
    const offer = raw && raw.offerPrice != null ? Number(raw.offerPrice) : base;
    return { price: offer, tier: null };
}

// Producto apto para la tienda pública: sin costo, moneda de costo ni margen.
function sanitizePublicProduct(id, raw, usdRate) {
    const p = raw || {};
    const { cost, costCurrency, margin, tiers, ...publicFields } = p;
    return {
        id,
        ...publicFields,
        price: effectivePrice(p, usdRate),
        tiers: validTiers(p)
    };
}

function normalizeText(str) {
    return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

// Misma lógica de la tienda: coincidencia exacta normalizada, luego tarifa general,
// y si no hay nada configurado, tarifa de respaldo.
function findRateForProvince(provName, rates) {
    if (!provName) return null;
    const rateMap = rates && typeof rates === 'object' ? rates : {};
    const normSearch = normalizeText(provName);
    for (const key of Object.keys(rateMap)) {
        if (normalizeText(key) === normSearch) return rateMap[key];
    }
    for (const key of Object.keys(rateMap)) {
        const normKey = normalizeText(key);
        if (normKey === 'general' || normKey === 'default' || normKey === 'resto del pais') {
            return rateMap[key];
        }
    }
    return FALLBACK_SHIPPING_RATE;
}

function calcShippingCost(province, totalKg, rates) {
    const rate = findRateForProvince(province, rates);
    if (!rate) return 0;
    const base = Number(rate.base) || 0;
    const perKg = Number(rate.perKg) || 0;
    return base + perKg * (Number(totalKg) || 0);
}

module.exports = {
    MP_REAL_FEE,
    FALLBACK_SHIPPING_RATE,
    roundPrice,
    calcPriceFromUSD,
    getUsdRate,
    effectivePrice,
    validTiers,
    unitPriceForQty,
    sanitizePublicProduct,
    findRateForProvince,
    calcShippingCost
};
