const { admin, db } = require("../lib/firebase-admin");

module.exports = async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

    if (req.method === "OPTIONS") return res.status(200).end();
    if (req.method !== "POST") return res.status(405).json({ message: "Method Not Allowed" });

    try {
        const authHeader = String(req.headers.authorization || "");
        const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/i);
        if (!tokenMatch) {
            return res.status(401).json({ message: "No autorizado." });
        }
        try {
            await admin.auth().verifyIdToken(tokenMatch[1]);
        } catch (authError) {
            return res.status(401).json({ message: "Token inválido o vencido." });
        }

        const productId = typeof req.body?.productId === "string" ? req.body.productId.trim() : "";
        if (!productId || productId.length > 128) {
            return res.status(400).json({ message: "productId requerido." });
        }

        const productRef = db.collection("products").doc(productId);
        const productSnap = await productRef.get();
        if (!productSnap.exists) {
            return res.status(404).json({ message: "Producto no encontrado." });
        }

        const reviewsSnap = await productRef.collection("reviews").get();
        let total = 0;
        let count = 0;
        reviewsSnap.forEach(doc => {
            const rating = Number(doc.data().rating);
            if (Number.isFinite(rating) && rating > 0) {
                total += rating;
                count++;
            }
        });
        const avg = count > 0 ? total / count : 0;

        await productRef.update({ rating: avg, reviewCount: count });

        return res.status(200).json({ rating: avg, reviewCount: count });
    } catch (error) {
        console.error("Error recalculating rating:", error);
        return res.status(500).json({ message: "No se pudo recalcular la calificación." });
    }
};
