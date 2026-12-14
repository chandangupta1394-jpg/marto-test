// ==================== MARTO 2.0 — LIVE EDIT MODE, DYNAMIC STAFF & ADMIN ENGINE ====================
(function () {
  const M = () => window.Marto;
  const sd = () => window.Marto.storeData;
  const st = () => window.Marto.state;

  let activeChatMobile = null;

  // ==================== HIDDEN STAFF LOGIN & ROLE PERMISSIONS ====================
  window.openStaffLoginModal = () => document.getElementById("staffLoginModal")?.classList.remove("hidden");
  window.closeStaffLoginModal = () => document.getElementById("staffLoginModal")?.classList.add("hidden");

  window.processStaffLogin = function () {
    const idInp = (document.getElementById("staffLoginIdInput")?.value || "").trim();
    const pass = (document.getElementById("staffPassInput")?.value || "").trim();
    const s = sd().settings || {};

    if (!idInp && pass === s.adminPassword) {
      st().staffSession = { role: "admin", name: "Master Admin", perms: { all: true } };
    } else if (!idInp && pass === String(s.managerPin || "MGR2026")) {
      st().staffSession = { role: "manager", name: "Store Manager", perms: { ordersDaily: true, ordersFastfood: true, liveEdit: true, products: true, hisab: true, customers: true } };
    } else {
      const staff = (sd().staffMembers || []).find(x => String(x.id) === idInp && String(x.pin) === pass);
      if (staff) {
        st().staffSession = { role: "staff", id: staff.id, name: staff.name, perms: staff.perms || {} };
      } else {
        window.showToast("❌ Galat ID ya Password / PIN!");
        return;
      }
    }

    localStorage.setItem("marto_staff_session", JSON.stringify(st().staffSession));
    window.closeStaffLoginModal();
    document.getElementById("liveEditTopStrip")?.classList.remove("hidden");
    window.openAdminPanel();
    window.showToast(`🛡️ Welcome ${st().staffSession.name}!`);
  };

  window.staffLogout = function () {
    st().staffSession = null;
    st().liveEditMode = false;
    document.body.classList.remove("live-edit-on");
    localStorage.removeItem("marto_staff_session");
    document.getElementById("liveEditTopStrip")?.classList.add("hidden");
    window.closeAdminPanel();
    window.showToast("Staff Mode Exit");
  };

  // ==================== LIVE EDIT MODE ON / OFF ====================
  window.toggleLiveEditMode = function () {
    const perms = st().staffSession?.perms || {};
    if (!perms.all && !perms.liveEdit) {
      window.showToast("⚠️ Aapko Live Edit ki permission nahi hai");
      return;
    }
    st().liveEditMode = !st().liveEditMode;
    document.body.classList.toggle("live-edit-on", st().liveEditMode);
    const btn = document.getElementById("liveEditToggleBtn");
    if (btn) {
      btn.textContent = st().liveEditMode ? "✏️ Edit Mode: ON" : "✏️ Edit Mode: OFF";
      btn.className = st().liveEditMode
        ? "bg-amber-400 text-gray-950 text-[11px] font-extrabold px-2.5 py-1 rounded-full shadow"
        : "bg-white/15 border border-white/30 text-white text-[11px] font-extrabold px-2.5 py-1 rounded-full";
    }
    window.refreshAllUI();
    window.showToast(st().liveEditMode ? "✏️ Live Edit Mode ON — Screen par hi edit karein!" : "Live Edit Mode OFF");
  };

  window.openLiveEditModal = function (mode, prodId = "") {
    if (mode === "header") {
      window.openAdminTabDirect("settings");
    } else if (mode === "add_product") {
      window.openAdminTabDirect("products");
      const secSel = document.getElementById("pSection");
      if (secSel) secSel.value = st().activeSectionId || "daily";
    } else if (mode === "edit_product" && prodId) {
      window.openAdminTabDirect("products");
      window.editProductInForm(prodId);
    }
  };

  window.openAdminPanel = function () {
    st().currentAppMode = "admin";
    document.getElementById("customerSection")?.classList.add("hidden");
    document.getElementById("customerBottomNav")?.classList.add("hidden");
    document.getElementById("floatingCartBar")?.classList.add("hidden");
    document.getElementById("adminSection")?.classList.remove("hidden");
    window.refreshAllUI();
  };

  window.closeAdminPanel = function () {
    st().currentAppMode = "customer";
    document.getElementById("adminSection")?.classList.add("hidden");
    document.getElementById("customerSection")?.classList.remove("hidden");
    document.getElementById("customerBottomNav")?.classList.remove("hidden");
    window.refreshAllUI();
  };

  window.closeAdminPanelAndLiveEdit = function () {
    window.closeAdminPanel();
    if (!st().liveEditMode) window.toggleLiveEditMode();
  };

  window.openAdminTabDirect = function (tab) {
    window.openAdminPanel();
    window.setAdminTab(tab);
  };

  window.setAdminTab = function (tab) {
    st().currentAdminTab = tab;
    const map = {
      orders: "Orders", hisab: "Hisab", sections: "Sections", products: "Products",
      categories: "Categories", banners: "Banners", customers: "Customers",
      coupons: "Coupons", staff: "Staff", settings: "Settings"
    };
    Object.entries(map).forEach(([k, v]) => {
      document.getElementById("admPane" + v)?.classList.toggle("hidden", k !== tab);
      const b = document.getElementById("admTab" + v);
      if (b) {
        b.classList.toggle("bg-gray-900", k === tab);
        b.classList.toggle("text-white", k === tab);
        b.classList.toggle("bg-white", k !== tab);
        b.classList.toggle("text-gray-700", k !== tab);
      }
    });
    window.refreshAllUI();
  };

  // ==================== ORDERS & REFERRAL AUTO-AWARD ====================
  window.updateOrderStatus = async function (id, status) {
    const o = (sd().orders || []).find(x => x.id === id);
    if (!o) return;
    if (status === "Delivered" && !o.coinsAwarded) {
      const cust = sd().customers?.[o.mobile];
      if (cust) {
        const autoCoins = sd().settings?.coinSystemEnabled ? Math.floor((Number(o.subTotal || 0) / 100) * Number(sd().settings?.coinsPer100 || 50)) : 0;
        if (autoCoins > 0) {
          cust.coins = Number(cust.coins || 0) + autoCoins;
          cust.coinHistory = Array.isArray(cust.coinHistory) ? cust.coinHistory : [];
          cust.coinHistory.unshift({ delta: autoCoins, reason: `Order ${o.id} Delivered`, time: new Date().toLocaleDateString("en-IN") });
        }
        // Admin-controlled Referral Reward
        const minRefOrd = Number(sd().settings?.referMinOrder || 99);
        if (o.referredBy && !o.referAwarded && sd().settings?.referEnabled !== false && Number(o.subTotal || 0) >= minRefOrd) {
          const refCust = sd().customers?.[o.referredBy];
          const refAmt = Number(sd().settings?.referCoins || 100);
          const friendAmt = Number(sd().settings?.referFriendCoins || 50);
          if (refCust && refAmt > 0) {
            refCust.coins = Number(refCust.coins || 0) + refAmt;
            refCust.coinHistory = Array.isArray(refCust.coinHistory) ? refCust.coinHistory : [];
            refCust.coinHistory.unshift({ delta: refAmt, reason: `🤝 Refer Bonus (${o.customerName})`, time: new Date().toLocaleDateString("en-IN") });
            await M().saveCustomerToCloud(refCust);
          }
          if (friendAmt > 0) {
            cust.coins = Number(cust.coins || 0) + friendAmt;
            cust.coinHistory = Array.isArray(cust.coinHistory) ? cust.coinHistory : [];
            cust.coinHistory.unshift({ delta: friendAmt, reason: `🤝 Welcome Refer Bonus`, time: new Date().toLocaleDateString("en-IN") });
          }
          o.referAwarded = true;
        }
        o.coinsAwarded = true;
        await M().saveCustomerToCloud(cust);
      }
    }
    o.status = status;
    await M().saveOrderToCloud(o);
    window.showToast(`Order ${o.id}: ${status}`);
  };

  window.sendAdminWhatsAppBill = function (orderId) {
    const o = (sd().orders || []).find(x => x.id === orderId);
    if (!o) return;
    const itemLines = (o.items || []).map((i, idx) => `${idx + 1}. ${i.name} (${i.qty}) = ₹${i.price}`).join("\n");
    const msg = [
      `🛍️ *${sd().settings?.appName || "MARTO"} — ORDER CONFIRMED*`,
      `Order ID: *${o.id}*`,
      `Customer: *${o.customerName}*`,
      `Address: ${o.address}`,
      "----------------",
      itemLines,
      "----------------",
      `*Total Payable: ₹${o.total}* (${o.payment})`
    ].join("\n");
    window.open(`https://wa.me/91${o.mobile}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  // ==================== SECTIONS, CATEGORIES & DELIVERY ZONES ====================
  window.handleSectionPhotoUpload = function (event, targetInputId) {
    const file = event.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = async (ev) => {
      window.showToast("☁️ Photo upload ho rahi hai...");
      const comp = await M().compressDataUrl(ev.target.result, 320, 0.8);
      const url = await M().uploadToCloudinary(comp, "image");
      const inp = document.getElementById(targetInputId);
      if (inp) inp.value = url;
      window.showToast("✅ Photo Ready!");
    };
    r.readAsDataURL(file);
  };

  window.addNewMainSection = async function () {
    const name = document.getElementById("newSecName").value.trim();
    if (!name) { window.showToast("Section ka naam likhein"); return; }
    const id = "sec_" + Date.now();
    sd().sections = Array.isArray(sd().sections) ? sd().sections : [...M().DEFAULT_SECTIONS];
    sd().sections.push({
      id, name, sub: "New Store",
      theme: document.getElementById("newSecTheme").value || "sky",
      headerGrad: "blue",
      img: document.getElementById("newSecImgUrl").value.trim(),
      active: true, minOrder: 49, charge: 10, freeAbove: 99, deliveryTime: "25 minutes"
    });
    document.getElementById("newSecName").value = "";
    document.getElementById("newSecImgUrl").value = "";
    await M().syncToCloud();
    window.showToast(`✅ "${name}" Section Add Ho Gaya!`);
  };

  window.toggleMainSectionActive = async function (secId) {
    const sec = (sd().sections || []).find(s => s.id === secId);
    if (!sec) return;
    sec.active = sec.active === false;
    await M().syncToCloud();
  };

  window.saveDeliveryZone = async function () {
    const id = document.getElementById("editZoneId").value || ("z" + Date.now());
    const name = document.getElementById("zName").value.trim();
    if (!name) return;
    const obj = {
      id, name,
      deliveryTime: document.getElementById("zDeliveryTime").value.trim() || "20 minutes",
      minOrder: Number(document.getElementById("zMinOrder").value || 49),
      charge: Number(document.getElementById("zCharge").value || 0),
      freeAbove: Number(document.getElementById("zFreeAbove").value || 99)
    };
    const idx = sd().deliveryZones.findIndex(z => z.id === id);
    if (idx >= 0) sd().deliveryZones[idx] = obj; else sd().deliveryZones.push(obj);
    ["editZoneId", "zName", "zDeliveryTime", "zMinOrder", "zCharge", "zFreeAbove"].forEach(i => document.getElementById(i).value = "");
    await M().syncToCloud();
    window.showToast("🚚 Delivery Rule Saved!");
  };

  window.deleteDeliveryZone = async function (id) {
    if (sd().deliveryZones.length <= 1) return;
    sd().deliveryZones = sd().deliveryZones.filter(z => z.id !== id);
    await M().syncToCloud();
  };

  // ==================== PRODUCTS & CATEGORIES CRUD ====================
  window.handleSingleProdPhoto = function (event) {
    const file = event.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = async (ev) => {
      window.showToast("☁️ Photo upload ho rahi hai...");
      const comp = await M().compressDataUrl(ev.target.result, 500, 0.78);
      document.getElementById("pImgUrlInput").value = await M().uploadToCloudinary(comp, "image");
      window.showToast("✅ Photo Ready!");
    };
    r.readAsDataURL(file);
  };

  window.saveProduct = async function () {
    const id = document.getElementById("editProdId").value || ("p" + Date.now());
    const name = document.getElementById("pName").value.trim();
    const price = Number(document.getElementById("pPrice").value || 0);
    if (!name || !price) { window.showToast("Product naam aur Rate ₹ zaroori hai"); return; }

    const img = document.getElementById("pImgUrlInput").value.trim();
    const existingIdx = sd().products.findIndex(x => x.id === id);
    const obj = {
      ...(existingIdx >= 0 ? sd().products[existingIdx] : {}),
      id, name,
      aliases: document.getElementById("pAliases").value.trim(),
      section: document.getElementById("pSection").value || "daily",
      category: document.getElementById("pCategory").value || "Ration",
      price,
      mrp: Number(document.getElementById("pMrp").value || price),
      stock: Number(document.getElementById("pStock").value ?? 10),
      bonusCoins: Number(document.getElementById("pBonusCoins").value || 0),
      img,
      photos: img ? [img] : [],
      hidden: false
    };

    if (existingIdx >= 0) sd().products[existingIdx] = obj;
    else sd().products.unshift(obj);

    ["editProdId", "pName", "pAliases", "pPrice", "pMrp", "pStock", "pBonusCoins", "pImgUrlInput"].forEach(i => document.getElementById(i).value = "");
    await M().saveProductDocToCloud(obj);
    await M().syncToCloud();
    window.showToast("✅ Product Saved!");
  };

  window.editProductInForm = function (id) {
    const p = (sd().products || []).find(x => x.id === id);
    if (!p) return;
    document.getElementById("editProdId").value = p.id;
    document.getElementById("pName").value = p.name;
    document.getElementById("pAliases").value = p.aliases || "";
    document.getElementById("pSection").value = p.section || "daily";
    document.getElementById("pCategory").value = p.category || "Ration";
    document.getElementById("pPrice").value = p.price;
    document.getElementById("pMrp").value = p.mrp || p.price;
    document.getElementById("pStock").value = p.stock ?? 10;
    document.getElementById("pBonusCoins").value = p.bonusCoins || 0;
    document.getElementById("pImgUrlInput").value = p.img || "";
    document.getElementById("admPaneProducts")?.scrollIntoView({ behavior: "smooth" });
  };

  window.toggleProductStockQuick = async function (id) {
    const p = (sd().products || []).find(x => x.id === id);
    if (!p) return;
    p.stock = Number(p.stock || 0) > 0 ? 0 : 10;
    await M().saveProductDocToCloud(p);
    await M().syncToCloud();
    window.showToast(p.stock > 0 ? "✅ In Stock" : "🔴 Out of Stock");
  };

  window.deleteProduct = function (id) {
    window.openConfirmModal("Is product ko delete karein?", async () => {
      sd().products = sd().products.filter(x => x.id !== id);
      try { await M().fb.deleteDoc(M().fb.doc(M().fb.db, "sukrauli_store", "prod_" + id)); } catch (e) {}
      await M().syncToCloud();
    });
  };

  window.addCategory = async function () {
    const name = document.getElementById("newCatInput").value.trim();
    const sec = document.getElementById("newCatSection").value || "daily";
    const img = document.getElementById("newCatImgUrl").value.trim();
    if (!name) return;
    if (!sd().categories.includes(name)) sd().categories.push(name);
    sd().categoryMeta = sd().categoryMeta || {};
    sd().categoryMeta[name] = { section: sec, img };
    document.getElementById("newCatInput").value = "";
    document.getElementById("newCatImgUrl").value = "";
    await M().syncToCloud();
    window.showToast("📂 Category Saved!");
  };

  window.removeCategory = async function (name) {
    if (name === "All") return;
    sd().categories = sd().categories.filter(c => c !== name);
    await M().syncToCloud();
  };

  // ==================== BANNERS, COUPONS, KHATA & DYNAMIC STAFF ====================
  window.saveBanner = async function () {
    const img = document.getElementById("bImg").value.trim();
    const title = document.getElementById("bTitle").value.trim();
    if (!img && !title) return;
    const obj = { id: "b" + Date.now(), mediaType: "image", position: "top", title, img };
    sd().banners.unshift(obj);
    document.getElementById("bTitle").value = "";
    document.getElementById("bImg").value = "";
    await M().saveBannerDocToCloud(obj);
    await M().syncToCloud();
    window.showToast("🖼️ Banner Saved!");
  };

  window.deleteBanner = async function (id) {
    sd().banners = sd().banners.filter(b => b.id !== id);
    await M().syncToCloud();
  };

  window.saveCoupon = async function () {
    const code = document.getElementById("cpCode").value.trim().toUpperCase();
    const value = Number(document.getElementById("cpValue").value || 0);
    if (!code || !value) return;
    sd().coupons.unshift({ id: "cp" + Date.now(), code, type: "flat", value, minOrder: Number(document.getElementById("cpMinOrder").value || 0), active: true });
    ["cpCode", "cpValue", "cpMinOrder"].forEach(i => document.getElementById(i).value = "");
    await M().syncToCloud();
    window.showToast("🎟️ Coupon Saved!");
  };

  window.deleteCoupon = async function (id) {
    sd().coupons = sd().coupons.filter(c => c.id !== id);
    await M().syncToCloud();
  };

  window.saveKhataEntry = async function () {
    const name = document.getElementById("khName").value.trim();
    const amount = Number(document.getElementById("khAmount").value || 0);
    if (!name || !amount) return;
    sd().khata.unshift({
      id: "kh" + Date.now(), name,
      mobile: document.getElementById("khMobile").value.trim(),
      type: document.getElementById("khType").value,
      amount, note: document.getElementById("khNote").value.trim(),
      time: new Date().toLocaleDateString("en-IN")
    });
    ["khName", "khMobile", "khAmount", "khNote"].forEach(i => document.getElementById(i).value = "");
    await M().syncToCloud();
    window.showToast("📒 Khata Saved!");
  };

  window.saveDynamicStaff = async function () {
    const name = document.getElementById("stfName").value.trim();
    const id = document.getElementById("stfId").value.trim();
    const pin = document.getElementById("stfPin").value.trim();
    if (!name || !id || !pin) { window.showToast("Naam, ID aur PIN teeno zaroori hain"); return; }

    sd().staffMembers = Array.isArray(sd().staffMembers) ? sd().staffMembers : [];
    sd().staffMembers.push({
      id, name, pin,
      perms: {
        ordersDaily: document.getElementById("permOrdersDaily").checked,
        ordersFastfood: document.getElementById("permOrdersFastfood").checked,
        liveEdit: document.getElementById("permLiveEdit").checked,
        products: document.getElementById("permProducts").checked,
        hisab: document.getElementById("permHisab").checked,
        customers: document.getElementById("permCustomers").checked
      }
    });
    ["stfName", "stfId", "stfPin"].forEach(i => document.getElementById(i).value = "");
    await M().syncToCloud();
    window.showToast("👥 Staff Member Saved!");
  };

  window.deleteDynamicStaff = async function (id) {
    sd().staffMembers = (sd().staffMembers || []).filter(x => x.id !== id);
    await M().syncToCloud();
  };

  // ==================== CUSTOMERS (NEWEST TOP + RED DOT + ADMIN BLUE TICK) ====================
  window.sendWhatsAppVerifyPin = function (mobile) {
    const c = sd().customers?.[mobile];
    if (!c) return;
    const msg = `Namaste *${c.name}*,\n${sd().settings?.appName || "Marto"} par aapka Blue Tick Verification PIN hai: *${c.pin}*\nApne Profile mein yeh PIN daal kar Blue Tick paayein.`;
    window.open(`https://wa.me/91${mobile}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  window.openAdminChat = async function (mobile) {
    activeChatMobile = mobile;
    const c = sd().customers?.[mobile];
    if (!c) return;

    // Clear New Customer Red Dot on Click!
    if (c.isSeenByAdmin === false) {
      c.isSeenByAdmin = true;
      await M().saveCustomerToCloud(c);
    }

    document.getElementById("admChatTitle").innerHTML = `${escapeHtml(c.name)} ${c.verified ? M().VERIFIED_TICK_SVG : ""}`;
    document.getElementById("admCustomerInfoCard").innerHTML = `
      <p class="font-extrabold text-sm flex items-center gap-1">${escapeHtml(c.name)} ${c.verified ? M().VERIFIED_TICK_SVG : ""} • <a href="tel:${c.mobile}" class="underline text-blue-700">${c.mobile}</a></p>
      <p class="text-gray-600">📍 ${escapeHtml(c.address || "-")} • 🪙 ${c.coins || 0} Coins</p>
      <div class="flex flex-wrap gap-1.5 pt-1">
        <button type="button" onclick="sendWhatsAppVerifyPin('${c.mobile}')" class="bg-sky-600 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg">☑️ Send Blue Tick PIN (${c.pin})</button>
        <button type="button" onclick="toggleAdminVerifyCustomer('${c.mobile}')" class="bg-emerald-600 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg">${c.verified ? 'Remove Tick' : 'Direct Blue Tick'}</button>
        <button type="button" onclick="toggleBlockCustomer('${c.mobile}')" class="bg-red-100 text-red-700 text-[10px] font-bold px-2.5 py-1 rounded-lg">${c.blocked ? 'Unblock' : '🚫 Block'}</button>
      </div>
    `;
    document.getElementById("admChatMessages").innerHTML = (c.chat || []).map(m =>
      `<div class="p-2 rounded-xl text-xs max-w-[80%] ${m.sender === 'admin' ? 'bg-emerald-600 text-white ml-auto' : 'bg-white border'}"><p>${escapeHtml(m.text)}</p></div>`
    ).join("");
    document.getElementById("adminChatModal")?.classList.remove("hidden");
    window.refreshAllUI();
  };

  window.closeAdminChatModal = () => { activeChatMobile = null; document.getElementById("adminChatModal")?.classList.add("hidden"); };

  window.toggleAdminVerifyCustomer = async function (mobile) {
    const c = sd().customers?.[mobile]; if (!c) return;
    c.verified = !c.verified;
    await M().saveCustomerToCloud(c);
    window.openAdminChat(mobile);
  };

  window.toggleBlockCustomer = async function (mobile) {
    const c = sd().customers?.[mobile]; if (!c) return;
    c.blocked = !c.blocked;
    await M().saveCustomerToCloud(c);
    window.openAdminChat(mobile);
  };

  window.giveCustomerBonusCoins = async function () {
    if (!activeChatMobile) return;
    const c = sd().customers[activeChatMobile]; if (!c) return;
    const amt = Math.round(Number(document.getElementById("admBonusCoinAmt").value || 0));
    const reason = document.getElementById("admBonusCoinReason").value.trim() || "Admin Bonus";
    if (!amt) return;
    c.coins = Math.max(0, Number(c.coins || 0) + amt);
    c.coinHistory = Array.isArray(c.coinHistory) ? c.coinHistory : [];
    c.coinHistory.unshift({ delta: amt, reason, time: new Date().toLocaleDateString("en-IN") });
    document.getElementById("admBonusCoinAmt").value = "";
    document.getElementById("admBonusCoinReason").value = "";
    await M().saveCustomerToCloud(c);
    window.openAdminChat(activeChatMobile);
    window.showToast(`🪙 ${amt} Coins Jama Ho Gaye!`);
  };

  window.sendAdminReply = async function () {
    if (!activeChatMobile) return;
    const inp = document.getElementById("admChatInput");
    const text = inp.value.trim(); if (!text) return;
    const c = sd().customers[activeChatMobile];
    c.chat = Array.isArray(c.chat) ? c.chat : [];
    c.chat.push({ sender: "admin", text, time: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) });
    c.unreadCustomer = true; inp.value = "";
    await M().saveCustomerToCloud(c);
    window.openAdminChat(activeChatMobile);
  };

  // ==================== SETTINGS, LOOT DEAL & COMBOS ====================
  window.toggleStoreOpen = async () => { sd().settings.storeOpen = sd().settings.storeOpen === false; await M().saveSettingsToCloud(); };

  window.addFamilyCombo = async function () {
    const title = document.getElementById("cbTitle").value.trim();
    const section = document.getElementById("cbSection").value || "daily";
    const price = Number(document.getElementById("cbPrice").value || 0);
    const mrp = Number(document.getElementById("cbMrp").value || price);
    if (!title || !price) return;
    sd().combos = Array.isArray(sd().combos) ? sd().combos : [];
    sd().combos.push({ id: "cb_" + Date.now(), title, section, price, mrp });
    ["cbTitle", "cbPrice", "cbMrp"].forEach(i => document.getElementById(i).value = "");
    await M().syncToCloud();
    window.showToast("📦 Combo Added!");
  };

  window.deleteFamilyCombo = async function (id) {
    sd().combos = (sd().combos || []).filter(c => c.id !== id);
    await M().syncToCloud();
  };

  window.saveAdminSettings = async function () {
    const s = sd().settings;
    s.appName = document.getElementById("setAppName").value.trim() || "Marto";
    s.defaultDeliveryTime = document.getElementById("setDefaultDeliveryTime").value.trim() || "20 minutes";
    s.phone = document.getElementById("setPhone").value.trim();
    s.upi = document.getElementById("setUpi").value.trim();
    s.lootDealProdId = document.getElementById("setLootProdId").value || "";
    s.lootDealPrice = Number(document.getElementById("setLootPrice").value || 0);
    s.fastFoodLootProdId = document.getElementById("setFfLootProdId").value || "";
    s.fastFoodLootPrice = Number(document.getElementById("setFfLootPrice").value || 0);
    s.referCoins = Number(document.getElementById("setReferCoins").value || 100);
    s.referFriendCoins = Number(document.getElementById("setReferFriendCoins").value || 50);
    s.referMinOrder = Number(document.getElementById("setReferMinOrder").value || 99);
    await M().saveSettingsToCloud();
    await M().syncToCloud();
    window.showToast("⚙️ Settings Saved!");
  };

  // ==================== MASTER ADMIN UI REFRESH ====================
  window.Marto.refreshAdminUI = function () {
    const s = sd().settings || {};
    const secs = sd().sections || M().DEFAULT_SECTIONS;

    // Populate Section & Category Selects
    ["pSection", "newCatSection"].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        const cur = el.value;
        el.innerHTML = secs.map(x => `<option value="${x.id}">${escapeHtml(x.name)}</option>`).join("");
        if (cur) el.value = cur;
      }
    });
    const pCat = document.getElementById("pCategory");
    if (pCat) {
      const cur = pCat.value;
      pCat.innerHTML = (sd().categories || []).filter(c => c !== "All").map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
      if (cur) pCat.value = cur;
    }

    // 1. Orders
    const secF = document.getElementById("adminOrderSectionFilter")?.value || "ALL";
    const stF = document.getElementById("adminOrderStatusFilter")?.value || "ALL";
    const orders = (sd().orders || []).filter(o => (secF === "ALL" || (o.section || "daily") === secF) && (stF === "ALL" || o.status === stF));
    const pendingCnt = (sd().orders || []).filter(o => o.status === "Pending").length;
    const bOrd = document.getElementById("badgeAdmOrders");
    if (bOrd) { bOrd.textContent = pendingCnt; bOrd.classList.toggle("hidden", pendingCnt <= 0); }

    const statuses = ["Pending", "Accepted", "Packed", "Out for Delivery", "Delivered", "Cancelled"];
    const ordBox = document.getElementById("adminOrdersContainer");
    if (ordBox) {
      ordBox.innerHTML = orders.slice(0, 40).map(o => `
        <div class="bg-white rounded-2xl p-3 border space-y-2">
          <div class="flex justify-between items-start gap-2">
            <div>
              <p class="text-xs font-extrabold flex items-center gap-1">
                <span>${o.section === 'fastfood' ? '🍕' : '🛒'} ${o.id} • ${escapeHtml(o.customerName)}</span>
                ${(o.verifiedOrder || sd().customers?.[o.mobile]?.verified) ? M().VERIFIED_TICK_SVG : ""}
              </p>
              <p class="text-[11px] text-gray-600">📞 ${o.mobile} • 📍 ${escapeHtml(o.address)}</p>
            </div>
            <select onchange="updateOrderStatus('${o.id}', this.value)" class="text-xs font-extrabold border rounded-xl px-2 py-1 bg-gray-50">
              ${statuses.map(x => `<option value="${x}" ${o.status === x ? 'selected' : ''}>${x}</option>`).join("")}
            </select>
          </div>
          <div class="bg-gray-50 rounded-xl p-2 text-xs space-y-1">
            ${(o.items || []).map(i => `<div class="flex justify-between"><span>${escapeHtml(i.name)} (${i.qty})</span><b>₹${i.price}</b></div>`).join("")}
            <div class="border-t pt-1 font-extrabold flex justify-between"><span>Total (${o.payment})</span><span>₹${o.total}</span></div>
          </div>
          <div class="flex gap-1.5">
            <button type="button" onclick="sendAdminWhatsAppBill('${o.id}')" class="bg-emerald-600 text-white text-[11px] font-bold px-2.5 py-1.5 rounded-lg">📲 WhatsApp Bill</button>
            ${o.locationUrl ? `<a href="${escapeHtml(o.locationUrl)}" target="_blank" class="bg-blue-600 text-white text-[11px] font-bold px-2.5 py-1.5 rounded-lg">🗺️ Map</a>` : ""}
          </div>
        </div>
      `).join("") || `<p class="text-xs text-gray-400 text-center py-6">Koi order nahi hai</p>`;
    }

    // 2. Dual Hisab (Kirana vs Fast Food)
    const todayIso = new Date().toISOString().slice(0, 10);
    const todayDel = (sd().orders || []).filter(o => o.status === "Delivered" && (o.dateStr === todayIso || !o.dateStr));
    const kiranaTotal = todayDel.filter(o => (o.section || "daily") !== "fastfood").reduce((a, o) => a + Number(o.total || 0), 0);
    const ffTotal = todayDel.filter(o => o.section === "fastfood").reduce((a, o) => a + Number(o.total || 0), 0);
    const hGrid = document.getElementById("todayHisabGrid");
    if (hGrid) {
      hGrid.innerHTML = `
        <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5"><p class="text-gray-600">🛒 Kirana Sale</p><p class="text-base font-extrabold text-emerald-900">₹${kiranaTotal}</p></div>
        <div class="bg-orange-50 border border-orange-200 rounded-xl p-2.5"><p class="text-gray-600">🍕 Fast Food Sale</p><p class="text-base font-extrabold text-orange-900">₹${ffTotal}</p></div>
        <div class="col-span-2 bg-gray-900 text-white rounded-xl p-2.5 flex justify-between items-center"><span>💰 Kul Aaj Ki Kamai</span><span class="text-base font-extrabold text-amber-300">₹${kiranaTotal + ffTotal}</span></div>
      `;
    }
    const khList = document.getElementById("adminKhataList");
    if (khList) {
      khList.innerHTML = (sd().khata || []).map(k => `
        <div class="bg-gray-50 rounded-xl p-2 border flex justify-between text-xs">
          <span><b>${escapeHtml(k.name)}</b> (${escapeHtml(k.note || "-")})</span>
          <b class="${k.type === 'UDHAAR' ? 'text-red-600' : 'text-emerald-700'}">${k.type === 'UDHAAR' ? '-' : '+'}₹${k.amount}</b>
        </div>
      `).join("");
    }

    // 3. Sections & Zones
    const secList = document.getElementById("adminSectionsList");
    if (secList) {
      secList.innerHTML = secs.map(sec => `
        <div class="bg-gray-50 border rounded-xl p-2.5 flex justify-between items-center text-xs">
          <span><b>${escapeHtml(sec.name)}</b> (${sec.theme})</span>
          <button type="button" onclick="toggleMainSectionActive('${sec.id}')" class="px-2.5 py-1 rounded-lg font-bold ${sec.active !== false ? 'bg-emerald-600 text-white' : 'bg-gray-300 text-gray-800'}">${sec.active !== false ? 'ON' : 'OFF'}</button>
        </div>
      `).join("");
    }
    const zList = document.getElementById("adminZonesList");
    if (zList) {
      zList.innerHTML = (sd().deliveryZones || []).map(z => `
        <div class="bg-gray-50 border rounded-xl p-2 flex justify-between items-center text-xs">
          <span><b>${escapeHtml(z.name)}</b> • ${escapeHtml(z.deliveryTime || "20 min")} (₹${z.charge})</span>
          <button type="button" onclick="deleteDeliveryZone('${z.id}')" class="text-red-600 font-bold">Del</button>
        </div>
      `).join("");
    }

    // 4. Products List
    const pq = (document.getElementById("adminProdSearchInput")?.value || "").trim();
    const pList = (sd().products || []).filter(p => M().isFuzzyMatch(`${p.name} ${p.aliases} ${p.category}`, pq)).slice(0, 40);
    const admProds = document.getElementById("adminProductsList");
    if (admProds) {
      admProds.innerHTML = pList.map(p => `
        <div class="bg-white rounded-xl p-2.5 border flex items-center justify-between gap-2">
          <div class="min-w-0 flex-1">
            <p class="text-xs font-extrabold truncate">${p.section === 'fastfood' ? '🍕' : '🛒'} ${escapeHtml(p.name)}</p>
            <p class="text-[10px] text-gray-500">₹${p.price} • Stock: ${p.stock} • ${escapeHtml(p.category)}</p>
          </div>
          <div class="flex gap-1 shrink-0">
            <button type="button" onclick="toggleProductStockQuick('${p.id}')" class="text-[10px] font-bold px-2 py-1 rounded-lg ${Number(p.stock) > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}">${Number(p.stock) > 0 ? 'In Stock' : 'Out'}</button>
            <button type="button" onclick="editProductInForm('${p.id}')" class="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-1 rounded-lg">Edit</button>
            <button type="button" onclick="deleteProduct('${p.id}')" class="bg-red-100 text-red-700 text-[10px] font-bold px-2 py-1 rounded-lg">Del</button>
          </div>
        </div>
      `).join("");
    }

    // 5. Categories & Banners
    const cList = document.getElementById("adminCategoriesList");
    if (cList) {
      cList.innerHTML = (sd().categories || []).filter(c => c !== "All").map(c => `
        <div class="bg-white rounded-xl p-2.5 border flex justify-between items-center text-xs">
          <span><b>${escapeHtml(c)}</b> (${sd().categoryMeta?.[c]?.section || "daily"})</span>
          <button type="button" onclick="removeCategory('${escapeHtml(c)}')" class="bg-red-100 text-red-700 px-2 py-1 rounded font-bold">Del</button>
        </div>
      `).join("");
    }
    const bList = document.getElementById("adminBannersList");
    if (bList) {
      bList.innerHTML = (sd().banners || []).map(b => `
        <div class="bg-white rounded-xl p-2.5 border flex justify-between items-center text-xs">
          <span>🖼️ ${escapeHtml(b.title || "Banner")}</span>
          <button type="button" onclick="deleteBanner('${b.id}')" class="bg-red-100 text-red-700 px-2 py-1 rounded font-bold">Del</button>
        </div>
      `).join("");
    }

    // 6. All Customers (Newest First + Red Dot + Blue Tick)
    const cq = (document.getElementById("adminCustSearchInput")?.value || "").trim().toLowerCase();
    const allCusts = Object.values(sd().customers || {}).sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
    const unseenCnt = allCusts.filter(c => c.isSeenByAdmin === false).length;
    document.getElementById("badgeNewCustDot")?.classList.toggle("hidden", unseenCnt <= 0);

    const filtCusts = allCusts.filter(c => !cq || c.name.toLowerCase().includes(cq) || c.mobile.includes(cq)).slice(0, 50);
    const custEl = document.getElementById("adminCustomersList");
    if (custEl) {
      custEl.innerHTML = filtCusts.map(c => `
        <div onclick="openAdminChat('${c.mobile}')" class="bg-white rounded-2xl p-3 border flex items-center justify-between gap-2 cursor-pointer">
          <div class="min-w-0 flex-1">
            <p class="text-xs font-extrabold flex items-center gap-1.5 truncate">
              <span>${escapeHtml(c.name)} (${c.mobile})</span>
              ${c.verified ? M().VERIFIED_TICK_SVG : ""}
              ${c.isSeenByAdmin === false ? `<span class="w-2.5 h-2.5 rounded-full bg-red-600 red-dot-pulse shrink-0" title="New Customer"></span>` : ""}
            </p>
            <p class="text-[10.5px] text-gray-500 truncate">📍 ${escapeHtml(c.address || "Address pending")} • 🪙 ${c.coins || 0} Coins</p>
          </div>
          <span class="bg-gray-900 text-white text-[10px] font-bold px-2.5 py-1.5 rounded-xl shrink-0">Open</span>
        </div>
      `).join("");
    }

    // 7. Coupons & Staff
    const cpList = document.getElementById("adminCouponsList");
    if (cpList) {
      cpList.innerHTML = (sd().coupons || []).map(c => `
        <div class="bg-white border rounded-xl p-2.5 flex justify-between text-xs">
          <span><b>🎟️ ${escapeHtml(c.code)}</b> — ₹${c.value} OFF (Min ₹${c.minOrder || 0})</span>
          <button type="button" onclick="deleteCoupon('${c.id}')" class="text-red-600 font-bold">Del</button>
        </div>
      `).join("");
    }
    const stfList = document.getElementById("adminStaffList");
    if (stfList) {
      stfList.innerHTML = (sd().staffMembers || []).map(stf => `
        <div class="bg-gray-50 border rounded-xl p-2 flex justify-between items-center text-xs">
          <span><b>${escapeHtml(stf.name)}</b> (ID: ${escapeHtml(stf.id)} | PIN: ${escapeHtml(stf.pin)})</span>
          <button type="button" onclick="deleteDynamicStaff('${escapeHtml(stf.id)}')" class="text-red-600 font-bold">Del</button>
        </div>
      `).join("");
    }

    // 8. Settings Inputs
    if (!document.activeElement?.closest?.("#admPaneSettings")) {
      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
      setVal("setAppName", s.appName || "Marto");
      setVal("setDefaultDeliveryTime", s.defaultDeliveryTime || "20 minutes");
      setVal("setPhone", s.phone || "");
      setVal("setUpi", s.upi || "");
      setVal("setLootPrice", s.lootDealPrice || "");
      setVal("setFfLootPrice", s.fastFoodLootPrice || "");
      setVal("setReferCoins", s.referCoins ?? 100);
      setVal("setReferFriendCoins", s.referFriendCoins ?? 50);
      setVal("setReferMinOrder", s.referMinOrder ?? 99);

      const pOpts = `<option value="">-- Product Chunein --</option>` + (sd().products || []).filter(p => !p.hidden).map(p => `<option value="${p.id}">${escapeHtml(p.name)} (₹${p.price})</option>`).join("");
      ["setLootProdId", "setFfLootProdId"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = pOpts;
      });
      setVal("setLootProdId", s.lootDealProdId || "");
      setVal("setFfLootProdId", s.fastFoodLootProdId || "");
    }
    const stBtn = document.getElementById("toggleStoreOpenBtn");
    if (stBtn) stBtn.textContent = s.storeOpen !== false ? "🟢 Store Open" : "🔴 Store Closed";

    const cbList = document.getElementById("adminCombosList");
    if (cbList) {
      cbList.innerHTML = (sd().combos || []).map(c => `
        <div class="bg-white border rounded-lg px-2 py-1 flex justify-between text-[11px]">
          <span>${c.section === 'fastfood' ? '🍕' : '🛒'} <b>${escapeHtml(c.title)}</b> — ₹${c.price}</span>
          <button type="button" onclick="deleteFamilyCombo('${c.id}')" class="text-red-600 font-bold">✕</button>
        </div>
      `).join("");
    }
  };
})();
