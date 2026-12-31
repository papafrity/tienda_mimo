const { admin, db } = require("../lib/firebase-admin");
const { getUsdRate, unitPriceForQty, calcShippingCost } = require("../lib/catalog");

const CUSTOMER_LIMITS = {
    name: 150,
    dni: 30,
    phone: 40,
    email: 150,
    province: 80,
    city: 100,
    address: 250,
    zip: 20
};

function cleanString(value, maxLength) {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > maxLength) return null;
    return trimmed;
}

module.exports = async (req, res) => {
    res.setHeader("Access-Control-Allow-Credentials", true);
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version");

    if (req.method === "OPTIONS") return res.status(200).end();
    if (req.method !== "POST") return res.status(405).json({ message: "Method Not Allowed" });

    try {
        const body = req.body && typeof req.body === "object" ? req.body : {};
        const rawCustomer = body.customer && typeof body.customer === "object" ? body.customer : null;
        const rawCart = Array.isArray(body.cart) ? body.cart : null;

        if (!rawCustomer || !rawCart || rawCart.length === 0) {
            return res.status(400).json({ message: "Faltan datos del cliente o del carrito." });
        }
        if (rawCart.length > 50) {
            return res.status(400).json({ message: "El carrito tiene demasiados productos." });
        }

        const customer = {};
        for (const [field, maxLength] of Object.entries(CUSTOMER_LIMITS)) {
            const value = cleanString(rawCustomer[field], maxLength);
            if (!value) {
                return res.status(400).json({ message: `El campo "${field}" es obligatorio o inválido.` });
            }
            customer[field] = value;
        }
        if (!customer.email.includes("@")) {
            return res.status(400).json({ message: "El email no es válido." });
        }

        // Agrupamos por id de producto y validamos cantidades.
        const requested = new Map();
        for (const item of rawCart) {
            if (!item || typeof item !== "object") {
                return res.status(400).json({ message: "Hay un producto inválido en el carrito." });
            }
            const id = typeof item.id === "string" ? item.id.trim() : "";
            const qty = Number(item.qty);
            if (!id || id.length > 128 || !Number.isInteger(qty) || qty < 1) {
                return res.status(400).json({ message: "Hay un producto inválido en el carrito." });
            }
            requested.set(id, (requested.get(id) || 0) + qty);
            if (requested.get(id) > 999) {
                return res.status(400).json({ message: "La cantidad de un producto supera el máximo permitido." });
            }
        }

        const ids = [...requested.keys()];
        const [productSnaps, usdRate, shippingSnap] = await Promise.all([
            Promise.all(ids.map(id => db.collection("products").doc(id).get())),
            getUsdRate(),
            db.collection("config").doc("shipping").get()
        ]);
        const rates = shippingSnap.exists ? (shippingSnap.data().rates || {}) : {};

        const orderCart = [];
        let total = 0;
        let totalKg = 0;

        for (let i = 0; i < ids.length; i++) {
            const snap = productSnaps[i];
            if (!snap || !snap.exists) {
                return res.status(400).json({ message: "Uno de los productos del carrito ya no está disponible." });
            }
            const raw = snap.data() || {};
            if (raw.isActive === false) {
                return res.status(400).json({ message: `El producto "${raw.name || "seleccionado"}" no está disponible.` });
            }

            const qty = requested.get(snap.id);
            const up = unitPriceForQty(raw, qty, usdRate);
            const price = Number(up.price);
            if (!Number.isFinite(price) || price <= 0) {
                return res.status(400).json({ message: `El producto "${raw.name || snap.id}" no tiene un precio válido.` });
            }

            const costCurrency = raw.costCurrency === "USD" ? "USD" : "ARS";
            const cost = Number(raw.cost) || 0;
            const costARS = costCurrency === "USD" ? cost * (usdRate || 0) : cost;
            const margin = Number(raw.margin) || 0;

            orderCart.push({
                id: snap.id,
                name: String(raw.name || "Producto"),
                price,
                qty,
                tierMinQty: up.tier ? up.tier.minQty : null,
                cost,
                costCurrency,
                costARS,
                margin
            });
            total += price * qty;
            totalKg += (Number(raw.peso) || 0.5) * qty;
        }

        total = Math.round(total * 100) / 100;
        const shippingCost = calcShippingCost(customer.province, totalKg, rates);

        const orderRef = await db.collection("orders").add({
            customer,
            cart: orderCart,
            status: "initiated",
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            total,
            shippingCost,
            shippingProvince: customer.province
        });

        return res.status(200).json({
            orderId: orderRef.id,
            total,
            shippingCost
        });
    } catch (error) {
        console.error("Error creating order:", error);
        return res.status(500).json({ message: "No se pudo registrar el pedido." });
    }
};
