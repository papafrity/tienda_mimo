const { db } = require("../lib/firebase-admin");
const { getUsdRate, sanitizePublicProduct } = require("../lib/catalog");

module.exports = async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") return res.status(200).end();
    if (req.method !== "GET") return res.status(405).json({ message: "Method Not Allowed" });

    try {
        // La colección products incluye costos y márgenes internos.
        // La tienda pública solo recibe la versión sanitizada desde este endpoint.
        const [snapshot, usdRate] = await Promise.all([
            db.collection("products").get(),
            getUsdRate()
        ]);

        const products = [];
        snapshot.forEach(doc => {
            products.push(sanitizePublicProduct(doc.id, doc.data() || {}, usdRate));
        });

        res.setHeader("Cache-Control", "no-store");
        return res.status(200).json({ products, usdRateARS: usdRate || null });
    } catch (error) {
        console.error("Error loading public products:", error);
        return res.status(500).json({ message: "No se pudieron cargar los productos." });
    }
};
