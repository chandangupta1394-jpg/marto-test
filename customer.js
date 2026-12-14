// ==================== MARTO 2.0 — CUSTOMER ENGINE (BLINKIT UI + DUAL STOREFRONT) ====================
(function () {
  const M = () => window.Marto;
  const sd = () => window.Marto.storeData;
  const st = () => window.Marto.state;

  let bannerTimer = null;
  let currentBannerIdx = 0;
  let activeDetailProdId = null;
  let locationPickerTarget = "checkout";
  let leafletMap = null;
  let leafletMarker = null;
  let pickedMapLatLng = null;
  let isPlacingOrder = false;
  let logoTapCount = 0;
  let logoTapTimer = null;

  const SECTION_THEME_CLASSES = {
    mint: "sec-theme-mint",
    orange: "sec-theme-orange",
    sky: "sec-theme-sky",
    peach: "sec-theme-peach"
  };

  // ==================== INITIALIZATION & SPLASH ====================
  window.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
      const sp = document.getElementById("martoSplashScreen");
      if (sp) { sp.style.opacity = "0"; setTimeout(() => sp.classList.add("hidden"), 300); }
    }, 450);

    window.addEventListener("online", () => document.getElementById("offlineBanner")?.classList.add("hidden"));
    window.addEventListener("offline", () => document.getElementById("offlineBanner")?.classList.remove("hidden"));

    const params = new URLSearchParams(location.search);
    const ref = params.get("ref");
    if (ref && /^\d{10}$/.test(ref)) {
      localStorage.setItem("marto_referred_by", ref);
      st().referredBy = ref;
    }

    if (!st().localCustomer && !localStorage.getItem("marto_login_skipped") && !st().staffSession) {
      window.openLoginScreen();
    }

    if (st().staffSession) {
      document.getElementById("liveEditTopStrip")?.classList.remove("hidden");
    }

    const pid = params.get("p");
    if (pid) {
      setTimeout(() => { if ((sd().products || []).some(x => x.id === pid)) window.openProductDetail(pid); }, 900);
    }

    window.refreshAllUI();
    window.Marto.resetBannerAutoTimer();
  });

  window.refreshAllUI = function () {
    if (window.Marto.refreshCustomerUI) window.Marto.refreshCustomerUI();
    if (window.Marto.refreshAdminUI) window.Marto.refreshAdminUI();
  };

  // ==================== SECRET 5-TAP LOGO TRIGGER (ADMIN / STAFF LOGIN) ====================
  window.handleSecretLogoTap = function () {
    logoTapCount++;
    clearTimeout(logoTapTimer);
    logoTapTimer = setTimeout(() => { logoTapCount = 0; }, 2200);
    if (logoTapCount >= 5) {
      logoTapCount = 0;
      if (st().staffSession) {
        window.openAdminPanel();
      } else {
        window.openStaffLoginModal();
      }
    }
  };

  // ==================== BLINKIT-STYLE LOGIN SCREEN ====================
  window.openLoginScreen = function () {
    const scr = document.getElementById("blinkitLoginScreen");
    if (!scr) return;
    scr.classList.remove("hidden");
    if (st().referredBy) {
      const rInp = document.getElementById("loginRefInput");
      if (rInp && !rInp.value) rInp.value = st().referredBy;
    }
    renderLoginMarquee();
  };

  window.skipBlinkitLogin = function () {
    localStorage.setItem("marto_login_skipped", "1");
    document.getElementById("blinkitLoginScreen")?.classList.add("hidden");
  };

  function renderLoginMarquee() {
    const allProds = (sd().products || []).filter(p => !p.hidden && p.img);
    const chosenIds = sd().settings?.loginGridProdIds || [];
    let pool = chosenIds.length ? allProds.filter(p => chosenIds.includes(p.id)) : allProds.slice(0, 24);
    if (pool.length < 6) pool = allProds.slice(0, 24);
    if (!pool.length) return;

    const buildRow = (items) => {
      const doubled = [...items, ...items];
      return doubled.map(p => `
        <div class="w-20 h-20 rounded-2xl bg-sky-50/90 border border-sky-100 p-2 flex items-center justify-center shrink-0 shadow-xs">
          <img src="${escapeHtml(p.img)}" loading="lazy" class="max-h-full max-w-full object-contain" />
        </div>
      `).join("");
    };

    const r1 = document.getElementById("loginMarqueeRow1");
    const r2 = document.getElementById("loginMarqueeRow2");
    const r3 = document.getElementById("loginMarqueeRow3");
    if (r1) r1.innerHTML = buildRow(pool.slice(0, 8));
    if (r2) r2.innerHTML = buildRow(pool.slice(8, 16).length ? pool.slice(8, 16) : pool.slice(0, 8));
    if (r3) r3.innerHTML = buildRow(pool.slice(16, 24).length ? pool.slice(16, 24) : pool.slice(0, 8));
  }

  window.submitBlinkitLogin = async function () {
    const name = (document.getElementById("loginNameInput")?.value || "").trim();
    const mobile = (document.getElementById("loginMobileInput")?.value || "").trim();
    const refMob = (document.getElementById("loginRefInput")?.value || "").trim();

    if (!name) { window.showToast("Apna naam zaroor likhein"); return; }
    if (!/^\d{10}$/.test(mobile)) { window.showToast("Sahi 10-digit mobile number daalein"); return; }

    const dev = M().getDeviceFingerprint();
    if (sd().blockedDevices?.[dev.fp] || sd().blockedDevices?.[dev.devId] || sd().customers?.[mobile]?.blocked) {
      window.showToast("🚫 Yeh number ya phone block hai.");
      return;
    }

    const isBrandNew = !sd().customers[mobile];
    let cust = sd().customers[mobile] || {
      name,
      mobile,
      dp: "",
      address: "",
      landmark: "",
      locationUrl: "",
      zoneId: "",
      pin: String(Math.floor(1000 + Math.random() * 9000)),
      verified: false,
      isSeenByAdmin: false,
      createdAt: Date.now(),
      coins: 0,
      coinHistory: [],
      usedCoupons: [],
      chat: []
    };

    cust.name = name;
    if (isBrandNew) {
      cust.isSeenByAdmin = false;
      cust.createdAt = Date.now();
    }
    if (refMob && /^\d{10}$/.test(refMob) && refMob !== mobile && !cust.referredBy) {
      const sameDevice = sd().usedDevices?.[dev.fp] === refMob || sd().usedDevices?.[dev.devId] === refMob;
      if (!sameDevice) {
        cust.referredBy = refMob;
        localStorage.setItem("marto_referred_by", refMob);
        st().referredBy = refMob;
      }
    }

    sd().customers[mobile] = cust;
    st().localCustomer = {
      name: cust.name,
      mobile: cust.mobile,
      dp: cust.dp || "",
      zoneId: cust.zoneId || "",
      address: cust.address || "",
      landmark: cust.landmark || "",
      locationUrl: cust.locationUrl || ""
    };
    localStorage.setItem("marto_customer_profile", JSON.stringify(st().localCustomer));
    document.getElementById("blinkitLoginScreen")?.classList.add("hidden");
    window.showToast(`🙏 Swagat hai ${cust.name}!`);

    await M().saveCustomerToCloud(cust);
    if (isBrandNew) {
      M().sendPushAlert({
        target: "staff",
        title: "👤 Naya Customer Juda!",
        message: `${cust.name} (${mobile}) ne abhi login kiya hai`,
        url: "/"
      });
    }
    M().registerFcmToken("customer", mobile, true);
    window.refreshAllUI();
  };

  // ==================== HELPERS & HINGLISH VOICE SEARCH ====================
  window.Marto.getEffectiveStock = function (p) {
    if (!p) return 0;
    if (p.unitType === "combo" && Array.isArray(p.varieties) && p.varieties.length) {
      return p.varieties.reduce((a, v) => a + Math.max(0, Number(v.stock || 0)), 0);
    }
    if (p.unitType === "variants" && Array.isArray(p.variants) && p.variants.length) {
      return p.variants.some(v => v.inStock !== false) ? Math.max(1, Number(p.stock || 10)) : 0;
    }
    return Math.max(0, Number(p.stock ?? 0));
  };

  function getSelectedVariant(p) {
    if (p.unitType !== "variants" || !Array.isArray(p.variants) || !p.variants.length) return null;
    window._martoSelVar = window._martoSelVar || {};
    const savedId = window._martoSelVar[p.id];
    return p.variants.find(v => v.id === savedId) || p.variants.find(v => v.inStock !== false) || p.variants[0];
  }

  window.selectCardVariant = function (prodId, varId) {
    window._martoSelVar = window._martoSelVar || {};
    window._martoSelVar[prodId] = varId;
    window.renderProducts();
  };

  function calcDiscountPercent(mrp, price) {
    mrp = Number(mrp || 0);
    price = Number(price || 0);
    if (mrp <= price || mrp <= 0) return 0;
    return Math.round(((mrp - price) / mrp) * 100);
  }

  function normalizeHinglish(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/चीनी|शक्कर/g, "chini sugar")
      .replace(/सरसों|सरसो/g, "sarso mustard")
      .replace(/तेल/g, "tel oil")
      .replace(/आटा/g, "atta aata")
      .replace(/चावल/g, "chawal rice")
      .replace(/दाल/g, "daal dal")
      .replace(/मोमोज|मोमो/g, "momos momo")
      .replace(/चाउमीन/g, "chowmein")
      .replace(/बर्गर/g, "burger")
      .replace(/पिज्जा/g, "pizza")
      .trim();
  }

  function isFuzzyMatch(text, query) {
    if (!query) return true;
    const t = normalizeHinglish(text);
    const q = normalizeHinglish(query);
    if (t.includes(q)) return true;
    const qWords = q.split(/\s+/).filter(Boolean);
    if (qWords.length > 1 && qWords.every(w => t.includes(w))) return true;
    const words = t.split(/[\s,()/-]+/);
    for (const w of words) {
      if (Math.abs(w.length - q.length) <= 1 && w.length >= 3) {
        let diff = 0, i = 0, j = 0;
        while (i < w.length && j < q.length) {
          if (w[i] === q[j]) { i++; j++; }
          else { diff++; i++; j++; }
        }
        diff += (w.length - i) + (q.length - j);
        if (diff <= 1) return true;
      }
    }
    return false;
  }
  window.Marto.isFuzzyMatch = isFuzzyMatch;

  window.startVoiceSearch = function () {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { window.showToast("Is browser mein Voice Search supported nahi hai"); return; }
    const rec = new SR();
    rec.lang = "en-IN";
    window.showToast("🎙️ Boliye... (jaise: Chini, Sarso Tel, Momos)");
    rec.onresult = (e) => {
      const rawTxt = e.results?.[0]?.[0]?.transcript || "";
      const cleanHinglish = normalizeHinglish(rawTxt);
      const inp = document.getElementById("searchInput");
      if (inp && rawTxt) {
        inp.value = cleanHinglish || rawTxt;
        window.renderProducts();
        window.showToast(`🔍 Khoja: "${inp.value}"`);
      }
    };
    rec.onerror = () => window.showToast("⚠️ Awaaz sunai nahi di, dobara bolein");
    rec.start();
  };

  function getActiveCustomerRecord(mobOverride = null) {
    const mob = (mobOverride || st().localCustomer?.mobile || "").trim();
    return mob ? (sd().customers?.[mob] || null) : null;
  }

  function getZones() {
    return sd().deliveryZones?.length ? sd().deliveryZones : M().DEFAULT_ZONES;
  }

  function getSelectedZone(selectId, allowEmpty = false) {
    const zones = getZones();
    const val = document.getElementById(selectId)?.value;
    if (!val && allowEmpty) return null;
    return zones.find(z => z.id === val) || (allowEmpty ? null : zones[0]);
  }

  window.Marto.populateZoneDropdowns = function () {
    const zones = getZones();
    const optionsHtml = zones.map(z =>
      `<option value="${z.id}">${escapeHtml(z.name)} (${escapeHtml(z.deliveryTime || "20 min")}) — ₹${z.charge} (₹${z.freeAbove}+ Free)</option>`
    ).join("");

    const profEl = document.getElementById("profZoneSelect");
    if (profEl) {
      const prev = profEl.value || st().localCustomer?.zoneId || "";
      profEl.innerHTML = `<option value="">-- Apna Area / Gaon Chunein --</option>` + optionsHtml;
      if (prev && zones.some(z => z.id === prev)) profEl.value = prev;
    }

    const chkEl = document.getElementById("chkZoneSelect");
    if (chkEl) {
      const prev = chkEl.value || "";
      chkEl.innerHTML = `<option value="">-- Apna Area / Gaon Chunein --</option>` + optionsHtml;
      if (prev && zones.some(z => z.id === prev)) chkEl.value = prev;
    }
  };

  // ==================== BANNERS ====================
  function buildBannerSlideHtml(b) {
    const isVideo = b.mediaType === "video" && b.img;
    const hasText = Boolean((b.tag && b.tag.trim()) || (b.title && b.title.trim()) || (b.sub && b.sub.trim()));
    if (isVideo) {
      return `<div class="banner-smooth-slide bg-gray-900"><video muted loop playsinline autoplay class="w-full h-full object-cover" src="${escapeHtml(b.img)}"></video></div>`;
    }
    if (!hasText && b.img) {
      return `<div class="banner-smooth-slide"><img src="${escapeHtml(b.img)}" loading="lazy" class="w-full h-full object-cover block" alt="Offer" /></div>`;
    }
    return `
      <div class="banner-smooth-slide flex items-center justify-between px-7 py-2.5 gap-2 bg-gradient-to-r from-emerald-700 to-teal-600 text-white">
        <div class="min-w-0 flex-1">
          ${b.tag ? `<span class="inline-block bg-amber-400 text-gray-950 text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase mb-1">${escapeHtml(b.tag)}</span>` : ""}
          <h2 class="text-sm sm:text-base font-extrabold leading-tight line-clamp-2">${escapeHtml(b.title || "")}</h2>
          <p class="text-[11px] text-emerald-100 line-clamp-2 mt-0.5">${escapeHtml(b.sub || "")}</p>
        </div>
        ${b.img ? `<img src="${escapeHtml(b.img)}" loading="lazy" class="w-20 h-20 rounded-xl object-cover border border-white/30 shrink-0" />` : `<div class="text-3xl shrink-0">🎁</div>`}
      </div>
    `;
  }

  function renderTopBanners() {
    const s = sd().settings || {};
    document.documentElement.style.setProperty("--banner-height", `${Math.min(200, Math.max(100, Number(s.bannerHeight || 136)))}px`);
    const topList = (sd().banners || []).filter(b => !b.position || b.position === "top");
    const track = document.getElementById("bannerSlideContent");
    const dots = document.getElementById("bannerDots");
    if (!track) return;
    if (!topList.length) {
      track.innerHTML = `<div class="banner-smooth-slide flex items-center justify-between px-7 bg-gradient-to-r from-emerald-700 to-teal-600 text-white"><div><p class="text-xs font-extrabold text-amber-300">MARTO EXPRESS</p><h2 class="text-base font-extrabold">Rozmarra Ki Har Zaroorat &amp; Fast Food</h2></div><span class="text-4xl">🛍️</span></div>`;
      return;
    }
    track.innerHTML = topList.map(buildBannerSlideHtml).join("");
    if (dots) {
      dots.innerHTML = topList.map((_, i) =>
        `<span class="h-1.5 rounded-full transition-all ${i === (currentBannerIdx % topList.length) ? 'w-4 bg-white' : 'w-1.5 bg-white/45'}"></span>`
      ).join("");
    }
  }

  window.moveBanner = function (dir) {
    const topList = (sd().banners || []).filter(b => !b.position || b.position === "top");
    const track = document.getElementById("bannerSlideContent");
    if (!topList.length || !track) return;
    currentBannerIdx = (currentBannerIdx + dir + topList.length) % topList.length;
    track.scrollTo({ left: currentBannerIdx * track.clientWidth, behavior: "smooth" });
    const dots = document.getElementById("bannerDots");
    if (dots) {
      dots.innerHTML = topList.map((_, i) =>
        `<span class="h-1.5 rounded-full transition-all ${i === currentBannerIdx ? 'w-4 bg-white' : 'w-1.5 bg-white/45'}"></span>`
      ).join("");
    }
  };

  window.Marto.resetBannerAutoTimer = function () {
    if (bannerTimer) clearInterval(bannerTimer);
    const sec = Math.max(2, Number(sd().settings?.bannerSec || 4));
    bannerTimer = setInterval(() => {
      if (st().currentAppMode === "customer" && st().currentCustomerTab === "home") window.moveBanner(1);
    }, sec * 1000);
  };

  // ==================== LARGE CONNECTED SECTION TABS (DAILY NEEDS / FAST FOOD) ====================
  window.switchMainSection = function (secId) {
    st().activeSectionId = secId;
    st().selectedCategory = "All";
    window.martoHaptic(14);
    window.refreshAllUI();
  };

  window.scrollToAllProducts = function () {
    document.getElementById("allProductsAnchor")?.scrollIntoView({ behavior: "smooth" });
  };

  function getActiveSectionObj() {
    const secs = (sd().sections || M().DEFAULT_SECTIONS).filter(s => s.active !== false);
    return secs.find(s => s.id === st().activeSectionId) || secs[0] || M().DEFAULT_SECTIONS[0];
  }

  function renderMainSectionsAndCategories() {
    const secs = (sd().sections || M().DEFAULT_SECTIONS).filter(s => s.active !== false);
    const activeSec = getActiveSectionObj();
    st().activeSectionId = activeSec.id;

    // 1. Update Top Header Gradient dynamically
    const hdr = document.getElementById("mainTopHeader");
    if (hdr) {
      hdr.classList.remove("header-grad-daily", "header-grad-fastfood", "header-grad-blue");
      const g = activeSec.headerGrad || (activeSec.id === "fastfood" ? "fastfood" : (activeSec.theme === "sky" ? "blue" : "daily"));
      hdr.classList.add(`header-grad-${g}`);
    }

    // 2. Render Large Connected Section Tabs
    const bar = document.getElementById("mainSectionsBar");
    if (bar) {
      const equalWidth = secs.length <= 2 ? "flex-1" : "min-w-[44%] shrink-0";
      bar.innerHTML = secs.map(sec => {
        const isAct = sec.id === activeSec.id;
        const tCls = SECTION_THEME_CLASSES[sec.theme] || "sec-theme-mint";
        const defaultEmoji = sec.id === "fastfood" ? "🍕" : (sec.id === "daily" ? "🛒" : "⚡");
        return `
          <button type="button" onclick="switchMainSection('${escapeHtml(sec.id)}')" class="${equalWidth} flex items-center gap-2.5 px-3 py-2.5 rounded-t-2xl border-2 transition-all ${isAct ? `${tCls} border-b-0 shadow-xs z-10` : 'bg-white/90 border-gray-200 text-gray-600 mb-1'}">
            ${sec.img
              ? `<img src="${escapeHtml(sec.img)}" class="w-10 h-10 rounded-xl object-cover bg-white p-0.5 shadow-xs shrink-0" />`
              : `<span class="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-2xl shadow-xs shrink-0">${defaultEmoji}</span>`}
            <div class="text-left min-w-0">
              <p class="text-xs sm:text-sm font-extrabold text-gray-950 leading-tight truncate">${escapeHtml(sec.name)}</p>
              <p class="text-[10px] font-bold text-gray-600 truncate">${escapeHtml(sec.sub || sec.deliveryTime || "Fast Delivery")}</p>
            </div>
          </button>
        `;
      }).join("");
    }

    // 3. Apply Connected Theme to Container
    const wrap = document.getElementById("sectionThemedContainer");
    if (wrap) {
      wrap.classList.remove("sec-theme-mint", "sec-theme-orange", "sec-theme-sky", "sec-theme-peach");
      wrap.classList.add(SECTION_THEME_CLASSES[activeSec.theme] || "sec-theme-mint");
    }
    const lbl = document.getElementById("activeSectionTitleLabel");
    if (lbl) lbl.textContent = `${activeSec.id === "fastfood" ? "🍕" : "🛒"} ${activeSec.name} Categories`;

    // 4. Filter Categories for Active Section
    const allCats = (sd().categories || ["All"]).filter(c => c !== "All");
    const meta = sd().categoryMeta || {};
    const secProds = (sd().products || []).filter(p => !p.hidden && (p.section || "daily") === activeSec.id);
    const secCats = allCats.filter(c => {
      if (meta[c]?.section) return meta[c].section === activeSec.id;
      if (activeSec.id === "fastfood") return /fast|momos|chowmein|burger|pizza|roll|snack|samosa|chaat|nashta/i.test(c) || secProds.some(p => p.category === c);
      return !/fast|momos|chowmein|burger|pizza|roll|snack|samosa|chaat|nashta/i.test(c);
    });

    const catStrip = document.getElementById("categoryStrip");
    if (catStrip) {
      const displayCats = ["All", ...secCats];
      catStrip.innerHTML = displayCats.map(c => {
        const isSel = st().selectedCategory === c;
        const cImg = meta[c]?.img || (secProds.find(p => p.category === c && p.img)?.img || "");
        return `
          <button type="button" onclick="selectCategory('${escapeHtml(c)}')" class="flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-extrabold shrink-0 transition shadow-xs ${isSel ? 'bg-gray-900 text-white' : 'bg-white/95 text-gray-800 border border-white'}">
            ${cImg && c !== "All" ? `<img src="${escapeHtml(cImg)}" class="w-5 h-5 rounded-md object-contain" />` : ""}
            <span>${escapeHtml(c)}</span>
          </button>
        `;
      }).join("");
    }

    // 5. Render Featured Products Inside Connected Theme Box
    const featGrid = document.getElementById("sectionFeaturedGrid");
    if (featGrid) {
      const filteredSec = secProds.filter(p => st().selectedCategory === "All" || p.category === st().selectedCategory).slice(0, 6);
      featGrid.innerHTML = filteredSec.length
        ? filteredSec.map(p => buildProductCard(p, false)).join("")
        : `<div class="col-span-2 text-center py-6 text-xs font-bold text-gray-600 bg-white/70 rounded-2xl">Is section mein abhi items add ho rahe hain...</div>`;
    }
  }

  window.selectCategory = function (c) {
    st().selectedCategory = c;
    st().customerVisibleLimit = 24;
    renderMainSectionsAndCategories();
    window.renderProducts();
  };

  window.clearSearch = function () {
    const i = document.getElementById("searchInput");
    if (i) i.value = "";
    st().customerVisibleLimit = 24;
    window.renderProducts();
  };

  window.loadMoreProducts = function () {
    st().customerVisibleLimit += 24;
    window.renderProducts();
  };

  // ==================== 3D PRODUCT CARD ====================
  function buildProductCard(p, isShelf = false) {
    const stock = M().getEffectiveStock(p);
    const lowLimit = Number(sd().settings?.lowStockLimit || 3);
    const outOfStock = stock <= 0;
    const isLoose = p.unitType === "loose";
    const isVariants = p.unitType === "variants" && Array.isArray(p.variants) && p.variants.length > 0;
    const selVar = isVariants ? getSelectedVariant(p) : null;

    const dispPrice = selVar ? selVar.price : p.price;
    const dispMrp = selVar ? selVar.mrp : p.mrp;
    const pctOff = calcDiscountPercent(dispMrp, dispPrice);
    const cartKey = selVar ? `${p.id}__v_${selVar.id}` : p.id;
    const cItem = st().cart[cartKey];
    const coverImg = (Array.isArray(p.photos) && p.photos[0]) || p.img || "";
    const showCoins = Boolean(sd().settings?.coinSystemEnabled && Number(p.bonusCoins || 0) > 0);

    let addBtnHtml = "";
    if (outOfStock) {
      addBtnHtml = `<span class="bg-gray-200 text-gray-600 text-[9.5px] font-extrabold px-2 py-1 rounded-lg">Out</span>`;
    } else if (!cItem) {
      addBtnHtml = `<button type="button" onclick="event.stopPropagation(); addToCart('${p.id}', 1, '${selVar ? selVar.id : ''}')" class="bg-white hover:bg-emerald-600 text-emerald-700 hover:text-white border-2 border-emerald-600 text-[11px] font-extrabold px-3 py-1 rounded-xl shadow-sm">ADD</button>`;
    } else {
      addBtnHtml = `
        <div onclick="event.stopPropagation()" class="flex items-center gap-1.5 bg-emerald-600 text-white rounded-xl px-2 py-1 text-[11px] font-extrabold shadow-sm">
          <button type="button" onclick="stepCart('${cartKey}', -1)" class="px-1">−</button>
          <span>${isLoose ? cItem.qty + 'kg' : cItem.qty}</span>
          <button type="button" onclick="stepCart('${cartKey}', 1)" class="px-1">+</button>
        </div>`;
    }

    return `
      <div class="${isShelf ? 'shelf-card-wrap' : ''} product-card-3d ${outOfStock ? 'opacity-75' : ''}">
        <div onclick="openProductDetail('${p.id}')" class="product-photo-box cursor-pointer">
          ${pctOff >= 2 ? `<span class="absolute top-1.5 left-1.5 bg-blue-600 text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded-md z-10">${pctOff}% OFF</span>` : ""}
          <button type="button" onclick="event.stopPropagation(); openLiveEditModal('edit_product', '${p.id}')" class="live-edit-only absolute top-1.5 right-1.5 z-20 bg-blue-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-lg shadow">✏️</button>
          <button type="button" onclick="event.stopPropagation(); toggleWishlist('${p.id}')" class="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-white/90 shadow-xs flex items-center justify-center text-xs z-10">${(st().wishlist || []).includes(p.id) ? '❤️' : '🤍'}</button>
          ${showCoins ? `<span class="absolute bottom-1.5 left-1.5 bg-amber-400 text-gray-950 text-[8.5px] font-extrabold px-1.5 py-0.5 rounded-md z-10">+${p.bonusCoins}🪙</span>` : ""}
          ${coverImg
            ? `<img src="${escapeHtml(coverImg)}" loading="lazy" decoding="async" class="w-full h-full object-contain p-2" />`
            : `<span class="text-4xl">${p.section === 'fastfood' ? '🍕' : '🛍️'}</span>`}
          <div class="absolute bottom-1.5 right-1.5 z-10">${addBtnHtml}</div>
        </div>

        <div class="p-2 flex-1 flex flex-col justify-between gap-1">
          <div class="flex items-center justify-between gap-1">
            <span class="text-[9.5px] font-bold text-gray-400 truncate">${escapeHtml(p.spec || p.category)}</span>
            <span class="w-3.5 h-3.5 border ${p.isVeg !== false ? 'border-emerald-600' : 'border-red-600'} rounded-xs flex items-center justify-center shrink-0"><span class="w-1.5 h-1.5 rounded-full ${p.isVeg !== false ? 'bg-emerald-600' : 'bg-red-600'}"></span></span>
          </div>
          <h3 onclick="openProductDetail('${p.id}')" class="text-[11.5px] font-extrabold text-gray-900 leading-snug line-clamp-2 min-h-[30px] cursor-pointer">${escapeHtml(p.name)}</h3>
          <div class="flex items-baseline justify-between gap-1 pt-0.5">
            <div class="flex items-baseline gap-1.5">
              <span class="text-sm font-extrabold text-gray-950">₹${dispPrice}${isLoose ? '/kg' : ''}</span>
              ${dispMrp > dispPrice ? `<span class="text-[10.5px] text-gray-400 font-bold line-through">₹${dispMrp}</span>` : ""}
            </div>
            ${stock > 0 && stock <= lowLimit ? `<span class="text-[8.5px] font-extrabold text-red-600">${stock} left</span>` : ""}
          </div>
        </div>
      </div>
    `;
  }

  // ==================== SIDE-BY-SIDE FAMILY COMBO & AAJ KI LOOT DEAL ====================
  function renderComboAndLootRow() {
    const s = sd().settings || {};
    const secId = st().activeSectionId || "daily";
    const isFf = secId === "fastfood";

    // Left: Section-wise Family Combo
    const combos = (sd().combos || []).filter(c => (c.section || "daily") === secId);
    const comboBox = document.getElementById("familyComboCardBox");
    const comboBody = document.getElementById("familyComboCardBody");
    if (comboBox && comboBody) {
      if (combos.length) {
        comboBox.classList.remove("hidden");
        const cb = combos[0];
        comboBody.innerHTML = `
          <div onclick="openComboOrLootDetail('${cb.id}', 'combo')" class="bg-white rounded-xl p-2 border border-amber-200 space-y-1.5 cursor-pointer">
            <p class="text-xs font-extrabold text-gray-900 line-clamp-2 leading-snug">${escapeHtml(cb.title)}</p>
            <div class="flex items-center justify-between gap-1 pt-0.5">
              <div>
                <span class="text-sm font-extrabold text-emerald-700">₹${cb.price}</span>
                ${cb.mrp > cb.price ? `<span class="text-[10px] text-gray-400 line-through ml-1">₹${cb.mrp}</span>` : ""}
              </div>
              <button type="button" onclick="event.stopPropagation(); addComboPackToCart('${cb.id}')" class="bg-emerald-600 text-white text-[10px] font-extrabold px-2.5 py-1 rounded-lg">+ ADD</button>
            </div>
          </div>
        `;
      } else {
        comboBox.classList.add("hidden");
      }
    }

    // Right: Section-wise Aaj Ki Loot Deal
    const lootProdId = isFf ? s.fastFoodLootProdId : s.lootDealProdId;
    const lootPrice = isFf ? Number(s.fastFoodLootPrice || 0) : Number(s.lootDealPrice || 0);
    const lootProd = (sd().products || []).find(p => p.id === lootProdId);
    const lootBox = document.getElementById("lootDealCardBox");
    const lootBody = document.getElementById("lootDealCardBody");
    if (lootBox && lootBody) {
      if (lootProd && lootPrice > 0) {
        lootBox.classList.remove("hidden");
        lootBody.innerHTML = `
          <div onclick="openProductDetail('${lootProd.id}')" class="bg-white/15 backdrop-blur rounded-xl p-2 space-y-1.5 cursor-pointer">
            <p class="text-xs font-extrabold text-white line-clamp-2 leading-snug">${escapeHtml(lootProd.name)}</p>
            <div class="flex items-center justify-between gap-1 pt-0.5">
              <div>
                <span class="text-sm font-extrabold text-amber-300">₹${lootPrice}</span>
                <span class="text-[10px] text-red-200 line-through ml-1">₹${lootProd.mrp || lootProd.price}</span>
              </div>
              <button type="button" onclick="event.stopPropagation(); addLootItemToCart('${lootProd.id}', ${lootPrice})" class="bg-amber-400 text-gray-950 text-[10px] font-extrabold px-2.5 py-1 rounded-lg">+ ADD</button>
            </div>
          </div>
        `;
      } else {
        lootBox.classList.add("hidden");
      }
    }
  }

  window.addComboPackToCart = function (comboId) {
    const cb = (sd().combos || []).find(c => c.id === comboId);
    if (!cb) return;
    let p = (sd().products || []).find(x => x.id === cb.id);
    if (!p) {
      p = { id: cb.id, name: `📦 ${cb.title}`, category: "Combo", section: cb.section || "daily", unitType: "packet", price: Number(cb.price), mrp: Number(cb.mrp || cb.price), stock: 99, hidden: true };
      sd().products.push(p);
    }
    window.addToCart(cb.id, 1);
    window.showToast(`📦 ${cb.title} Cart mein add ho gaya!`);
  };

  window.addLootItemToCart = function (prodId, lootPrice) {
    const orig = (sd().products || []).find(x => x.id === prodId);
    if (!orig) return;
    const lootKey = "loot_" + prodId;
    let lp = (sd().products || []).find(x => x.id === lootKey);
    if (!lp) {
      lp = { ...orig, id: lootKey, name: `🔥 ${orig.name} (Loot Deal)`, price: Number(lootPrice), hidden: true };
      sd().products.push(lp);
    } else {
      lp.price = Number(lootPrice);
    }
    window.addToCart(lootKey, 1);
    window.showToast("🔥 Aaj Ki Loot Deal Cart mein add ho gayi!");
  };

  window.openComboOrLootDetail = function (comboId) {
    const cb = (sd().combos || []).find(c => c.id === comboId);
    if (!cb) return;
    let p = (sd().products || []).find(x => x.id === cb.id);
    if (!p) {
      p = { id: cb.id, name: `📦 ${cb.title}`, category: cb.section === "fastfood" ? "Fast Food" : "Ration", section: cb.section || "daily", unitType: "packet", price: Number(cb.price), mrp: Number(cb.mrp || cb.price), stock: 99, hidden: true };
      sd().products.push(p);
    }
    window.openProductDetail(cb.id);
  };

  window.renderProducts = function () {
    const q = (document.getElementById("searchInput")?.value || "").trim();
    document.getElementById("clearSearchBtn")?.classList.toggle("hidden", !q);

    const visibleProds = (sd().products || []).filter(p => !p.hidden).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    const filtered = visibleProds.filter(p => {
      const catOk = st().selectedCategory === "All" || p.category === st().selectedCategory;
      return catOk && isFuzzyMatch(`${p.name} ${p.aliases || ""} ${p.brand || ""} ${p.category}`, q);
    });

    const slice = filtered.slice(0, st().customerVisibleLimit);
    const remaining = filtered.length - slice.length;
    const feedEl = document.getElementById("homeFeedContainer");
    if (!feedEl) return;

    if (!slice.length) {
      feedEl.innerHTML = `<div class="text-center py-10 text-xs text-gray-500 bg-white rounded-2xl border">Koi saaman nahi mila.</div>`;
    } else {
      feedEl.innerHTML = `<div id="productsGrid" class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">${slice.map(p => buildProductCard(p, false)).join("")}</div>`;
    }

    const loadBtn = document.getElementById("loadMoreBtn");
    if (loadBtn) {
      loadBtn.classList.toggle("hidden", remaining <= 0);
      loadBtn.textContent = `Aur Samaan Dekhein (${remaining} baki) ↓`;
    }
  };

  // ==================== PRODUCT DETAIL BOTTOM SHEET ====================
  window.openProductDetail = function (id, preserveIdx = false) {
    const p = (sd().products || []).find(x => x.id === id);
    if (!p) return;
    activeDetailProdId = id;
    const stock = M().getEffectiveStock(p);
    const isLoose = p.unitType === "loose";
    const isVariants = p.unitType === "variants" && p.variants?.length > 0;
    const selVar = isVariants ? getSelectedVariant(p) : null;
    const dispPrice = selVar ? selVar.price : p.price;
    const dispMrp = selVar ? selVar.mrp : p.mrp;
    const pctOff = calcDiscountPercent(dispMrp, dispPrice);
    const savings = Math.max(0, Number(dispMrp || 0) - Number(dispPrice || 0));
    const cartKey = selVar ? `${p.id}__v_${selVar.id}` : p.id;
    const cItem = st().cart[cartKey];
    const photos = (Array.isArray(p.photos) && p.photos.length) ? p.photos : (p.img ? [p.img] : []);

    const editBtn = document.getElementById("pdLiveEditBtn");
    if (editBtn) {
      editBtn.classList.toggle("hidden", !st().liveEditMode);
      editBtn.onclick = () => { window.closeProductDetailModal(); window.openLiveEditModal("edit_product", p.id); };
    }

    document.getElementById("productDetailBody").innerHTML = `
      <div class="relative">
        <div class="flex overflow-x-auto no-scrollbar rounded-3xl bg-gray-50 border h-60" style="scroll-snap-type: x mandatory;">
          ${photos.length ? photos.map(ph => `<div class="min-w-full h-full flex items-center justify-center p-4" style="scroll-snap-align: start;"><img src="${escapeHtml(ph)}" class="max-h-full max-w-full object-contain" /></div>`).join("") : `<div class="min-w-full h-full flex items-center justify-center text-6xl">${p.section === 'fastfood' ? '🍕' : '🛍️'}</div>`}
        </div>
        ${pctOff >= 2 ? `<span class="absolute top-3 left-3 bg-blue-600 text-white text-xs font-extrabold px-2.5 py-1 rounded-xl">${pctOff}% OFF</span>` : ""}
        <button type="button" onclick="toggleWishlist('${p.id}'); openProductDetail('${p.id}', true)" class="absolute top-3 right-3 w-9 h-9 rounded-full bg-white shadow flex items-center justify-center text-base">${(st().wishlist || []).includes(p.id) ? '❤️' : '🤍'}</button>
      </div>

      <div class="flex items-center gap-2 flex-wrap">
        <span class="bg-emerald-50 text-emerald-800 text-[10.5px] font-extrabold px-2.5 py-1 rounded-full">⚡ ${escapeHtml(getActiveSectionObj().deliveryTime || "20 minutes")}</span>
        <span class="bg-gray-100 text-gray-700 text-[10.5px] font-bold px-2.5 py-1 rounded-full">${escapeHtml(p.category)}</span>
        ${Number(p.bonusCoins || 0) > 0 ? `<span class="bg-amber-400 text-gray-950 text-[10.5px] font-extrabold px-2.5 py-1 rounded-full">+${p.bonusCoins} 🪙 Coins</span>` : ""}
      </div>

      <div>
        <h2 class="text-lg font-extrabold text-gray-900 leading-snug">${escapeHtml(p.name)}</h2>
        <div class="flex items-center gap-2 mt-1.5 flex-wrap">
          <span class="text-2xl font-extrabold text-gray-950">₹${dispPrice}${isLoose ? '/kg' : ''}</span>
          ${dispMrp > dispPrice ? `<span class="text-sm text-gray-400 font-bold line-through">MRP ₹${dispMrp}</span>` : ""}
          ${savings > 0 ? `<span class="bg-emerald-100 text-emerald-800 text-xs font-extrabold px-2.5 py-0.5 rounded-lg">Aapki Bachat: ₹${savings}</span>` : ""}
        </div>
      </div>

      ${isVariants ? `
        <div class="space-y-1.5">
          <p class="text-xs font-extrabold text-gray-800">Size / Option Chunein:</p>
          <div class="flex flex-wrap gap-2">
            ${p.variants.map(v => `
              <button type="button" onclick="selectCardVariant('${p.id}', '${v.id}'); openProductDetail('${p.id}', true)" class="px-3.5 py-2 rounded-2xl text-xs font-extrabold border-2 ${selVar && selVar.id === v.id ? 'bg-emerald-50 border-emerald-600 text-emerald-900' : 'bg-white border-gray-200 text-gray-700'}">
                ${escapeHtml(v.label)} — ₹${v.price}
              </button>
            `).join("")}
          </div>
        </div>` : ""}

      ${p.section === "fastfood" ? `
        <div class="bg-orange-50/70 border border-orange-200 rounded-2xl p-2.5 space-y-1">
          <label class="text-[11px] font-extrabold text-orange-950">👨‍🍳 Cooking Note (Optional)</label>
          <input id="pdCookingNote" type="text" placeholder="Jaise: Kam teekha banana, extra chutney..." class="w-full bg-white border border-orange-200 rounded-xl px-3 py-2 text-xs" />
        </div>` : ""}

      <div class="grid grid-cols-3 gap-2 bg-gray-50 border rounded-2xl p-2.5 text-center text-[10px] font-bold text-gray-700">
        <div>⚡ Fast Delivery</div>
        <div>💵 Cash / UPI</div>
        <div>🔄 Easy Replace</div>
      </div>

      ${(p.brand || p.spec || p.desc) ? `
        <div class="bg-white border rounded-2xl p-3 text-xs space-y-1">
          <p class="font-extrabold text-gray-900">📋 Product Details</p>
          ${p.brand ? `<p class="text-gray-600"><b>Brand:</b> ${escapeHtml(p.brand)}</p>` : ""}
          ${p.spec ? `<p class="text-gray-600"><b>Pack / Quantity:</b> ${escapeHtml(p.spec)}</p>` : ""}
          ${p.desc ? `<p class="text-gray-600">${escapeHtml(p.desc)}</p>` : ""}
        </div>` : ""}

      <button type="button" onclick="shareProductLink('${p.id}')" class="w-full bg-green-50 text-green-900 border border-green-300 font-extrabold text-xs py-2.5 rounded-2xl">📤 WhatsApp Par Share Karein</button>
    `;

    // Sticky Footer Action Bar
    const footer = document.getElementById("pdStickyFooter");
    if (footer) {
      footer.innerHTML = `
        <div>
          <p class="text-[10px] text-gray-500 font-bold">${escapeHtml(selVar ? selVar.label : (p.spec || "Best Price"))}</p>
          <p class="text-base font-extrabold text-gray-950">₹${dispPrice}</p>
        </div>
        ${stock <= 0
          ? `<button type="button" disabled class="bg-gray-200 text-gray-500 text-xs font-extrabold px-6 py-3 rounded-2xl">Out of Stock</button>`
          : (!cItem
            ? `<button type="button" onclick="addToCart('${p.id}', 1, '${selVar ? selVar.id : ''}'); openProductDetail('${p.id}', true)" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold px-7 py-3.5 rounded-2xl shadow-md">+ ADD TO CART</button>`
            : `<div class="flex items-center gap-3 bg-emerald-600 text-white rounded-2xl px-4 py-2.5 text-sm font-extrabold shadow-md">
                <button type="button" onclick="stepCart('${cartKey}', -1); openProductDetail('${p.id}', true)" class="px-1.5">−</button>
                <span>${cItem.qty}</span>
                <button type="button" onclick="stepCart('${cartKey}', 1); openProductDetail('${p.id}', true)" class="px-1.5">+</button>
              </div>`)}
      `;
    }

    // Related Category Products (Horizontal Swipe)
    const related = (sd().products || []).filter(x => !x.hidden && x.id !== p.id && x.category === p.category).slice(0, 8);
    const relWrap = document.getElementById("pdRelatedWrap");
    if (related.length && relWrap) {
      relWrap.classList.remove("hidden");
      document.getElementById("pdRelatedGrid").innerHTML = related.map(r => buildProductCard(r, true)).join("");
    } else if (relWrap) {
      relWrap.classList.add("hidden");
    }

    document.getElementById("productDetailModal")?.classList.remove("hidden");
  };
  window.closeProductDetailModal = () => { activeDetailProdId = null; document.getElementById("productDetailModal")?.classList.add("hidden"); };

  // ==================== CART & FLOATING VIEW CART PILL ====================
  function getCartItemInfo(key, c) {
    const p = (sd().products || []).find(x => x.id === (c.prodId || c.id));
    if (!p) return null;
    const wv = c.weightVarId ? p.variants?.find(v => v.id === c.weightVarId) : null;
    const price = wv ? wv.price : p.price;
    const label = wv ? `${p.name} (${wv.label})` : p.name;
    return { p, wv, price, label, line: Math.round(price * c.qty) };
  }

  window.addToCart = function (id, qty = 1, weightVarId = "") {
    const p = (sd().products || []).find(x => x.id === id);
    if (!p || M().getEffectiveStock(p) <= 0) return;
    const note = (document.getElementById("pdCookingNote")?.value || "").trim();
    const key = weightVarId ? `${id}__v_${weightVarId}` : id;
    st().cart[key] = { prodId: id, weightVarId: weightVarId || null, qty, note: note || st().cart[key]?.note || "" };
    window.martoHaptic(18);
    saveCart();
  };

  window.stepCart = function (key, dir) {
    const c = st().cart[key];
    if (!c) return;
    const p = (sd().products || []).find(x => x.id === c.prodId);
    const step = p?.unitType === "loose" ? 0.5 : 1;
    const next = Number((c.qty + dir * step).toFixed(2));
    if (next <= 0) delete st().cart[key];
    else st().cart[key].qty = next;
    window.martoHaptic(12);
    saveCart();
    if (!document.getElementById("checkoutModal")?.classList.contains("hidden")) {
      window.recalculateCheckoutBill();
    }
  };

  window.removeCartItem = function (key) {
    delete st().cart[key];
    saveCart();
    if (!document.getElementById("checkoutModal")?.classList.contains("hidden")) {
      window.recalculateCheckoutBill();
    }
  };

  function saveCart() {
    localStorage.setItem("marto_cart", JSON.stringify(st().cart));
    renderMainSectionsAndCategories();
    window.renderProducts();
    updateCartUI();
  }

  function getCartSubtotal() {
    let sub = 0;
    Object.entries(st().cart).forEach(([k, c]) => { const info = getCartItemInfo(k, c); if (info) sub += info.line; });
    return sub;
  }

  function updateCartUI() {
    const entries = Object.entries(st().cart).map(([k, c]) => ({ key: k, c, info: getCartItemInfo(k, c) })).filter(x => x.info);
    const count = entries.reduce((s, x) => s + Math.ceil(x.c.qty), 0);
    const total = entries.reduce((s, x) => s + x.info.line, 0);

    const bar = document.getElementById("floatingCartBar");
    if (bar) {
      const hideBar = entries.length === 0 || st().currentAppMode !== "customer";
      bar.classList.toggle("hidden", hideBar);
      if (!hideBar) {
        document.getElementById("cartSummaryCount").textContent = `${count} item${count > 1 ? 's' : ''} • ₹${total}`;
        const thumbs = document.getElementById("floatingCartThumbs");
        if (thumbs) {
          thumbs.innerHTML = entries.slice(0, 3).map(e =>
            e.info.p.img
              ? `<img src="${escapeHtml(e.info.p.img)}" class="w-7 h-7 rounded-full object-cover bg-white border-2 border-emerald-600 p-0.5" />`
              : `<span class="w-7 h-7 rounded-full bg-white text-emerald-800 border-2 border-emerald-600 flex items-center justify-center text-xs">🛍️</span>`
          ).join("");
        }
      }
    }
  }

  // ==================== 2-STEP CART & CHECKOUT MODAL ====================
  window.openCheckoutModal = function () {
    const entries = Object.entries(st().cart).map(([k, c]) => ({ key: k, c, info: getCartItemInfo(k, c) })).filter(x => x.info);
    if (!entries.length) { window.showToast("Cart abhi khali hai"); return; }

    st().appliedCoupon = null;
    document.getElementById("chkCouponInput").value = "";
    document.getElementById("chkCouponFeedback").textContent = "";
    document.getElementById("chkErrorBox")?.classList.add("hidden");
    M().populateZoneDropdowns();

    // Start Delivery Area UNSELECTED unless saved from a previous completed order
    const savedLastZone = localStorage.getItem("marto_last_order_zone") || "";
    document.getElementById("chkZoneSelect").value = savedLastZone;

    const lc = st().localCustomer;
    if (lc) {
      document.getElementById("chkName").value = lc.name || "";
      document.getElementById("chkMobile1").value = lc.mobile || "";
      document.getElementById("chkAddress").value = lc.address || "";
      st().tempCheckoutLoc = lc.locationUrl || "";
      if (st().tempCheckoutLoc) document.getElementById("chkLocText").textContent = "✅ Satellite Location Attached";
    }

    showCheckoutStep(1);
    window.recalculateCheckoutBill();
    document.getElementById("checkoutModal")?.classList.remove("hidden");
  };

  window.closeCheckoutModal = () => document.getElementById("checkoutModal")?.classList.add("hidden");

  function showCheckoutStep(step) {
    const is1 = step === 1;
    document.getElementById("checkoutStep1")?.classList.toggle("hidden", !is1);
    document.getElementById("checkoutStep1Footer")?.classList.toggle("hidden", !is1);
    document.getElementById("checkoutStep2")?.classList.toggle("hidden", is1);
    document.getElementById("checkoutStep2Footer")?.classList.toggle("hidden", is1);
    document.getElementById("chkModalHeaderTitle").textContent = is1 ? "🛒 Review Cart" : "Checkout";
    document.getElementById("chkBackBtn").setAttribute("data-step", String(step));
  }

  window.handleCheckoutBack = function () {
    const cur = document.getElementById("chkBackBtn")?.getAttribute("data-step");
    if (cur === "2") showCheckoutStep(1);
    else window.closeCheckoutModal();
  };

  window.goToCheckoutStep2 = function () {
    if (!Object.keys(st().cart).length) { window.closeCheckoutModal(); return; }
    showCheckoutStep(2);
    window.recalculateCheckoutBill();
  };

  window.toggleCheckoutQr = function () {
    const isUpi = document.getElementById("chkPayment").value.includes("UPI");
    document.getElementById("chkUpiQrDisplay")?.classList.toggle("hidden", !isUpi);
    const qr = sd().settings?.upiQr || "";
    const img = document.getElementById("chkUpiQrImg");
    if (qr && img) { img.src = qr; img.classList.remove("hidden"); }
    document.getElementById("chkUpiIdDisplay").textContent = sd().settings?.upi ? `UPI ID: ${sd().settings.upi}` : "";
  };

  window.applyCheckoutCoupon = function () {
    const code = document.getElementById("chkCouponInput").value.trim().toUpperCase();
    const fb = document.getElementById("chkCouponFeedback");
    if (!code) { st().appliedCoupon = null; fb.textContent = ""; window.recalculateCheckoutBill(); return; }
    const sub = getCartSubtotal();
    const cp = (sd().coupons || []).find(c => c.code.toUpperCase() === code && c.active !== false);
    if (!cp) { st().appliedCoupon = null; fb.className = "text-[11px] font-bold text-red-600"; fb.textContent = "❌ Invalid coupon code."; window.recalculateCheckoutBill(); return; }
    if (cp.minOrder && sub < Number(cp.minOrder)) { st().appliedCoupon = null; fb.className = "text-[11px] font-bold text-amber-800"; fb.textContent = `⚠️ Kam se kam ₹${cp.minOrder} ka bill chahiye.`; window.recalculateCheckoutBill(); return; }
    st().appliedCoupon = cp;
    fb.className = "text-[11px] font-extrabold text-emerald-700";
    fb.textContent = `🎉 Coupon "${cp.code}" lag gaya!`;
    window.recalculateCheckoutBill();
  };

  window.recalculateCheckoutBill = function () {
    const entries = Object.entries(st().cart).map(([k, c]) => ({ key: k, c, info: getCartItemInfo(k, c) })).filter(x => x.info);
    if (!entries.length) { window.closeCheckoutModal(); return { sub: 0, grandTotal: 0 }; }

    const sub = entries.reduce((s, x) => s + x.info.line, 0);
    const z = getSelectedZone("chkZoneSelect", true);
    const activeSec = getActiveSectionObj();
    const freeAbove = Number(z?.freeAbove || activeSec.freeAbove || 99);
    const mob = (document.getElementById("chkMobile1")?.value || st().localCustomer?.mobile || "").trim();
    const cust = mob ? sd().customers?.[mob] : null;
    const cp = st().appliedCoupon;

    // Step 1 Header & Progress Bar
    const custName = (document.getElementById("chkName")?.value || st().localCustomer?.name || "Customer").trim();
    document.getElementById("chkCustSummaryLine").textContent = `Order for ${custName}${mob ? `, ${mob}` : ""}`;
    document.getElementById("chkStep1DeliveryTime").textContent = `⚡ Delivery in ${z?.deliveryTime || activeSec.deliveryTime || "20 minutes"}`;
    document.getElementById("chkStep1TotalAmt").textContent = `₹${sub}`;

    const fillPct = Math.min(100, Math.round((sub / freeAbove) * 100));
    document.getElementById("cartFreeDeliveryFill").style.width = `${fillPct}%`;
    document.getElementById("cartFreeDeliveryText").textContent = sub >= freeAbove
      ? "🎉 Badhai ho! Is order par FREE Delivery mil rahi hai!"
      : `🚚 ₹${freeAbove - sub} aur add karein FREE Delivery ke liye!`;

    // Step 1 Basket Items (Blinkit style with image, +/- & delete)
    document.getElementById("checkoutItemsList").innerHTML = entries.map(({ key, c, info }) => `
      <div class="flex items-center justify-between gap-2.5 bg-gray-50 border border-gray-200/80 rounded-2xl p-2.5">
        ${info.p.img ? `<img src="${escapeHtml(info.p.img)}" class="w-12 h-12 rounded-xl object-contain bg-white border p-1 shrink-0" />` : `<span class="w-12 h-12 rounded-xl bg-white border flex items-center justify-center text-xl shrink-0">🛍️</span>`}
        <div class="min-w-0 flex-1">
          <p class="text-xs font-extrabold text-gray-900 truncate">${escapeHtml(info.label)}</p>
          <p class="text-[11px] font-bold text-gray-500">₹${info.price} × ${c.qty}</p>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <div class="flex items-center gap-2 bg-emerald-600 text-white rounded-xl px-2.5 py-1 text-xs font-extrabold">
            <button type="button" onclick="stepCart('${key}', -1)">−</button>
            <span>${c.qty}</span>
            <button type="button" onclick="stepCart('${key}', 1)">+</button>
          </div>
          <span class="text-xs font-extrabold text-gray-900 w-11 text-right">₹${info.line}</span>
        </div>
      </div>
    `).join("");

    // Step 1 "You might also like" Horizontal Swipe
    const inCartIds = new Set(entries.map(e => e.c.prodId));
    const relatedPool = (sd().products || []).filter(p => !p.hidden && !inCartIds.has(p.id) && M().getEffectiveStock(p) > 0).slice(0, 10);
    const qaGrid = document.getElementById("cartQuickAddGrid");
    if (qaGrid) {
      qaGrid.innerHTML = relatedPool.map(p => buildProductCard(p, true)).join("");
    }

    // Step 2 Bill Calculation
    let cpDiscount = 0;
    if (cp) {
      if (cp.type === "percent") cpDiscount = Math.round((sub * Number(cp.value || 0)) / 100);
      else cpDiscount = Math.min(sub, Number(cp.value || 0));
    }

    let running = Math.max(0, sub - cpDiscount);
    const coinsRow = document.getElementById("chkCoinsToggleRow");
    const useCoinsChk = document.getElementById("chkUseCoinsCheckbox");
    let coinsUsed = 0, coinDiscount = 0;

    if (sd().settings?.coinSystemEnabled && cust && Number(cust.coins || 0) >= 100 && running >= 1) {
      const maxCoinRupees = Math.floor(Number(cust.coins) / 100);
      coinsRow?.classList.remove("hidden");
      document.getElementById("chkCoinsAvailableLabel").textContent = `🪙 Use ${cust.coins} Coins (Save up to ₹${maxCoinRupees})`;
      if (useCoinsChk?.checked) {
        coinDiscount = Math.min(running, maxCoinRupees);
        coinsUsed = coinDiscount * 100;
        running = Math.max(0, running - coinDiscount);
      }
    } else {
      coinsRow?.classList.add("hidden");
    }

    const del = !z ? 0 : (running >= freeAbove ? 0 : Number(z.charge || 0));
    const grandTotal = running + del;

    document.getElementById("billSubTotal").textContent = `₹${sub}`;
    document.getElementById("billDiscountRow").classList.toggle("hidden", cpDiscount <= 0);
    document.getElementById("billDiscountAmt").textContent = `-₹${cpDiscount}`;
    document.getElementById("billCoinDiscountRow").classList.toggle("hidden", coinDiscount <= 0);
    document.getElementById("billCoinDiscountAmt").textContent = `-₹${coinDiscount}`;
    document.getElementById("billDelivery").textContent = !z ? "Area chunein" : (del === 0 ? "FREE" : `₹${del}`);
    document.getElementById("billGrandTotal").textContent = `₹${grandTotal}`;

    const minOrd = Number(z?.minOrder || activeSec.minOrder || 0);
    const warnEl = document.getElementById("billMinOrderWarn");
    if (sub < minOrd) {
      warnEl?.classList.remove("hidden");
      warnEl.textContent = `⚠️ Minimum order ₹${minOrd} hai (₹${minOrd - sub} aur add karein)`;
    } else {
      warnEl?.classList.add("hidden");
    }

    return { sub, cpDiscount, coinsUsed, coinDiscount, del, grandTotal, zone: z, minOrd };
  };

  window.placeOrder = async function () {
    if (isPlacingOrder) return;
    const errBox = document.getElementById("chkErrorBox");
    const showErr = (msg) => {
      if (errBox) { errBox.textContent = msg; errBox.classList.remove("hidden"); }
      window.showToast(msg);
      document.getElementById("checkoutStep2")?.scrollTo({ top: 0, behavior: "smooth" });
    };
    errBox?.classList.add("hidden");

    const m1 = document.getElementById("chkMobile1").value.trim();
    const name = document.getElementById("chkName").value.trim() || "Guest Customer";
    const altMobile = document.getElementById("chkAltMobile").value.trim();
    const address = document.getElementById("chkAddress").value.trim();
    const payment = document.getElementById("chkPayment").value;
    const bill = window.recalculateCheckoutBill();

    if (!/^\d{10}$/.test(m1)) { showErr("⚠️ Sahi 10-digit Mobile Number daalein!"); return; }
    if (!bill.zone) { showErr("⚠️ Pehle apna Delivery Area / Gaon chunein!"); return; }
    if (!address) { showErr("⚠️ Ghar ka poora pata aur landmark likhein!"); return; }
    if (bill.sub < bill.minOrd) { showErr(`⚠️ Minimum order ₹${bill.minOrd} hai!`); return; }

    const devFp = M().getDeviceFingerprint();
    if (sd().blockedDevices?.[devFp.fp] || sd().blockedDevices?.[devFp.devId] || sd().customers?.[m1]?.blocked) {
      showErr("🚫 Aapka account block hai. Store par sampark karein.");
      return;
    }

    isPlacingOrder = true;
    try {
      const isBrandNew = !sd().customers[m1];
      if (!sd().customers[m1]) {
        sd().customers[m1] = {
          name, mobile: m1, dp: "", address, landmark: "", locationUrl: st().tempCheckoutLoc || "",
          zoneId: bill.zone.id, pin: String(Math.floor(1000 + Math.random() * 9000)),
          verified: false, isSeenByAdmin: false, createdAt: Date.now(), coins: 0, coinHistory: [], chat: []
        };
      }
      const cust = sd().customers[m1];
      if (name !== "Guest Customer") cust.name = name;
      cust.address = address;
      cust.zoneId = bill.zone.id;
      if (st().tempCheckoutLoc) cust.locationUrl = st().tempCheckoutLoc;
      if (st().referredBy && st().referredBy !== m1 && !cust.referredBy) cust.referredBy = st().referredBy;

      const items = [];
      let hasFastFood = false;
      for (const [key, c] of Object.entries(st().cart)) {
        const info = getCartItemInfo(key, c);
        if (!info) continue;
        if (info.p.section === "fastfood") hasFastFood = true;
        items.push({
          prodId: info.p.id, section: info.p.section || "daily",
          name: c.note ? `${info.label} [${c.note}]` : info.label,
          qtyNum: c.qty, unitPrice: info.price, qty: String(c.qty), price: info.line, packed: false
        });
      }

      const orderId = "MRT" + Math.floor(1000 + Math.random() * 9000);
      const nowStr = new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

      if (bill.coinsUsed > 0) {
        cust.coins = Math.max(0, Number(cust.coins || 0) - bill.coinsUsed);
        cust.coinHistory = Array.isArray(cust.coinHistory) ? cust.coinHistory : [];
        cust.coinHistory.unshift({ delta: -bill.coinsUsed, reason: `Order ${orderId} mein ₹${bill.coinDiscount} discount`, time: nowStr });
      }

      const orderObj = {
        id: orderId,
        section: hasFastFood ? "fastfood" : "daily",
        customerName: cust.name,
        mobile: m1,
        altMobile,
        verifiedOrder: Boolean(cust.verified),
        zoneName: bill.zone.name,
        address,
        locationUrl: st().tempCheckoutLoc || cust.locationUrl || "",
        items,
        subTotal: bill.sub,
        discount: bill.cpDiscount,
        couponCode: st().appliedCoupon ? st().appliedCoupon.code : "",
        coinsUsed: bill.coinsUsed,
        coinDiscount: bill.coinDiscount,
        deliveryCharge: bill.del,
        total: bill.grandTotal,
        payment,
        status: "Pending",
        referredBy: cust.referredBy || "",
        time: nowStr,
        dateStr: new Date().toISOString().slice(0, 10),
        createdAt: Date.now()
      };

      const savedOk = await M().saveOrderToCloud(orderObj);
      if (!savedOk) { isPlacingOrder = false; return; }

      // Save chosen zone for convenience on next order
      localStorage.setItem("marto_last_order_zone", bill.zone.id);
      st().localCustomer = { name: cust.name, mobile: m1, dp: cust.dp || "", zoneId: bill.zone.id, address, locationUrl: cust.locationUrl || "" };
      localStorage.setItem("marto_customer_profile", JSON.stringify(st().localCustomer));

      st().lastOrderObj = orderObj;
      st().cart = {};
      localStorage.setItem("marto_cart", "{}");
      window.closeCheckoutModal();

      window.martoHaptic(50);
      M().playSuccessChime();
      document.getElementById("celebrationOrderInfo").textContent = `Order ${orderId} (₹${bill.grandTotal}) confirm ho gaya! ${bill.zone.deliveryTime || "20 minutes"} mein delivery hogi.`;
      document.getElementById("orderCelebrationModal")?.classList.remove("hidden");

      M().sendPushAlert({
        target: "staff",
        title: `🔔 Naya Order ${orderId} — ₹${bill.grandTotal}`,
        message: `${cust.name} (${bill.zone.name}) • ${payment}`,
        url: "/"
      });
      await M().saveCustomerToCloud(cust);
      if (isBrandNew) await M().syncToCloud();
      window.refreshAllUI();
    } finally {
      isPlacingOrder = false;
    }
  };

  window.closeOrderCelebration = function (openOrders) {
    document.getElementById("orderCelebrationModal")?.classList.add("hidden");
    window.setCustomerTab(openOrders ? "orders" : "home");
  };

  window.sendWhatsAppLocationBackup = function (orderIdOverride = null) {
    const phone = (sd().settings?.phone || "8400624480").replace(/\D/g, "") || "8400624480";
    const oid = orderIdOverride || st().lastOrderObj?.id || "";
    const msg = `Namaste Marto! Mera Order ID ${oid} hai. Main apni current location bhej raha hu:`;
    window.open(`https://wa.me/91${phone}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  // ==================== SATELLITE MAP PICKER ====================
  window.openLocationPickerModal = function (target) {
    locationPickerTarget = target;
    document.getElementById("satelliteMapWrap")?.classList.add("hidden");
    document.getElementById("locationPickerModal")?.classList.remove("hidden");
  };
  window.closeLocationPickerModal = () => document.getElementById("locationPickerModal")?.classList.add("hidden");

  function applySavedLocationUrl(url, labelText) {
    if (locationPickerTarget === "profile") {
      st().tempProfileLoc = url;
      const el = document.getElementById("profLocText");
      if (el) el.textContent = labelText;
    } else {
      st().tempCheckoutLoc = url;
      const el = document.getElementById("chkLocText");
      if (el) el.textContent = labelText;
    }
    window.closeLocationPickerModal();
    window.showToast("📍 Location Save Ho Gayi!");
  }

  window.triggerAutoGpsLocation = function () {
    if (!navigator.geolocation) { window.showToast("GPS supported nahi hai"); return; }
    window.showToast("🛰️ GPS pakad raha hai...");
    navigator.geolocation.getCurrentPosition(
      (pos) => applySavedLocationUrl(`https://www.google.com/maps?q=${pos.coords.latitude},${pos.coords.longitude}`, `✅ GPS Locked (±${Math.round(pos.coords.accuracy || 20)}m)`),
      () => window.showToast("⚠️ GPS allow karein ya Satellite Map par pin lagayein"),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  function ensureLeafletLoaded() {
    return new Promise((resolve) => {
      if (window.L) { resolve(true); return; }
      const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"; document.head.appendChild(css);
      const js = document.createElement("script"); js.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"; js.onload = () => resolve(true); js.onerror = () => resolve(false); document.head.appendChild(js);
    });
  }

  window.openSatelliteMapPicker = async function () {
    document.getElementById("satelliteMapWrap")?.classList.remove("hidden");
    if (!(await ensureLeafletLoaded())) { window.showToast("⚠️ Map load nahi ho paya"); return; }
    const center = (sd().settings?.shopLat && sd().settings?.shopLng) ? [Number(sd().settings.shopLat), Number(sd().settings.shopLng)] : M().APP_CONFIG.sukrauliCenter;
    if (!leafletMap) {
      leafletMap = window.L.map("leafletMapBox").setView(center, 16);
      window.L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19 }).addTo(leafletMap);
      leafletMarker = window.L.marker(center).addTo(leafletMap);
      pickedMapLatLng = { lat: center[0], lng: center[1] };
      leafletMap.on("click", (e) => { pickedMapLatLng = { lat: e.latlng.lat, lng: e.latlng.lng }; leafletMarker.setLatLng(e.latlng); });
    }
    setTimeout(() => leafletMap.invalidateSize(), 200);
  };
  window.confirmSatelliteMapPin = () => {
    if (!pickedMapLatLng) return;
    applySavedLocationUrl(`https://www.google.com/maps?q=${pickedMapLatLng.lat.toFixed(6)},${pickedMapLatLng.lng.toFixed(6)}`, "✅ Satellite Map Pin Locked");
  };

  // ==================== PARCHA ORDER ====================
  window.openParchaOrderModal = function () {
    const lc = st().localCustomer;
    if (lc) {
      document.getElementById("parchaName").value = lc.name || "";
      document.getElementById("parchaMobile").value = lc.mobile || "";
      document.getElementById("parchaAddress").value = lc.address || "";
    }
    document.getElementById("parchaOrderModal")?.classList.remove("hidden");
  };
  window.closeParchaOrderModal = () => document.getElementById("parchaOrderModal")?.classList.add("hidden");

  window.handleParchaPhotoUpload = function (event) {
    const file = event.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = async (ev) => {
      window.showToast("☁️ Parcha photo upload ho rahi hai...");
      const comp = await M().compressDataUrl(ev.target.result, 800, 0.8);
      const url = await M().uploadToCloudinary(comp, "image");
      document.getElementById("parchaImgUrl").value = url;
      const prev = document.getElementById("parchaImgPreview");
      prev.src = url; prev.classList.remove("hidden");
    };
    r.readAsDataURL(file);
  };

  window.submitParchaOrder = async function () {
    const name = document.getElementById("parchaName").value.trim();
    const mobile = document.getElementById("parchaMobile").value.trim();
    const address = document.getElementById("parchaAddress").value.trim();
    const imgUrl = document.getElementById("parchaImgUrl").value.trim();
    if (!name || !/^\d{10}$/.test(mobile) || !address || !imgUrl) {
      window.showToast("Naam, Mobile, Pata aur Parcha Photo sab zaroori hai");
      return;
    }
    const orderId = "PRC" + Math.floor(1000 + Math.random() * 9000);
    const orderObj = {
      id: orderId, section: "daily", customerName: name, mobile,
      zoneName: "Parcha Order", address,
      items: [{ prodId: "parcha", name: "📝 Parcha Photo List", qty: "1", price: 0, packed: false }],
      parchaImgUrl: imgUrl, subTotal: 0, deliveryCharge: 0, total: 0,
      payment: "Cash on Delivery", status: "Pending",
      time: new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }),
      dateStr: new Date().toISOString().slice(0, 10), createdAt: Date.now()
    };
    await M().saveOrderToCloud(orderObj);
    window.closeParchaOrderModal();
    window.showToast("🎉 Parcha Order dukaan par pahuch gaya!");
  };

  // ==================== ORDER TRACKER ====================
  window.openOrderTracker = function (orderId) {
    const o = (sd().orders || []).find(x => x.id === orderId);
    if (!o) return;
    document.getElementById("trackerOrderTitle").textContent = `📦 Order ${o.id}`;
    const steps = ["Pending", "Accepted", "Packed", "Delivered"];
    let done = 1, pct = 18;
    if (o.status === "Accepted") { done = 2; pct = 50; }
    else if (o.status === "Packed" || o.status === "Out for Delivery") { done = 3; pct = 82; }
    else if (o.status === "Delivered") { done = 4; pct = 100; }

    document.getElementById("orderTrackerBody").innerHTML = `
      <div class="grid grid-cols-12 gap-3 bg-white border rounded-2xl p-4 min-h-[280px]">
        <div class="col-span-7 border-r pr-3 space-y-2 text-xs">
          <p class="font-extrabold">🧾 Bill Details</p>
          ${(o.items || []).map(i => `<div class="flex justify-between"><span>${escapeHtml(i.name)} (${i.qty})</span><b>₹${i.price}</b></div>`).join("")}
          <div class="border-t pt-2 font-extrabold flex justify-between text-sm"><span>Total</span><span class="text-emerald-700">₹${o.total}</span></div>
        </div>
        <div class="col-span-5 relative flex flex-col justify-between py-2 pl-2">
          <div class="absolute left-[19px] top-4 bottom-4 w-1 bg-gray-200 rounded-full"></div>
          <div class="absolute left-[19px] top-4 w-1 bg-emerald-600 rounded-full" style="height: calc((100% - 32px) * ${pct / 100});"></div>
          <div class="absolute left-[7px] z-20 w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center text-sm" style="top: calc(16px + (100% - 32px) * ${pct / 100} - 14px);">🛵</div>
          ${steps.map((s, i) => `
            <div class="flex items-center gap-2 relative z-10">
              <div class="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-extrabold ${i < done ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-400'}">${i < done ? '✓' : i + 1}</div>
              <span class="text-xs ${i < done ? 'font-extrabold text-emerald-800' : 'text-gray-400'}">${s}</span>
            </div>
          `).join("")}
        </div>
      </div>
      <button type="button" onclick="customerRepeatOrder('${o.id}')" class="w-full bg-emerald-600 text-white text-xs font-extrabold py-3 rounded-2xl">🔄 Dobara Mangwayein (Order Again)</button>
    `;
    document.getElementById("orderTrackerModal")?.classList.remove("hidden");
  };
  window.closeOrderTrackerModal = () => document.getElementById("orderTrackerModal")?.classList.add("hidden");

  window.customerRepeatOrder = function (orderId) {
    const o = (sd().orders || []).find(x => x.id === orderId); if (!o) return;
    o.items.forEach(it => {
      const p = (sd().products || []).find(x => x.id === it.prodId);
      if (p) st().cart[p.id] = { prodId: p.id, qty: Number(it.qtyNum || 1) };
    });
    saveCart();
    window.closeOrderTrackerModal();
    window.openCheckoutModal();
  };

  // ==================== 5-TAB NAVIGATION & PROFILE ====================
  window.setCustomerTab = function (tab) {
    st().currentCustomerTab = tab;
    const isFf = st().activeSectionId === "fastfood";
    const activeColor = isFf ? "text-orange-600" : "text-emerald-700";

    const map = { home: "Home", categories: "Categories", orders: "Orders", help: "Help", profile: "Profile" };
    Object.entries(map).forEach(([k, v]) => {
      document.getElementById("tab" + v)?.classList.toggle("hidden", k !== tab);
      const btn = document.getElementById("navBtn" + v);
      if (btn) {
        btn.classList.remove("text-emerald-700", "text-orange-600", "text-gray-500", "font-extrabold");
        if (k === tab) {
          btn.classList.add(activeColor, "font-extrabold");
          btn.querySelector(".nav-icon-svg")?.classList.add("nav-icon-active");
        } else {
          btn.classList.add("text-gray-500", "font-bold");
          btn.querySelector(".nav-icon-svg")?.classList.remove("nav-icon-active");
        }
      }
    });
    updateCartUI();
  };

  window.setHelpSubTab = function (sub) {
    const isChat = sub === "chat";
    document.getElementById("helpSubPaneChat")?.classList.toggle("hidden", !isChat);
    document.getElementById("helpSubPaneSuggest")?.classList.toggle("hidden", isChat);
    document.getElementById("helpSubBtnChat").className = isChat ? "bg-emerald-700 text-white text-xs font-extrabold py-2 rounded-xl" : "bg-gray-100 text-gray-700 text-xs font-extrabold py-2 rounded-xl";
    document.getElementById("helpSubBtnSuggest").className = !isChat ? "bg-emerald-700 text-white text-xs font-extrabold py-2 rounded-xl" : "bg-gray-100 text-gray-700 text-xs font-extrabold py-2 rounded-xl";
  };

  window.toggleWishlist = function (prodId) {
    st().wishlist = Array.isArray(st().wishlist) ? st().wishlist : [];
    const idx = st().wishlist.indexOf(prodId);
    if (idx >= 0) st().wishlist.splice(idx, 1);
    else { st().wishlist.push(prodId); window.showToast("❤️ Saved!"); }
    localStorage.setItem("marto_wishlist", JSON.stringify(st().wishlist));
    window.refreshAllUI();
  };

  window.shareProductLink = function (prodId) {
    const p = (sd().products || []).find(x => x.id === prodId);
    if (!p) return;
    const link = `${location.origin}/share?id=${encodeURIComponent(p.id)}`;
    const msg = `🛍️ *${sd().settings?.appName || "Marto"}* par dekhein:\n*${p.name}* — Sirf *₹${p.price}*\n👇 Direct Link:\n${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
  };

  window.shareReferralLink = function () {
    const mob = st().localCustomer?.mobile;
    if (!mob) { window.showToast("Pehle apna Profile save karein!"); return; }
    const link = `${location.origin}${location.pathname}?ref=${encodeURIComponent(mob)}`;
    const coins = Number(sd().settings?.referCoins || 100);
    const msg = `🛍️ *${sd().settings?.appName || "Marto"}* se ghar baithe Kirana aur Fast Food mangwayein!\n🎁 Mere link se pehla order karein aur *${coins} Coins* paayein:\n${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
  };

  window.handleCustomerDpUpload = function (event) {
    const file = event.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = async (ev) => {
      window.showToast("☁️ DP upload ho rahi hai...");
      const url = await M().uploadToCloudinary(await M().compressDataUrl(ev.target.result, 240, 0.78), "image");
      if (!st().localCustomer) st().localCustomer = {};
      st().localCustomer.dp = url;
      localStorage.setItem("marto_customer_profile", JSON.stringify(st().localCustomer));
      if (st().localCustomer.mobile && sd().customers[st().localCustomer.mobile]) {
        sd().customers[st().localCustomer.mobile].dp = url;
        await M().saveCustomerToCloud(sd().customers[st().localCustomer.mobile]);
      }
      window.refreshAllUI();
    };
    r.readAsDataURL(file);
  };

  window.removeCustomerDp = async function () {
    if (st().localCustomer) { st().localCustomer.dp = ""; localStorage.setItem("marto_customer_profile", JSON.stringify(st().localCustomer)); }
    if (st().localCustomer?.mobile && sd().customers[st().localCustomer.mobile]) {
      sd().customers[st().localCustomer.mobile].dp = "";
      await M().saveCustomerToCloud(sd().customers[st().localCustomer.mobile]);
    }
    window.refreshAllUI();
  };

  window.saveCustomerProfile = async function () {
    const name = document.getElementById("profName").value.trim();
    const mobile = document.getElementById("profMobile").value.trim();
    const zoneId = document.getElementById("profZoneSelect").value;
    const address = document.getElementById("profAddress").value.trim();
    const pin = document.getElementById("profPin").value.trim();
    if (!/^\d{10}$/.test(mobile)) { window.showToast("Sahi 10-digit mobile number daalein"); return; }

    const isBrandNew = !sd().customers[mobile];
    let c = sd().customers[mobile] || {
      name: name || "Customer", mobile, dp: st().localCustomer?.dp || "", zoneId, address,
      locationUrl: st().tempProfileLoc || "", pin: String(Math.floor(1000 + Math.random() * 9000)),
      verified: false, isSeenByAdmin: false, createdAt: Date.now(), coins: 0, coinHistory: [], chat: []
    };
    if (name) c.name = name;
    c.zoneId = zoneId;
    c.address = address;
    if (st().tempProfileLoc) c.locationUrl = st().tempProfileLoc;
    if (pin && pin === String(c.pin)) {
      c.verified = true;
      window.showToast("☑️ Blue Tick Verified Ho Gaya!");
    } else {
      window.showToast("💾 Profile Save Ho Gaya!");
    }

    sd().customers[mobile] = c;
    st().localCustomer = { name: c.name, mobile, dp: c.dp || "", zoneId, address: c.address, locationUrl: c.locationUrl || "" };
    localStorage.setItem("marto_customer_profile", JSON.stringify(st().localCustomer));
    await M().saveCustomerToCloud(c);
    if (isBrandNew) await M().syncToCloud();
    window.refreshAllUI();
  };

  window.sendCustomerChat = async function () {
    const mob = st().localCustomer?.mobile; if (!mob || !sd().customers[mob]) return;
    const inp = document.getElementById("customerChatInput"); const text = inp.value.trim(); if (!text) return;
    const c = sd().customers[mob]; c.chat = Array.isArray(c.chat) ? c.chat : [];
    c.chat.push({ sender: "customer", text, time: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) });
    c.unreadAdmin = true; inp.value = "";
    await M().saveCustomerToCloud(c);
  };

  window.submitSuggestion = async function () {
    const name = document.getElementById("sugName").value.trim() || st().localCustomer?.name || "Customer";
    const mobile = document.getElementById("sugMobile").value.trim() || st().localCustomer?.mobile || "";
    const text = document.getElementById("sugText").value.trim(); if (!text) { window.showToast("Apna sujhav likhein"); return; }
    sd().suggestions.unshift({ id: "SUG" + Date.now(), name, mobile, text, unread: true, time: new Date().toLocaleString("en-IN") });
    document.getElementById("sugText").value = "";
    await M().syncToCloud();
    window.showToast("💡 Sujhav bhej diya gaya!");
  };

  window.openCoinHistoryModal = function () {
    const c = getActiveCustomerRecord();
    const coins = Number(c?.coins || 0);
    document.getElementById("modalCoinBalanceText").textContent = `${coins} Coins`;
    document.getElementById("modalCoinRupeeText").textContent = `₹${Math.floor(coins / 100)} OFF`;
    document.getElementById("customerCoinHistoryList").innerHTML = (c?.coinHistory || []).map(h => `
      <div class="bg-gray-50 border rounded-xl p-2.5 flex justify-between text-xs">
        <span class="truncate pr-2">${escapeHtml(h.reason || "Reward")}</span>
        <b class="${Number(h.delta) >= 0 ? 'text-emerald-700' : 'text-red-600'}">${Number(h.delta) >= 0 ? '+' + h.delta : h.delta}</b>
      </div>`).join("") || `<p class="text-xs text-gray-400 text-center py-6">Abhi koi coin history nahi hai.</p>`;
    document.getElementById("coinHistoryModal")?.classList.remove("hidden");
  };
  window.closeCoinHistoryModal = () => document.getElementById("coinHistoryModal")?.classList.add("hidden");

  // ==================== MASTER CUSTOMER UI REFRESH ====================
  window.Marto.refreshCustomerUI = function () {
    const s = sd().settings || {};
    const appName = s.appName || "Marto";
    document.getElementById("headerAppName").textContent = appName;
    document.getElementById("splashAppName").innerHTML = `${escapeHtml(appName).toUpperCase()} <span class="text-amber-300">in</span>`;
    document.getElementById("loginScreenAppName").innerHTML = `${escapeHtml(appName)} <span class="text-emerald-600">in</span>`;

    const lc = st().localCustomer;
    const cloudProf = getActiveCustomerRecord();
    const isVer = Boolean(cloudProf && cloudProf.verified);
    const activeSec = getActiveSectionObj();
    const userZone = getZones().find(z => z.id === (lc?.zoneId || cloudProf?.zoneId));

    document.getElementById("headerDeliveryTime").textContent = userZone?.deliveryTime || activeSec.deliveryTime || s.defaultDeliveryTime || "20 minutes";
    document.getElementById("headerAddressLine").textContent = lc?.address
      ? `HOME - ${lc.address}`
      : "HOME - Sukrauli, Apna Area & Pata Chunein";

    document.getElementById("headerCoinCount").textContent = Number(cloudProf?.coins || 0);
    document.getElementById("storeClosedStrip")?.classList.toggle("hidden", s.storeOpen !== false);
    document.getElementById("parchaOrderStrip")?.classList.toggle("hidden", s.parchaEnabled === false);

    // Header & Profile Blue Tick + DP
    const dp = cloudProf?.dp || lc?.dp || "";
    const hImg = document.getElementById("headerProfileDpImg");
    const hSvg = document.getElementById("headerProfileDefaultSvg");
    if (dp && hImg && hSvg) { hImg.src = dp; hImg.classList.remove("hidden"); hSvg.classList.add("hidden"); }
    else if (hImg && hSvg) { hImg.classList.add("hidden"); hSvg.classList.remove("hidden"); }

    const hTick = document.getElementById("headerBlueTickBadge");
    if (hTick) { hTick.classList.toggle("hidden", !isVer); hTick.innerHTML = M().VERIFIED_TICK_SVG; }

    const pTick = document.getElementById("profileVerifiedBadge");
    if (pTick) { pTick.classList.toggle("hidden", !isVer); pTick.innerHTML = M().VERIFIED_TICK_SVG; }

    const navLbl = document.getElementById("profileNavLabel");
    if (navLbl) navLbl.innerHTML = isVer ? `Profile ${M().VERIFIED_TICK_SVG}` : "Profile";

    const pImg = document.getElementById("profDpPreview"), pPh = document.getElementById("profDpPlaceholder");
    const nImg = document.getElementById("navProfileDpImg"), nDef = document.getElementById("navProfileDefaultIcon");
    if (dp) {
      pImg.src = dp; pImg.classList.remove("hidden"); pPh.classList.add("hidden");
      document.getElementById("profDpRemoveBtn")?.classList.remove("hidden");
      nImg.src = dp; nImg.classList.remove("hidden"); nDef.classList.add("hidden");
    } else {
      pImg?.classList.add("hidden"); pPh?.classList.remove("hidden");
      document.getElementById("profDpRemoveBtn")?.classList.add("hidden");
      nImg?.classList.add("hidden"); nDef?.classList.remove("hidden");
    }

    M().populateZoneDropdowns();
    if (lc && document.activeElement?.closest?.("#tabProfile") === null) {
      document.getElementById("profName").value = lc.name || "";
      document.getElementById("profMobile").value = lc.mobile || "";
      document.getElementById("profAddress").value = lc.address || "";
      if (lc.locationUrl) document.getElementById("profLocText").textContent = "✅ Location Saved";
    }

    renderTopBanners();
    renderMainSectionsAndCategories();
    renderComboAndLootRow();
    window.renderProducts();
    updateCartUI();

    // Categories Directory Tab
    const catDir = document.getElementById("allCategoriesDirectory");
    if (catDir) {
      const secs = (sd().sections || M().DEFAULT_SECTIONS).filter(x => x.active !== false);
      const allCats = (sd().categories || []).filter(c => c !== "All");
      catDir.innerHTML = secs.map(sec => {
        const meta = sd().categoryMeta || {};
        const secCats = allCats.filter(c => (meta[c]?.section || "daily") === sec.id);
        return `
          <div class="space-y-2">
            <h3 class="text-xs font-extrabold text-gray-800 uppercase">${escapeHtml(sec.name)}</h3>
            <div class="grid grid-cols-3 gap-2">
              ${secCats.map(c => `
                <button type="button" onclick="switchMainSection('${sec.id}'); selectCategory('${escapeHtml(c)}'); setCustomerTab('home')" class="bg-gray-50 border rounded-2xl p-2.5 text-center space-y-1">
                  <span class="text-2xl block">${sec.id === 'fastfood' ? '🍔' : '🛍️'}</span>
                  <span class="text-[11px] font-extrabold text-gray-800 line-clamp-1">${escapeHtml(c)}</span>
                </button>
              `).join("")}
            </div>
          </div>
        `;
      }).join("");
    }

    // Orders List & Active Order Dot
    const myOrders = lc?.mobile ? (sd().orders || []).filter(o => o.mobile === lc.mobile) : [];
    const hasActive = myOrders.some(o => o.status !== "Delivered" && o.status !== "Cancelled");
    document.getElementById("activeOrderDot")?.classList.toggle("hidden", !hasActive);
    document.getElementById("myOrdersList").innerHTML = myOrders.length ? myOrders.map(o => `
      <div onclick="openOrderTracker('${o.id}')" class="border rounded-2xl p-3 bg-gray-50 hover:border-emerald-400 cursor-pointer space-y-1.5">
        <div class="flex justify-between items-center font-extrabold text-gray-900">
          <span>${o.id} • ₹${o.total}</span>
          <span class="px-2 py-0.5 rounded-full text-[10px] ${o.status === 'Cancelled' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-800'}">${o.status}</span>
        </div>
        <p class="text-[11px] text-gray-600 truncate">${(o.items || []).map(i => `${escapeHtml(i.name)} (${i.qty})`).join(", ")}</p>
        <div class="flex justify-between items-center text-[10px] text-gray-500">
          <span>${o.time}</span>
          <span class="text-emerald-700 font-extrabold">🛵 Track Order →</span>
        </div>
      </div>`).join("") : `<p class="text-center py-8 text-gray-400">Abhi tak koi order nahi hai.</p>`;

    // Help Chat
    const hasCust = Boolean(lc?.mobile && cloudProf);
    document.getElementById("helpNoProfileMsg")?.classList.toggle("hidden", hasCust);
    document.getElementById("helpChatArea")?.classList.toggle("hidden", !hasCust);
    document.getElementById("helpReplyDot")?.classList.toggle("hidden", !(cloudProf?.unreadCustomer));
    if (hasCust) {
      document.getElementById("customerChatBox").innerHTML = (cloudProf.chat || []).map(m => `
        <div class="p-2 rounded-xl text-xs max-w-[80%] ${m.sender === 'customer' ? 'bg-emerald-600 text-white ml-auto' : 'bg-white border'}">
          <p>${escapeHtml(m.text)}</p>
        </div>`).join("") || `<p class="text-xs text-gray-400 text-center py-6">Store Admin se baat karne ke liye message likhein</p>`;
    }
  };
})();
