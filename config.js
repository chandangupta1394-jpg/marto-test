// ==================== DAILY AVENUE — CONFIG, FIREBASE & SMART CACHE ENGINE ====================
window.Marto = window.Marto || {};

window.Marto.APP_CONFIG = {
  defaultName: "Daily Avenue",
  cloudinaryCloudName: "ljzgqs3s",
  cloudinaryUploadPreset: "marto_upload",
  sukrauliCenter: [26.74215, 83.73124],
  vapidKey: "BLkVz12iLKsv9UAf9kzRe4Y6vElt1Soh_skabAz1ptUF4FYKtMTWsrFDbD3SCwpsX7_lduYNXLyrpe4dI1G2Tr4"
};

window.Marto.VERIFIED_TICK_SVG = `<svg class="inline-block w-4 h-4 text-sky-500 shrink-0 align-middle" viewBox="0 0 24 24" fill="currentColor" title="Verified Customer"><path d="M12 2l2.39 1.64 2.89-.19 1.09 2.68 2.48 1.5-.46 2.86L22 13l-1.61 2.51.46 2.86-2.48 1.5-1.09 2.68-2.89-.19L12 22l-2.39-1.64-2.89.19-1.09-2.68-2.48-1.5.46-2.86L2 13l1.61-2.51-.46-2.86 2.48-1.5 1.09-2.68 2.89.19L12 2zm-1.1 13.4l5.3-5.3-1.4-1.4-3.9 3.9-1.8-1.8-1.4 1.4 3.2 3.2z"/></svg>`;

window.Marto.DEFAULT_SECTIONS = [
  { id: "daily", name: "Daily Needs", sub: "Kirana & Ration", theme: "mint", img: "", active: true, minOrder: 49, charge: 9, freeAbove: 99, deliveryTime: "20 minutes" },
  { id: "fastfood", name: "Hot Fast Food", sub: "Garama-Garam Nashta", theme: "orange", img: "", active: true, minOrder: 60, charge: 15, freeAbove: 149, deliveryTime: "25 minutes" }
];

window.Marto.DEFAULT_ZONES = [
  { id: "z_local", name: "Sukrauli Local (0 - 1 km)", deliveryTime: "15 minutes", maxKm: 1.2, minOrder: 49, charge: 9, freeAbove: 99 },
  { id: "z_near", name: "Aas-paas Area / Gaon (1 - 2 km)", deliveryTime: "25 minutes", maxKm: 2.5, minOrder: 99, charge: 20, freeAbove: 249 }
];

window.Marto.STAFF_PERMISSIONS_LIST = [
  { key: "ordersDaily", label: "🛒 Kirana Orders" },
  { key: "ordersFastfood", label: "🍕 Fast Food Orders" },
  { key: "stock", label: "📊 Stock & Demand" },
  { key: "products", label: "🏷️ Products Add/Edit" },
  { key: "catBanner", label: "📂 Categories & Banners" },
  { key: "shelvesDeals", label: "🎨 Shelves, Combos & Loot" },
  { key: "couponsOffers", label: "🎟️ Coupons & Offers" },
  { key: "hisabPos", label: "💰 Hisab & Walk-in POS" },
  { key: "khata", label: "📒 Udhaar / Jama Khata" },
  { key: "customersChat", label: "👥 Customers, Chat & Sujhav" },
  { key: "ridersZones", label: "🛵 Riders & Area Rules" },
  { key: "storeToggle", label: "⚙️ Store / FastFood Open-Close" }
];

window.Marto.state = {
  currentAppMode: "customer",
  currentCustomerTab: "home",
  activeCatDrilldown: null, // Category selected inside Categories tab
  currentAdminTab: "orders",
  currentDeliveryTab: "active",
  activeSectionId: "daily",
  selectedCategory: "All",
  liveEditMode: false,
  wishlist: JSON.parse(localStorage.getItem("marto_wishlist") || "[]"),
  referredBy: localStorage.getItem("marto_referred_by") || "",
  adminSelectedCat: "All",
  adminCustFilter: "ALL",
  customerVisibleLimit: 24,
  adminProdVisibleLimit: 30,
  adminOrderVisibleLimit: 30,
  adminCustVisibleLimit: 30,
  adminStockVisibleLimit: 40,
  cart: JSON.parse(localStorage.getItem("marto_cart") || "{}"),
  localCustomer: JSON.parse(localStorage.getItem("marto_customer_profile") || "null"),
  staffSession: JSON.parse(localStorage.getItem("marto_staff_session") || "null"),
  appliedCoupon: null,
  tempProfileLoc: "",
  tempCheckoutLoc: "",
  lastOrderObj: null,
  lastKnownOrderCount: -1,
  lastKnownCustCount: -1,
  lastKnownSugCount: -1,
  cachedCatalogVersion: 0,
  cachedProductsList: [],
  cachedBannersList: [],
  mainDataLoaded: false,
  settingsDocLoaded: false,
  isFetchingCatalogDocs: false
};

window.Marto.storeData = {
  settings: {
    appName: "Daily Avenue",
    storeOpen: true,
    fastFoodOpen: true,
    adminPassword: "Marto@2026",
    managerPin: "MGR2026",
    deliveryPin: "1122",
    phone: "8400624480",
    upi: "",
    upiQr: "",
    defaultDeliveryTime: "20 minutes",
    tagline: "Sukrauli • Daily Needs & Hot Fast Food",
    timing: "Subah 7:00 AM se Raat 9:30 PM tak",
    closedMsg: "🔴 Store abhi band hai — Kal subah fir order karein",
    fastFoodClosedMsg: "🍕 Hot Fast Food abhi band hai — Kirana orders chalu hain!",
    areaNotice: "📍 Delivery Notice: Home delivery abhi local Sukrauli aur aas-paas ke area mein uplabdh hai.",
    lowStockLimit: 3,
    bannerSec: 4,
    bannerHeight: 136,
    bannerWidth: 100,
    whatsappFooter: "Daily Avenue Sukrauli se kharidari ke liye dhanyavaad!",
    couponEnabled: true,
    deliveryOtpEnabled: true,
    coinSystemEnabled: true,
    coinEarningEnabled: true,
    coinsPer100: 50,
    catalogVersion: 1,
    shopLat: null,
    shopLng: null,
    // Seasonal Hero Backdrop Config (Admin Controlled)
    heroEnabled: true,
    heroTheme: "winter", // winter | summer | mint | festive
    heroTextColor: "dark", // dark | white
    heroMediaType: "image", // image | video | none
    heroMediaUrl: "",
    heroPosterUrl: "",
    heroTag: "❄️ WINTER SPECIAL",
    heroTitle: "Ghar Baithe Har Zaroorat",
    // Mixed Order Rule (Daily Needs + Fast Food together)
    mixedMinOrder: 60,
    mixedCharge: 12,
    mixedFreeAbove: 129,
    // Pro Features
    parchaEnabled: true,
    lootDealEnabled: true,
    lootDealProdId: "",
    lootDealPrice: 0,
    fastFoodLootProdId: "",
    fastFoodLootPrice: 0,
    scratchCardEnabled: true,
    referEnabled: true,
    referCoins: 100,
    referFriendCoins: 50,
    referMinOrder: 99,
    combosEnabled: true,
    loginGridProdIds: []
  },
  sections: [...window.Marto.DEFAULT_SECTIONS],
  categories: ["All"],
  categoryMeta: {}, // { catName: { section: "daily" | "fastfood", img: "" } }
  banners: [],
  shelves: [],
  products: [],
  orders: [],
  customers: {},
  suggestions: [],
  khata: [],
  deliveryPartners: [],
  staffMembers: [],
  coupons: [],
  deliveryZones: [...window.Marto.DEFAULT_ZONES],
  posSales: [],
  stockDemands: [],
  combos: [],
  usedDevices: {},
  blockedDevices: {}
};

window.Marto.maps = {
  splitOrdersMap: new Map(),
  splitCustomersMap: new Map(),
  deletedOrderIds: new Set(),
  confirmedProdDocs: new Set(),
  confirmedBanDocs: new Set()
};

// ==================== HARDWARE FINGERPRINT (ANTI-FRAUD) ====================
window.Marto.getDeviceFingerprint = function () {
  if (window._martoFpCache) return window._martoFpCache;
  try {
    const raw = [screen.width, screen.height, navigator.hardwareConcurrency || 0, navigator.platform || "", navigator.language || ""].join("|");
    let h = 2166136261;
    for (let i = 0; i < raw.length; i++) { h ^= raw.charCodeAt(i); h = Math.imul(h, 16777619); }
    const fp = "fp_" + (h >>> 0).toString(36);
    let devId = localStorage.getItem("marto_device_id");
    if (!devId) {
      devId = "dv_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      localStorage.setItem("marto_device_id", devId);
    }
    window._martoFpCache = { fp, devId };
    return window._martoFpCache;
  } catch (e) {
    return { fp: "fp_fallback", devId: "dv_fallback" };
  }
};

// ==================== GLOBAL HELPERS ====================
window.escapeHtml = function (str) {
  return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
};

window.showToast = function (msg) {
  const t = document.getElementById("toastBox");
  if (!t) return;
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(window._martoToastTimer);
  window._martoToastTimer = setTimeout(() => t.classList.add("hidden"), 2800);
};

window.martoHaptic = function (ms = 16) {
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
};

window.Marto.playSuccessChime = function () {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.42);
  } catch (e) {}
};

window.Marto.notifyAlert = function (title, body) {
  window.showToast(`${title} — ${body}`);
  window.Marto.playSuccessChime();
  window.martoHaptic(60);
};

let _pendingConfirmCb = null;
window.openConfirmModal = function (message, onConfirm) {
  const txt = document.getElementById("confirmModalText");
  if (txt) txt.textContent = message || "Kya aap sach mein aage badhna chahte hain?";
  _pendingConfirmCb = onConfirm;
  document.getElementById("confirmActionModal")?.classList.remove("hidden");
};
window.closeConfirmModal = function () {
  _pendingConfirmCb = null;
  document.getElementById("confirmActionModal")?.classList.add("hidden");
};
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("confirmModalYesBtn")?.addEventListener("click", async () => {
    const fn = _pendingConfirmCb;
    window.closeConfirmModal();
    if (typeof fn === "function") await fn();
  });
});

window.Marto.normalizeProduct = function (p, idx = 0) {
  const photosArr = Array.isArray(p.photos) && p.photos.length ? p.photos.filter(Boolean).slice(0, 4) : (p.img ? [p.img] : []);
  const cat = p.category || p.cat || "Ration";
  const inferredSec = p.section || (/fast|momos|chowmein|burger|pizza|roll|snack|samosa|chaat|nashta/i.test(`${cat} ${p.name}`) ? "fastfood" : "daily");
  return {
    id: String(p.id || ("p" + idx)),
    name: p.name || "Item",
    aliases: p.aliases || "",
    category: cat,
    section: inferredSec,
    unitType: p.unitType || (p.type === "weight" ? "loose" : "packet"),
    price: Number(p.price || 0),
    mrp: Number(p.mrp || p.price || 0),
    stock: p.stock !== undefined ? Number(p.stock) : (p.inStock === false ? 0 : 10),
    bonusCoins: Number(p.bonusCoins || 0),
    img: photosArr[0] || p.img || "",
    photos: photosArr,
    brand: p.brand || "",
    spec: p.spec || "",
    desc: p.desc || "",
    isVeg: p.isVeg !== false,
    pinned: Boolean(p.pinned),
    hidden: Boolean(p.hidden),
    varieties: Array.isArray(p.varieties) ? p.varieties.map((v, vi) => ({
      id: String(v.id || ("v" + vi)), name: v.name || "Option", stock: Number(v.stock ?? 0)
    })) : [],
    variants: Array.isArray(p.variants) ? p.variants.map((v, vi) => ({
      id: String(v.id || ("wv" + vi)), label: v.label || "Pack", price: Number(v.price || p.price || 0), mrp: Number(v.mrp || v.price || 0), inStock: v.inStock !== false
    })) : []
  };
};

window.Marto.getVideoPosterUrl = function (videoUrl) {
  if (!videoUrl || !videoUrl.includes("cloudinary.com")) return "";
  return videoUrl
    .replace("/video/upload/", "/video/upload/so_0,w_540,f_jpg,q_auto:eco/")
    .replace(/\.(mp4|webm|mov)(\?.*)?$/i, ".jpg");
};

window.Marto.uploadToCloudinary = async function (fileOrDataUrl, resourceType = "image") {
  if (!fileOrDataUrl) return "";
  if (typeof fileOrDataUrl === "string" && !fileOrDataUrl.startsWith("data:")) return fileOrDataUrl;
  try {
    const fd = new FormData();
    fd.append("file", fileOrDataUrl);
    fd.append("upload_preset", window.Marto.APP_CONFIG.cloudinaryUploadPreset);
    const endpoint = `https://api.cloudinary.com/v1_1/${window.Marto.APP_CONFIG.cloudinaryCloudName}/${resourceType}/upload`;
    const res = await fetch(endpoint, { method: "POST", body: fd });
    const json = await res.json();
    if (json && json.secure_url) {
      return resourceType === "video"
        ? json.secure_url.replace("/upload/", "/upload/q_auto:eco,w_540,ac_none/")
        : json.secure_url.replace("/upload/", "/upload/f_auto,q_auto/");
    }
    throw new Error(json?.error?.message || "Upload failed");
  } catch (e) {
    window.showToast("⚠️ Upload fail hua, internet check karein");
    return typeof fileOrDataUrl === "string" ? fileOrDataUrl : "";
  }
};

window.Marto.compressDataUrl = function (rawDataUrl, maxW = 480, quality = 0.76) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const scale = img.width > maxW ? (maxW / img.width) : 1;
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
};

// ==================== SMART PHONE CACHE (INDEXEDDB) ====================
function openSmartCacheDb() {
  return new Promise((resolve) => {
    if (!window.indexedDB) { resolve(null); return; }
    try {
      const req = indexedDB.open("daily_avenue_cache_v1", 1);
      req.onupgradeneeded = (e) => {
        const idb = e.target.result;
        if (!idb.objectStoreNames.contains("cache_store")) idb.createObjectStore("cache_store");
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (e) { resolve(null); }
  });
}

window.Marto.loadSmartCacheFromPhone = async function () {
  const idb = await openSmartCacheDb();
  if (!idb) return null;
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction("cache_store", "readonly");
      const req = tx.objectStore("cache_store").get("catalog_snapshot");
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch (e) { resolve(null); }
  });
};

window.Marto.saveSmartCacheToPhone = async function (version, products, banners) {
  const st = window.Marto.state;
  st.cachedCatalogVersion = Number(version || Date.now());
  st.cachedProductsList = Array.isArray(products) ? products.map((p, i) => window.Marto.normalizeProduct(p, i)) : [];
  st.cachedBannersList = Array.isArray(banners) ? [...banners] : [];
  const idb = await openSmartCacheDb();
  if (!idb) return;
  try {
    const tx = idb.transaction("cache_store", "readwrite");
    tx.objectStore("cache_store").put({
      version: st.cachedCatalogVersion,
      products: st.cachedProductsList,
      banners: st.cachedBannersList,
      savedAt: Date.now()
    }, "catalog_snapshot");
  } catch (e) {}
};

// ==================== FIREBASE INITIALIZATION & REAL-TIME SYNC ====================
(async function initMartoFirebase() {
  const snapCache = await window.Marto.loadSmartCacheFromPhone();
  if (snapCache && Array.isArray(snapCache.products) && snapCache.products.length > 0) {
    window.Marto.state.cachedCatalogVersion = Number(snapCache.version || 0);
    window.Marto.state.cachedProductsList = snapCache.products;
    window.Marto.state.cachedBannersList = Array.isArray(snapCache.banners) ? snapCache.banners : [];
    window.Marto.storeData.products = snapCache.products.map((p, i) => window.Marto.normalizeProduct(p, i));
    if (snapCache.banners?.length) window.Marto.storeData.banners = snapCache.banners;
    if (window.refreshAllUI) window.refreshAllUI();
  }

  const { initializeApp } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js");
  const { getFirestore, doc, collection, onSnapshot, setDoc, deleteDoc, getDocs, deleteField } =
    await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");

  const firebaseConfig = {
    apiKey: "AIzaSyBf_WzbZ7vDy1wlc45I7qjqHocMU9qIESM",
    authDomain: "sukrauli-kirana.firebaseapp.com",
    projectId: "sukrauli-kirana",
    storageBucket: "sukrauli-kirana.firebasestorage.app",
    messagingSenderId: "990127917713",
    appId: "1:990127917713:web:6600d8a1c5c330bfa80d30"
  };

  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app);
  const storeColRef = collection(db, "sukrauli_store");
  const storeRef = doc(db, "sukrauli_store", "main_data");
  const settingsRef = doc(db, "sukrauli_store", "store_settings");
  const ordersDocRef = doc(db, "sukrauli_store", "orders_doc");
  const customersDocRef = doc(db, "sukrauli_store", "customers_doc");

  window.Marto.fb = { db, doc, setDoc, deleteDoc, deleteField, storeRef, settingsRef, ordersDocRef, customersDocRef };

  function mergeSplitOrders(legacyOrders = null) {
    const byId = new Map();
    const base = Array.isArray(legacyOrders) ? legacyOrders : (window.Marto.storeData.orders || []);
    base.forEach(o => { if (o && o.id && !window.Marto.maps.deletedOrderIds.has(o.id)) byId.set(o.id, o); });
    window.Marto.maps.splitOrdersMap.forEach((o, oid) => { if (!window.Marto.maps.deletedOrderIds.has(oid)) byId.set(oid, o); });
    window.Marto.storeData.orders = Array.from(byId.values()).sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
  }

  function mergeSplitCustomers() {
    window.Marto.maps.splitCustomersMap.forEach((c, mob) => { window.Marto.storeData.customers[mob] = c; });
  }

  let uiTimer = null;
  window.Marto.scheduleFastUI = function () {
    if (uiTimer) cancelAnimationFrame(uiTimer);
    uiTimer = requestAnimationFrame(() => {
      uiTimer = null;
      if (window.refreshAllUI) window.refreshAllUI();
    });
  };

  let syncInFlight = false, syncQueued = false;
  window.Marto.performCloudWrite = async function () {
    if (!window.Marto.state.mainDataLoaded) return;
    if (syncInFlight) { syncQueued = true; return; }
    syncInFlight = true;
    try {
      const sd = window.Marto.storeData;
      const lightProducts = (sd.products || []).map(p => ({
        ...p,
        photos: (p.photos || []).filter(u => u && !String(u).startsWith("data:")),
        img: (p.img && !String(p.img).startsWith("data:")) ? p.img : ""
      }));
      const lightBanners = (sd.banners || []).map(b => ({
        ...b,
        img: (b.img && !String(b.img).startsWith("data:")) ? b.img : ""
      }));
      await setDoc(storeRef, {
        settings: sd.settings,
        sections: sd.sections || window.Marto.DEFAULT_SECTIONS,
        categories: sd.categories || ["All"],
        categoryMeta: sd.categoryMeta || {},
        banners: lightBanners,
        shelves: sd.shelves || [],
        products: lightProducts,
        coupons: sd.coupons || [],
        deliveryZones: sd.deliveryZones || window.Marto.DEFAULT_ZONES,
        deliveryPartners: sd.deliveryPartners || [],
        staffMembers: sd.staffMembers || [],
        khata: sd.khata || [],
        posSales: sd.posSales || [],
        suggestions: sd.suggestions || [],
        stockDemands: sd.stockDemands || [],
        combos: sd.combos || [],
        usedDevices: sd.usedDevices || {},
        blockedDevices: sd.blockedDevices || {},
        deletedOrderIds: Array.from(window.Marto.maps.deletedOrderIds)
      }, { merge: true });
    } catch (e) {
      window.showToast("⚠️ Save error! Internet check karein.");
    } finally {
      syncInFlight = false;
      if (syncQueued) { syncQueued = false; window.Marto.performCloudWrite(); }
    }
  };

  window.Marto.syncToCloud = function () {
    window.Marto.scheduleFastUI();
    return window.Marto.performCloudWrite();
  };

  window.Marto.saveSettingsToCloud = async function () {
    window.Marto.state.settingsDocLoaded = true;
    window.Marto.scheduleFastUI();
    try { await setDoc(settingsRef, window.Marto.storeData.settings, { merge: true }); } catch (e) {}
  };

  window.Marto.saveProductDocToCloud = async function (prodObj, bumpVersion = true) {
    if (bumpVersion) window.Marto.storeData.settings.catalogVersion = Date.now();
    await window.Marto.saveSmartCacheToPhone(window.Marto.storeData.settings.catalogVersion, window.Marto.storeData.products, window.Marto.storeData.banners);
    try {
      await setDoc(doc(db, "sukrauli_store", "prod_" + prodObj.id), prodObj);
      window.Marto.maps.confirmedProdDocs.add(prodObj.id);
    } catch (e) {}
  };

  window.Marto.saveBannerDocToCloud = async function (bannerObj, bumpVersion = true) {
    if (bumpVersion) window.Marto.storeData.settings.catalogVersion = Date.now();
    await window.Marto.saveSmartCacheToPhone(window.Marto.storeData.settings.catalogVersion, window.Marto.storeData.products, window.Marto.storeData.banners);
    try {
      await setDoc(doc(db, "sukrauli_store", "ban_" + bannerObj.id), bannerObj);
      window.Marto.maps.confirmedBanDocs.add(bannerObj.id);
    } catch (e) {}
  };

  window.Marto.saveOrderToCloud = async function (orderObj) {
    if (!orderObj || !orderObj.id) return false;
    if (!orderObj.createdAt) orderObj.createdAt = Date.now();
    window.Marto.maps.splitOrdersMap.set(orderObj.id, orderObj);
    mergeSplitOrders();
    window.Marto.scheduleFastUI();
    try {
      await setDoc(ordersDocRef, { byId: { [orderObj.id]: orderObj } }, { merge: true });
      return true;
    } catch (e) {
      window.showToast("⚠️ Order save hone mein dikkat aayi, dobara try karein!");
      return false;
    }
  };

  window.Marto.saveMultipleOrdersToCloud = async function (ordersArr) {
    if (!Array.isArray(ordersArr) || !ordersArr.length) return;
    const patch = {};
    ordersArr.forEach(o => {
      if (o && o.id) {
        if (!o.createdAt) o.createdAt = Date.now();
        window.Marto.maps.splitOrdersMap.set(o.id, o);
        patch[o.id] = o;
      }
    });
    mergeSplitOrders();
    window.Marto.scheduleFastUI();
    try { await setDoc(ordersDocRef, { byId: patch }, { merge: true }); } catch (e) {}
  };

  window.Marto.saveCustomerToCloud = async function (custObj) {
    if (!custObj || !custObj.mobile) return;
    const clean = { ...custObj, dp: (custObj.dp && !String(custObj.dp).startsWith("data:")) ? custObj.dp : "" };
    window.Marto.maps.splitCustomersMap.set(clean.mobile, clean);
    window.Marto.storeData.customers[clean.mobile] = clean;
    window.Marto.scheduleFastUI();
    try { await setDoc(customersDocRef, { byMobile: { [clean.mobile]: clean } }, { merge: true }); } catch (e) {}
  };

  // Real-Time Listeners
  onSnapshot(settingsRef, (snap) => {
    if (snap.exists()) {
      window.Marto.state.settingsDocLoaded = true;
      Object.assign(window.Marto.storeData.settings, snap.data());
      window.Marto.scheduleFastUI();
    }
  });

  onSnapshot(ordersDocRef, (snap) => {
    window.Marto.maps.splitOrdersMap.clear();
    if (snap.exists()) {
      const byId = snap.data()?.byId || {};
      Object.entries(byId).forEach(([oid, o]) => {
        if (o && (o.id || oid) && !window.Marto.maps.deletedOrderIds.has(o.id || oid)) {
          window.Marto.maps.splitOrdersMap.set(o.id || oid, { ...o, id: o.id || oid });
        }
      });
    }
    mergeSplitOrders();
    const st = window.Marto.state;
    const pendingCount = window.Marto.storeData.orders.filter(o => o.status === "Pending").length;
    if (st.lastKnownOrderCount !== -1 && pendingCount > st.lastKnownOrderCount && st.staffSession) {
      const newest = window.Marto.storeData.orders[0];
      window.Marto.notifyAlert(`🔔 Naya Order ${newest?.id || ""} — ₹${newest?.total || 0}`, `${newest?.customerName || "Customer"} ne order kiya hai!`);
    }
    st.lastKnownOrderCount = pendingCount;
    window.Marto.scheduleFastUI();
  });

  onSnapshot(customersDocRef, (snap) => {
    window.Marto.maps.splitCustomersMap.clear();
    if (snap.exists()) {
      const byMob = snap.data()?.byMobile || {};
      Object.entries(byMob).forEach(([mobKey, c]) => {
        const mob = c?.mobile || mobKey;
        if (mob && c) window.Marto.maps.splitCustomersMap.set(mob, { ...c, mobile: mob });
      });
    }
    mergeSplitCustomers();
    const st = window.Marto.state;
    const totalCust = Object.keys(window.Marto.storeData.customers).length;
    if (st.lastKnownCustCount !== -1 && totalCust > st.lastKnownCustCount && st.staffSession) {
      window.Marto.notifyAlert("👤 Naya Customer Juda!", "All Customers mein 🔴 Red Mark ke saath naya profile aaya hai.");
    }
    st.lastKnownCustCount = totalCust;
    window.Marto.scheduleFastUI();
  });

  onSnapshot(storeRef, async (snap) => {
    if (snap.exists()) {
      const d = snap.data();
      const sd = window.Marto.storeData;
      const st = window.Marto.state;
      st.mainDataLoaded = true;

      if (d.settings && !st.settingsDocLoaded) {
        Object.assign(sd.settings, d.settings);
        if (!d.settings.appName || d.settings.appName === "Marto") sd.settings.appName = "Daily Avenue";
      }
      if (Array.isArray(d.sections) && d.sections.length) sd.sections = d.sections;
      if (Array.isArray(d.categories) && d.categories.length) sd.categories = d.categories;
      if (d.categoryMeta && typeof d.categoryMeta === "object") sd.categoryMeta = d.categoryMeta;
      if (Array.isArray(d.shelves)) sd.shelves = d.shelves;
      if (Array.isArray(d.suggestions)) {
        if (st.lastKnownSugCount !== -1 && d.suggestions.length > st.lastKnownSugCount && st.staffSession) {
          window.Marto.notifyAlert("💡 Naya Customer Sujhav!", d.suggestions[0]?.text || "Naya suggestion aaya hai.");
        }
        st.lastKnownSugCount = d.suggestions.length;
        sd.suggestions = d.suggestions;
      }
      if (Array.isArray(d.khata)) sd.khata = d.khata;
      if (Array.isArray(d.deliveryPartners)) sd.deliveryPartners = d.deliveryPartners;
      if (Array.isArray(d.staffMembers)) {
        sd.staffMembers = d.staffMembers;
        // REAL-TIME STAFF KICKOUT: If Admin deleted or changed PIN of active staff, log them out immediately!
        if (st.staffSession && st.staffSession.role === "staff") {
          const stillValid = d.staffMembers.find(x => String(x.id) === String(st.staffSession.id) && String(x.pin) === String(st.staffSession.pin));
          if (!stillValid) {
            if (window.staffLogout) window.staffLogout();
            window.showToast("🔒 Admin ne aapka Staff Access hata diya hai");
          } else {
            st.staffSession.perms = stillValid.perms || {};
          }
        }
      }
      if (Array.isArray(d.coupons)) sd.coupons = d.coupons;
      if (Array.isArray(d.deliveryZones) && d.deliveryZones.length) sd.deliveryZones = d.deliveryZones;
      if (Array.isArray(d.posSales)) sd.posSales = d.posSales;
      if (Array.isArray(d.stockDemands)) sd.stockDemands = d.stockDemands;
      if (Array.isArray(d.combos)) sd.combos = d.combos;
      if (d.usedDevices) sd.usedDevices = d.usedDevices;
      if (d.blockedDevices) sd.blockedDevices = d.blockedDevices;
      if (Array.isArray(d.deletedOrderIds)) d.deletedOrderIds.forEach(id => window.Marto.maps.deletedOrderIds.add(id));
      if (Array.isArray(d.orders)) mergeSplitOrders(d.orders);
      if (d.customers) {
        Object.entries(d.customers).forEach(([k, c]) => {
          const mob = c.mobile || k;
          if (!sd.customers[mob]) sd.customers[mob] = { ...c, mobile: mob };
        });
        mergeSplitCustomers();
      }

      if (Array.isArray(d.products) && d.products.length) {
        sd.products = d.products.map((p, i) => window.Marto.normalizeProduct(p, i));
      }
      if (Array.isArray(d.banners) && d.banners.length) {
        sd.banners = d.banners.map((b, i) => ({ mediaType: "image", position: "mid1", section: "ALL", ...b, id: String(b.id || ("b" + i)) }));
      }

      const remoteVer = Number(d.settings?.catalogVersion || 0);
      const cacheValid = st.cachedProductsList.length >= sd.products.length && st.cachedProductsList.length > 0 && remoteVer > 0 && remoteVer === st.cachedCatalogVersion;
      if (!cacheValid && !st.isFetchingCatalogDocs) {
        st.isFetchingCatalogDocs = true;
        try {
          const colSnap = await getDocs(storeColRef);
          const pMap = new Map();
          const bMap = new Map();
          colSnap.forEach(ds => {
            if (ds.id.startsWith("prod_")) pMap.set(ds.id.slice(5), window.Marto.normalizeProduct({ id: ds.id.slice(5), ...ds.data() }));
            else if (ds.id.startsWith("ban_")) bMap.set(ds.id.slice(4), { mediaType: "image", position: "mid1", section: "ALL", ...ds.data(), id: ds.id.slice(4) });
          });
          if (pMap.size > 0) {
            const merged = new Map(sd.products.map(p => [p.id, p]));
            pMap.forEach((v, k) => merged.set(k, v));
            sd.products = Array.from(merged.values());
          }
          if (bMap.size > 0) {
            const mergedB = new Map(sd.banners.map(b => [b.id, b]));
            bMap.forEach((v, k) => mergedB.set(k, v));
            sd.banners = Array.from(mergedB.values()).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          }
          await window.Marto.saveSmartCacheToPhone(remoteVer || Date.now(), sd.products, sd.banners);
        } catch (e) {}
                st.isFetchingCatalogDocs = false;
      }
      // Safety net: agar "daily" section hat jaye par products maujood hon, to wapas jod do
      if (!sd.sections.some(s => s.id === "daily") && sd.products.some(p => (p.section || "daily") === "daily")) {
        sd.sections.unshift({ ...window.Marto.DEFAULT_SECTIONS[0] });
        st.activeSectionId = "daily";
        if (window.Marto.performCloudWrite) window.Marto.performCloudWrite();
      }
      window.Marto.scheduleFastUI();
    }
  });
})();

// ==================== FCM PUSH NOTIFICATIONS ====================
window.Marto.sendPushAlert = async function (payload) {
  try {
    const res = await fetch("/.netlify/functions/send-alert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload || {})
    });
    return await res.json();
  } catch (e) {
    return { ok: false };
  }
};

window.Marto.registerFcmToken = async function (role = "customer", keyId = "", silent = false) {
  try {
    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      if (!silent) window.showToast("⚠️ Is browser mein Push Notification supported nahi hai");
      return null;
    }
    let perm = Notification.permission;
    if (perm === "default") {
      if (silent) return null;
      perm = await Notification.requestPermission();
    }
    if (perm !== "granted") {
      if (!silent) window.showToast("⚠️ Browser settings se Notification Allow karein");
      return null;
    }
    const { getApp } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js");
    const { getMessaging, getToken, onMessage } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js");
    const swReg = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
    const messaging = getMessaging(getApp());
    const token = await getToken(messaging, {
      vapidKey: window.Marto.APP_CONFIG.vapidKey,
      serviceWorkerRegistration: swReg
    });
    if (!token) return null;
    if (!window._martoFcmFgBound) {
      window._martoFcmFgBound = true;
      onMessage(messaging, (payload) => {
        const t = payload?.notification?.title || "🛍️ Daily Avenue";
        const b = payload?.notification?.body || "";
        window.Marto.notifyAlert(t, b);
      });
    }
    const fb = window.Marto.fb;
    if (fb && fb.db) {
      const tokRef = fb.doc(fb.db, "sukrauli_store", "fcm_tokens");
      let patch = {};
      if (role === "staff") patch = { staff: { [token]: Date.now() } };
      else if (role === "delivery") patch = { delivery: { [keyId || "default"]: { [token]: Date.now() } } };
      else if (keyId) patch = { customers: { [keyId]: { [token]: Date.now() } } };
      if (Object.keys(patch).length) await fb.setDoc(tokRef, patch, { merge: true });
    }
    if (!silent) window.showToast("🔔 Push Notification ON Ho Gaya!");
    return token;
  } catch (e) {
    return null;
  }
};
