const firebaseConfig = {
  apiKey: "AIzaSyCilME1Fv3Sjb6YBIBSZT3zZshCedEL9LM",
  authDomain: (typeof location !== "undefined" && location.hostname === "tienda-mimo.vercel.app")
    ? "tienda-mimo.vercel.app"
    : "tienda-mimo.firebaseapp.com",
  projectId: "tienda-mimo",
  storageBucket: "tienda-mimo.firebasestorage.app",
  messagingSenderId: "451218117227",
  appId: "1:451218117227:web:96a87214151a03db63172e",
  measurementId: "G-DQWL3HL2VG"
};

const app = firebase.initializeApp(firebaseConfig);
// Inicializar Auth ANTES de Firestore para que Firestore se suscriba al estado
// de sesión (si se crea primero, tras recargar puede quedar sin credenciales
// y las lecturas del admin fallan con "Missing or insufficient permissions").
firebase.auth();
const db = firebase.firestore();

// Activar caché local (Offline Persistence) para que cargue ultra rápido sin esperar a internet
try {
  db.enablePersistence({ synchronizeTabs: true })
    .catch(function(err) {
      if (err.code == 'failed-precondition') {
          console.warn("Múltiples pestañas, persistencia en una sola.");
      } else if (err.code == 'unimplemented') {
          console.warn("Navegador sin soporte para persistencia local.");
      }
    });
} catch (e) {
  console.warn("Error inicializando persistencia", e);
}


// Evitar errores al inicializar Analytics en protocolo local file:// o bloqueadores de cookies
let analytics;
try {
  if (location.protocol !== 'file:') {
    analytics = firebase.analytics();
  }
} catch (e) {
  console.warn("Analytics no pudo inicializarse:", e);
}
