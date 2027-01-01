// ─── FIREBASE GOOGLE AUTH ─────────────────────────────────
const auth = firebase.auth();
const googleProvider = new firebase.auth.GoogleAuthProvider();

const loginScreen = document.getElementById('loginScreen');
const dashboard = document.getElementById('dashboard');
const loginBtn = document.getElementById('loginBtn');
const loginError = document.getElementById('loginError');

// UID de administrador autorizado (debe coincidir con isAdmin() en firestore.rules).
// No se toma de localStorage para que otra cuenta de Google no pueda entrar al panel.
const ADMIN_UID = 'LnoCiM6hGoNvKEglgminZN2JpxM2';

async function showDashboard(user) {
    loginScreen.classList.add('hidden');
    dashboard.classList.remove('hidden');
    // Esperar a que Auth entregue el token antes de consultar colecciones protegidas.
    try {
        if (user && typeof user.getIdToken === 'function') await user.getIdToken();
    } catch (e) {
        console.warn('No se pudo obtener el token de sesión:', e);
    }
    loadProducts();
    // Refrescar pedidos y estadísticas al iniciar sesión (antes quedaban en 0 hasta pulsar "Actualizar")
    if (typeof loadOrders === 'function') loadOrders();
    if (typeof loadStats === 'function') loadStats();
}

function showLogin() {
    loginScreen.classList.remove('hidden');
    dashboard.classList.add('hidden');
}

// Escuchar cambios en el estado de autenticación

// Resolver posibles redirecciones de Firebase Auth en celulares
auth.getRedirectResult().then(result => {
    if (result.user) {
        console.log("Redirect resuelto exitosamente:", result.user);
    }
}).catch(error => {
    console.error("Error en redirect:", error);
    if (document.getElementById("loginError")) {
        document.getElementById("loginError").textContent = "Error de conexión: " + error.message;
    }
});

auth.onAuthStateChanged((user) => {
    if (user) {
        // Verificar que sea el admin autorizado
        if (user.uid === ADMIN_UID) {
            showDashboard(user);
        } else {
            loginError.textContent = '❌ Esta cuenta de Google no está autorizada como administrador.';
            auth.signOut();
        }
    } else {
        showLogin();
    }
});

// Botón de login con Google
loginBtn.addEventListener('click', async () => {
    loginError.textContent = '';
    loginBtn.disabled = true;
    loginBtn.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 48 48" style="animation: spin 1s linear infinite;"><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
        Conectando...`;
    try {
        const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
        if (isMobile || typeof window.open !== 'function') {
            await auth.signInWithRedirect(googleProvider);
            return;
        }
        try {
            await auth.signInWithPopup(googleProvider);
        } catch (popupErr) {
            const msg = (popupErr && popupErr.message) || '';
            if (
                popupErr.code === "auth/popup-blocked" ||
                popupErr.code === "auth/popup-closed-by-user" ||
                msg.includes("window.open")
            ) {
                console.warn("Popup bloqueado o no soportado. Intentando redirect...", popupErr);
                await auth.signInWithRedirect(googleProvider);
            } else {
                throw popupErr;
            }
        }
    } catch (error) {
        console.error('Error de login:', error);
        if (error.code === 'auth/popup-closed-by-user') {
            loginError.textContent = 'Cerraste la ventana de inicio de sesión. Intentá de nuevo.';
        } else if (error.code === 'auth/popup-blocked') {
            loginError.textContent = 'Tu navegador bloqueó la ventana emergente. Permitila e intentá de nuevo.';
        } else {
            loginError.textContent = 'Error: ' + error.message;
        }
    }
    loginBtn.disabled = false;
    loginBtn.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
        Iniciar sesión con Google`;
});

// Botón de logout
document.getElementById('logoutBtn').addEventListener('click', () => {
    auth.signOut();
});

// Agregar animación de spin para el botón de carga
const spinStyle = document.createElement('style');
spinStyle.textContent = '@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }';
document.head.appendChild(spinStyle);

// ─── HELPER FUNCTIONS ─────────────────────────────────────
function fmt(n) {
    const num = Number(n);
    if (isNaN(num)) return '0';
    // Si es entero, solo separador de miles. Si tiene decimales, mantiene hasta 2.
    const hasDecimals = num % 1 !== 0;
    return num.toLocaleString('es-AR', {
        minimumFractionDigits: hasDecimals ? 2 : 0,
        maximumFractionDigits: 2
    });
}

// ─── TOAST NOTIFICATIONS (admin.html no carga script.js) ──
function showToast(message, type = 'info', duration = 3500) {
    let container = document.getElementById('toastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toastContainer';
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
    const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const icon = document.createElement('span');
    icon.className = 'toast-icon';
    icon.textContent = icons[type] || icons.info;
    const text = document.createElement('span');
    text.className = 'toast-text';
    text.textContent = message;
    const close = document.createElement('button');
    close.className = 'toast-close';
    close.innerHTML = '&times;';
    close.addEventListener('click', () => {
        toast.classList.add('removing');
        setTimeout(() => toast.remove(), 300);
    });
    toast.append(icon, text, close);
    container.appendChild(toast);
    setTimeout(() => {
        if (toast.parentElement) {
            toast.classList.add('removing');
            setTimeout(() => toast.remove(), 300);
        }
    }, duration);
}
window.showToast = showToast;

function renderStarsHtml(rating) {
    const r = Math.round((rating || 0) * 2) / 2;
    let html = '';
    for (let i = 1; i <= 5; i++) {
        if (r >= i) html += '<span style="color:#ffd700">★</span>';
        else if (r >= i - 0.5) html += '<span style="background:linear-gradient(90deg,#ffd700 50%,#555 50%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text">★</span>';
        else html += '<span style="color:#555">★</span>';
    }
    return html;
}

// Detect if a string is a local file path (file://, C:\, C:/, UNC paths, etc.), even with quotes
function isLocalFilePath(url) {
    if (!url) return false;
    const cleanUrl = url.trim().replace(/^["']|["']$/g, '').trim();
    if (/^file:\/\//i.test(cleanUrl) || /^file:\//i.test(cleanUrl)) return true;
    if (/^[a-zA-Z]:[\\\/]/i.test(cleanUrl)) return true;
    if (/^\\\\/i.test(cleanUrl)) return true;
    return false;
}

function showFirebaseErrorAlert(action, error) {
    let msg = `Hubo un error al ${action}:\n\n${error.message}`;
    const errMsg = (error.message || '').toLowerCase();
    if (error.code === 'permission-denied' || errMsg.includes('permission') || errMsg.includes('insufficient')) {
        const currentUser = firebase.auth().currentUser;
        if (currentUser) {
            msg += `\n\n💡 TIP DE SEGURIDAD:\nTu cuenta actual de Google está autenticada en Firebase con el UID:\n\n${currentUser.uid}\n\nAsegúrate de copiar este código exactamente y pegarlo en tus Reglas de Firestore en la consola de Firebase.`;
        } else {
            msg += `\n\n⚠️ No estás autenticado actualmente en Firebase. Por favor inicia sesión con Google.`;
        }
    }
    alert(msg);
}

async function loadAdminReviews(prodId) {
    const list = document.getElementById('adminReviewsList');
    const empty = document.getElementById('adminReviewsEmpty');
    const countEl = document.getElementById('adminReviewCount');
    if (!list) return;
    list.innerHTML = '<div style="text-align:center;color:var(--text-secondary);font-size:.85rem;padding:.5rem">Cargando...</div>';
    if (empty) empty.style.display = 'none';
    try {
        const snap = await db.collection("products").doc(prodId).collection("reviews").orderBy("date", "desc").limit(50).get();
        list.innerHTML = '';
        if (snap.empty) {
            if (empty) empty.style.display = '';
            if (countEl) countEl.textContent = '(0)';
            return;
        }
        if (countEl) countEl.textContent = `(${snap.size})`;
        snap.forEach(doc => {
            const r = doc.data();
            const dateStr = r.date?.toDate?.() ? r.date.toDate().toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }) : '';
            const card = document.createElement('div');
            card.style.cssText = 'background:rgba(255,255,255,.02);border:1px solid var(--surface-border);border-radius:8px;padding:.6rem .8rem;font-size:.82rem';
            card.innerHTML = `
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.3rem">
                    <div>
                        <strong style="color:var(--text-primary)">${r.userName || 'Anónimo'}</strong>
                        <span style="color:var(--text-secondary);margin-left:.4rem">${dateStr}</span>
                    </div>
                    <button class="del-review-btn" data-id="${doc.id}" data-prod="${prodId}" style="background:none;border:none;color:#ff4757;cursor:pointer;font-size:1rem;padding:0 0 0 .5rem" title="Eliminar reseña">&times;</button>
                </div>
                <div>${renderStarsHtml(r.rating)}</div>
                ${r.comment ? `<p style="color:var(--text-secondary);margin:.3rem 0 0 0;line-height:1.4">${r.comment}</p>` : ''}
            `;
            list.appendChild(card);
        });
        list.querySelectorAll('.del-review-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                if (!confirm('¿Eliminar esta reseña?')) return;
                try {
                    await db.collection("products").doc(btn.dataset.prod).collection("reviews").doc(btn.dataset.id).delete();
                    const snap2 = await db.collection("products").doc(btn.dataset.prod).collection("reviews").get();
                    let total = 0, count = 0;
                    snap2.forEach(d => { total += d.data().rating || 0; count++; });
                    const avg = count > 0 ? total / count : 0;
                    await db.collection("products").doc(btn.dataset.prod).update({ rating: avg, reviewCount: count });
                    loadAdminReviews(prodId);
                } catch(e) {
                    console.error(e);
                    showFirebaseErrorAlert('eliminar reseña', e);
                }
            });
        });
    } catch(e) {
        console.error(e);
        list.innerHTML = '<div style="text-align:center;color:#ff4757;font-size:.85rem;padding:.5rem">Error al cargar reseñas</div>';
    }
}

// Products Logic
let adminProducts = [];
let currentUploadedImages = [];
const tbody = document.getElementById('adminProductList');
const adminSearchInput = document.getElementById('adminSearchInput');
const adminCategoryFilter = document.getElementById('adminCategoryFilter');
const adminStatusFilter = document.getElementById('adminStatusFilter');
let unsubscribeProducts = null;

async function loadProducts() {
    return new Promise((resolve) => {
        if (!unsubscribeProducts) {
            tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding: 2rem;">Cargando productos...</td></tr>';
            unsubscribeProducts = db.collection("products").onSnapshot((querySnapshot) => {
                adminProducts = [];
                querySnapshot.forEach((doc) => {
                    adminProducts.push({ id: doc.id, ...doc.data() });
                });
                renderAdminProducts();
                resolve();
            }, (error) => {
                tbody.innerHTML = `<tr>
                    <td colspan="9" style="text-align:center; padding: 2rem; color: #ff4757;">
                        Error de conexión: ${error.message}<br>
                        <button onclick="window.location.reload()" class="magnetic-btn" style="margin-top:1rem;padding:.5rem 1rem">Recargar página</button>
                    </td>
                </tr>`;
                resolve(); // Resolve to not hang awaiters
            });
        } else {
            // Ya estamos escuchando cambios, forzamos un re-render por si acaso
            renderAdminProducts();
            resolve();
        }
    });
}

function renderAdminProducts() {
    tbody.innerHTML = '';
    const migrateBtn = document.getElementById('migrateBtn');
    if (migrateBtn) migrateBtn.style.display = 'none'; // Ocultamos permanentemente este botón para no asustar al usuario

    if (adminProducts.length === 0) {
        tbody.innerHTML = `<tr>
            <td colspan="9" style="text-align:center; padding: 3rem;">
                No se encontraron productos en la base de datos.<br><br>
                <span style="color:var(--text-secondary);font-size:0.9rem;">Si crees que esto es un error de conexión (el internet está lento), toca "Recargar" arriba.</span>
            </td>
        </tr>`;
        return;
    }

    // Populate category filter with ALL official categories + custom ones
    const prevCat = adminCategoryFilter.value;
    
    function escapeHtml(unsafe) {
        return (unsafe || "").toString().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;").replace(/\n/g, " ");
    }

    // Official labels map matching the modal
    const catLabelMap = {
        'auriculares': 'Auriculares',
        'bano': 'Baño',
        'belleza': 'Belleza',
        'bicicletas': 'Bicicletas',
        'calefaccion': 'Calefacción',
        'cargadores-accesorios': 'Cargadores',
        'cargadores': 'Cargadores',
        'celulares': 'Celulares',
        'climatizacion': 'Climatización',
        'cocinas': 'Cocinas',
        'decoracion': 'Decoración',
        'exteriores': 'Exteriores',
        'deportes': 'Fitness y Deporte',
        'fitness': 'Fitness y Deporte',
        'fitness-deportes': 'Fitness y Deporte',
        'gadgets': 'Gadgets',
        'gaming': 'Gaming',
        'herramientas': 'Herramientas',
        'hogar-muebles': 'Hogar y Muebles',
        'iluminacion-gadgets': 'Iluminación',
        'iluminacion': 'Iluminación',
        'limpieza': 'Limpieza',
        'movilidad': 'Monopatines',
        'monopatines': 'Monopatines',
        'parlantes': 'Parlantes',
        'pc': 'PC',
        'proyectores': 'Proyectores',
        'relojes-fundas': 'Relojes y Fundas',
        'relojes': 'Relojes y Fundas',
        'televisores': 'Televisores',
        'tvbox': 'TV Box',
        'ventilacion': 'Ventilación'
    };

    // Load from #prodCategory so filter is always in complete sync
    const prodCatSelect = document.getElementById('prodCategory');
    const categoryOptionsMap = new Map();
    if (prodCatSelect) {
        Array.from(prodCatSelect.options).forEach(opt => {
            if (opt.value) categoryOptionsMap.set(opt.value, opt.textContent.trim());
        });
    }

    // Ensure all official categories are registered
    Object.keys(catLabelMap).forEach(key => {
        if (!['monopatines', 'fitness', 'fitness-deportes', 'cargadores', 'relojes', 'iluminacion'].includes(key)) {
            if (!categoryOptionsMap.has(key)) {
                categoryOptionsMap.set(key, catLabelMap[key]);
            }
        }
    });

    // Also include any other category present in database products
    adminProducts.forEach(p => {
        if (p.category) {
            let normalized = p.category.toLowerCase().trim();
            if (!categoryOptionsMap.has(normalized)) {
                const label = catLabelMap[normalized] || (normalized.charAt(0).toUpperCase() + normalized.slice(1).replace(/-/g, ' '));
                categoryOptionsMap.set(normalized, label);
            }
        }
    });

    const sortedCats = Array.from(categoryOptionsMap.entries()).sort((a, b) => a[1].localeCompare(b[1], 'es'));

    adminCategoryFilter.innerHTML = '<option value="all">Todas las Categorías</option>' + sortedCats.map(([val, label]) => {
        const count = adminProducts.filter(p => {
            let pCat = (p.category || '').toLowerCase().trim();
            if (val === 'movilidad' && (pCat === 'monopatines' || pCat === 'movilidad')) return true;
            if (val === 'deportes' && (pCat === 'fitness' || pCat === 'fitness-deportes' || pCat === 'deportes')) return true;
            if (val === 'cargadores-accesorios' && (pCat === 'cargadores' || pCat === 'cargadores-accesorios')) return true;
            if (val === 'relojes-fundas' && (pCat === 'relojes' || pCat === 'fundas' || pCat === 'relojes-fundas')) return true;
            if (val === 'iluminacion-gadgets' && (pCat === 'iluminacion' || pCat === 'iluminacion-gadgets')) return true;
            return pCat === val;
        }).length;
        const countBadge = count > 0 ? ` (${count})` : '';
        return `<option value="${escapeHtml(val)}">${escapeHtml(label)}${countBadge}</option>`;
    }).join('');
    
    const optionsArray = Array.from(adminCategoryFilter.options);
    if (optionsArray.some(opt => opt.value === prevCat)) {
        adminCategoryFilter.value = prevCat;
    } else {
        adminCategoryFilter.value = 'all';
    }

    // Apply filters with normalization so legacy and canonical categories match seamlessly
    const searchTerm = (adminSearchInput.value || '').toLowerCase().trim();
    const catFilter = (adminCategoryFilter.value || 'all').toLowerCase().trim();
    const statusFilter = adminStatusFilter.value;
    const filtered = adminProducts.filter(p => {
        const matchSearch = !searchTerm || (p.name && p.name.toLowerCase().includes(searchTerm));
        
        let pCat = (p.category || '').toLowerCase().trim();
        if (pCat === 'monopatines') pCat = 'movilidad';
        if (pCat === 'fitness' || pCat === 'fitness-deportes' || pCat === 'fitness-deporte') pCat = 'deportes';
        if (pCat === 'cargadores') pCat = 'cargadores-accesorios';
        if (pCat === 'relojes' || pCat === 'fundas') pCat = 'relojes-fundas';
        if (pCat === 'iluminacion') pCat = 'iluminacion-gadgets';

        let fCat = catFilter;
        if (fCat === 'monopatines') fCat = 'movilidad';
        if (fCat === 'fitness' || fCat === 'fitness-deportes') fCat = 'deportes';
        if (fCat === 'cargadores') fCat = 'cargadores-accesorios';
        if (fCat === 'relojes') fCat = 'relojes-fundas';
        if (fCat === 'iluminacion') fCat = 'iluminacion-gadgets';

        const matchCat = fCat === 'all' || pCat === fCat;
        const matchStatus = statusFilter === 'all' || (statusFilter === 'active' ? p.isActive !== false : p.isActive === false);
        return matchSearch && matchCat && matchStatus;
    });
    
    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding: 2rem; color: var(--text-secondary);">No se encontraron productos con ese filtro.</td></tr>';
        return;
    }

    filtered.forEach(p => {
        const tr = document.createElement('tr');
        if (pendingEdits[p.id]) tr.classList.add('dirty');
        const displayImg = isLocalFilePath(p.image) 
            ? "https://placehold.co/100x100/1a1a2e/ff4757?text=PC+File" 
            : (p.image || 'https://placehold.co/100x100/1a1a2e/00f0ff?text=Mimo!');
        const pend = pendingEdits[p.id];
        const costVal = pend && pend.costTouched ? pend.cost : (p.cost ?? '');
        const priceVal = pend && pend.priceTouched ? pend.price : (p.price ?? '');
        const costCur = (pend && pend.currency) || p.costCurrency || 'ARS';
        tr.innerHTML = `
            <td><input type="checkbox" class="row-select" data-id="${p.id}" ${selectedIds.has(p.id) ? 'checked' : ''} title="Seleccionar"></td>
            <td><img src="${escapeHtml(displayImg)}" alt="img"></td>
            <td><strong>${escapeHtml(p.name)}</strong></td>
            <td style="text-transform: capitalize;">${escapeHtml(p.category)}</td>
            <td><div class="cell-wrap"><button type="button" class="cell-cur-switch" data-id="${p.id}" data-cur="${costCur}" title="Cambiar moneda (ARS ↔ USD)">${costCur === 'USD' ? 'US$' : 'ARS'}</button><input class="cell-input cost-input" data-id="${p.id}" type="number" min="0" step="0.01" value="${costVal}" placeholder="—"></div></td>
            <td><div class="cell-wrap"><span class="cell-cur">$</span><input class="cell-input price-input" data-id="${p.id}" type="number" min="0" step="0.01" value="${priceVal}"></div></td>
            <td>${p.offerPrice ? '$' + fmt(p.offerPrice) : '-'}</td>
            <td style="text-align:center">
                <span class="status-badge ${p.isActive !== false ? 'active' : 'paused'}">
                    ${p.isActive !== false ? '🟢 Activo' : '🔴 Pausado'}
                </span>
            </td>
            <td>
                <a class="action-btn action-link-btn" href="index.html?p=${encodeURIComponent(p.id)}" target="_blank" rel="noopener" title="Ver en tienda">↗</a>
                <button class="action-btn edit-btn" data-id="${p.id}" title="Editar">✏️</button>
                <button class="action-btn del del-btn" data-id="${p.id}" title="Borrar">🗑️</button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    document.querySelectorAll('.edit-btn').forEach(btn => {
        btn.addEventListener('click', (e) => { seqQueue = []; seqIdx = -1; openModal(e.target.closest('.edit-btn').dataset.id); });
    });
    document.querySelectorAll('.del-btn').forEach(btn => {
        btn.addEventListener('click', (e) => deleteProduct(e.target.closest('.del-btn').dataset.id));
    });
    updateBulkBar();
}

// ─── SELECCIÓN MÚLTIPLE + ACCIONES EN LOTE ──────────────
const selectedIds = new Set();
let seqQueue = [];
let seqIdx = -1;
const seqActive = () => seqIdx >= 0 && seqIdx < seqQueue.length;

function updateBulkBar() {
    const bar = document.getElementById('bulkBar');
    const count = document.getElementById('bulkCount');
    if (!bar || !count) return;
    const n = selectedIds.size;
    bar.style.display = n ? 'flex' : 'none';
    count.textContent = `${n} seleccionado${n === 1 ? '' : 's'}`;
    const sa = document.getElementById('selectAll');
    const boxes = [...document.querySelectorAll('#adminProductList .row-select')];
    const checked = boxes.filter(b => b.checked).length;
    if (sa) {
        sa.checked = boxes.length > 0 && checked === boxes.length;
        sa.indeterminate = checked > 0 && checked < boxes.length;
    }
}

tbody.addEventListener('change', (e) => {
    const cb = e.target.closest('.row-select');
    if (!cb) return;
    if (cb.checked) selectedIds.add(cb.dataset.id);
    else selectedIds.delete(cb.dataset.id);
    updateBulkBar();
});

document.getElementById('selectAll').addEventListener('change', (e) => {
    document.querySelectorAll('#adminProductList .row-select').forEach(cb => {
        cb.checked = e.target.checked;
        if (cb.checked) selectedIds.add(cb.dataset.id);
        else selectedIds.delete(cb.dataset.id);
    });
    updateBulkBar();
});

document.getElementById('bulkClearBtn').addEventListener('click', () => {
    selectedIds.clear();
    document.querySelectorAll('#adminProductList .row-select').forEach(cb => { cb.checked = false; });
    updateBulkBar();
});

async function bulkDelete() {
    const ids = [...selectedIds];
    if (!ids.length) return;
    if (!confirm(`¿Borrar ${ids.length} producto${ids.length === 1 ? '' : 's'}? Esta acción no se puede deshacer.`)) return;
    try {
        for (let i = 0; i < ids.length; i += 400) {
            const batch = db.batch();
            ids.slice(i, i + 400).forEach(id => batch.delete(db.collection('products').doc(id)));
            await batch.commit();
        }
        selectedIds.clear();
        alert(`🗑️ ${ids.length} producto${ids.length === 1 ? '' : 's'} borrado${ids.length === 1 ? '' : 's'}.`);
        loadProducts();
    } catch (e) {
        console.error('Error borrando en lote:', e);
        alert('Error: ' + e.message);
    }
}

async function bulkSetActive(active) {
    const ids = [...selectedIds];
    if (!ids.length) return;
    try {
        for (let i = 0; i < ids.length; i += 400) {
            const batch = db.batch();
            ids.slice(i, i + 400).forEach(id => batch.update(db.collection('products').doc(id), { isActive: active }));
            await batch.commit();
        }
        selectedIds.clear();
        alert(`${active ? '🟢' : '🔴'} ${ids.length} producto${ids.length === 1 ? '' : 's'} ${active ? 'activado' : 'pausado'}${ids.length === 1 ? '' : 's'}.`);
        loadProducts();
    } catch (e) {
        console.error('Error actualizando en lote:', e);
        alert('Error: ' + e.message);
    }
}

document.getElementById('bulkDeleteBtn').addEventListener('click', bulkDelete);
document.getElementById('bulkPauseBtn').addEventListener('click', () => bulkSetActive(false));
document.getElementById('bulkActivateBtn').addEventListener('click', () => bulkSetActive(true));

// ─── EDICIÓN SECUENCIAL ─────────────────────────────────
function updateSeqUI() {
    const prog = document.getElementById('seqProgress');
    const skip = document.getElementById('skipBtn');
    const cancel = document.getElementById('cancelBtn');
    if (seqActive()) {
        prog.style.display = '';
        prog.textContent = `${seqIdx + 1} de ${seqQueue.length}`;
        skip.style.display = '';
        cancel.textContent = 'Terminar';
    } else {
        prog.style.display = 'none';
        skip.style.display = 'none';
        cancel.textContent = 'Cancelar';
    }
}

function startSequence() {
    const order = [];
    document.querySelectorAll('#adminProductList .row-select').forEach(cb => {
        if (selectedIds.has(cb.dataset.id)) order.push(cb.dataset.id);
    });
    seqQueue = order.length ? order : [...selectedIds];
    if (!seqQueue.length) return;
    seqIdx = 0;
    openModal(seqQueue[seqIdx]);
}

document.getElementById('bulkEditSeqBtn').addEventListener('click', startSequence);

document.getElementById('skipBtn').addEventListener('click', () => {
    if (!seqActive()) return;
    selectedIds.delete(seqQueue[seqIdx]);
    seqIdx++;
    if (seqActive()) {
        openModal(seqQueue[seqIdx]);
    } else {
        seqQueue = []; seqIdx = -1;
        selectedIds.clear();
        updateSeqUI();
        modal.classList.remove('active');
        document.body.style.overflow = '';
        loadProducts();
        alert('Secuencia terminada.');
    }
});

// ─── EDICIÓN INLINE DE COSTO/PRECIO EN LA LISTA ─────────
// Los cambios quedan "pendientes" (punto ámbar) hasta pulsar Guardar cambios.
const pendingEdits = {};
const MP_REAL_FEE = 0.0781; // 6.45% + IVA

function calcPriceFromCostInline(costARS, margin) {
    const base = costARS * (1 + (margin / 100));
    const v = base / (1 - MP_REAL_FEE);
    return v < 100 ? Math.round(v * 100) / 100 : Math.ceil(v / 100) * 100;
}

function refreshSaveAllBtn() {
    const btn = document.getElementById('saveAllBtn');
    if (!btn) return;
    const n = Object.keys(pendingEdits).length;
    btn.disabled = n === 0;
    btn.style.opacity = n === 0 ? '.4' : '1';
    btn.innerHTML = n === 0 ? '💾 Guardar cambios' : `💾 Guardar cambios <span class="save-dot">${n}</span>`;
}

tbody.addEventListener('input', (e) => {
    const input = e.target.closest('.cell-input');
    if (!input) return;
    const id = input.dataset.id;
    const isCost = input.classList.contains('cost-input');
    if (!pendingEdits[id]) pendingEdits[id] = {};
    const entry = pendingEdits[id];
    if (isCost) { entry.cost = input.value; entry.costTouched = true; }
    else { entry.price = input.value; entry.priceTouched = true; }
    const tr = input.closest('tr');
    if (tr) tr.classList.add('dirty');
    refreshSaveAllBtn();
});

tbody.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.closest('.cell-input')) {
        e.preventDefault();
        saveAllEdits();
    }
});

// Switch de moneda ARS ↔ USD por fila: queda pendiente hasta Guardar cambios
tbody.addEventListener('click', (e) => {
    const sw = e.target.closest('.cell-cur-switch');
    if (!sw) return;
    const id = sw.dataset.id;
    const next = sw.dataset.cur === 'USD' ? 'ARS' : 'USD';
    if (!pendingEdits[id]) pendingEdits[id] = {};
    pendingEdits[id].currency = next;
    sw.dataset.cur = next;
    sw.textContent = next === 'USD' ? 'US$' : 'ARS';
    const tr = sw.closest('tr');
    if (tr) tr.classList.add('dirty');
    refreshSaveAllBtn();
});

async function saveAllEdits() {
    const ids = Object.keys(pendingEdits);
    if (!ids.length) return;
    const btn = document.getElementById('saveAllBtn');
    btn.disabled = true;
    btn.textContent = '⏳ Guardando...';
    let ok = 0;
    const errors = [];
    for (const id of ids) {
        const p = adminProducts.find(x => x.id === id);
        const entry = pendingEdits[id];
        if (!p) { delete pendingEdits[id]; continue; }
        const cost = entry.costTouched ? parseFloat(entry.cost) : (p.cost || 0);
        const manualPrice = entry.priceTouched ? parseFloat(entry.price) : null;
        if (entry.costTouched && (isNaN(cost) || cost < 0)) { errors.push(p.name + ' (costo inválido)'); continue; }
        if (entry.priceTouched && (isNaN(manualPrice) || manualPrice < 0)) { errors.push(p.name + ' (precio inválido)'); continue; }
        const currency = entry.currency || p.costCurrency || 'ARS';
        const currencyChanged = !!entry.currency && entry.currency !== (p.costCurrency || 'ARS');
        let price;
        if ((entry.costTouched || currencyChanged) && currency === 'USD' && !usdRateARS) {
            errors.push(p.name + ' (sin cotización USD, reintentá en unos segundos)');
            continue;
        }
        if (entry.costTouched || currencyChanged) {
            const costARS = currency === 'USD' ? cost * usdRateARS : cost;
            price = calcPriceFromCostInline(costARS, p.margin || 0);
        } else {
            price = manualPrice != null ? manualPrice : p.price;
        }
        try {
            await db.collection('products').doc(id).update({ cost, price, costCurrency: currency });
            const idx = adminProducts.findIndex(x => x.id === id);
            if (idx >= 0) { adminProducts[idx].cost = cost; adminProducts[idx].price = price; adminProducts[idx].costCurrency = currency; }
            delete pendingEdits[id];
            ok++;
        } catch (e) {
            console.error('Error guardando ' + p.name, e);
            errors.push(p.name);
        }
    }
    refreshSaveAllBtn();
    renderAdminProducts();
    if (errors.length) alert('⚠️ ' + ok + ' guardados. Revisar: ' + errors.join(', '));
    else alert('✅ ' + ok + ' productos actualizados.');
}

document.getElementById('saveAllBtn').addEventListener('click', saveAllEdits);

// Modal Logic
const modal = document.getElementById('adminModal');
const form = document.getElementById('productForm');

document.getElementById('addProductBtn').addEventListener('click', () => openModal());
document.getElementById('reloadBtn').addEventListener('click', async (e) => {
    const btn = e.target;
    const originalText = btn.innerHTML;
    btn.innerHTML = '⏳ Cargando...';
    btn.disabled = true;
    btn.style.opacity = '0.5';
    await loadProducts();
    btn.innerHTML = originalText;
    btn.disabled = false;
    btn.style.opacity = '1';
});
document.getElementById('cancelBtn').addEventListener('click', () => {
    seqQueue = []; seqIdx = -1;
    updateSeqUI();
    modal.classList.remove('active');
        document.body.style.overflow = '';
});

// Botones rápidos de margen: solo rellenan el formulario del producto en edición
document.querySelectorAll('#productForm .margin-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.getElementById('prodMargin').value = btn.dataset.margin;
        updateCalculatedPrice();
    });
});

adminSearchInput.addEventListener('input', renderAdminProducts);
adminCategoryFilter.addEventListener('change', renderAdminProducts);
adminStatusFilter.addEventListener('change', renderAdminProducts);

function openModal(id = null) {
    form.reset();
    document.getElementById('prodId').value = '';
    document.getElementById('prodCost').value = '0';
    document.getElementById('prodCurrency').dataset.currency = 'ARS';
    document.getElementById('prodCurrencyLabel').textContent = 'ARS';
    document.getElementById('prodMargin').value = '20';
    resetTierForm();
    document.getElementById('modalTitle').textContent = 'Agregar Producto';
    
    currentUploadedImages = [];
    const previewContainer = document.getElementById('imgPreviewContainer');
    Array.from(previewContainer.querySelectorAll('img')).forEach(img => img.remove());
    const statusText = previewContainer.querySelector('span');
    if (statusText) statusText.textContent = '';
    previewContainer.style.display = 'none';
    
    if (id) {
        document.getElementById('modalTitle').textContent = 'Editar Producto';
        const p = adminProducts.find(x => x.id === id);
        if (p) {
            document.getElementById('prodId').value = p.id;
            document.getElementById('prodName').value = p.name || '';
            let cat = p.category || '';
            if (cat === 'monopatines') cat = 'movilidad';
            if (cat === 'fitness' || cat === 'fitness-deportes') cat = 'deportes';
            document.getElementById('prodCategory').value = cat;
            document.getElementById('prodCost').value = p.cost || 0;
            document.getElementById('prodCurrency').dataset.currency = p.costCurrency || 'ARS';
            document.getElementById('prodCurrencyLabel').textContent = p.costCurrency || 'ARS';
            document.getElementById('prodMargin').value = p.margin || 30;
            loadTiersToForm(p.tiers);
            document.getElementById('prodPrice').value = p.price;
            document.getElementById('prodOffer').value = p.offerPrice || '';
            document.getElementById('prodBadge').value = p.badge || '';
            document.getElementById('prodDesc').value = p.description || '';
            let imgsToLoad = [];
            if (p.fullImages) {
                try { imgsToLoad = JSON.parse(p.fullImages); } catch(e) {}
            }
            if (imgsToLoad.length === 0 && p.image) {
                imgsToLoad = [p.image];
            }
            
            // Clean local files from the list loaded into the editor
            currentUploadedImages = imgsToLoad.filter(src => !isLocalFilePath(src));
            
            // Check if primary image is a local path
            if (p.image && isLocalFilePath(p.image)) {
                document.getElementById('prodImg').value = '';
                alert("Atención: Este producto tenía guardada una ruta de archivo local de tu PC (por ejemplo C:\\ o file://). Hemos limpiado el campo de la imagen para evitar errores. Por favor, sube una nueva imagen usando el botón 'Subir desde PC/Móvil' o pega un enlace de internet válido.");
            } else {
                document.getElementById('prodImg').value = p.image || '';
            }
            document.getElementById('prodFeatured').checked = p.isFeatured || false;
            document.getElementById('prodActive').checked = p.isActive !== false;

            
            if (imgsToLoad.length > 0) {
                currentUploadedImages = imgsToLoad;
                renderImagePreviews();
            }
            
            // Load reviews for this product
            loadAdminReviews(id);
            // Auto-open reviews panel
            const panel = document.getElementById('adminReviewsPanel');
            const arrow = document.getElementById('adminReviewsArrow');
            if (panel) panel.style.display = '';
            if (arrow) arrow.style.transform = 'rotate(90deg)';
        }
    }
    modal.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    document.body.style.overflow = 'hidden';
    updateSeqUI();
    // Disparar evento para que aparezca la cruz de borrar imagen
    document.getElementById('prodImg').dispatchEvent(new Event('input'));
    // Update profit display
    updateProfitDisplay();
    // Update live cost conversion (USD → ARS)
    updateCostARSDisplay();
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('prodId').value;
    
    let finalImages = [...currentUploadedImages];
    let typedUrl = document.getElementById('prodImg').value.trim();
    
    // Si escribió un link pero olvidó hacer clic en "+ Agregar URL", agregarlo automáticamente
    if (typedUrl) {
        typedUrl = typedUrl.replace(/^["']|["']$/g, '').trim();
        if (!isLocalFilePath(typedUrl) && !finalImages.includes(typedUrl)) {
            finalImages.push(typedUrl);
        }
    }
    
    // Validar que tengamos al menos una imagen en la colección
    if (finalImages.length === 0) {
        finalImages.push('https://placehold.co/400x400/1a1a2e/00f0ff?text=Mimo!');
    }
    
    // Filtrar rutas locales
    finalImages = finalImages.filter(img => !isLocalFilePath(img));
    
    // La imagen principal será la primera de la lista
    const mainImgUrl = finalImages[0];
    
    const productData = {
        name: document.getElementById('prodName').value,
        category: document.getElementById('prodCategory').value,
        price: (() => { const v = parseFloat(document.getElementById('prodPrice').value) || 0; return v < 100 ? v : Math.ceil(v / 100) * 100; })(),
        cost: parseFloat(document.getElementById('prodCost').value) || 0,
        costCurrency: document.getElementById('prodCurrency').dataset.currency || 'ARS',
        margin: parseInt(document.getElementById('prodMargin').value) || 0,
        tiers: readTiersFromForm(),
        offerPrice: document.getElementById('prodOffer').value ? (() => { const v = parseFloat(document.getElementById('prodOffer').value) || 0; return v < 100 ? v : Math.ceil(v / 100) * 100; })() : null,
        badge: document.getElementById('prodBadge').value,
        description: document.getElementById('prodDesc').value,
        image: mainImgUrl,
        fullImages: JSON.stringify(finalImages),
        isFeatured: document.getElementById('prodFeatured').checked,
        isActive: document.getElementById('prodActive').checked,
    };

    const saveBtn = document.getElementById('saveBtn');
    saveBtn.textContent = 'Guardando...';
    saveBtn.disabled = true;

    try {
        if (id) {
            await db.collection("products").doc(id).update(productData);
        } else {
            await db.collection("products").add(productData);
        }
        if (typeof loadReviewsProductSelect === 'function') {
            loadReviewsProductSelect();
        }
        if (seqActive()) {
            selectedIds.delete(id);
            seqIdx++;
            await loadProducts();
            if (seqActive()) {
                openModal(seqQueue[seqIdx]);
            } else {
                seqQueue = []; seqIdx = -1;
                selectedIds.clear();
                updateSeqUI();
                modal.classList.remove('active');
        document.body.style.overflow = '';
                alert('✅ Secuencia completa.');
            }
        } else {
            modal.classList.remove('active');
        document.body.style.overflow = '';
            await loadProducts();
        }
    } catch (error) {
        console.error("Error guardando:", error);
        showFirebaseErrorAlert('guardar el producto', error);
    }

    saveBtn.textContent = 'Guardar Producto';
    saveBtn.disabled = false;
});

// ─── CURRENCY CONVERSION ────────────────────────────────
let usdRateARS = null;
let usdRateFetchedAt = 0;
const USD_REFRESH_MS = 10 * 60 * 1000; // recargar la cotización cada 10 min

async function fetchUsdRate() {
    try {
        const resp = await fetch('https://dolarapi.com/v1/dolares/blue');
        const data = await resp.json();
        if (data && data.venta) {
            usdRateARS = data.venta;
            usdRateFetchedAt = Date.now();
            updateCalculatedPrice();
        }
    } catch(e) { /* ignore */ }
}
fetchUsdRate();
setInterval(() => {
    if (Date.now() - usdRateFetchedAt > USD_REFRESH_MS) fetchUsdRate();
}, 60 * 1000);

function getCostCurrency() {
    return document.getElementById('prodCurrency').dataset.currency || 'ARS';
}

function getCostInARS() {
    const cost = parseFloat(document.getElementById('prodCost').value) || 0;
    const currency = getCostCurrency();
    if (currency === 'USD' && usdRateARS) return cost * usdRateARS;
    return cost;
}

function updateCostARSDisplay() {
    const el = document.getElementById('prodCostARS');
    if (!el) return;
    const cost = parseFloat(document.getElementById('prodCost').value) || 0;
    const currency = getCostCurrency();
    if (currency === 'USD' && cost > 0) {
        if (usdRateARS) {
            const ars = cost * usdRateARS;
            el.textContent = `= $${fmt(Math.round(ars))} ARS (costo en pesos, Dólar Blue $${fmt(Math.round(usdRateARS))})`;
            el.style.color = '#2ed573';
        } else {
            el.textContent = 'Consultando cotización del dólar...';
            el.style.color = 'var(--text-secondary)';
        }
    } else {
        el.textContent = '\u00A0';
    }
}

// Profit calculation helper (supports normal price and reduced profit on active offer)
function updateProfitDisplay() {
    const costARS = getCostInARS();
    const regularPrice = parseFloat(document.getElementById('prodPrice').value) || 0;
    const offerInput = document.getElementById('prodOffer');
    const offerPrice = offerInput ? parseFloat(offerInput.value) || 0 : 0;

    // Si tiene un precio de oferta válido y menor al regular, la ganancia real disminuye según la oferta
    const hasOffer = offerPrice > 0 && offerPrice < regularPrice;
    const effectivePrice = hasOffer ? offerPrice : regularPrice;

    const profit = effectivePrice * (1 - MP_REAL_FEE) - costARS;
    const marginPct = costARS > 0 ? Math.round((profit / costARS) * 100) : 0;
    const display = document.getElementById('prodProfitDisplay');
    const currency = getCostCurrency();
    const rateInfo = (currency === 'USD' && usdRateARS) ? ` (${usdRateARS} ARS/USD)` : '';

    if (display) {
        if (hasOffer) {
            const regularProfit = regularPrice * (1 - MP_REAL_FEE) - costARS;
            display.innerHTML = `<span style="color:#ff9f43;font-weight:700">Ganancia con Oferta: $${fmt(profit)} (${marginPct}% s/costo${rateInfo})</span> <span style="font-size:0.82em;opacity:0.75;color:var(--text-secondary)">(Normal: $${fmt(regularProfit)})</span>`;
        } else {
            display.textContent = `Ganancia: $${fmt(profit)} (${marginPct}% sobre costo${rateInfo})`;
        }
        if (profit < 0) {
            display.style.color = '#ff4757';
        } else if (!hasOffer) {
            display.style.color = '#2ed573';
        }
    }
}

// Auto-calculate price
function updateCalculatedPrice() {
    const costARS = getCostInARS();
    const margin = parseFloat(document.getElementById('prodMargin').value) || 0;
    const basePrice = costARS * (1 + (margin / 100));
    const rawFinal = basePrice / (1 - MP_REAL_FEE);
    const finalPrice = rawFinal < 100 ? rawFinal : Math.ceil(rawFinal / 100) * 100;
    document.getElementById('prodPrice').value = finalPrice;
    
    updateProfitDisplay();
    updateCostARSDisplay();
    updateTierPrices();
}

// ─── PRECIOS POR CANTIDAD (MAYORISTA) ─────────────────────
// Tramo 1 = costo/precio base. Tramos siguientes: misma fórmula (margen + MP + redondeo).
function calcFinalPrice(costARS, margin) {
    const basePrice = costARS * (1 + (margin / 100));
    const rawFinal = basePrice / (1 - MP_REAL_FEE);
    return rawFinal < 100 ? Math.round(rawFinal * 100) / 100 : Math.ceil(rawFinal / 100) * 100;
}

const DEFAULT_TIER_QTYS = [3, 6, 10];

function createTierRowElement(minQty = '', cost = '') {
    const row = document.createElement('div');
    row.className = 'tier-row-input';
    row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr 1fr 34px;gap:.5rem;align-items:center;margin-bottom:.4rem;';
    
    row.innerHTML = `
        <input type="number" class="tier-qty-input" min="2" step="1" value="${minQty}" placeholder="Ej: 3">
        <input type="number" class="tier-cost-input" min="0" step="0.01" value="${cost !== '' ? cost : ''}" placeholder="Costo">
        <strong style="color:#2ed573;font-size:.9rem;" class="tier-price-display">—</strong>
        <button type="button" class="tier-remove-btn" title="Eliminar / limpiar tramo" style="background:rgba(255,71,87,.1);border:1px solid rgba(255,71,87,.25);color:#ff4757;border-radius:6px;width:32px;height:32px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:1.1rem;line-height:1;transition:all .2s;">&times;</button>
    `;

    const qtyInput = row.querySelector('.tier-qty-input');
    const costInput = row.querySelector('.tier-cost-input');
    const removeBtn = row.querySelector('.tier-remove-btn');

    qtyInput.addEventListener('input', updateTierPrices);
    costInput.addEventListener('input', updateTierPrices);
    removeBtn.addEventListener('click', () => {
        const container = document.getElementById('tiersContainer');
        if (!container) return;
        const allRows = container.querySelectorAll('.tier-row-input');
        if (allRows.length > 3) {
            row.remove();
        } else {
            // Mantener los 3 tramos estándar visibles, solo limpiar el costo
            costInput.value = '';
        }
        updateTierPrices();
    });

    return row;
}

function updateTierPrices() {
    const margin = parseFloat(document.getElementById('prodMargin').value) || 0;
    const currency = getCostCurrency();
    const rows = document.querySelectorAll('#tiersContainer .tier-row-input');

    rows.forEach(row => {
        const costInput = row.querySelector('.tier-cost-input');
        const priceDisplay = row.querySelector('.tier-price-display');
        if (!costInput || !priceDisplay) return;

        let cost = parseFloat(costInput.value) || 0;
        let costARS = (currency === 'USD' && usdRateARS) ? cost * usdRateARS : cost;

        if (costARS > 0) {
            priceDisplay.textContent = '$' + fmt(calcFinalPrice(costARS, margin));
        } else {
            priceDisplay.textContent = '—';
        }
    });
}

function readTiersFromForm() {
    const tiers = [];
    const margin = parseFloat(document.getElementById('prodMargin').value) || 0;
    const currency = getCostCurrency();
    const rows = document.querySelectorAll('#tiersContainer .tier-row-input');

    rows.forEach(row => {
        const qtyInput = row.querySelector('.tier-qty-input');
        const costInput = row.querySelector('.tier-cost-input');
        if (!qtyInput || !costInput) return;

        const minQty = parseInt(qtyInput.value) || 0;
        const cost = parseFloat(costInput.value) || 0;

        if (minQty >= 2 && cost > 0) {
            let costARS = (currency === 'USD' && usdRateARS) ? cost * usdRateARS : cost;
            tiers.push({
                minQty,
                cost,
                costCurrency: currency,
                price: calcFinalPrice(costARS, margin)
            });
        }
    });

    tiers.sort((a, b) => a.minQty - b.minQty);
    return tiers;
}

function resetTierForm() {
    const container = document.getElementById('tiersContainer');
    if (!container) return;
    container.innerHTML = '';
    DEFAULT_TIER_QTYS.forEach(qty => {
        container.appendChild(createTierRowElement(qty, ''));
    });
    updateTierPrices();
}

function loadTiersToForm(tiers) {
    const container = document.getElementById('tiersContainer');
    if (!container) return;
    container.innerHTML = '';

    if (Array.isArray(tiers) && tiers.length > 0) {
        const valid = tiers.filter(t => t && t.minQty >= 2 && (t.cost > 0 || t.price > 0));
        if (valid.length > 0) {
            valid.forEach(t => {
                container.appendChild(createTierRowElement(t.minQty, t.cost || ''));
            });
            // Si hay menos de 3, rellenar hasta los 3 estándar
            while (container.querySelectorAll('.tier-row-input').length < 3) {
                const count = container.querySelectorAll('.tier-row-input').length;
                const nextQty = DEFAULT_TIER_QTYS[count] || (count + 1) * 5;
                container.appendChild(createTierRowElement(nextQty, ''));
            }
            updateTierPrices();
            return;
        }
    }
    resetTierForm();
}

const addTierBtn = document.getElementById('addTierBtn');
if (addTierBtn) {
    addTierBtn.addEventListener('click', () => {
        const container = document.getElementById('tiersContainer');
        if (!container) return;
        const rows = container.querySelectorAll('.tier-row-input');
        let nextQty = 15;
        if (rows.length > 0) {
            const lastRowQty = parseInt(rows[rows.length - 1].querySelector('.tier-qty-input')?.value) || 10;
            nextQty = lastRowQty >= 10 ? lastRowQty + 5 : lastRowQty + 3;
        }
        container.appendChild(createTierRowElement(nextQty, ''));
        updateTierPrices();
    });
}
resetTierForm();

document.getElementById('prodCost').addEventListener('input', updateCalculatedPrice);
document.getElementById('prodMargin').addEventListener('input', updateCalculatedPrice);
document.getElementById('prodCurrency').addEventListener('click', () => {
    const btn = document.getElementById('prodCurrency');
    const next = btn.dataset.currency === 'USD' ? 'ARS' : 'USD';
    btn.dataset.currency = next;
    document.getElementById('prodCurrencyLabel').textContent = next;
    updateCalculatedPrice();
});

// Update profit display if user manually edits final price or offer price
document.getElementById('prodPrice').addEventListener('input', updateProfitDisplay);
document.getElementById('prodOffer').addEventListener('input', updateProfitDisplay);

async function deleteProduct(id) {
    if (confirm("¿Estás seguro de que quieres borrar este producto?")) {
        try {
            await db.collection("products").doc(id).delete();
            loadProducts();
        } catch (error) {
            console.error("Error eliminando producto:", error);
            showFirebaseErrorAlert('eliminar el producto', error);
        }
    }
}

// Migrate Initial Data
document.getElementById('migrateBtn').addEventListener('click', async () => {
    if(!confirm("Esto cargará los 12 productos iniciales en Firebase. Solo debes hacerlo 1 vez. ¿Continuar?")) return;
    const btn = document.getElementById('migrateBtn');
    btn.textContent = 'Cargando...';
    btn.disabled = true;
    
    const initialProducts = [
        { name: "Sony WH-1000XM5", category: "auriculares", price: 349.00, oldPrice: 349.00, offerPrice: 244.30, badge: "-30%", isFeatured: true, description: "Cancelación de ruido líder en la industria. 30 horas de batería. Audio Hi-Res.", image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&h=300&fit=crop", fullImages: '["https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&h=600&fit=crop"]' },
        { name: "MimoPods Pro Max", category: "auriculares", price: 199.00, description: "Cancelación activa de ruido. Audio espacial. Chip M2. Resistencia al agua IPX4.", image: "https://images.unsplash.com/photo-1583394838336-acd977736f90?w=400&h=300&fit=crop", fullImages: '["https://images.unsplash.com/photo-1583394838336-acd977736f90?w=600&h=600&fit=crop"]' },
        { name: "JBL Charge 5", category: "parlantes", price: 179.00, offerPrice: 179.00, badge: "Más Vendido", isFeatured: true, description: "Sonido potente JBL Original Pro. Resistencia al agua IP67. 20 horas de batería.", image: "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=400&h=300&fit=crop", fullImages: '["https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=600&h=600&fit=crop"]' },
        { name: "Marshall Stanmore II", category: "parlantes", price: 349.00, description: "Diseño clásico Marshall. Bluetooth 5.0. Multi-host. Sonido amplio y dinámico.", image: "https://images.unsplash.com/photo-1545454675-3531b543be5d?w=400&h=300&fit=crop", fullImages: '["https://images.unsplash.com/photo-1545454675-3531b543be5d?w=600&h=600&fit=crop"]' },
        { name: "Amazon Fire TV Stick 4K", category: "tvbox", price: 49.99, oldPrice: 49.99, offerPrice: 42.49, badge: "-15%", isFeatured: true, description: "Streaming en 4K Ultra HD. Wi-Fi 6. Control por voz con Alexa.", image: "https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=400&h=300&fit=crop", fullImages: '["https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=600&h=600&fit=crop"]' },
        { name: "Google Chromecast 4K", category: "tvbox", price: 59.99, description: "Google TV integrado. Resolución 4K HDR. Control remoto con Google Assistant.", image: "https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=400&h=300&fit=crop", fullImages: '["https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=600&h=600&fit=crop"]' },
        { name: "Samsung 55\" QLED 4K", category: "televisores", price: 699.00, oldPrice: 699.00, offerPrice: 559.20, badge: "-20%", isFeatured: true, description: "Pantalla QLED 55 pulgadas. Resolución 4K. Quantum Processor. Smart Hub.", image: "https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?w=400&h=300&fit=crop", fullImages: '["https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?w=600&h=600&fit=crop"]' },
        { name: "LG OLED 65\" C3", category: "televisores", price: 1299.00, description: "OLED evo 65 pulgadas. Negro perfecto. Dolby Vision IQ y Atmos. Procesador α9 Gen6.", image: "https://images.unsplash.com/photo-1461151304267-38535e780c79?w=400&h=300&fit=crop", fullImages: '["https://images.unsplash.com/photo-1461151304267-38535e780c79?w=600&h=600&fit=crop"]' },
        { name: "Cocina Inducción Premium", category: "cocinas", price: 899.00, offerPrice: 899.00, badge: "Más Vendido", isFeatured: true, description: "4 zonas de inducción. Horno eléctrico 70L. Panel táctil digital.", image: "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=400&h=300&fit=crop", fullImages: '["https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=600&h=600&fit=crop"]' },
        { name: "Cocina Mixta 6 Hornallas", category: "cocinas", price: 649.00, description: "6 hornallas (4 gas + 2 eléctricas). Horno con grill. Encendido automático.", image: "https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?w=400&h=300&fit=crop", fullImages: '["https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?w=600&h=600&fit=crop"]' },
        { name: "Heladera Side by Side Inox", category: "heladeras", price: 1199.00, description: "Side by Side. 580L de capacidad. Dispensador de agua y hielo. No Frost.", image: "https://images.unsplash.com/photo-1571175443880-49e1d25b2bc5?w=400&h=300&fit=crop", fullImages: '["https://images.unsplash.com/photo-1571175443880-49e1d25b2bc5?w=600&h=600&fit=crop"]' },
        { name: "Heladera NoFrost 400L", category: "heladeras", price: 799.00, description: "400L de capacidad. Sistema No Frost. Cajón de frutas y verduras.", image: "https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?w=400&h=300&fit=crop", fullImages: '["https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?w=600&h=600&fit=crop"]' }
    ];

    try {
        for (const p of initialProducts) {
            await db.collection("products").add(p);
        }
        btn.textContent = 'Cargado ✓';
        setTimeout(() => btn.style.display = 'none', 2000);
        loadProducts();
    } catch(e) {
        console.error("Error migrando productos", e);
        alert("Error al cargar productos iniciales.");
        btn.textContent = 'Reintentar';
        btn.disabled = false;
    }
});


// Global preview renderer
function renderImagePreviews() {
    const previewContainer = document.getElementById('imgPreviewContainer');
    Array.from(previewContainer.querySelectorAll('.preview-img-wrapper')).forEach(w => w.remove());
    const statusText = previewContainer.querySelector('span');
    
    if (currentUploadedImages.length === 0) {
        previewContainer.style.display = 'none';
        document.getElementById('prodImg').value = '';
        document.getElementById('clearImgBtn').style.display = 'none';
        return;
    }
    
    currentUploadedImages.forEach((src, index) => {
        const wrapper = document.createElement('div');
        wrapper.className = 'preview-img-wrapper';
        wrapper.style.cssText = "position: relative; display: inline-block;";
        
        const imgEl = document.createElement('img');
        if (isLocalFilePath(src)) {
            imgEl.src = "https://placehold.co/100x100/1a1a2e/ff4757?text=Local+File+Blocked";
            imgEl.title = "Archivo local bloqueado: " + src;
        } else {
            imgEl.src = src;
        }
        imgEl.style.cssText = "width: 60px; height: 60px; border-radius: 8px; object-fit: cover; border: 1px solid var(--surface-border);";
        
        const delBtn = document.createElement('button');
        delBtn.innerHTML = '&times;';
        delBtn.style.cssText = "position: absolute; top: -8px; right: -8px; background: #ff4757; color: white; border: none; border-radius: 50%; width: 22px; height: 22px; font-size: 16px; line-height: 1; cursor: pointer; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 5px rgba(0,0,0,0.5);";
        delBtn.onclick = (e) => {
            e.preventDefault();
            currentUploadedImages.splice(index, 1);
            renderImagePreviews();
        };
        
        wrapper.appendChild(imgEl);
        wrapper.appendChild(delBtn);
        previewContainer.appendChild(wrapper);
    });
    
    if(statusText) {
        statusText.textContent = `${currentUploadedImages.length} imagen(es) listas`;
        statusText.style.color = 'var(--accent-color)';
    }
    previewContainer.style.display = 'flex';
    document.getElementById('clearImgBtn').style.display = 'block';
}

// Image Upload and Preview Handler
document.getElementById('prodImgFile').addEventListener('change', async function(e) {
    const files = Array.from(e.target.files);
    if (!files.length) return;

    for(let file of files) {
        const base64 = await compressImageFile(file);
        currentUploadedImages.push(base64);
    }
    
    renderImagePreviews();
});

function compressImageFile(file) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = function(event) {
            const img = new Image();
            img.onload = function() {
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 800;
                const MAX_HEIGHT = 800;
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; }
                } else {
                    if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
                resolve(dataUrl);
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    });
}

// Update preview live if typing a URL
const prodImgInput = document.getElementById('prodImg');
const clearImgBtn = document.getElementById('clearImgBtn');
const addImgUrlBtn = document.getElementById('addImgUrlBtn');

// Add Image URL explicitly
if (addImgUrlBtn) {
    addImgUrlBtn.addEventListener('click', () => {
        let url = prodImgInput.value.trim();
        if (!url) {
            alert('Por favor, ingresá una URL válida antes de agregar.');
            return;
        }
        url = url.replace(/^["']|["']$/g, '').trim();
        if (isLocalFilePath(url)) {
            alert('Error: No podés usar una ruta de tu PC (file://).');
            return;
        }
        
        // Add to images if not already present
        if (!currentUploadedImages.includes(url)) {
            currentUploadedImages.push(url);
            renderImagePreviews();
            // Empty the URL input field so the user can easily paste another one!
            prodImgInput.value = '';
            showToast('Imagen agregada con éxito', 'success');
        } else {
            alert('Esta imagen ya está agregada.');
        }
    });
}

// Toggle clear all button visibility dynamically
prodImgInput.addEventListener('input', function(e) {
    let url = e.target.value.trim();
    if (url || currentUploadedImages.length > 0) {
        clearImgBtn.style.display = 'block';
    } else {
        clearImgBtn.style.display = 'none';
    }
});

clearImgBtn.addEventListener('click', () => {
    prodImgInput.value = '';
    currentUploadedImages = [];
    renderImagePreviews();
});

// ─── COST CALCULATOR LOGIC ─────────────────────────────────
const toggleCalcBtn = document.getElementById('toggleCalcBtn');
const calculatorBody = document.getElementById('calculatorBody');
const calcCurrency = document.getElementById('calcCurrency');
const calcCost = document.getElementById('calcCost');
const calcUsdRate = document.getElementById('calcUsdRate');
const fetchRateBtn = document.getElementById('fetchRateBtn');
const calcShipping = document.getElementById('calcShipping');
const calcProfit = document.getElementById('calcProfit');
const usdRateGroup = document.getElementById('usdRateGroup');

const resNetCost = document.getElementById('resNetCost');
const resMpFee = document.getElementById('resMpFee');
const resSellPrice = document.getElementById('resSellPrice');
const resNetProfit = document.getElementById('resNetProfit');
const rateSource = document.getElementById('rateSource');

if (toggleCalcBtn && calculatorBody) {
    // Expand/Collapse
    toggleCalcBtn.addEventListener('click', () => {
        toggleCalcBtn.classList.toggle('active');
        calculatorBody.classList.toggle('hidden');
    });

    // Toggle USD rate field based on currency selection
    calcCurrency.addEventListener('change', () => {
        if (calcCurrency.value === 'USD') {
            usdRateGroup.style.display = 'flex';
        } else {
            usdRateGroup.style.display = 'none';
        }
        calculateCosts();
    });

    // Event listeners for recalculation
    [calcCost, calcUsdRate, calcProfit].forEach(input => {
        input.addEventListener('input', calculateCosts);
    });

    // API button
    if (fetchRateBtn) {
        fetchRateBtn.addEventListener('click', fetchUsdRate);
    }

    async function fetchUsdRate() {
        if (fetchRateBtn) fetchRateBtn.textContent = '⏳';
        try {
            const res = await fetch('https://dolarapi.com/v1/dolares/blue');
            if (!res.ok) throw new Error('API Error');
            const data = await res.json();
            if (data && data.venta) {
                calcUsdRate.value = Math.round(data.venta);
                if (rateSource) {
                    const date = new Date(data.fechaActualizacion);
                    rateSource.textContent = `Dólar Blue: $${data.venta} (Act: ${date.toLocaleTimeString()})`;
                    rateSource.style.color = '#2ed573';
                }
                calculateCosts();
            }
        } catch (e) {
            console.error('Error fetching exchange rate:', e);
            if (rateSource) {
                rateSource.textContent = 'Error al consultar. Ingresa manual.';
                rateSource.style.color = '#ff4757';
            }
        } finally {
            if (fetchRateBtn) fetchRateBtn.textContent = '🔄 API';
        }
    }

    function calculateCosts() {
        const cost = parseFloat(calcCost.value) || 0;
        const rate = parseFloat(calcUsdRate.value) || 1;
        const shipping = 0;
        const margin = parseFloat(calcProfit.value) || 0;

        // Convert cost to ARS if USD is selected
        const costInArs = calcCurrency.value === 'USD' ? cost * rate : cost;
        const netCost = costInArs + shipping;

        // Calculate Sell Price: NetCost * (1 + Margin%) / (1 - MercadoPagoFee%)
        const mpFeeRate = 0.065;
        const sellPrice = netCost * (1 + margin / 100) / (1 - mpFeeRate);
        const mpFee = sellPrice * mpFeeRate;
        const netProfit = sellPrice - mpFee - netCost;

        // Update UI
        resNetCost.textContent = `$${netCost.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ARS`;
        resMpFee.textContent = `$${mpFee.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ARS`;
        resSellPrice.textContent = `$${sellPrice.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ARS`;
        resNetProfit.textContent = `$${netProfit.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ARS`;
    }

    // Initial load
    fetchUsdRate();
    calculateCosts();
}

// ─── SHIPPING RATES ──────────────────────────────────────────
const ratesBody = document.getElementById('shippingRatesBody');

async function loadShippingRates() {
    try {
        const doc = await db.collection('config').doc('shipping').get();
        const rates = doc.exists ? doc.data().rates || {} : {};
        ratesBody.innerHTML = '';
        Object.entries(rates).forEach(([prov, rate]) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `<td><strong>${prov}</strong></td>
                <td>$${rate.base}</td>
                <td>$${rate.perKg}</td>
                <td><button class="action-btn del del-rate-btn" data-prov="${prov}" title="Eliminar">🗑️</button></td>`;
            ratesBody.appendChild(tr);
        });
        if (Object.keys(rates).length === 0) {
            ratesBody.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:1.5rem;color:var(--text-secondary)">No hay tarifas configuradas. Agregá una abajo.</td></tr>';
        }
        // Attach delete handlers
        document.querySelectorAll('.del-rate-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const prov = btn.dataset.prov;
                if (!confirm(`¿Eliminar tarifa para ${prov}?`)) return;
                try {
                    const doc = await db.collection('config').doc('shipping').get();
                    const rates = doc.exists ? doc.data().rates || {} : {};
                    delete rates[prov];
                    await db.collection('config').doc('shipping').set({ rates });
                    loadShippingRates();
                } catch (error) {
                    console.error('Error deleting rate:', error);
                    showFirebaseErrorAlert('eliminar la tarifa de envío', error);
                }
            });
        });
    } catch (e) {
        console.error('Error loading rates:', e);
    }
}

document.getElementById('addRateBtn').addEventListener('click', async () => {
    const prov = document.getElementById('newRateProvince').value.trim();
    const base = parseFloat(document.getElementById('newRateBase').value);
    const perKg = parseFloat(document.getElementById('newRatePerKg').value);
    if (!prov || isNaN(base) || isNaN(perKg)) { alert('Completá todos los campos.'); return; }
    try {
        const doc = await db.collection('config').doc('shipping').get();
        const rates = doc.exists ? doc.data().rates || {} : {};
        rates[prov] = { base, perKg };
        await db.collection('config').doc('shipping').set({ rates });
        document.getElementById('newRateProvince').value = '';
        document.getElementById('newRateBase').value = '';
        document.getElementById('newRatePerKg').value = '';
        loadShippingRates();
    } catch (e) {
        console.error('Error adding rate:', e);
        showFirebaseErrorAlert('agregar la tarifa de envío', e);
    }
});

// Load rates on init
loadShippingRates();

// ─── STATISTICS ──────────────────────────────────────────────
// Estados que implican que el pago ya se acreditó (para facturación y conteo de pagados)
const PAID_ORDER_STATUSES = ['paid', 'shipped', 'delivered'];

async function loadStats(period = 'all') {
    try {
        const snapshot = await db.collection('orders').get();
        let totalRevenue = 0, paidCount = 0, totalCount = 0;
        const productCount = {};
        
        const dateFilter = document.getElementById('statDateFilter').value;
        const monthFilter = document.getElementById('statMonthFilter').value;
        const yearFilter = document.getElementById('statYearFilter').value;

        const now = new Date();
        const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const startOfWeek = new Date(startOfDay);
        startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const startOfYear = new Date(now.getFullYear(), 0, 1);

        snapshot.forEach(doc => {
            const o = doc.data();
            const orderDate = o.createdAt ? (o.createdAt.toDate ? o.createdAt.toDate() : new Date(o.createdAt)) : null;
            
            let include = true;
            if (orderDate) {
                // Check custom filters first
                if (dateFilter) {
                    const [y, m, d] = dateFilter.split('-');
                    if (orderDate.getFullYear() != y || orderDate.getMonth() + 1 != m || orderDate.getDate() != d) include = false;
                } else if (monthFilter) {
                    const [y, m] = monthFilter.split('-');
                    if (orderDate.getFullYear() != y || orderDate.getMonth() + 1 != m) include = false;
                } else if (yearFilter) {
                    if (orderDate.getFullYear() != yearFilter) include = false;
                } else {
                    // Check predefined period filters
                    if (period === 'year' && orderDate < startOfYear) include = false;
                    if (period === 'month' && orderDate < startOfMonth) include = false;
                    if (period === 'week' && orderDate < startOfWeek) include = false;
                }
            } else {
                if (dateFilter || monthFilter || yearFilter || period !== 'all') include = false;
            }

            if (include) {
                totalCount++;
                if (PAID_ORDER_STATUSES.includes(o.status)) {
                    paidCount++;
                    totalRevenue += Number(o.total) || 0;
                    (o.cart || []).forEach(item => {
                        const key = item.name || item.id;
                        productCount[key] = (productCount[key] || 0) + item.qty;
                    });
                }
            }
        });

        document.getElementById('statTotalRevenue').textContent = '$' + totalRevenue.toLocaleString('es-AR', { minimumFractionDigits: 2 });
        document.getElementById('statTotalOrders').textContent = totalCount;
        document.getElementById('statPaidOrders').textContent = paidCount;

        const sorted = Object.entries(productCount).sort((a, b) => b[1] - a[1]).slice(0, 10);
        const list = document.getElementById('topProductsList');
        list.innerHTML = sorted.length === 0
            ? '<div style="color:var(--text-secondary);font-size:.85rem;padding:.5rem 0">Sin ventas aún</div>'
            : sorted.map(([name, qty], i) => `
                <div style="display:flex;align-items:center;gap:.8rem;padding:.3rem 0">
                    <span style="color:var(--text-secondary);font-size:.8rem;min-width:20px;font-weight:700">${i + 1}.</span>
                    <div style="flex:1;height:6px;background:rgba(0,240,255,.1);border-radius:3px;overflow:hidden">
                        <div style="height:100%;width:${(qty / sorted[0][1]) * 100}%;background:var(--gradient-glow);border-radius:3px;transition:width .5s"></div>
                    </div>
                    <span style="font-size:.85rem;min-width:0;flex:2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escRevHtml(name)}</span>
                    <span style="color:var(--accent-color);font-weight:700;font-size:.85rem;min-width:30px;text-align:right">${qty}</span>
                </div>
            `).join('');
    } catch (e) {
        console.error('Error loading stats:', e);
    }
}

document.getElementById('refreshStatsBtn').addEventListener('click', () => loadStats(document.querySelector('.stat-filter.active')?.dataset.filter || 'all'));
document.getElementById('statDateFilter')?.addEventListener('change', () => {
    document.getElementById('statMonthFilter').value = '';
    document.getElementById('statYearFilter').value = '';
    document.querySelectorAll('.stat-filter').forEach(btn => btn.classList.remove('active'));
    loadStats();
});
document.getElementById('statMonthFilter')?.addEventListener('change', () => {
    document.getElementById('statDateFilter').value = '';
    document.getElementById('statYearFilter').value = '';
    document.querySelectorAll('.stat-filter').forEach(btn => btn.classList.remove('active'));
    loadStats();
});
document.getElementById('statYearFilter')?.addEventListener('input', () => {
    document.getElementById('statDateFilter').value = '';
    document.getElementById('statMonthFilter').value = '';
    document.querySelectorAll('.stat-filter').forEach(btn => btn.classList.remove('active'));
    loadStats();
});

// Las estadísticas se cargan al iniciar sesión (showDashboard), no antes de Auth.

// ─── ORDER MANAGEMENT ─────────────────────────────────────
const statusLabels = { initiated:'⚪ Iniciado', pending:'🟡 Pendiente', paid:'🟢 Pagado', shipped:'🔵 Enviado', delivered:'✅ Entregado', cancelled:'🔴 Cancelado' };
const statusFlow = { initiated:['paid','cancelled'], pending:['paid','cancelled'], paid:['shipped','cancelled'], shipped:['delivered','cancelled'], delivered:[], cancelled:[] };
const statusActionMeta = {
    paid: { icon: '💳', label: 'Marcar como pagado' },
    shipped: { icon: '📦', label: 'Marcar como enviado' },
    delivered: { icon: '✅', label: 'Marcar como entregado' },
    cancelled: { icon: '❌', label: 'Cancelar pedido' }
};

let allOrdersCache = [];

function orderToMillis(v) {
    if (!v) return 0;
    if (typeof v.toMillis === 'function') return v.toMillis();
    if (typeof v.toDate === 'function') return v.toDate().getTime();
    if (typeof v.seconds === 'number') return v.seconds * 1000;
    const t = new Date(v).getTime();
    return isNaN(t) ? 0 : t;
}

// Lista legible de productos vendidos en un pedido (con cantidades) para la tabla.
function buildOrderProductsCell(order) {
    const items = Array.isArray(order?.cart) ? order.cart : [];
    if (!items.length) return '<span style="color:var(--text-secondary)">—</span>';
    let totalUnits = 0;
    const lines = items.map(item => {
        const qty = Number(item?.qty) || 0;
        totalUnits += qty;
        const name = item?.name || item?.id || 'Producto';
        return `<div class="order-product-line"><span class="order-product-qty">${qty}×</span><span class="order-product-name">${escRevHtml(name)}</span></div>`;
    }).join('');
    return `<div class="order-products-cell">${lines}<div class="order-products-total">${totalUnits} ${totalUnits === 1 ? 'unidad' : 'unidades'}</div></div>`;
}

function getAbandonedAgeHours() {
    return Number(document.getElementById('abandonedAgeFilter')?.value ?? 24) || 0;
}

function getAbandonedThresholdLabel(hours) {
    if (hours === 0) return 'todos los iniciados';
    if (hours === 24) return 'con más de 24 h';
    if (hours === 168) return 'con más de 7 días';
    return `con más de ${hours} h`;
}

function getAbandonedOrders(orders, hours, now = Date.now()) {
    const cutoff = hours > 0 ? hours * 3600 * 1000 : 0;
    return orders.filter(({ data: o }) => {
        if ((o.status || 'initiated') !== 'initiated') return false;
        if (cutoff === 0) return true;
        const t = orderToMillis(o.createdAt);
        return t > 0 && (now - t) >= cutoff;
    });
}

function updateAbandonedCleanupButton() {
    const btn = document.getElementById('cleanupAbandonedBtn');
    if (!btn) return;
    const hours = getAbandonedAgeHours();
    const count = getAbandonedOrders(allOrdersCache, hours).length;
    const label = getAbandonedThresholdLabel(hours);
    btn.textContent = count > 0 ? `🧹 Limpiar abandonados (${count})` : '🧹 Limpiar abandonados';
    btn.title = `Eliminar pedidos iniciados (${label}). Ahora hay ${count}.`;
}

async function cleanupAbandonedOrders() {
    const btn = document.getElementById('cleanupAbandonedBtn');
    const hours = getAbandonedAgeHours();
    const label = getAbandonedThresholdLabel(hours);
    if (btn) btn.disabled = true;
    try {
        const snapshot = await db.collection('orders').where('status', '==', 'initiated').get();
        const orders = [];
        snapshot.forEach(doc => orders.push({ id: doc.id, data: doc.data() || {} }));
        const toDelete = getAbandonedOrders(orders, hours);
        if (toDelete.length === 0) {
            showToast(`No hay pedidos abandonados (${label})`, 'info');
            return;
        }
        const msg = `Se eliminarán ${toDelete.length} pedido(s) abandonado(s) (${label}).\n\nEsta acción no se puede deshacer. ¿Continuar?`;
        if (!confirm(msg)) return;
        for (let i = 0; i < toDelete.length; i += 400) {
            const batch = db.batch();
            toDelete.slice(i, i + 400).forEach(item => batch.delete(db.collection('orders').doc(item.id)));
            await batch.commit();
        }
        closeOrderModal();
        showToast(`${toDelete.length} pedido(s) abandonado(s) eliminado(s)`, 'success');
        await Promise.all([loadOrders(), loadStats()]);
    } catch (e) {
        console.error('Error cleaning abandoned orders:', e);
        showFirebaseErrorAlert('limpiar los pedidos abandonados', e);
    } finally {
        if (btn) btn.disabled = false;
    }
}

async function updateOrderStatus(id, next, refreshModal = false) {
    if (!id || !next) return false;
    const label = statusLabels[next] || next;
    if (!confirm(`¿Cambiar estado a "${label}"?`)) return false;
    try {
        await db.collection('orders').doc(id).update({
            status: next,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        showToast(`Estado actualizado: ${label}`, 'success');
        await Promise.all([loadOrders(), loadStats()]);
        if (refreshModal) await viewOrder(id);
        return true;
    } catch (e) {
        console.error('Error updating order:', e);
        showFirebaseErrorAlert('actualizar el pedido', e);
        return false;
    }
}

async function loadOrders() {
    const filter = document.getElementById('orderStatusFilter').value || 'all';
    const dateFilter = document.getElementById('orderDateFilter')?.value || '';
    const locationFilter = (document.getElementById('orderLocationFilter')?.value || '').toLowerCase();
    const clientFilter = (document.getElementById('orderClientFilter')?.value || '').toLowerCase();

    const tbody = document.getElementById('ordersList');
    if (!tbody) return;
    try {
        // Traemos todos los pedidos ordenados por fecha y filtramos en el cliente.
        // Así el filtro por estado no depende de un índice compuesto en Firestore.
        let snapshot;
        try {
            snapshot = await db.collection('orders').orderBy('createdAt', 'desc').get();
        } catch (orderErr) {
            console.warn('No se pudo ordenar por createdAt, se cargan sin orden:', orderErr);
            snapshot = await db.collection('orders').get();
        }
        const orders = [];
        snapshot.forEach(doc => orders.push({ id: doc.id, data: doc.data() || {} }));
        orders.sort((a, b) => orderToMillis(b.data.createdAt) - orderToMillis(a.data.createdAt));
        allOrdersCache = orders;
        updateAbandonedCleanupButton();

        tbody.innerHTML = '';
        let matchCount = 0;

        orders.forEach(({ id, data: o }) => {
            if (filter !== 'all' && o.status !== filter) return;

            const createdMs = orderToMillis(o.createdAt);
            const dateObj = createdMs ? new Date(createdMs) : null;
            const dateStr = dateObj ? dateObj.toLocaleDateString('es-AR') : '-';

            // Client Filter
            const cName = (o.customer?.name || '').toLowerCase();
            if (clientFilter && !cName.includes(clientFilter)) return;

            // Location Filter
            const cLoc = `${o.customer?.province || ''} ${o.customer?.city || ''} ${o.shippingProvince || ''}`.toLowerCase();
            if (locationFilter && !cLoc.includes(locationFilter)) return;

            // Date Filter (los pedidos sin fecha no coinciden con un filtro de fecha)
            if (dateFilter) {
                if (!dateObj) return;
                const [y, m, d] = dateFilter.split('-');
                if (dateObj.getFullYear() != y || dateObj.getMonth() + 1 != m || dateObj.getDate() != d) return;
            }

            matchCount++;

            const customerName = o.customer?.name || '—';
            const status = o.status || 'initiated';
            const statusColor = status === 'paid' || status === 'delivered' ? '#2ed573' : status === 'shipped' ? '#00f0ff' : status === 'cancelled' ? '#ff4757' : status === 'initiated' ? '#888' : '#ffc107';
            const statusBg = status === 'paid' ? 'rgba(46,213,115,.15)' : status === 'shipped' ? 'rgba(0,240,255,.15)' : status === 'delivered' ? 'rgba(46,213,115,.1)' : status === 'cancelled' ? 'rgba(255,71,87,.15)' : status === 'initiated' ? 'rgba(255,255,255,.05)' : 'rgba(255,193,7,.15)';
            const nextButtons = (statusFlow[status] || []).map(next => `<button class="action-btn status-btn" data-id="${escRevHtml(id)}" data-next="${next}" title="Marcar como ${statusLabels[next]}">${next === 'cancelled' ? '❌' : next === 'paid' ? '💳' : next === 'shipped' ? '📦' : '✅'}</button>`).join('');

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td data-label="Cliente"><strong>${escRevHtml(customerName)}</strong></td>
                <td data-label="Total">$${fmt(o.total || 0)}${o.shippingCost ? '<br><small style="color:var(--text-secondary)">+ envío $' + fmt(o.shippingCost) + '</small>' : ''}</td>
                <td data-label="Productos">${buildOrderProductsCell(o)}</td>
                <td data-label="Provincia">${escRevHtml(o.customer?.province || o.shippingProvince || '—')}</td>
                <td data-label="Fecha" style="font-size:.85rem;white-space:nowrap">${dateStr}</td>
                <td data-label="Estado"><span style="display:inline-block;padding:.2rem .6rem;border-radius:20px;font-size:.8rem;background:${statusBg};color:${statusColor}">${statusLabels[status] || escRevHtml(status)}</span></td>
                <td data-label="Acciones">
                    <button class="action-btn view-order-btn" data-id="${escRevHtml(id)}" title="Ver detalle">👁️</button>
                    ${nextButtons}
                    <button class="action-btn del-order-btn" data-id="${escRevHtml(id)}" title="Eliminar pedido" style="color:#ff4757">🗑️</button>
                </td>`;
            tbody.appendChild(tr);
        });

        if (matchCount === 0) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:2rem;color:var(--text-secondary)">No se encontraron pedidos con estos filtros.</td></tr>';
        }

        tbody.querySelectorAll('.view-order-btn').forEach(btn => {
            btn.addEventListener('click', () => viewOrder(btn.dataset.id));
        });
        tbody.querySelectorAll('.status-btn').forEach(btn => {
            btn.addEventListener('click', () => updateOrderStatus(btn.dataset.id, btn.dataset.next));
        });
        tbody.querySelectorAll('.del-order-btn').forEach(btn => {
            btn.addEventListener('click', () => confirmAndDeleteOrder(btn.dataset.id));
        });
    } catch (e) {
        console.error('Error loading orders:', e);
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:2rem;color:#ff4757">No se pudieron cargar los pedidos. Revisá la consola o los permisos de Firestore.</td></tr>';
    }
}

function closeOrderModal() {
    document.getElementById('orderModal')?.classList.remove('active');
    document.body.style.overflow = '';
}

async function confirmAndDeleteOrder(id) {
    if (!id) return false;
    let label = '';
    try {
        const snap = await db.collection('orders').doc(id).get();
        if (snap.exists) {
            const o = snap.data() || {};
            label = ` de ${o.customer?.name || 'este cliente'} ($${fmt(o.total || 0)})`;
        }
    } catch (e) { /* si falla la lectura mostramos igual el confirm */ }
    if (!confirm(`¿Eliminar definitivamente el pedido${label}?\n\nEsta acción no se puede deshacer.`)) return false;
    try {
        await db.collection('orders').doc(id).delete();
        closeOrderModal();
        showToast('Pedido eliminado', 'success');
        loadOrders();
        loadStats();
        return true;
    } catch (e) {
        console.error('Error deleting order:', e);
        showFirebaseErrorAlert('eliminar el pedido', e);
        return false;
    }
}

async function viewOrder(id) {
    try {
        const doc = await db.collection('orders').doc(id).get();
        if (!doc.exists) return;
        const o = doc.data();
        const createdMs = orderToMillis(o.createdAt);
        const date = createdMs ? new Date(createdMs).toLocaleString('es-AR') : '-';
        const content = document.getElementById('orderDetailContent');
        const esc = (v) => escRevHtml(v == null ? '' : v);
        const status = o.status || 'initiated';
        const nextStatuses = statusFlow[status] || [];
        const statusButtonsHtml = nextStatuses.map(next => {
            const meta = statusActionMeta[next] || { icon: '•', label: `Marcar como ${statusLabels[next] || next}` };
            return `<button type="button" class="order-status-btn" data-next="${next}">${meta.icon} ${esc(meta.label)}</button>`;
        }).join('');
        const noStatusChangesMsg = (status === 'delivered' || status === 'cancelled')
            ? 'Estado final: no tiene más cambios disponibles'
            : 'Sin cambios de estado disponibles';
        content.innerHTML = `
            <div class="order-detail-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin-bottom:1.2rem;background:var(--surface-color);padding:1rem;border-radius:10px">
                <div><strong>Pedido:</strong> ${esc(id)}</div>
                <div><strong>Cliente:</strong> ${esc(o.customer?.name || '—')}</div>
                <div><strong>Email:</strong> ${esc(o.customer?.email || '—')}</div>
                <div><strong>Teléfono:</strong> ${esc(o.customer?.phone || '—')}</div>
                <div><strong>DNI:</strong> ${esc(o.customer?.dni || '—')}</div>
                <div><strong>Dirección:</strong> ${esc(o.customer?.address || '—')}, ${esc(o.customer?.city || '—')}, ${esc(o.customer?.province || o.shippingProvince || '—')}</div>
                <div><strong>CP:</strong> ${esc(o.customer?.zip || '—')}</div>
                <div><strong>Fecha:</strong> ${esc(date)}</div>
                <div><strong>Estado:</strong> <span class="order-modal-status" data-status="${esc(status)}">${statusLabels[status] || esc(status)}</span></div>
                ${o.paymentId ? `<div><strong>MP ID:</strong> ${esc(o.paymentId)}</div>` : ''}
            </div>
            <div class="order-status-actions">
                <span class="order-status-actions-label">Cambiar estado:</span>
                ${statusButtonsHtml || `<span class="order-status-actions-empty">${noStatusChangesMsg}</span>`}
            </div>
            <div style="overflow-x:auto">
            <table class="admin-table order-items-table" style="font-size:.85rem;width:100%">
                <thead><tr><th>Producto</th><th>Cant.</th><th>Precio</th><th>Subtotal</th></tr></thead>
                <tbody>${(o.cart || []).map(i => `<tr><td>${esc(i.name)}</td><td>${Number(i.qty) || 0}</td><td>$${fmt(i.price || 0)}</td><td>$${fmt((i.price || 0) * (Number(i.qty) || 0))}</td></tr>`).join('')}</tbody>
            </table>
            </div>
            ${o.shippingCost ? `<div style="text-align:right;margin-top:.6rem;font-size:.9rem;color:var(--text-secondary)">Envío: $${fmt(o.shippingCost)}</div>` : ''}
            <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;margin-top:1rem">
                <button type="button" id="deleteOrderFromModalBtn" class="magnetic-btn" style="background:rgba(255,71,87,.12);border:1px solid #ff4757;color:#ff4757;padding:.55rem .9rem;border-radius:8px;font-weight:600;cursor:pointer">🗑️ Borrar pedido</button>
                <div style="font-size:1.2rem;font-weight:800;color:var(--accent-color)">Total: $${fmt(o.total || 0)}</div>
            </div>
        `;
        content.querySelectorAll('.order-status-btn').forEach(btn => {
            btn.addEventListener('click', () => updateOrderStatus(id, btn.dataset.next, true));
        });
        content.querySelector('#deleteOrderFromModalBtn')?.addEventListener('click', () => confirmAndDeleteOrder(id));
        document.getElementById('orderModal').classList.add('active');
        document.body.style.overflow = 'hidden';
    } catch (e) {
        console.error('Error viewing order:', e);
    }
}

document.getElementById('closeOrderModalBtn').addEventListener('click', closeOrderModal);
document.getElementById('orderModal').addEventListener('click', (e) => {
    if (e.target === document.getElementById('orderModal')) closeOrderModal();
});

document.getElementById('orderStatusFilter').addEventListener('change', () => loadOrders());
document.getElementById('orderDateFilter')?.addEventListener('change', () => loadOrders());
document.getElementById('orderLocationFilter')?.addEventListener('input', () => loadOrders());
document.getElementById('orderClientFilter')?.addEventListener('input', () => loadOrders());

document.getElementById('reloadOrdersBtn').addEventListener('click', () => {
    loadOrders();
    loadStats();
});
document.getElementById('abandonedAgeFilter')?.addEventListener('change', updateAbandonedCleanupButton);
document.getElementById('cleanupAbandonedBtn')?.addEventListener('click', cleanupAbandonedOrders);
// Los pedidos se cargan al iniciar sesión (showDashboard), no antes de Auth.

// ─── GOOGLE IMAGES SEARCH// ─── GOOGLE IMAGES SEARCH (OPCIÓN 2B) ─────────────────────────
const searchGoogleImagesBtn = document.getElementById('searchGoogleImagesBtn');

searchGoogleImagesBtn.addEventListener('click', () => {
    const name = document.getElementById('prodName').value.trim();
    const query = name 
        ? encodeURIComponent(name.replace(/[""']/g, '').substring(0, 150))
        : '';
    if (!query) {
        alert('Primero escribí el nombre del producto para buscar.');
        return;
    }
    window.open(`https://www.google.com/search?tbm=isch&q=${query}`, '_blank');
});

// Google Custom Search feature has been removed as per user request.

// ─── AI DESCRIPTION GENERATOR (GEMINI → GROQ → OPENROUTER → POLLINATIONS) ─
// Cascada inteligente:
// 1) Gemini (si hay key): gemini-2.0-flash / gemini-flash-latest con specs técnicas.
// 2) Groq (si hay key): ultra rápida con llama-3.3-70b-versatile (console.groq.com).
// 3) OpenRouter (si hay key): modelos :free (openrouter.ai/keys).
// 4) Respaldo Libre (Pollinations AI): SIEMPRE ACTIVO, NO REQUIERE API KEY.

function getGeminiKey() {
    try { return localStorage.getItem('mimo_gemini_key') || ''; } catch(e) { return ''; }
}

function getGroqKey() {
    try { return localStorage.getItem('mimo_groq_key') || ''; } catch(e) { return ''; }
}

function getOpenRouterKey() {
    try { return localStorage.getItem('mimo_openrouter_key') || ''; } catch(e) { return ''; }
}

const OPENROUTER_DEFAULT_MODEL = 'openrouter/auto'; // Auto-router: elige el mejor modelo gratis disponible
const OPENROUTER_DEAD_MODELS = [
    'qwen/qwen3-32b:free', 'qwen/qwen3.8-27b:free', 'space-bunny-free',
    'meta-llama/llama-3.3-70b-instruct:free', 'meta-llama/llama-3.3-70b-instruct',
    'meta-llama/llama-3.1-70b-instruct:free'
];

function getOpenRouterModel() {
    try {
        const stored = localStorage.getItem('mimo_openrouter_model') || '';
        if (!stored || OPENROUTER_DEAD_MODELS.includes(stored)) return OPENROUTER_DEFAULT_MODEL;
        return stored;
    } catch(e) { return OPENROUTER_DEFAULT_MODEL; }
}

// 1. Google Gemini
async function callGemini(promptText) {
    const key = getGeminiKey();
    if (!key) throw { code: 'NO_KEY', label: 'Gemini', message: 'No hay key de Gemini configurada (botón 🔑).' };

    const modelsToTry = ['gemini-3.1-pro', 'gemini-1.5-pro', 'gemini-1.5-pro-latest', 'gemini-pro', 'gemini-1.5-flash'];
    let lastErr = null;

    for (const model of modelsToTry) {
        // Intento directo con el modelo
        try {
            const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-goog-api-key': key
                },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: promptText }] }]
                })
            });

            if (resp.ok) {
                const data = await resp.json();
                const parts = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts ? data.candidates[0].content.parts : [];
                const text = parts.filter(pt => pt && typeof pt.text === 'string').map(pt => pt.text).join('').trim();
                if (text) return text;
            } else if (resp.status === 429) {
                throw { code: 'RATE_LIMIT', label: 'Gemini', message: 'Gemini alcanzó su límite de cuota temporal.' };
            } else if (resp.status === 401 || resp.status === 403) {
                throw { code: 'AUTH', label: 'Gemini', message: 'API Key de Gemini inválida o expirada.' };
            } else {
                lastErr = { code: 'HTTP', label: 'Gemini', message: `Error HTTP ${resp.status} en modelo ${model}.` };
            }
        } catch (e) {
            if (e && (e.code === 'RATE_LIMIT' || e.code === 'AUTH')) throw e;
            lastErr = e;
        }
    }

    throw lastErr || { code: 'HTTP', label: 'Gemini', message: 'No se pudo conectar con Gemini.' };
}

// Helper genérico OpenAI-compatible (Groq y OpenRouter)
async function callOpenAIChat({ url, key, model, label, extraHeaders, promptText }) {
    const maxAttempts = 2;
    let lastErr = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        let resp;
        try {
            resp = await fetch(url, {
                method: 'POST',
                headers: Object.assign(
                    { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
                    extraHeaders || {}
                ),
                body: JSON.stringify({
                    model,
                    messages: [{ role: 'user', content: promptText }],
                    temperature: 0.7
                })
            });
        } catch (netErr) {
            throw { code: 'HTTP', label, message: `Sin conexión con ${label}. Revisá tu internet.` };
        }
        if (resp.ok) {
            const data = await resp.json();
            const text = data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content : '';
            if (!text || !text.trim()) throw { code: 'EMPTY', label, message: `${label} devolvió una respuesta vacía.` };
            return text.trim();
        }
        if (resp.status === 429) {
            const retryAfterSec = parseInt(resp.headers.get('retry-after') || '0', 10);
            const waitMs = Math.min(isNaN(retryAfterSec) || retryAfterSec <= 0 ? 15000 : retryAfterSec * 1000, 60000);
            lastErr = { code: 'RATE_LIMIT', label, message: `${label} alcanzó su límite de cuota.` };
            if (attempt < maxAttempts) {
                console.warn(`[${label}] 429, reintentando en ${Math.round(waitMs / 1000)}s...`);
                await new Promise(r => setTimeout(r, waitMs));
                continue;
            }
            throw lastErr;
        }
        if (resp.status === 401 || resp.status === 403) throw { code: 'AUTH', label, message: `API Key de ${label} inválida o sin permisos.` };
        if (resp.status === 404) throw { code: 'MODEL', label, message: `${label}: el modelo "${model}" no está disponible.` };
        throw { code: 'HTTP', label, message: `Error al conectar con ${label} (${resp.status}).` };
    }
    throw lastErr;
}

// 2. Groq (Ultra rápida — itera modelos activos)
const GROQ_MODELS = [
    'qwen/qwen3-27b',            // Qwen 3 27B — rápido y gratuito
    'meta-llama/llama-4-scout-17b-16e-instruct', // Llama 4 Scout — multimodal
    'openai/gpt-oss-120b',       // GPT-OSS 120B
    'openai/gpt-oss-20b',        // GPT-OSS 20B (fallback)
];
async function callGroq(promptText) {
    const key = getGroqKey();
    if (!key) throw { code: 'NO_KEY', label: 'Groq', message: 'No hay key de Groq configurada (botón 🔑).' };
    let lastError = null;
    for (const model of GROQ_MODELS) {
        try {
            return await callOpenAIChat({ url: 'https://api.groq.com/openai/v1/chat/completions', key, model, label: 'Groq', promptText });
        } catch(e) {
            // Si el modelo no existe, probar el siguiente; si es otro error (ej. clave inválida), lanzar de inmediato
            if (e?.status === 400 || e?.message?.toLowerCase().includes('does not exist') || e?.message?.toLowerCase().includes('no access')) {
                lastError = e; continue;
            }
            throw e;
        }
    }
    throw lastError || { code: 'NO_MODEL', label: 'Groq', message: 'Ningún modelo de Groq disponible. Revisá los modelos activos en console.groq.com/docs/models.' };
}


// 3. OpenRouter (Modelos :free)
async function callOpenRouter(promptText) {
    const key = getOpenRouterKey();
    if (!key) throw { code: 'NO_KEY', label: 'OpenRouter', message: 'No hay key de OpenRouter configurada (botón 🔑).' };
    return callOpenAIChat({
        url: 'https://openrouter.ai/api/v1/chat/completions',
        key,
        model: getOpenRouterModel(),
        label: 'OpenRouter',
        extraHeaders: { 'HTTP-Referer': location.origin, 'X-Title': 'Mimo Tienda Admin' },
        promptText
    });
}

// 4. Respaldo Libre Instantáneo (Pollinations AI - 100% Sin Key)
async function callPollinations(promptText) {
    try {
        const resp = await fetch('https://text.pollinations.ai/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                messages: [{ role: 'user', content: promptText }]
            })
        });
        if (!resp.ok) {
            throw new Error(`HTTP ${resp.status}`);
        }
        const text = await resp.text();
        if (!text || !text.trim()) {
            throw new Error('Respuesta vacía');
        }
        let clean = text.trim();
        if (clean.startsWith('```')) {
            clean = clean.replace(/^```[a-zA-Z]*\n/, '').replace(/\n```$/, '').trim();
        }
        return clean;
    } catch (e) {
        throw { code: 'HTTP', label: 'Respaldo Libre (Pollinations)', message: `Error al conectar con el Respaldo Libre: ${e.message || e}` };
    }
}

function buildProductPrompt(withSearch) {
    const prodName = document.getElementById('prodName').value.trim();
    const prodCategory = document.getElementById('prodCategory').value.trim();
    const prodOffer = document.getElementById('prodOffer').value.trim();
    const offerHint = prodOffer
        ? `\nEl producto tiene un precio promocional de $${prodOffer} ARS. Podés mencionarlo al inicio de forma natural si corresponde.`
        : '';

    const instruction = withSearch
        ? `Buscá en Google las especificaciones técnicas reales del producto "${prodName}" de la categoría "${prodCategory}" y redactá una lista con sus características confirmadas.`
        : `Escribí una lista clara, técnica y profesional de las especificaciones y características principales del producto "${prodName}" de la categoría "${prodCategory}". Si es un modelo específico de marca, utilizá sus datos técnicos de fábrica. Si es un producto genérico, enumerá las prestaciones más valoradas y habituales de este tipo de producto.`;

    return `${instruction} No escribas introducciones, títulos ni frases de marketing (el nombre del producto ya lo presenta en la tienda). La respuesta debe ser DIRECTAMENTE la lista de características.${offerHint}

REGLAS DE FORMATO OBLIGATORIAS:
1. Formato estricto por línea: "• Atributo: Detalle".
2. Sin emojis ni caracteres especiales.
3. No uses formato Markdown como negritas con asteriscos (no pongas ** ni ##). Solo texto plano.
4. Cada viñeta debe terminar en punto final.
5. Incluí entre 5 y 10 características clave bien organizadas (materiales, dimensiones o capacidad, conectividad, batería, funciones destacadas, compatibilidad, etc.).`;
}

const generateAIBtn = document.getElementById('generateAIBtn');
if (generateAIBtn) {
    generateAIBtn.addEventListener('click', async () => {
        const prodName = document.getElementById('prodName').value.trim();

        if (!prodName) {
            alert('Por favor, ingresa el Nombre del Producto primero.');
            return;
        }

        const originalBtnText = generateAIBtn.innerHTML;
        generateAIBtn.innerHTML = '<span>⏳ Generando...</span>';
        generateAIBtn.style.pointerEvents = 'none';
        generateAIBtn.style.opacity = '0.7';

        const aiStatus = document.getElementById('aiStatusDisplay');
        const setStatus = (msg) => { if (aiStatus) aiStatus.textContent = msg; };
        setStatus('');

        // Cascada inteligente: si hay keys configuradas se prueban primero,
        // y siempre termina en Pollinations como red de seguridad gratuita sin key.
        const providers = [];
        if (getGeminiKey()) {
            providers.push({ label: 'Gemini', fn: () => callGemini(buildProductPrompt(true)) });
        }
        if (getGroqKey()) {
            providers.push({ label: 'Groq', fn: () => callGroq(buildProductPrompt(false)) });
        }
        if (getOpenRouterKey()) {
            providers.push({ label: 'OpenRouter', fn: () => callOpenRouter(buildProductPrompt(false)) });
        }
        // Respaldo Libre siempre presente como garantía final
        providers.push({ label: 'Respaldo Libre (Pollinations)', fn: () => callPollinations(buildProductPrompt(false)) });

        let lastErr = null;
        let success = false;

        for (const provider of providers) {
            if (success) break;
            setStatus(`Probando ${provider.label}...`);
            try {
                const text = await provider.fn();
                document.getElementById('prodDesc').value = text;
                generateAIBtn.innerHTML = `<span>✨ Generar con IA</span>`;
                setStatus(`✅ Descripción generada con ${provider.label}.`);
                success = true;
            } catch (e) {
                lastErr = e;
                console.warn(`[${provider.label}] falló:`, e.message || e);
                setStatus(`⚠️ ${provider.label}: ${e.message || 'falló'}. Probando siguiente...`);
                generateAIBtn.innerHTML = `<span>${provider.label} falló, probando respaldo...</span>`;
            }
        }

        if (!success) {
            const msg = lastErr ? (lastErr.message || JSON.stringify(lastErr)) : 'Error desconocido.';
            alert(`Error al generar descripción: ${msg}`);
            setStatus('❌ No se pudo generar la descripción.');
        }

        generateAIBtn.innerHTML = originalBtnText;
        generateAIBtn.style.pointerEvents = 'auto';
        generateAIBtn.style.opacity = '1';
    });
}

// ─── CONFIGURACIÓN DE CLAVES IA (AUTO-GUARDADO + VALIDACIÓN) ───
function saveAIKeysSilently() {
    const geminiKey = document.getElementById('geminiApiKey')?.value.trim() || '';
    const groqKey = document.getElementById('groqApiKey')?.value.trim() || '';
    const orKey = document.getElementById('openRouterApiKey')?.value.trim() || '';
    const orModel = document.getElementById('openRouterModel')?.value.trim() || '';

    try {
        if (geminiKey) localStorage.setItem('mimo_gemini_key', geminiKey);
        else localStorage.removeItem('mimo_gemini_key');

        if (groqKey) localStorage.setItem('mimo_groq_key', groqKey);
        else localStorage.removeItem('mimo_groq_key');

        if (orKey) localStorage.setItem('mimo_openrouter_key', orKey);
        else localStorage.removeItem('mimo_openrouter_key');

        if (orModel) localStorage.setItem('mimo_openrouter_model', orModel);
        else localStorage.removeItem('mimo_openrouter_model');

        const indicator = document.getElementById('aiSaveIndicator');
        if (indicator) {
            indicator.style.display = 'block';
            clearTimeout(window._aiSaveTimer);
            window._aiSaveTimer = setTimeout(() => { indicator.style.display = 'none'; }, 2500);
        }
    } catch(e) {
        console.error('Error guardando en localStorage:', e);
    }
}

function updateKeyFormatFeedback() {
    const geminiVal = document.getElementById('geminiApiKey')?.value.trim() || '';
    const geminiStatus = document.getElementById('geminiKeyStatus');
    if (geminiStatus) {
        if (!geminiVal) {
            geminiStatus.innerHTML = '<span style="color:var(--text-secondary)">Debe comenzar con "AQ." o "AIzaSy...". Se autoguarda al escribir.</span>';
        } else if (geminiVal.startsWith('AQ.') || geminiVal.startsWith('AIzaSy')) {
            geminiStatus.innerHTML = '<span style="color:#2ed573">✓ Formato de clave Gemini correcto</span>';
        } else {
            geminiStatus.innerHTML = '<span style="color:#ff4757">⚠️ Formato inválido: las claves de Google AI Studio deben empezar con "AQ." o "AIzaSy...".</span>';
        }
    }

    const groqVal = document.getElementById('groqApiKey')?.value.trim() || '';
    const groqStatus = document.getElementById('groqKeyStatus');
    if (groqStatus) {
        if (!groqVal) {
            groqStatus.innerHTML = '<span style="color:var(--text-secondary)">Debe comenzar con "gsk_...". Se autoguarda al escribir.</span>';
        } else if (groqVal.startsWith('gsk_')) {
            groqStatus.innerHTML = '<span style="color:#2ed573">✓ Formato de clave Groq correcto (gsk_...)</span>';
        } else {
            groqStatus.innerHTML = '<span style="color:#ff4757">⚠️ Formato inválido: las claves de Groq deben empezar con "gsk_...".</span>';
        }
    }
}

const aiConfigBtn = document.getElementById('aiConfigBtn');
const aiConfigModal = document.getElementById('aiConfigModal');
if (aiConfigBtn && aiConfigModal) {
    aiConfigBtn.addEventListener('click', () => {
        const geminiInput = document.getElementById('geminiApiKey');
        const groqInput = document.getElementById('groqApiKey');
        const orInput = document.getElementById('openRouterApiKey');
        const orModelInput = document.getElementById('openRouterModel');

        if (geminiInput) geminiInput.value = getGeminiKey();
        if (groqInput) groqInput.value = getGroqKey();
        if (orInput) orInput.value = getOpenRouterKey();
        if (orModelInput) orModelInput.value = getOpenRouterModel();
        
        updateKeyFormatFeedback();

        const testRes = document.getElementById('aiTestResults');
        if (testRes) testRes.style.display = 'none';

        aiConfigModal.classList.add('active');
        document.body.style.overflow = 'hidden';
    });

    // Auto-guardado en tiempo real al escribir o pegar
    ['geminiApiKey', 'groqApiKey', 'openRouterApiKey', 'openRouterModel'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('input', () => {
                saveAIKeysSilently();
                updateKeyFormatFeedback();
            });
        }
    });

    document.getElementById('aiConfigClose')?.addEventListener('click', () => {
        aiConfigModal.classList.remove('active');
        document.body.style.overflow = '';
    });

    aiConfigModal.addEventListener('click', e => {
        if (e.target === aiConfigModal) {
            aiConfigModal.classList.remove('active');
            document.body.style.overflow = '';
        }
    });

    document.getElementById('aiConfigSave')?.addEventListener('click', () => {
        saveAIKeysSilently();
        aiConfigModal.classList.remove('active');
        document.body.style.overflow = '';
        alert('Configuración de IAs guardada correctamente.');
    });

    // Probador de conexiones en vivo con diagnóstico detallado
    const testBtn = document.getElementById('aiConfigTestBtn');
    if (testBtn) {
        testBtn.addEventListener('click', async () => {
            const resultsDiv = document.getElementById('aiTestResults');
            if (!resultsDiv) return;

            // Guardar automáticamente lo que esté en los campos
            saveAIKeysSilently();
            updateKeyFormatFeedback();

            testBtn.disabled = true;
            testBtn.textContent = '⏳ Probando...';
            resultsDiv.style.display = 'block';
            resultsDiv.innerHTML = '<span style="color:var(--text-secondary)">Realizando pruebas de conexión en vivo con los proveedores...</span>';

            const geminiKey = document.getElementById('geminiApiKey').value.trim();
            const groqKey = document.getElementById('groqApiKey')?.value.trim() || '';
            const orKey = document.getElementById('openRouterApiKey').value.trim();
            const orModel = document.getElementById('openRouterModel').value.trim() || OPENROUTER_DEFAULT_MODEL;

            const results = [];

            // 1. Test Gemini
            if (!geminiKey) {
                results.push('<div style="margin-bottom:.3rem">⚪ <strong>Gemini:</strong> Sin clave configurada (opcional).</div>');
            } else if (!geminiKey.startsWith('AIzaSy') && !geminiKey.startsWith('AQ.')) {
                results.push('<div style="color:#ff4757;margin-bottom:.3rem">🔴 <strong>Gemini:</strong> La clave debe comenzar con "AQ." o "AIzaSy...".</div>');
            } else {
                try {
                    let testOk = false;
                    let lastErrMsg = '';
                    const models = ['gemini-3.1-pro', 'gemini-1.5-pro', 'gemini-1.5-pro-latest', 'gemini-pro', 'gemini-1.5-flash'];
                    for (const m of models) {
                        const testResp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${geminiKey}`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
                            body: JSON.stringify({ contents: [{ parts: [{ text: 'Hola' }] }] })
                        });
                        if (testResp.ok) {
                            testOk = true;
                            results.push(`<div style="color:#2ed573;margin-bottom:.3rem">🟢 <strong>Gemini:</strong> ¡Conectado y listo! (Modelo: ${m})</div>`);
                            break;
                        } else {
                            const errJson = await testResp.json().catch(() => null);
                            lastErrMsg = errJson?.error?.message || `HTTP ${testResp.status}`;
                        }
                    }
                    if (!testOk) {
                        results.push(`<div style="color:#ff4757;margin-bottom:.3rem">🔴 <strong>Gemini:</strong> Error (${lastErrMsg}). Verificá la clave en Google AI Studio.</div>`);
                    }
                } catch(e) {
                    results.push(`<div style="color:#ff4757;margin-bottom:.3rem">🔴 <strong>Gemini:</strong> Error de conexión: ${e.message}</div>`);
                }
            }

            // 2. Test Groq
            if (!groqKey) {
                results.push('<div style="margin-bottom:.3rem">⚪ <strong>Groq:</strong> Sin clave configurada (opcional).</div>');
            } else if (!groqKey.startsWith('gsk_')) {
                results.push('<div style="color:#ff4757;margin-bottom:.3rem">🔴 <strong>Groq:</strong> La clave de Groq debe comenzar con "gsk_...". Creala gratis en console.groq.com/keys.</div>');
            } else {
                let groqOk = false;
                for (const gModel of GROQ_MODELS) {
                    try {
                        const testResp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                            method: 'POST',
                            headers: { 'Authorization': `Bearer ${groqKey}`, 'Content-Type': 'application/json' },
                            body: JSON.stringify({ model: gModel, messages: [{ role: 'user', content: 'Hola' }], max_tokens: 5 })
                        });
                        if (testResp.ok) {
                            results.push(`<div style="color:#2ed573;margin-bottom:.3rem">🟢 <strong>Groq:</strong> ¡Conectado! Usando modelo: <code>${gModel}</code></div>`);
                            groqOk = true; break;
                        }
                        const errJson = await testResp.json().catch(() => null);
                        const detail = errJson?.error?.message || `HTTP ${testResp.status}`;
                        // Si es error de modelo no disponible, probar el siguiente
                        if (detail.toLowerCase().includes('does not exist') || detail.toLowerCase().includes('no access')) continue;
                        results.push(`<div style="color:#ff4757;margin-bottom:.3rem">🔴 <strong>Groq:</strong> Error (${detail}). Verificá tu clave en console.groq.com.</div>`);
                        groqOk = true; break;
                    } catch(e) {
                        results.push(`<div style="color:#ff4757;margin-bottom:.3rem">🔴 <strong>Groq:</strong> Error de conexión: ${e.message}</div>`);
                        groqOk = true; break;
                    }
                }
                if (!groqOk) results.push('<div style="color:#ff4757;margin-bottom:.3rem">🔴 <strong>Groq:</strong> Ningún modelo disponible. Revisá <a href="https://console.groq.com/docs/models" target="_blank">console.groq.com/docs/models</a>.</div>');
            }


            // 3. Test OpenRouter
            if (!orKey) {
                results.push('<div style="margin-bottom:.3rem">⚪ <strong>OpenRouter:</strong> Sin clave configurada (opcional).</div>');
            } else {
                try {
                    const testResp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${orKey}`,
                            'Content-Type': 'application/json',
                            'HTTP-Referer': location.origin,
                            'X-Title': 'Mimo Tienda Admin'
                        },
                        body: JSON.stringify({
                            model: orModel,
                            messages: [{ role: 'user', content: 'Hola' }],
                            max_tokens: 5
                        })
                    });
                    if (testResp.ok) {
                        results.push('<div style="color:#2ed573;margin-bottom:.3rem">🟢 <strong>OpenRouter:</strong> ¡Conectado!</div>');
                    } else {
                        const errJson = await testResp.json().catch(() => null);
                        const detail = errJson?.error?.message || `HTTP ${testResp.status}`;
                        results.push(`<div style="color:#ff4757;margin-bottom:.3rem">🔴 <strong>OpenRouter:</strong> Error (${detail}).</div>`);
                    }
                } catch(e) {
                    results.push(`<div style="color:#ff4757;margin-bottom:.3rem">🔴 <strong>OpenRouter:</strong> Error de red: ${e.message}</div>`);
                }
            }

            // 4. Test Respaldo Libre
            try {
                const ctrl = new AbortController();
                const to = setTimeout(() => ctrl.abort(), 6000);
                const polResp = await fetch('https://text.pollinations.ai/', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ messages: [{ role: 'user', content: 'OK' }] }),
                    signal: ctrl.signal
                });
                clearTimeout(to);
                if (polResp.ok) {
                    results.push('<div style="color:#2ed573">🟢 <strong>Respaldo Libre (Pollinations):</strong> Operativo (sin clave requerida).</div>');
                } else {
                    results.push(`<div style="color:#ffa500">🟡 <strong>Respaldo Libre:</strong> Estado HTTP ${polResp.status} (el servicio gratuito puede estar temporalmente ocupado).</div>`);
                }
            } catch(e) {
                results.push('<div style="color:#ffa500">🟡 <strong>Respaldo Libre:</strong> Servicio ocupado momentáneamente.</div>');
            }

            resultsDiv.innerHTML = results.join('');
            testBtn.disabled = false;
            testBtn.textContent = '🧪 Probar Conexiones';
        });
    }
}
// ─── ADMIN REVIEWS TOGGLE ─────────────────────────────────
function initAdminReviewsToggle() {
    const toggle = document.getElementById('adminReviewsToggle');
    const panel = document.getElementById('adminReviewsPanel');
    const arrow = document.getElementById('adminReviewsArrow');
    if (!toggle || !panel) return;
    toggle.addEventListener('click', () => {
        const isOpen = panel.style.display !== 'none';
        panel.style.display = isOpen ? 'none' : '';
        if (arrow) arrow.style.transform = isOpen ? '' : 'rotate(90deg)';
    });
}
initAdminReviewsToggle();

// ─── TABS LOGIC ───────────────────────────────────────────
function updateTabIndicator(btn) {
    const tabsBar = document.querySelector('.admin-tabs');
    if (!tabsBar || !btn) return;
    const rect = btn.getBoundingClientRect();
    const barRect = tabsBar.getBoundingClientRect();
    tabsBar.style.setProperty('--tab-indicator-x', (rect.left - barRect.left) + 'px');
    tabsBar.style.setProperty('--tab-indicator-w', rect.width + 'px');
}

document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        updateTabIndicator(btn);

        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.add('hidden');
            content.style.animation = 'none';
        });

        const targetId = btn.getAttribute('data-tab');
        const targetContent = document.getElementById(targetId);
        if (targetContent) {
            targetContent.classList.remove('hidden');
            // Force reflow to restart animation
            void targetContent.offsetWidth;
            targetContent.style.animation = '';
        }
        // Refresh reviews tab when opened
        if (targetId === 'tab-reviews') {
            loadReviewsProductSelect();
        }
        // Refresh orders + stats when opened
        if (targetId === 'tab-orders') {
            if (typeof loadOrders === 'function') loadOrders();
            if (typeof loadStats === 'function') loadStats();
        }
    });
});

// Initialize indicator on the active tab after load
window.addEventListener('load', () => {
    const activeTab = document.querySelector('.tab-btn.active');
    if (activeTab) updateTabIndicator(activeTab);
});
window.addEventListener('resize', () => {
    const activeTab = document.querySelector('.tab-btn.active');
    if (activeTab) updateTabIndicator(activeTab);
});

// ─── ADMIN REVIEWS TAB ───────────────────────────────────
let reviewsProductsCache = [];
let reviewsProductsLoaded = false;

function escRevHtml(unsafe) {
    return (unsafe || '').toString()
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function normalizeRevText(text) {
    return String(text || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
}

// Sinónimos de búsqueda (claves y valores ya normalizados, sin acentos).
// Permite que "lavadora" encuentre productos cargados como "LAVARROPAS", etc.
const REVIEWS_SEARCH_SYNONYMS = {
    lavadora: ['lavarropa', 'lavarropas'],
    lavarropa: ['lavadora'],
    lavarropas: ['lavadora'],
    secadora: ['secarropa', 'secarropas'],
    secarropa: ['secadora'],
    secarropas: ['secadora'],
    laptop: ['notebook', 'computadora'],
    notebook: ['laptop', 'computadora'],
    computadora: ['notebook', 'laptop', 'pc'],
    television: ['tv', 'televisor', 'televisores'],
    televisor: ['tv', 'television', 'televisores'],
    tv: ['television', 'televisor', 'televisores'],
    telefono: ['celular', 'celulares'],
    celular: ['telefono', 'celulares'],
    altavoz: ['parlante', 'parlantes'],
    parlante: ['altavoz', 'parlantes'],
    heladera: ['refrigerador', 'frigorifico'],
    refrigerador: ['heladera', 'frigorifico'],
    frigorifico: ['heladera', 'refrigerador'],
    calefactor: ['estufa', 'caloventor', 'convector', 'calefaccion'],
    estufa: ['calefactor'],
    caloventor: ['calefactor', 'convector'],
    convector: ['calefactor', 'caloventor']
};

function getReviewsSearchVariants(term) {
    const variants = new Set([term]);
    const bases = [term];
    if (term.length > 3 && term.endsWith('es')) bases.push(term.slice(0, -2));
    if (term.length > 2 && term.endsWith('s')) bases.push(term.slice(0, -1));
    bases.forEach(base => {
        const syns = REVIEWS_SEARCH_SYNONYMS[base];
        if (syns) syns.forEach(s => variants.add(s));
    });
    return Array.from(variants);
}

function reviewsProductMatchesTerms(product, terms) {
    const haystack = normalizeRevText(`${product.name || ''} ${product.category || ''}`);
    return terms.every(t => getReviewsSearchVariants(t).some(v => haystack.includes(v)));
}

function getRevProductImg(p) {
    const raw = (p && (p.image || (Array.isArray(p.images) ? p.images[0] : ''))) || '';
    if (!raw || isLocalFilePath(raw)) {
        return 'https://placehold.co/100x100/1a1a2e/00f0ff?text=Mimo!';
    }
    return raw;
}

function getStoreProductUrl(prodId) {
    return `index.html?p=${encodeURIComponent(prodId)}`;
}

function openReviewsDropdown() {
    const listEl = document.getElementById('adminReviewsProductList');
    if (!listEl) return;
    renderReviewsProductDropdown(document.getElementById('adminReviewsProductSearch')?.value || '');
    listEl.classList.remove('hidden');
}

function closeReviewsDropdown() {
    const listEl = document.getElementById('adminReviewsProductList');
    if (listEl) listEl.classList.add('hidden');
}

function updateReviewsSelectedBar(prodId) {
    const bar = document.getElementById('adminReviewsSelectedBar');
    if (!bar) return;
    if (!prodId || prodId === 'all') {
        bar.classList.add('hidden');
        bar.innerHTML = '';
        return;
    }
    const p = reviewsProductsCache.find(x => x.id === prodId);
    if (!p) {
        bar.classList.add('hidden');
        bar.innerHTML = '';
        return;
    }
    const imgUrl = getRevProductImg(p);
    const storeUrl = getStoreProductUrl(p.id);
    bar.innerHTML = `
        <img src="${escRevHtml(imgUrl)}" alt="${escRevHtml(p.name)}" onerror="this.src='https://placehold.co/100x100/1a1a2e/00f0ff?text=Mimo!'">
        <div class="reviews-selected-meta">
            <strong>${escRevHtml(p.name)}</strong>
            <span>${escRevHtml(p.category || 'General')} • ${p.reviewCount || 0}⭐</span>
        </div>
        <a href="${storeUrl}" target="_blank" rel="noopener" class="reviews-store-link" title="Abrir producto en la tienda">Ver en tienda ↗</a>
        <button type="button" id="adminReviewsClearSelected" class="reviews-selected-clear">Ver todos</button>
    `;
    bar.classList.remove('hidden');
    bar.querySelector('#adminReviewsClearSelected')?.addEventListener('click', () => {
        selectReviewProduct('');
    });
}

function renderReviewsProductDropdown(query = '') {
    const listEl = document.getElementById('adminReviewsProductList');
    const selectedId = document.getElementById('adminReviewsProductSelect')?.value || '';
    if (!listEl) return;

    if (!reviewsProductsLoaded) {
        listEl.innerHTML = '<div class="reviews-picker-empty">Cargando productos...</div>';
        return;
    }

    const qNorm = normalizeRevText(query);
    const terms = qNorm ? qNorm.split(/\s+/).filter(Boolean) : [];
    const filtered = terms.length
        ? reviewsProductsCache.filter(p => reviewsProductMatchesTerms(p, terms))
        : reviewsProductsCache;

    listEl.innerHTML = '';

    // Opción "Todos los productos" cuando no hay filtro activo
    if (!terms.length) {
        const allItem = document.createElement('div');
        allItem.className = `reviews-picker-item${!selectedId ? ' selected' : ''}`;
        allItem.innerHTML = `
            <div class="reviews-picker-all-icon">📋</div>
            <div class="reviews-picker-info">
                <span class="reviews-picker-name">Todos los productos</span>
                <span class="reviews-picker-meta">${reviewsProductsCache.length} producto(s) en catálogo</span>
            </div>
        `;
        allItem.addEventListener('click', () => selectReviewProduct(''));
        listEl.appendChild(allItem);
    }

    if (filtered.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'reviews-picker-empty';
        empty.textContent = 'No se encontraron productos con esa búsqueda.';
        listEl.appendChild(empty);
        return;
    }

    filtered.forEach(p => {
        const item = document.createElement('div');
        item.className = `reviews-picker-item${selectedId === p.id ? ' selected' : ''}`;
        const imgUrl = getRevProductImg(p);
        const storeUrl = getStoreProductUrl(p.id);
        item.innerHTML = `
            <img class="reviews-picker-thumb" src="${escRevHtml(imgUrl)}" alt="${escRevHtml(p.name)}" loading="lazy" onerror="this.src='https://placehold.co/100x100/1a1a2e/00f0ff?text=Mimo!'">
            <div class="reviews-picker-info">
                <span class="reviews-picker-name">${escRevHtml(p.name)}</span>
                <span class="reviews-picker-meta">${escRevHtml(p.category || 'General')} • ${p.reviewCount || 0}⭐</span>
            </div>
            <a class="reviews-store-link" href="${storeUrl}" target="_blank" rel="noopener" title="Abrir en la tienda">Ver ↗</a>
        `;
        item.querySelector('a.reviews-store-link')?.addEventListener('click', (e) => {
            e.stopPropagation();
        });
        item.addEventListener('click', () => selectReviewProduct(p.id));
        listEl.appendChild(item);
    });
}

function selectReviewProduct(prodId) {
    const hiddenInput = document.getElementById('adminReviewsProductSelect');
    const searchInput = document.getElementById('adminReviewsProductSearch');
    const clearBtn = document.getElementById('adminReviewsSearchClear');
    if (hiddenInput) hiddenInput.value = prodId || '';
    if (searchInput) searchInput.value = '';
    if (clearBtn) clearBtn.classList.add('hidden');
    updateReviewsSelectedBar(prodId);
    closeReviewsDropdown();
    renderReviewsTab(prodId || 'all');
}

async function loadReviewsProductSelect() {
    const hiddenInput = document.getElementById('adminReviewsProductSelect');
    const selectedVal = hiddenInput?.value || '';
    try {
        const snap = await db.collection("products").orderBy("name").get();
        reviewsProductsCache = [];
        snap.forEach(doc => {
            reviewsProductsCache.push({ id: doc.id, ...doc.data() });
        });
        reviewsProductsLoaded = true;
        if (selectedVal && !reviewsProductsCache.some(p => p.id === selectedVal)) {
            if (hiddenInput) hiddenInput.value = '';
        }
        updateReviewsSelectedBar(hiddenInput?.value || '');
        const listEl = document.getElementById('adminReviewsProductList');
        if (listEl && !listEl.classList.contains('hidden')) {
            renderReviewsProductDropdown(document.getElementById('adminReviewsProductSearch')?.value || '');
        }
    } catch (e) {
        console.error(e);
        const listEl = document.getElementById('adminReviewsProductList');
        if (listEl) listEl.innerHTML = '<div class="reviews-picker-empty">Error al cargar productos</div>';
    }
}

async function renderReviewsTab(prodId = 'all') {
    const container = document.getElementById('adminReviewsTabList');
    if (!container) return;
    container.innerHTML = '<div style="text-align:center;color:var(--text-secondary);font-size:.85rem;padding:2rem">Cargando reseñas...</div>';

    try {
        let allReviews = [];
        let prodName = 'Todos los Productos';
        let selectedProd = null;

        if (prodId === 'all' || !prodId) {
            const prods = await db.collection("products").get();
            const cached = [];
            const promises = [];
            prods.forEach(doc => {
                const p = doc.data();
                const pId = doc.id;
                const pImg = getRevProductImg(p);
                cached.push({ id: pId, ...p });
                promises.push(
                    db.collection("products").doc(pId).collection("reviews").get().then(snap => {
                        snap.forEach(rDoc => {
                            allReviews.push({ id: rDoc.id, prodId: pId, prodName: p.name, prodImg: pImg, ...rDoc.data() });
                        });
                    })
                );
            });
            cached.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
            reviewsProductsCache = cached;
            reviewsProductsLoaded = true;
            await Promise.all(promises);
        } else {
            const prodDoc = await db.collection("products").doc(prodId).get();
            const pData = prodDoc.exists ? prodDoc.data() : {};
            prodName = prodDoc.exists ? pData.name : 'Producto';
            const pImg = getRevProductImg(pData);
            selectedProd = { id: prodId, name: prodName, img: pImg };
            const snap = await db.collection("products").doc(prodId).collection("reviews").get();
            snap.forEach(doc => {
                allReviews.push({ id: doc.id, prodId: prodId, prodName: prodName, prodImg: pImg, ...doc.data() });
            });
        }

        const sortOrder = document.getElementById("adminReviewsSortSelect") ? document.getElementById("adminReviewsSortSelect").value : "desc";
        allReviews.sort((a, b) => {
            const tA = a.date?.toDate ? a.date.toDate().getTime() : 0;
            const tB = b.date?.toDate ? b.date.toDate().getTime() : 0;
            return sortOrder === "desc" ? tB - tA : tA - tB;
        });

        container.innerHTML = '';
        if (allReviews.length === 0) {
            const emptyHtml = selectedProd
                ? `<div style="text-align:center;padding:2rem;color:var(--text-secondary);font-size:.9rem">
                        <p style="margin:0 0 .8rem">Aún no hay reseñas para <strong>${escRevHtml(selectedProd.name)}</strong>.</p>
                        <a href="${getStoreProductUrl(selectedProd.id)}" target="_blank" rel="noopener" class="reviews-store-link">Ver producto en la tienda ↗</a>
                   </div>`
                : '<p style="color:var(--text-secondary);text-align:center;padding:2rem;font-size:.9rem">Aún no hay reseñas.</p>';
            container.innerHTML = emptyHtml;
            return;
        }

        const header = document.createElement('div');
        header.className = 'reviews-header-bar';
        header.innerHTML = `
            <span style="color:var(--text-primary);font-weight:600;font-size:.95rem">${escRevHtml(prodName)} — <span style="color:var(--text-secondary);font-weight:400">${allReviews.length} reseña(s)</span></span>
            ${selectedProd ? `
                <div class="reviews-header-actions">
                    <a href="${getStoreProductUrl(selectedProd.id)}" target="_blank" rel="noopener" class="reviews-store-link">Ver en tienda ↗</a>
                    <button class="recalc-rating-btn magnetic-btn" data-prod="${selectedProd.id}" style="background:transparent;border:1px solid var(--accent-color);color:var(--accent-color);padding:.35rem .75rem;border-radius:8px;font-size:.78rem;cursor:pointer">🔄 Recalcular rating</button>
                </div>
            ` : ''}
        `;
        container.appendChild(header);

        allReviews.forEach(r => {
            const dateStr = r.date?.toDate?.() ? r.date.toDate().toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
            const storeUrl = getStoreProductUrl(r.prodId);
            const card = document.createElement('div');
            card.className = 'reviews-card';
            card.innerHTML = `
                <a href="${storeUrl}" target="_blank" rel="noopener" class="reviews-card-thumb-link" title="Ver ${escRevHtml(r.prodName)} en la tienda">
                    <img class="reviews-card-thumb" src="${escRevHtml(r.prodImg || 'https://placehold.co/100x100/1a1a2e/00f0ff?text=Mimo!')}" alt="${escRevHtml(r.prodName)}" loading="lazy" onerror="this.src='https://placehold.co/100x100/1a1a2e/00f0ff?text=Mimo!'">
                </a>
                <div style="flex:1;min-width:0">
                    <div style="display:flex;align-items:center;gap:.45rem;margin-bottom:.28rem;flex-wrap:wrap">
                        <strong style="color:var(--text-primary);font-size:.9rem">${escRevHtml(r.userName || 'Anónimo')}</strong>
                        <span style="color:var(--text-secondary);font-size:.75rem">${escRevHtml(dateStr)}</span>
                    </div>
                    <div style="display:flex;align-items:center;gap:.5rem;margin-bottom:.35rem;flex-wrap:wrap">
                        <a href="${storeUrl}" target="_blank" rel="noopener" class="reviews-card-prod-link" title="Abrir producto en la tienda">${escRevHtml(r.prodName)} ↗</a>
                    </div>
                    <div style="margin-bottom:.3rem">${renderStarsHtml(r.rating || 0)}</div>
                    ${r.comment ? `<p style="color:var(--text-secondary);font-size:.85rem;line-height:1.4;margin:0;overflow-wrap:anywhere">${escRevHtml(r.comment)}</p>` : ''}
                </div>
                <button class="del-review-tab-btn" data-id="${r.id}" data-prod="${r.prodId}" style="background:none;border:none;color:#ff4757;cursor:pointer;font-size:1.2rem;padding:.1rem .35rem;flex-shrink:0" title="Eliminar reseña">&times;</button>
            `;
            container.appendChild(card);
        });

        // Delete handlers
        container.querySelectorAll('.del-review-tab-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                if (!confirm('¿Eliminar esta reseña definitivamente?')) return;
                try {
                    await db.collection("products").doc(btn.dataset.prod).collection("reviews").doc(btn.dataset.id).delete();
                    const snap2 = await db.collection("products").doc(btn.dataset.prod).collection("reviews").get();
                    let total = 0, count = 0;
                    snap2.forEach(d => { total += d.data().rating || 0; count++; });
                    const avg = count > 0 ? total / count : 0;
                    try { await db.collection("products").doc(btn.dataset.prod).update({ rating: avg, reviewCount: count }); } catch (e) {}
                    loadReviewsProductSelect();
                    renderReviewsTab(prodId);
                    showToast('Reseña eliminada', 'success');
                } catch (e) {
                    console.error(e);
                    showToast('Error al eliminar reseña', 'error');
                }
            });
        });

        // Recalculate handler
        const recalcBtn = container.querySelector('.recalc-rating-btn');
        if (recalcBtn) {
            recalcBtn.addEventListener('click', async () => {
                try {
                    const snap2 = await db.collection("products").doc(prodId).collection("reviews").get();
                    let total = 0, count = 0;
                    snap2.forEach(d => { total += d.data().rating || 0; count++; });
                    const avg = count > 0 ? total / count : 0;
                    await db.collection("products").doc(prodId).update({ rating: avg, reviewCount: count });
                    loadReviewsProductSelect();
                    showToast(`Rating recalculado: ${avg.toFixed(1)}⭐ (${count} reseñas)`, 'success');
                } catch (e) {
                    console.error(e);
                    showToast('Error al recalcular', 'error');
                }
            });
        }
    } catch (e) {
        console.error(e);
        container.innerHTML = '<p style="text-align:center;color:#ff4757;padding:2rem">Error al cargar reseñas</p>';
    }
}

// Eventos del buscador visual de productos en Reseñas
const reviewsSearchInput = document.getElementById('adminReviewsProductSearch');
const reviewsSearchClear = document.getElementById('adminReviewsSearchClear');
const reviewsPickerToggle = document.getElementById('adminReviewsPickerToggle');
const reviewsPickerWrap = document.getElementById('reviewsProductPicker');

reviewsSearchInput?.addEventListener('focus', () => {
    openReviewsDropdown();
});

reviewsSearchInput?.addEventListener('input', () => {
    const val = reviewsSearchInput.value;
    if (reviewsSearchClear) reviewsSearchClear.classList.toggle('hidden', !val);
    openReviewsDropdown();
});

reviewsSearchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeReviewsDropdown();
});

reviewsSearchClear?.addEventListener('click', () => {
    if (reviewsSearchInput) {
        reviewsSearchInput.value = '';
        reviewsSearchInput.focus();
    }
    reviewsSearchClear.classList.add('hidden');
    openReviewsDropdown();
});

reviewsPickerToggle?.addEventListener('click', (e) => {
    e.stopPropagation();
    const listEl = document.getElementById('adminReviewsProductList');
    if (listEl?.classList.contains('hidden')) {
        openReviewsDropdown();
    } else {
        closeReviewsDropdown();
    }
});

document.addEventListener('click', (e) => {
    if (reviewsPickerWrap && !reviewsPickerWrap.contains(e.target)) {
        closeReviewsDropdown();
    }
});

document.getElementById('adminReviewsSortSelect')?.addEventListener('change', () => {
    const prodId = document.getElementById('adminReviewsProductSelect')?.value || 'all';
    renderReviewsTab(prodId);
});

document.getElementById('adminReviewsRefreshBtn')?.addEventListener('click', () => {
    const prodId = document.getElementById('adminReviewsProductSelect')?.value || 'all';
    loadReviewsProductSelect();
    renderReviewsTab(prodId);
});

// Initial load when clicking Reviews tab
document.querySelector('.tab-btn[data-tab="tab-reviews"]')?.addEventListener('click', () => {
    renderReviewsTab(document.getElementById('adminReviewsProductSelect')?.value || 'all');
});

document.getElementById('adminRecalcAllBtn')?.addEventListener('click', async () => {
    if (!confirm('¿Recalcular el rating de TODOS los productos según sus reseñas actuales?')) return;
    const btn = document.getElementById('adminRecalcAllBtn');
    btn.textContent = '⏳ Recalculando...';
    btn.disabled = true;
    try {
        const prods = await db.collection("products").get();
        let updated = 0;
        for (const doc of prods.docs) {
            const revSnap = await db.collection("products").doc(doc.id).collection("reviews").get();
            let total = 0, count = 0;
            revSnap.forEach(r => { total += r.data().rating || 0; count++; });
            const avg = count > 0 ? total / count : 0;
            await doc.ref.update({ rating: avg, reviewCount: count });
            updated++;
        }
        showToast(`✅ ${updated} productos actualizados con su rating real`, 'success');
        const hiddenInput = document.getElementById('adminReviewsProductSelect');
        if (hiddenInput?.value) renderReviewsTab(hiddenInput.value);
        loadReviewsProductSelect();
    } catch (e) {
        console.error(e);
        showToast('Error al recalcular', 'error');
    }
    btn.textContent = '♻️ Recalcular todos';
    btn.disabled = false;
});

// ─── HOVER ZOOM LENS (lista + edición) ───────────────────
// Lente flotante que sigue al cursor. Delegado en document:
// sobrevive a re-renders y no lo recortan los scroll internos.
const zoomLens = document.createElement('div');
zoomLens.className = 'zoom-lens';
zoomLens.innerHTML = '<img alt="zoom">';
document.body.appendChild(zoomLens);
const zoomImg = zoomLens.querySelector('img');
let zoomTimer = null;

function moveZoom(x, y) {
    const pad = 12, w = 280, h = 280;
    let lx = x + 22, ly = y + 22;
    if (lx + w + pad > window.innerWidth) lx = x - w - 22;
    if (ly + h + pad > window.innerHeight) ly = window.innerHeight - h - pad;
    if (lx < pad) lx = pad;
    if (ly < pad) ly = pad;
    zoomLens.style.left = lx + 'px';
    zoomLens.style.top = ly + 'px';
}

function hideZoom() {
    clearTimeout(zoomTimer);
    zoomLens.classList.remove('visible');
}

function isZoomTarget(el) {
    if (!el || !el.closest) return null;
    return el.closest('#adminProductList img') || el.closest('#imgPreviewContainer .preview-img-wrapper img');
}

document.addEventListener('mouseover', (e) => {
    const target = isZoomTarget(e.target);
    if (!target) return;
    let src = target.src;
    const listImg = target.closest('#adminProductList img');
    if (listImg) {
        const tr = listImg.closest('tr');
        const idEl = tr && (tr.querySelector('.row-select') || tr.querySelector('.edit-btn'));
        const p = idEl && adminProducts.find(x => x.id === idEl.dataset.id);
        if (p) {
            let full = null;
            if (p.fullImages) {
                try { const arr = JSON.parse(p.fullImages); if (arr.length) full = arr[0]; } catch (err) {}
            }
            src = full || p.image || target.src;
        }
    }
    clearTimeout(zoomTimer);
    zoomTimer = setTimeout(() => {
        if (!src) return;
        zoomImg.src = src;
        zoomLens.classList.add('visible');
        moveZoom(e.clientX, e.clientY);
    }, 180);
});

document.addEventListener('mousemove', (e) => {
    if (zoomLens.classList.contains('visible')) moveZoom(e.clientX, e.clientY);
});

document.addEventListener('mouseout', (e) => {
    if (isZoomTarget(e.target)) hideZoom();
});

document.addEventListener('scroll', hideZoom, true);


// SEO SITEMAP GENERATOR
document.getElementById('generateSitemapBtn')?.addEventListener('click', () => {
    const baseUrl = 'https://tienda-mimo.vercel.app';
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
    xml += '  <url>\n    <loc>' + baseUrl + '/</loc>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>\n';
    const tbody = document.getElementById('productsTable');
    const rows = tbody ? tbody.querySelectorAll('tr') : [];
    rows.forEach(row => {
        const id = row.getAttribute('data-id');
        if(id) { xml += '  <url>\n    <loc>' + baseUrl + '/?p=' + encodeURIComponent(id) + '</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n'; }
    });
    xml += '</urlset>';
    const blob = new Blob([xml], {type: 'text/xml'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sitemap.xml';
    a.click();
    URL.revokeObjectURL(url);
    alert('Sitemap.xml generado con todos los productos. Reemplaza el archivo sitemap.xml en tu carpeta local y pushea a GitHub.');
});
document.querySelectorAll('.stat-filter').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.stat-filter').forEach(b => {
            b.classList.remove('active');
            b.style.background = 'transparent';
            b.style.color = '#fff';
        });
        const target = e.currentTarget;
        target.classList.add('active');
        target.style.background = 'rgba(0,240,255,0.1)';
        target.style.color = 'var(--accent-color)';
        
        loadStats(target.dataset.filter);
    });
});

const addReviewModal = document.getElementById('addReviewModal');
const adminAddReviewBtn = document.getElementById('adminAddReviewBtn');
if(adminAddReviewBtn) {
    adminAddReviewBtn.addEventListener('click', () => {
        const prodId = document.getElementById('adminReviewsProductSelect').value;
        if(!prodId) return alert('Por favor selecciona un producto primero de la lista desplegable.');
        addReviewModal.classList.remove('hidden');
    });
}
const closeAddReviewBtn = document.getElementById('closeAddReviewBtn');
if(closeAddReviewBtn) {
    closeAddReviewBtn.addEventListener('click', () => addReviewModal.classList.add('hidden'));
}
const saveManRevBtn = document.getElementById('saveManRevBtn');
if(saveManRevBtn) {
    saveManRevBtn.addEventListener('click', async () => {
        const prodId = document.getElementById('adminReviewsProductSelect').value;
        const name = document.getElementById('manRevName').value.trim() || 'Anónimo';
        const score = parseInt(document.getElementById('manRevScore').value) || 5;
        const comment = document.getElementById('manRevComment').value.trim();
        const dateStr = document.getElementById('manRevDate').value;
        
        if(!prodId) return alert('Selecciona un producto');
        if(!comment) return alert('Debes escribir un comentario');
        
        saveManRevBtn.disabled = true;
        saveManRevBtn.textContent = 'Guardando...';
        try {
            const date = dateStr ? new Date(dateStr + 'T12:00:00') : new Date();
            await db.collection('products').doc(prodId).collection('reviews').add({
                userName: name,
                rating: score,
                comment: comment,
                date: firebase.firestore.Timestamp.fromDate(date)
            });
            alert('Reseña añadida correctamente.');
            addReviewModal.classList.add('hidden');
            document.getElementById('manRevComment').value = '';
            loadAdminReviews(prodId);
        } catch(err) {
            console.error('Error guardando reseña:', err);
            alert('Error guardando reseña');
        }
        saveManRevBtn.disabled = false;
        saveManRevBtn.textContent = 'Guardar Reseña';
    });
}


// --- SETTINGS TAB LOGIC ---
const saveSettingsBtn = document.getElementById("saveSettingsBtn");
if (saveSettingsBtn) {
    // Load existing settings
    db.collection("settings").doc("transfer").get().then(doc => {
        if (doc.exists) {
            const data = doc.data();
            if(document.getElementById("adminTransferDiscount")) document.getElementById("adminTransferDiscount").value = data.discount || 0;
            if(document.getElementById("adminTransferCbu")) document.getElementById("adminTransferCbu").value = data.cbu || "";
            if(document.getElementById("adminTransferAlias")) document.getElementById("adminTransferAlias").value = data.alias || "";
            if(document.getElementById("adminTransferName")) document.getElementById("adminTransferName").value = data.name || "";
        }
    });

    saveSettingsBtn.addEventListener("click", async () => {
        saveSettingsBtn.textContent = "Guardando...";
        saveSettingsBtn.disabled = true;
        try {
            await db.collection("settings").doc("transfer").set({
                discount: parseFloat(document.getElementById("adminTransferDiscount").value) || 0,
                cbu: document.getElementById("adminTransferCbu").value,
                alias: document.getElementById("adminTransferAlias").value,
                name: document.getElementById("adminTransferName").value
            });
            alert("Configuración guardada correctamente");
        } catch (e) {
            console.error(e);
            alert("Error guardando configuración");
        }
        saveSettingsBtn.textContent = "Guardar Configuración";
        saveSettingsBtn.disabled = false;
    });
}


// ─── ADMIN SETTINGS TAB ───────────────────────────────────
async function loadSettings() {
    try {
        const docStore = await db.collection('config').doc('store').get();
        if (docStore.exists) {
            const data = docStore.data();
            if (document.getElementById('adminInstallmentCount')) document.getElementById('adminInstallmentCount').value = data.installmentCount || 0;
            if (document.getElementById('adminInstallmentMultiplier')) document.getElementById('adminInstallmentMultiplier').value = data.installmentMultiplier || 1.0;
        }
        const doc = await db.collection('settings').doc('transfer').get();
        if (doc.exists) {
            const data = doc.data();
            if (document.getElementById('adminTransferDiscount')) document.getElementById('adminTransferDiscount').value = data.discount || '';
            if (document.getElementById('adminTransferCbu')) document.getElementById('adminTransferCbu').value = data.cbu || '';
            if (document.getElementById('adminTransferAlias')) document.getElementById('adminTransferAlias').value = data.alias || '';
            if (document.getElementById('adminTransferName')) document.getElementById('adminTransferName').value = data.name || '';
        }
    } catch (e) {
        console.error("Error al cargar configuración", e);
    }
}

document.getElementById('saveSettingsBtn')?.addEventListener('click', async () => {
    const btn = document.getElementById('saveSettingsBtn');
    btn.disabled = true;
    btn.textContent = 'Guardando...';
    try {
        const discount = parseFloat(document.getElementById('adminTransferDiscount').value) || 0;
        const cbu = document.getElementById('adminTransferCbu').value.trim();
        const alias = document.getElementById('adminTransferAlias').value.trim();
        const name = document.getElementById('adminTransferName').value.trim();
        
        await db.collection('settings').doc('transfer').set({
            discount, cbu, alias, name, updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
        const instCount = parseInt(document.getElementById('adminInstallmentCount').value) || 0;
        const instMult = parseFloat(document.getElementById('adminInstallmentMultiplier').value) || 1.0;
        await db.collection('config').doc('store').set({ installmentCount: instCount, installmentMultiplier: instMult }, { merge: true });
        
        showToast('Configuración guardada exitosamente', 'success');
    } catch (e) {
        console.error("Error al guardar configuración", e);
        showToast('Error al guardar configuración', 'error');
    }
    btn.disabled = false;
    btn.textContent = 'Guardar Configuración';
});

document.querySelector('.tab-btn[data-tab="tab-settings"]')?.addEventListener('click', loadSettings);


// Toggle Left Menu
const toggleMenuBtn = document.getElementById("toggleMenuBtn");
if (toggleMenuBtn) {
    toggleMenuBtn.addEventListener("click", () => {
        document.getElementById("dashboard").classList.toggle("menu-collapsed");
    });
}


document.getElementById('recalcArsBtn')?.addEventListener('click', async () => {
    if (!confirm('¿Querés recalcular todos los productos en Pesos (ARS) con la nueva fórmula de Mercado Pago? Esto ajustará los precios finales según los márgenes que pusiste.')) return;
    
    let ok = 0;
    const btn = document.getElementById('recalcArsBtn');
    btn.disabled = true;
    btn.textContent = 'Calculando...';
    
    for (const p of adminProducts) {
        if (p.costCurrency !== 'USD' && p.cost > 0) {
            const price = calcPriceFromCostInline(p.cost, p.margin || 0);
            if (price !== p.price) {
                try {
                    await db.collection('products').doc(p.id).update({ price: price });
                    p.price = price;
                    ok++;
                } catch(e) { console.error(e); }
            }
        }
    }
    renderAdminProducts();
    alert(`Se actualizaron ${ok} productos en Pesos con la nueva fórmula.`);
    btn.textContent = '🔄 Forzar Cálculo ARS';
    btn.disabled = false;
});
