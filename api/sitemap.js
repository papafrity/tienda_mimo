const { db } = require("../lib/firebase-admin");

module.exports = async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Content-Type", "text/xml; charset=utf-8");
    res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate");
    const host = "https://tienda-mimo.vercel.app";
    try {
        // Lectura server-side con Admin SDK (la colección products ya no es pública).
        const snapshot = await db.collection("products").select("name").get();
        const lastMod = new Date().toISOString();
        const urls = snapshot.docs.map(doc => {
            const id = encodeURIComponent(doc.id);
            return "<url><loc>" + host + "/index.html?p=" + id + "</loc><lastmod>" + lastMod + "</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>";
        }).join("");
        const xml = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n<url><loc>" + host + "/index.html</loc><changefreq>daily</changefreq><priority>1.0</priority></url>\n" + urls + "\n</urlset>";
        res.status(200).send(xml);
    } catch (error) {
        console.error("Error generating sitemap:", error);
        res.status(500).send("<?xml version=\"1.0\" encoding=\"UTF-8\"?><urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\"><url><loc>https://tienda-mimo.vercel.app</loc></url></urlset>");
    }
};
