// ==================== DAILY AVENUE — COMPLETE ADMIN, STAFF, RIDER & LIVE EDIT ENGINE ====================
(function () {
  const M = () => window.Marto;
  const sd = () => window.Marto.storeData;
  const st = () => window.Marto.state;

  let activeChatMobile = null;
  let bulkEditActive = false;
  let tempWeightVarsAdd = [], tempWeightVarsEdit = [];
  let tempComboVarsAdd = [], tempComboVarsEdit = [];
  let addProdPhotos = [], editProdPhotos = [];
  let posCart = [];
  let customImgState = { sourceObj: null, rotation: 0, zoom: 1, mode: null, idx: -1 };

  // ==================== LOGIN (MASTER ADMIN / DYNAMIC STAFF / RIDER) ====================
  window.openStaffLoginModal = () => document.getElementById("staffLoginModal")?.classList.remove("hidden");
  window.closeStaffLoginModal = () => document.getElementById("staffLoginModal")?.classList.add("hidden");

  window.toggleStaffLoginIdField = function () {
    const type = document.getElementById("staffLoginType")?.value || "admin";
    document.getElementById("staffLoginIdInput")?.classList.toggle("hidden", type === "admin");
  };

  window.processStaffLogin = function () {
    const type = document.getElementById("staffLoginType")?.value || "admin";
    const idInp = (document.getElementById("staffLoginIdInput")?.value || "").trim();
    const pass = (document.getElementById("staffPassInput")?.value || "").trim();
    const s = sd().settings || {};

    if (type === "admin") {
      if (pass === s.adminPassword) {
        st().staffSession = { role: "admin", name: "Master Admin", perms: { all: true } };
      } else { window.showToast("❌ Galat Admin Password!"); return; }
    } else if (type === "staff") {
      const staff = (sd().staffMembers || []).find(x => String(x.id) === idInp && String(x.pin) === pass);
      if (staff) {
        st().staffSession = { role: "staff", id: staff.id, name: staff.name, pin: staff.pin, perms: staff.perms || {} };
      } else { window.showToast("❌ Galat Staff ID ya PIN!"); return; }
    } else if (type === "delivery") {
      const rider = (sd().deliveryPartners || []).find(d => (String(d.phone) === idInp || String(d.id) === idInp) && String(d.pin) === pass);
      if (rider || pass === s.deliveryPin) {
        st().staffSession = { role: "delivery", partnerId: rider?.id || "default", name: rider?.name || "Delivery Partner" };
      } else { window.showToast("❌ Galat Rider ID ya PIN!"); return; }
    }

    localStorage.setItem("marto_staff_session", JSON.stringify(st().staffSession));
    window.closeStaffLoginModal();
    if (st().staffSession.role === "delivery") window.openDeliveryPanel();
    else window.openAdminPanel();
    window.showToast(`🛡️ Welcome ${st().staffSession.name}!`);
  };

  window.staffLogout = function () {
    st().staffSession = null;
    st().liveEditMode = false;
    document.body.classList.remove("live-edit-on");
    localStorage.removeItem("marto_staff_session");
    document.getElementById("liveEditTopStrip")?.classList.add("hidden");
    document.getElementById("adminSection")?.classList.add("hidden");
    document.getElementById("deliverySection")?.classList.add("hidden");
    document.getElementById("customerViewContainer")?.classList.remove("hidden");
    st().currentAppMode = "customer";
    window.refreshAllUI();
  };

  window.switchToStoreView = function () {
    st().currentAppMode = "customer";
    document.getElementById("adminSection")?.classList.add("hidden");
    document.getElementById("deliverySection")?.classList.add("hidden");
    document.getElementById("customerViewContainer")?.classList.remove("hidden");
    const strip = document.getElementById("liveEditTopStrip");
    if (strip) {
      strip.classList.remove("hidden");
      const isAdmin = st().staffSession?.role === "admin";
      document.getElementById("storeViewRoleBadge").textContent = isAdmin ? "🛡️ Admin Store View" : `👤 Staff View (${st().staffSession?.name || ""})`;
      document.getElementById("liveEditToggleBtn")?.classList.toggle("hidden", !isAdmin);
    }
    window.refreshAllUI();
  };

  window.returnToStaffPanel = function () {
    if (!st().staffSession) return;
    if (st().staffSession.role === "delivery") window.openDeliveryPanel();
    else window.openAdminPanel();
  };

  window.openAdminPanel = function () {
    st().currentAppMode = "admin";
    document.getElementById("customerViewContainer")?.classList.add("hidden");
    document.getElementById("deliverySection")?.classList.add("hidden");
    document.getElementById("adminSection")?.classList.remove("hidden");
    const isAdmin = st().staffSession?.role === "admin";
    document.getElementById("staffModeLabel").textContent = isAdmin ? "🛡️ Admin Panel" : `👤 Staff Panel (${st().staffSession?.name || ""})`;
    window.refreshAllUI();
  };

  window.openDeliveryPanel = function () {
    st().currentAppMode = "delivery";
    document.getElementById("customerViewContainer")?.classList.add("hidden");
    document.getElementById("adminSection")?.classList.add("hidden");
    document.getElementById("deliverySection")?.classList.remove("hidden");
    document.getElementById("deliveryPartnerHeading").textContent = `🛵 ${st().staffSession?.name || "Delivery Partner"}`;
    window.refreshAllUI();
  };

  function hasPerm(permKey) {
    const s = st().staffSession;
    if (!s) return false;
    if (s.role === "admin" || s.perms?.all) return true;
    return Boolean(s.perms?.[permKey]);
  }

  window.setAdminTab = function (tab) {
    st().currentAdminTab = tab;
    const map = {
      orders: "Orders", stock: "Stock", products: "Products", sections: "Sections",
      categories: "Categories", banners: "Banners", shelves: "Shelves", coupons: "Coupons",
      customers: "Customers", hisab: "Hisab", staff: "Staff", settings: "Settings"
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

  // ==================== LIGHTWEIGHT IN-PLACE PRODUCT LIVE EDIT (ADMIN ONLY) ====================
  window.toggleLiveEditMode = function () {
    if (st().staffSession?.role !== "admin") return;
    st().liveEditMode = !st().liveEditMode;
    document.body.classList.toggle("live-edit-on", st().liveEditMode);
    const btn = document.getElementById("liveEditToggleBtn");
    if (btn) {
      btn.textContent = st().liveEditMode ? "✏️ Product Edit: ON" : "✏️ Product Edit: OFF";
      btn.className = st().liveEditMode
        ? "bg-amber-400 text-gray-950 text-[11px] font-extrabold px-2.5 py-1 rounded-full shadow"
        : "bg-white/15 border border-white/30 text-white text-[11px] font-extrabold px-2.5 py-1 rounded-full";
    }
    window.showToast(st().liveEditMode ? "✏️ Product Edit ON — Kisi bhi card par ✏️ dabayein" : "Product Edit OFF");
  };

  window.openInPlaceProdEdit = function (prodId) {
    if (st().staffSession?.role !== "admin") return;
    const p = (sd().products || []).find(x => x.id === prodId);
    if (!p) return;
    document.getElementById("ipEditId").value = p.id;
    document.getElementById("ipEditName").value = p.name;
    document.getElementById("ipEditPrice").value = p.price;
    document.getElementById("ipEditMrp").value = p.mrp || p.price;
    document.getElementById("ipEditStock").value = p.stock ?? 10;
    document.getElementById("ipEditImg").value = p.img || "";

    const secs = sd().sections || M().DEFAULT_SECTIONS;
    const sSel = document.getElementById("ipEditSection");
    if (sSel) { sSel.innerHTML = secs.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join(""); sSel.value = p.section || "daily"; }
    const cSel = document.getElementById("ipEditCategory");
    if (cSel) { cSel.innerHTML = (sd().categories || []).filter(c => c !== "All").map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join(""); cSel.value = p.category || "Ration"; }

    document.getElementById("inPlaceProductEditModal")?.classList.remove("hidden");
  };
  window.closeInPlaceProdEdit = () => document.getElementById("inPlaceProductEditModal")?.classList.add("hidden");

  window.handleInPlacePhotoUpload = function (event) {
    const file = event.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = async (ev) => {
      window.showToast("☁️ Photo upload ho rahi hai...");
      const comp = await M().compressDataUrl(ev.target.result, 500, 0.78);
      document.getElementById("ipEditImg").value = await M().uploadToCloudinary(comp, "image");
      window.showToast("✅ Photo Ready!");
    };
    r.readAsDataURL(file);
  };

  window.saveInPlaceProdEdit = async function () {
    const id = document.getElementById("ipEditId").value;
    const p = (sd().products || []).find(x => x.id === id);
    if (!p) return;
    p.name = document.getElementById("ipEditName").value.trim() || p.name;
    p.price = Number(document.getElementById("ipEditPrice").value || p.price);
    p.mrp = Number(document.getElementById("ipEditMrp").value || p.price);
    p.stock = Number(document.getElementById("ipEditStock").value ?? p.stock);
    p.section = document.getElementById("ipEditSection").value || p.section;
    p.category = document.getElementById("ipEditCategory").value || p.category;
    const newImg = document.getElementById("ipEditImg").value.trim();
    if (newImg) { p.img = newImg; p.photos = [newImg]; }
    window.closeInPlaceProdEdit();
    await M().saveProductDocToCloud(p);
    await M().syncToCloud();
    window.showToast("✅ Product Updated!");
  };

  // ==================== ORDERS (STATUS, DELETE ADMIN ONLY, RETURN STOCK RESTORE) ====================
  window.updateOrderStatus = async function (id, status) {
    const o = (sd().orders || []).find(x => x.id === id);
    if (!o) return;
    if ((status === "Cancelled" || status === "Returned") && !o.stockRestored) {
      for (const it of (o.items || [])) {
        const p = (sd().products || []).find(x => x.id === it.prodId);
        if (p) { p.stock = Number(p.stock || 0) + Number(it.qtyNum || 1); await M().saveProductDocToCloud(p, false); }
      }
      o.stockRestored = true;
    }
    if (status === "Delivered" && !o.coinsAwarded) {
      const cust = sd().customers?.[o.mobile];
      if (cust) {
        const autoCoins = sd().settings?.coinSystemEnabled ? Math.floor((Number(o.subTotal || 0) / 100) * Number(sd().settings?.coinsPer100 || 50)) : 0;
        const totalCoins = autoCoins + Number(o.bonusCoinsPending || 0) + Number(o.scratchRewardCoins || 0);
        if (totalCoins > 0) {
          cust.coins = Number(cust.coins || 0) + totalCoins;
          cust.coinHistory = Array.isArray(cust.coinHistory) ? cust.coinHistory : [];
          cust.coinHistory.unshift({ delta: totalCoins, reason: `Order ${o.id} Delivered`, time: new Date().toLocaleDateString("en-IN") });
        }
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
    if (o.mobile) {
      M().sendPushAlert({
        target: "customer", mobile: o.mobile,
        title: `🛍️ ${sd().settings?.appName || "Daily Avenue"} — ${status}`,
        message: `Aapka Order ${o.id} (₹${o.total}) ab ${status} hai!`, url: "/"
      });
    }
    window.showToast(`Order ${o.id}: ${status}`);
  };

  window.deleteAdminOrder = function (orderId) {
    if (st().staffSession?.role !== "admin") return;
    window.openConfirmModal(`Order ${orderId} ko hamesha ke liye delete karein?`, async () => {
      M().maps.deletedOrderIds.add(orderId);
      M().maps.splitOrdersMap.delete(orderId);
      sd().orders = (sd().orders || []).filter(x => x.id !== orderId);
      try { await M().fb.setDoc(M().fb.ordersDocRef, { byId: { [orderId]: M().fb.deleteField() } }, { merge: true }); } catch (e) {}
      await M().syncToCloud();
      window.showToast("🗑️ Order Delete Ho Gaya");
    });
  };

  window.assignOrderDeliveryBoy = async function (orderId, dboyId) {
    const o = (sd().orders || []).find(x => x.id === orderId);
    if (!o) return;
    const db = (sd().deliveryPartners || []).find(d => d.id === dboyId);
    o.deliveryBoyId = dboyId;
    o.deliveryBoyName = db ? db.name : "";
    await M().saveOrderToCloud(o);
    if (db) {
      M().sendPushAlert({
        target: "delivery", partnerId: db.id,
        title: `🛵 Naya Delivery Order ${o.id}`,
        message: `${o.customerName} • ₹${o.total} (${o.address})`, url: "/"
      });
    }
  };

  window.sendAdminWhatsAppBill = function (orderId) {
    const o = (sd().orders || []).find(x => x.id === orderId);
    if (!o) return;
    const appName = sd().settings?.appName || "Daily Avenue";
    const itemLines = (o.items || []).map((i, idx) => `${idx + 1}. ${i.name} (${i.qty}) = ₹${i.price}`).join("\n");
    const msg = [
      `🛍️ *${appName.toUpperCase()} — ORDER CONFIRMED*`,
      `Order ID: *${o.id}*`,
      `Customer: *${o.customerName}*`,
      `Address: ${o.address}`,
      "----------------",
      itemLines,
      "----------------",
      o.discount > 0 ? `Discount: -₹${o.discount}` : "",
      `Delivery: ${Number(o.deliveryCharge || 0) === 0 ? "FREE" : "₹" + o.deliveryCharge}`,
      `*Total Payable: ₹${o.total}* (${o.payment})`,
      "",
      sd().settings?.whatsappFooter || ""
    ].filter(Boolean).join("\n");
    window.open(`https://wa.me/91${o.mobile}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  // ==================== STOCK & DEMANDS ====================
  window.saveDirectStock = async (pid) => {
    const p = sd().products.find(x => x.id === pid);
    const inp = document.getElementById("stkInp_" + pid);
    if (p && inp) { p.stock = Math.max(0, Number(inp.value || 0)); await M().saveProductDocToCloud(p); await M().syncToCloud(); window.showToast("✅ Stock Updated!"); }
  };

  window.clearAllDemands = () => {
    window.openConfirmModal("Saari stock demand alerts clear karein?", async () => { sd().stockDemands = []; await M().syncToCloud(); });
  };

  // ==================== PRODUCTS CRUD (ALL UNIT TYPES + IN-PLACE POPUP EDIT) ====================
  window.onProdSectionChange = function (mode) {
    const secId = document.getElementById(mode === "add" ? "pSection" : "modalPSection")?.value || "daily";
    const catSel = document.getElementById(mode === "add" ? "pCategory" : "modalPCategory");
    if (!catSel) return;
    const meta = sd().categoryMeta || {};
    const allCats = (sd().categories || []).filter(c => c !== "All");
    const filtered = allCats.filter(c => (meta[c]?.section || "daily") === secId);
    const list = filtered.length ? filtered : allCats;
    catSel.innerHTML = list.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
  };

  window.toggleUnitBuilders = function (mode) {
    const u = document.getElementById(mode === "add" ? "pUnitType" : "modalPUnitType")?.value || "packet";
    const sfx = mode === "add" ? "Add" : "Edit";
    document.getElementById("plateBuilder" + sfx)?.classList.toggle("hidden", u !== "plate");
    document.getElementById("weightVariantBuilder" + sfx)?.classList.toggle("hidden", u !== "variants");
    document.getElementById("comboBuilder" + sfx)?.classList.toggle("hidden", u !== "combo");
  };

  window.addTempWeightVariant = function (mode) {
    const isAdd = mode === "add";
    const lbl = document.getElementById(isAdd ? "varLabelInput" : "modalVarLabelInput").value.trim();
    const pr = Number(document.getElementById(isAdd ? "varPriceInput" : "modalVarPriceInput").value || 0);
    const mrp = Number(document.getElementById(isAdd ? "varMrpInput" : "modalVarMrpInput").value || pr);
    if (!lbl || !pr) return;
    const arr = isAdd ? tempWeightVarsAdd : tempWeightVarsEdit;
    arr.push({ id: "wv" + Date.now() + Math.floor(Math.random() * 99), label: lbl, price: pr, mrp, inStock: true });
    [isAdd ? "varLabelInput" : "modalVarLabelInput", isAdd ? "varPriceInput" : "modalVarPriceInput", isAdd ? "varMrpInput" : "modalVarMrpInput"].forEach(i => document.getElementById(i).value = "");
    renderWeightVarList(mode);
  };
  function renderWeightVarList(mode) {
    const arr = mode === "add" ? tempWeightVarsAdd : tempWeightVarsEdit;
    const el = document.getElementById("tempWeightVariantList" + (mode === "add" ? "Add" : "Edit"));
    if (el) el.innerHTML = arr.map((v, i) => `<div class="flex justify-between bg-white border rounded px-2 py-1 text-xs"><span>${escapeHtml(v.label)} — ₹${v.price}</span><button type="button" onclick="removeWeightVar('${mode}', ${i})" class="text-red-600 font-bold">✕</button></div>`).join("");
  }
  window.removeWeightVar = (mode, i) => { (mode === "add" ? tempWeightVarsAdd : tempWeightVarsEdit).splice(i, 1); renderWeightVarList(mode); };

  window.addTempComboVariety = function (mode) {
    const isAdd = mode === "add";
    const nm = document.getElementById(isAdd ? "comboVarNameInput" : "modalComboVarNameInput").value.trim();
    const stVal = Number(document.getElementById(isAdd ? "comboVarStockInput" : "modalComboVarStockInput").value || 0);
    if (!nm) return;
    const arr = isAdd ? tempComboVarsAdd : tempComboVarsEdit;
    arr.push({ id: "v" + Date.now(), name: nm, stock: stVal });
    [isAdd ? "comboVarNameInput" : "modalComboVarNameInput", isAdd ? "comboVarStockInput" : "modalComboVarStockInput"].forEach(i => document.getElementById(i).value = "");
    renderComboVarList(mode);
  };
  function renderComboVarList(mode) {
    const arr = mode === "add" ? tempComboVarsAdd : tempComboVarsEdit;
    const el = document.getElementById("tempComboList" + (mode === "add" ? "Add" : "Edit"));
    if (el) el.innerHTML = arr.map((v, i) => `<div class="flex justify-between bg-white border rounded px-2 py-1 text-xs"><span>${escapeHtml(v.name)} (${v.stock})</span><button type="button" onclick="removeComboVar('${mode}', ${i})" class="text-red-600 font-bold">✕</button></div>`).join("");
  }
  window.removeComboVar = (mode, i) => { (mode === "add" ? tempComboVarsAdd : tempComboVarsEdit).splice(i, 1); renderComboVarList(mode); };

  function renderMultiPhotoGrid(mode) {
    const arr = mode === "add" ? addProdPhotos : editProdPhotos;
    const cEl = document.getElementById(mode === "add" ? "addProdPhotoCount" : "modalProdPhotoCount");
    if (cEl) cEl.textContent = `${arr.length} / 4`;
    const gEl = document.getElementById(mode === "add" ? "addProdPhotosGrid" : "modalProdPhotosGrid");
    if (gEl) gEl.innerHTML = arr.map((src, i) => `
      <div class="bg-white border rounded-xl p-1 text-center space-y-1">
        <img src="${escapeHtml(src)}" class="h-12 w-full object-contain" />
        <div class="flex justify-center gap-1">
          <button type="button" onclick="openPhotoCustomizer('${mode}', ${i})" class="bg-blue-100 text-[9px] px-1 rounded">✏️</button>
          <button type="button" onclick="removeMultiPhoto('${mode}', ${i})" class="bg-red-100 text-[9px] px-1 rounded">🗑️</button>
        </div>
      </div>`).join("");
  }
  window.removeMultiPhoto = (mode, i) => { (mode === "add" ? addProdPhotos : editProdPhotos).splice(i, 1); renderMultiPhotoGrid(mode); };
  window.handleAddProductMultiPhoto = (e) => uploadProdMultiPhoto(e, "add");
  window.handleModalProductMultiPhoto = (e) => uploadProdMultiPhoto(e, "edit");
  function uploadProdMultiPhoto(e, mode) {
    const file = e.target.files[0]; e.target.value = "";
    const arr = mode === "add" ? addProdPhotos : editProdPhotos;
    if (!file || arr.length >= 4) return;
    const r = new FileReader();
    r.onload = async (ev) => {
      window.showToast("☁️ Photo upload ho rahi hai...");
      const comp = await M().compressDataUrl(ev.target.result, 550, 0.78);
      arr.push(await M().uploadToCloudinary(comp, "image"));
      renderMultiPhotoGrid(mode);
    };
    r.readAsDataURL(file);
  }
  window.addProductPhotoFromUrl = (mode) => {
    const inp = document.getElementById(mode === "add" ? "pImgUrlInput" : "modalPImgUrlInput");
    const u = (inp?.value || "").trim();
    const arr = mode === "add" ? addProdPhotos : editProdPhotos;
    if (!u || arr.length >= 4) return;
    arr.push(u); inp.value = ""; renderMultiPhotoGrid(mode);
  };

  window.saveProduct = async function () {
    const name = document.getElementById("pName").value.trim();
    const unitType = document.getElementById("pUnitType").value;
    const halfP = Number(document.getElementById("pHalfPrice")?.value || 0);
    const fullP = Number(document.getElementById("pFullPrice")?.value || 0);
    const price = Number(document.getElementById("pPrice").value || halfP || fullP || (tempWeightVarsAdd[0]?.price || 0));
    if (!name || !price) { window.showToast("Product name aur Rate ₹ zaroori hai"); return; }

    const obj = {
      id: "p" + Date.now(), name,
      aliases: document.getElementById("pAliases").value.trim(),
      section: document.getElementById("pSection").value || "daily",
      category: document.getElementById("pCategory").value || "Ration",
      unitType, price,
      mrp: Number(document.getElementById("pMrp").value || price),
      halfPrice: unitType === "plate" ? halfP : 0,
      fullPrice: unitType === "plate" ? fullP : 0,
      stock: Number(document.getElementById("pStock").value ?? 10),
      bonusCoins: Number(document.getElementById("pBonusCoins").value || 0),
      brand: document.getElementById("pBrand").value.trim(),
      spec: document.getElementById("pSpec").value.trim(),
      desc: document.getElementById("pDesc").value.trim(),
      img: addProdPhotos[0] || "", photos: [...addProdPhotos],
      varieties: unitType === "combo" ? [...tempComboVarsAdd] : [],
      variants: unitType === "variants" ? [...tempWeightVarsAdd] : [],
      pinned: false, hidden: false
    };
    sd().products.unshift(obj);
    ["pName", "pAliases", "pPrice", "pMrp", "pStock", "pBonusCoins", "pBrand", "pSpec", "pDesc", "pHalfPrice", "pFullPrice"].forEach(i => { const e = document.getElementById(i); if (e) e.value = ""; });
    addProdPhotos = []; tempWeightVarsAdd = []; tempComboVarsAdd = [];
    renderMultiPhotoGrid("add"); renderWeightVarList("add"); renderComboVarList("add");
    await M().saveProductDocToCloud(obj);
    await M().syncToCloud();
    window.showToast("✅ Product Save Ho Gaya!");
  };

  // Opens In-Place Modal directly (Never scrolls user to top!)
  window.editProduct = function (id) {
    const p = (sd().products || []).find(x => x.id === id);
    if (!p) return;
    document.getElementById("modalEditProdId").value = p.id;
    document.getElementById("modalPName").value = p.name;
    document.getElementById("modalPAliases").value = p.aliases || "";
    const sSel = document.getElementById("modalPSection");
    sSel.innerHTML = (sd().sections || M().DEFAULT_SECTIONS).map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join("");
    sSel.value = p.section || "daily";
    window.onProdSectionChange("edit");
    document.getElementById("modalPCategory").value = p.category || "Ration";
    document.getElementById("modalPUnitType").value = p.unitType || "packet";
    document.getElementById("modalPPrice").value = p.price;
    document.getElementById("modalPMrp").value = p.mrp || p.price;
    document.getElementById("modalPStock").value = p.stock ?? 10;
    document.getElementById("modalPBonusCoins").value = p.bonusCoins || 0;
    document.getElementById("modalPHalfPrice").value = p.halfPrice || "";
    document.getElementById("modalPFullPrice").value = p.fullPrice || "";
    document.getElementById("modalPBrand").value = p.brand || "";
    document.getElementById("modalPSpec").value = p.spec || "";
    document.getElementById("modalPDesc").value = p.desc || "";
    editProdPhotos = (Array.isArray(p.photos) && p.photos.length) ? [...p.photos] : (p.img ? [p.img] : []);
    tempWeightVarsEdit = Array.isArray(p.variants) ? p.variants.map(v => ({ ...v })) : [];
    tempComboVarsEdit = Array.isArray(p.varieties) ? p.varieties.map(v => ({ ...v })) : [];
    window.toggleUnitBuilders("edit");
    renderMultiPhotoGrid("edit"); renderWeightVarList("edit"); renderComboVarList("edit");
    document.getElementById("productEditModal")?.classList.remove("hidden");
  };
  window.closeProductEditModal = () => document.getElementById("productEditModal")?.classList.add("hidden");

  window.saveEditedProductModal = async function () {
    const id = document.getElementById("modalEditProdId").value;
    const p = (sd().products || []).find(x => x.id === id);
    if (!p) return;
    const unitType = document.getElementById("modalPUnitType").value;
    p.name = document.getElementById("modalPName").value.trim() || p.name;
    p.aliases = document.getElementById("modalPAliases").value.trim();
    p.section = document.getElementById("modalPSection").value || "daily";
    p.category = document.getElementById("modalPCategory").value || p.category;
    p.unitType = unitType;
    p.price = Number(document.getElementById("modalPPrice").value || p.price);
    p.mrp = Number(document.getElementById("modalPMrp").value || p.price);
    p.halfPrice = unitType === "plate" ? Number(document.getElementById("modalPHalfPrice").value || 0) : 0;
    p.fullPrice = unitType === "plate" ? Number(document.getElementById("modalPFullPrice").value || 0) : 0;
    p.stock = Number(document.getElementById("modalPStock").value ?? p.stock);
    p.bonusCoins = Number(document.getElementById("modalPBonusCoins").value || 0);
    p.brand = document.getElementById("modalPBrand").value.trim();
    p.spec = document.getElementById("modalPSpec").value.trim();
    p.desc = document.getElementById("modalPDesc").value.trim();
    p.img = editProdPhotos[0] || "";
    p.photos = [...editProdPhotos];
    p.variants = unitType === "variants" ? [...tempWeightVarsEdit] : [];
    p.varieties = unitType === "combo" ? [...tempComboVarsEdit] : [];
    window.closeProductEditModal();
    await M().saveProductDocToCloud(p);
    await M().syncToCloud();
    window.showToast("✅ Product Updated!");
  };

  window.toggleProductPin = async (id) => { const p = sd().products.find(x => x.id === id); if (p) { p.pinned = !p.pinned; await M().saveProductDocToCloud(p); await M().syncToCloud(); window.showToast(p.pinned ? "📌 Product Pinned (Top par dikhega)" : "Unpinned"); } };
  window.toggleProductHide = async (id) => { const p = sd().products.find(x => x.id === id); if (p) { p.hidden = !p.hidden; await M().saveProductDocToCloud(p); await M().syncToCloud(); } };
  window.deleteProduct = (id) => {
    if (st().staffSession?.role !== "admin") return;
    window.openConfirmModal("Is product ko delete karein?", async () => {
      sd().products = sd().products.filter(x => x.id !== id);
      try { await M().fb.deleteDoc(M().fb.doc(M().fb.db, "sukrauli_store", "prod_" + id)); } catch (e) {}
      await M().syncToCloud();
    });
  };

  window.toggleBulkEditMode = () => {
    bulkEditActive = !bulkEditActive;
    document.getElementById("prodAddEditForm")?.classList.toggle("hidden", bulkEditActive);
    document.getElementById("bulkSaveBanner")?.classList.toggle("hidden", !bulkEditActive);
    document.getElementById("bulkEditBtn").textContent = bulkEditActive ? "✕ Close Bulk Edit" : "⚡ Bulk Rate/Stock";
    window.refreshAllUI();
  };
  window.saveBulkProducts = async () => {
    for (const p of (sd().products || [])) {
      const prEl = document.getElementById("bulkPr_" + p.id);
      const stEl = document.getElementById("bulkSt_" + p.id);
      let ch = false;
      if (prEl && Number(prEl.value) !== p.price) { p.price = Math.max(1, Number(prEl.value || p.price)); ch = true; }
      if (stEl && Number(stEl.value) !== p.stock) { p.stock = Math.max(0, Number(stEl.value ?? p.stock)); ch = true; }
      if (ch) await M().saveProductDocToCloud(p, false);
    }
    await M().syncToCloud();
    window.showToast("⚡ Sabhi Rate aur Stock Save Ho Gaye!");
  };

  // ==================== PHOTO CUSTOMIZER ====================
  window.openPhotoCustomizer = function (mode, idx) {
    const arr = mode === "add" ? addProdPhotos : editProdPhotos;
    const src = arr[idx];
    if (!src) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      customImgState = { sourceObj: img, rotation: 0, zoom: 1, mode, idx };
      document.getElementById("custZoomRange").value = 1;
      window.renderCustomCanvas();
      document.getElementById("imageCustomizerModal")?.classList.remove("hidden");
    };
    img.src = src;
  };
  window.rotateCustomImage = () => { customImgState.rotation = (customImgState.rotation + 90) % 360; window.renderCustomCanvas(); };
  window.renderCustomCanvas = () => {
    const img = customImgState.sourceObj; if (!img) return;
    const zoom = Number(document.getElementById("custZoomRange").value || 1);
    const canvas = document.getElementById("imgCustomCanvas");
    canvas.width = 360; canvas.height = 360;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 360, 360);
    ctx.save(); ctx.translate(180, 180); ctx.rotate((customImgState.rotation * Math.PI) / 180);
    const scale = Math.min(360 / img.width, 360 / img.height) * zoom;
    ctx.drawImage(img, -img.width * scale / 2, -img.height * scale / 2, img.width * scale, img.height * scale);
    ctx.restore();
  };
  window.applyCustomImage = async () => {
    const canvas = document.getElementById("imgCustomCanvas");
    const url = await M().uploadToCloudinary(canvas.toDataURL("image/jpeg", 0.78), "image");
    const arr = customImgState.mode === "add" ? addProdPhotos : editProdPhotos;
    arr[customImgState.idx] = url;
    renderMultiPhotoGrid(customImgState.mode);
    window.closeImageCustomizer();
  };
  window.closeImageCustomizer = () => document.getElementById("imageCustomizerModal")?.classList.add("hidden");

  // ==================== SECTIONS, MIXED RULE, ZONES & SHOP GPS ====================
  window.handleSectionPhotoUpload = function (event, targetId) {
    const file = event.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = async (ev) => {
      window.showToast("☁️ Photo upload ho rahi hai...");
      const comp = await M().compressDataUrl(ev.target.result, 320, 0.8);
      const inp = document.getElementById(targetId);
      if (inp) inp.value = await M().uploadToCloudinary(comp, "image");
      window.showToast("✅ Photo Ready!");
    };
    r.readAsDataURL(file);
  };

  window.captureShopGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(async (pos) => {
      sd().settings.shopLat = pos.coords.latitude;
      sd().settings.shopLng = pos.coords.longitude;
      await M().saveSettingsToCloud();
      window.showToast("📍 Dukaan Ki GPS Location Lock Ho Gayi!");
    }, () => window.showToast("⚠️ GPS allow karein"), { enableHighAccuracy: true });
  };

  window.addNewMainSection = async () => {
    const name = document.getElementById("newSecName").value.trim();
    if (!name) return;
    sd().sections.push({
      id: "sec_" + Date.now(), name, sub: "Custom Section",
      theme: document.getElementById("newSecTheme").value || "sky",
      img: document.getElementById("newSecImgUrl").value.trim(),
      active: true,
      minOrder: Number(document.getElementById("newSecMinOrd").value || 49),
      charge: Number(document.getElementById("newSecCharge").value || 10),
      freeAbove: Number(document.getElementById("newSecFreeAbove").value || 99),
      deliveryTime: "20 minutes"
    });
    ["newSecName", "newSecMinOrd", "newSecCharge", "newSecFreeAbove", "newSecImgUrl"].forEach(i => document.getElementById(i).value = "");
    await M().syncToCloud();
    window.showToast("✅ Section Added!");
  };

  window.editMainSection = async (secId) => {
    const sec = (sd().sections || []).find(s => s.id === secId);
    if (!sec) return;
    const newName = prompt("Section ka Naam:", sec.name);
    if (newName && newName.trim()) sec.name = newName.trim();
    const minO = prompt("Minimum Order ₹:", sec.minOrder ?? 49);
    if (minO !== null && minO !== "") sec.minOrder = Number(minO);
    const chg = prompt("Delivery Charge ₹:", sec.charge ?? 9);
    if (chg !== null && chg !== "") sec.charge = Number(chg);
    const freeA = prompt("Free Delivery Above ₹:", sec.freeAbove ?? 99);
    if (freeA !== null && freeA !== "") sec.freeAbove = Number(freeA);
    await M().syncToCloud();
    window.showToast("✅ Section Updated!");
  };

  window.deleteMainSection = (secId) => {
    if (sd().sections.length <= 1) return;
    window.openConfirmModal("Is section ko delete karein?", async () => {
      sd().sections = sd().sections.filter(s => s.id !== secId);
      await M().syncToCloud();
    });
  };

  window.toggleMainSectionActive = async (secId) => {
    const sec = (sd().sections || []).find(s => s.id === secId);
    if (sec) { sec.active = sec.active === false; await M().syncToCloud(); }
  };

  window.saveMixedRuleSettings = async () => {
    sd().settings.mixedMinOrder = Number(document.getElementById("setMixedMinOrder").value || 60);
    sd().settings.mixedCharge = Number(document.getElementById("setMixedCharge").value || 12);
    sd().settings.mixedFreeAbove = Number(document.getElementById("setMixedFreeAbove").value || 129);
    await M().saveSettingsToCloud();
    window.showToast("🔀 Mixed Order Rule Saved!");
  };

  window.saveDeliveryZone = async () => {
    const id = document.getElementById("editZoneId").value || ("z" + Date.now());
    const name = document.getElementById("zName").value.trim();
    if (!name) return;
    const obj = {
      id, name,
      deliveryTime: document.getElementById("zDeliveryTime").value.trim() || "20 minutes",
      maxKm: Number(document.getElementById("zMaxKm").value || 2),
      minOrder: Number(document.getElementById("zMinOrder").value || 49),
      charge: Number(document.getElementById("zCharge").value || 0),
      freeAbove: Number(document.getElementById("zFreeAbove").value || 99)
    };
    const idx = sd().deliveryZones.findIndex(z => z.id === id);
    if (idx >= 0) sd().deliveryZones[idx] = obj; else sd().deliveryZones.push(obj);
    ["editZoneId", "zName", "zDeliveryTime", "zMaxKm", "zMinOrder", "zCharge", "zFreeAbove"].forEach(i => document.getElementById(i).value = "");
    await M().syncToCloud();
    window.showToast("🚚 Area Rule Saved!");
  };

  window.editDeliveryZone = (id) => {
    const z = (sd().deliveryZones || []).find(x => x.id === id); if (!z) return;
    document.getElementById("editZoneId").value = z.id;
    document.getElementById("zName").value = z.name;
    document.getElementById("zDeliveryTime").value = z.deliveryTime || "20 minutes";
    document.getElementById("zMaxKm").value = z.maxKm || 2;
    document.getElementById("zMinOrder").value = z.minOrder || 0;
    document.getElementById("zCharge").value = z.charge || 0;
    document.getElementById("zFreeAbove").value = z.freeAbove || 99;
  };

  window.deleteDeliveryZone = (id) => {
    if (sd().deliveryZones.length <= 1) return;
    window.openConfirmModal("Area rule delete karein?", async () => {
      sd().deliveryZones = sd().deliveryZones.filter(z => z.id !== id);
      await M().syncToCloud();
    });
  };

  // ==================== CATEGORIES (SECTION-WISE + PHOTO + EDIT + DELETE + UP/DOWN) ====================
  window.addCategory = async () => {
    const name = document.getElementById("newCatInput").value.trim();
    const sec = document.getElementById("newCatSection").value || "daily";
    const img = document.getElementById("newCatImgUrl").value.trim();
    if (!name) return;
    if (!sd().categories.includes(name)) sd().categories.push(name);
    sd().categoryMeta = sd().categoryMeta || {};
    sd().categoryMeta[name] = { section: sec, img };
    ["newCatInput", "newCatImgUrl"].forEach(i => document.getElementById(i).value = "");
    await M().syncToCloud();
    window.showToast("📂 Category Added!");
  };

  window.moveCategory = async (name, dir) => {
    const idx = sd().categories.indexOf(name);
    const target = idx + dir;
    if (idx <= 0 || target <= 0 || target >= sd().categories.length) return;
    const tmp = sd().categories[target];
    sd().categories[target] = sd().categories[idx];
    sd().categories[idx] = tmp;
    await M().syncToCloud();
  };

  window.editCategory = async (oldName) => {
    const next = prompt("Category ka naya naam:", oldName);
    if (next && next.trim() && next.trim() !== oldName) {
      const idx = sd().categories.indexOf(oldName);
      if (idx >= 0) sd().categories[idx] = next.trim();
      sd().categoryMeta = sd().categoryMeta || {};
      sd().categoryMeta[next.trim()] = sd().categoryMeta[oldName] || { section: "daily", img: "" };
      delete sd().categoryMeta[oldName];
      for (const p of (sd().products || [])) {
        if (p.category === oldName) { p.category = next.trim(); await M().saveProductDocToCloud(p, false); }
      }
    }
    const newImg = prompt("Category Photo URL (Khali chhodein agar nahi badalna):", sd().categoryMeta?.[next?.trim() || oldName]?.img || "");
    if (newImg !== null) {
      const key = next?.trim() || oldName;
      sd().categoryMeta[key] = sd().categoryMeta[key] || { section: "daily", img: "" };
      sd().categoryMeta[key].img = newImg.trim();
    }
    await M().syncToCloud();
    window.showToast("✅ Category Updated!");
  };

  window.removeCategory = (name) => {
    if (name === "All") return;
    window.openConfirmModal(`Delete category "${name}"?`, async () => {
      sd().categories = sd().categories.filter(c => c !== name);
      await M().syncToCloud();
    });
  };

  // ==================== HERO BACKDROP & SECTION-WISE MID BANNERS ====================
  window.toggleHeroEnabled = async () => {
    sd().settings.heroEnabled = sd().settings.heroEnabled === false;
    await M().saveSettingsToCloud();
  };

  window.handleHeroMediaUpload = function (event) {
    const file = event.target.files[0]; if (!file) return;
    const isVid = file.type.startsWith("video/");
    if (isVid) {
      document.getElementById("setHeroMediaType").value = "video";
      window.showToast("🎬 Hero video auto-compress ho rahi hai...");
      M().uploadToCloudinary(file, "video").then(url => {
        document.getElementById("setHeroMediaUrl").value = url;
        window.showToast("✅ Video Ready! Save Hero Theme dabayein");
      });
    } else {
      document.getElementById("setHeroMediaType").value = "image";
      const r = new FileReader();
      r.onload = async (ev) => {
        const comp = await M().compressDataUrl(ev.target.result, 720, 0.8);
        document.getElementById("setHeroMediaUrl").value = await M().uploadToCloudinary(comp, "image");
        window.showToast("✅ Photo Ready! Save Hero Theme dabayein");
      };
      r.readAsDataURL(file);
    }
  };

  window.saveHeroBackdropSettings = async () => {
    const s = sd().settings;
    s.heroTheme = document.getElementById("setHeroTheme").value || "winter";
    s.heroMediaType = document.getElementById("setHeroMediaType").value || "image";
    s.heroMediaUrl = document.getElementById("setHeroMediaUrl").value.trim();
    s.heroPosterUrl = s.heroMediaType === "video" ? M().getVideoPosterUrl(s.heroMediaUrl) : s.heroMediaUrl;
    await M().saveSettingsToCloud();
    window.showToast("🌤️ Top Hero Theme Saved!");
  };

  window.clearHeroMedia = async () => {
    sd().settings.heroMediaUrl = "";
    sd().settings.heroPosterUrl = "";
    document.getElementById("setHeroMediaUrl").value = "";
    await M().saveSettingsToCloud();
    window.showToast("🗑️ Hero Media Hataya Gaya");
  };

  window.previewBannerBoxSize = () => {
    const h = document.getElementById("setBannerHeight").value;
    const w = document.getElementById("setBannerWidth").value;
    document.getElementById("bannerHeightValLabel").textContent = h + "px";
    document.getElementById("bannerWidthValLabel").textContent = w + "%";
  };

  window.saveBanner = async () => {
    const id = document.getElementById("editBannerId").value || ("b" + Date.now());
    const obj = {
      id,
      section: document.getElementById("bSection").value || "ALL",
      position: document.getElementById("bPosition").value || "mid1",
      title: document.getElementById("bTitle").value.trim(),
      img: document.getElementById("bImg").value.trim()
    };
    if (!obj.img && !obj.title) return;
    sd().settings.bannerHeight = Number(document.getElementById("setBannerHeight").value || 136);
    sd().settings.bannerWidth = Number(document.getElementById("setBannerWidth").value || 100);
    const idx = sd().banners.findIndex(x => x.id === id);
    if (idx >= 0) sd().banners[idx] = obj; else sd().banners.unshift(obj);
    ["editBannerId", "bTitle", "bImg"].forEach(i => document.getElementById(i).value = "");
    await M().saveBannerDocToCloud(obj);
    await M().saveSettingsToCloud();
    await M().syncToCloud();
    window.showToast("🖼️ Mid Banner Saved!");
  };

  window.editBanner = (id) => {
    const b = (sd().banners || []).find(x => x.id === id); if (!b) return;
    document.getElementById("editBannerId").value = b.id;
    document.getElementById("bSection").value = b.section || "ALL";
    document.getElementById("bPosition").value = b.position || "mid1";
    document.getElementById("bTitle").value = b.title || "";
    document.getElementById("bImg").value = b.img || "";
  };

  window.deleteBanner = (id) => window.openConfirmModal("Banner delete karein?", async () => {
    sd().banners = sd().banners.filter(b => b.id !== id);
    await M().syncToCloud();
  });

  // ==================== SHELVES, COUPONS, HISAB, POS & KHATA ====================
  window.saveHomeShelf = async () => {
    const id = document.getElementById("editShelfId").value || ("sh" + Date.now());
    const title = document.getElementById("shTitle").value.trim();
    if (!title) return;
    const obj = {
      id, title,
      section: document.getElementById("shSection").value || "ALL",
      category: document.getElementById("shCategory").value || "All",
      position: document.getElementById("shPosition").value || "top",
      bgTheme: document.getElementById("shBgTheme").value || "emerald",
      sortBy: document.getElementById("shSortBy").value || "discount"
    };
    const idx = (sd().shelves || []).findIndex(x => x.id === id);
    if (idx >= 0) sd().shelves[idx] = obj; else sd().shelves.push(obj);
    ["editShelfId", "shTitle"].forEach(i => document.getElementById(i).value = "");
    await M().syncToCloud();
    window.showToast("🎨 Shelf Saved!");
  };
  window.deleteHomeShelf = (id) => window.openConfirmModal("Shelf delete karein?", async () => { sd().shelves = (sd().shelves || []).filter(x => x.id !== id); await M().syncToCloud(); });

  window.saveCoupon = async () => {
    const id = document.getElementById("editCouponId").value || ("cp" + Date.now());
    const code = document.getElementById("cpCode").value.trim().toUpperCase();
    if (!code) return;
    const obj = {
      id, code,
      type: document.getElementById("cpType").value,
      value: Number(document.getElementById("cpValue").value || 0),
      minOrder: Number(document.getElementById("cpMinOrder").value || 0),
      minItems: Number(document.getElementById("cpMinItems").value || 0),
      giftName: document.getElementById("cpGiftName").value.trim(),
      oneTimeOnly: Boolean(document.getElementById("cpOneTimeOnly").checked),
      firstOrderOnly: Boolean(document.getElementById("cpFirstOrderOnly").checked),
      influencerName: document.getElementById("cpInfluencerName").value.trim(),
      active: true
    };
    const idx = sd().coupons.findIndex(c => c.id === id);
    if (idx >= 0) sd().coupons[idx] = obj; else sd().coupons.unshift(obj);
    ["editCouponId", "cpCode", "cpValue", "cpMinOrder", "cpMinItems", "cpGiftName", "cpInfluencerName"].forEach(i => document.getElementById(i).value = "");
    document.getElementById("cpOneTimeOnly").checked = false;
    document.getElementById("cpFirstOrderOnly").checked = false;
    await M().syncToCloud();
    window.showToast("🎟️ Coupon Saved!");
  };
  window.deleteCoupon = (id) => window.openConfirmModal("Coupon delete karein?", async () => { sd().coupons = sd().coupons.filter(c => c.id !== id); await M().syncToCloud(); });

  window.addPosItem = () => {
    const pid = document.getElementById("posProdSelect").value;
    const qty = Math.max(1, Number(document.getElementById("posQtyInput").value || 1));
    const p = (sd().products || []).find(x => x.id === pid);
    if (!p) return;
    posCart.push({ prodId: p.id, name: p.name, qty, price: Math.round(p.price * qty) });
    renderPosCart();
  };
  function renderPosCart() {
    document.getElementById("posTotalLabel").textContent = `₹${posCart.reduce((s, x) => s + x.price, 0)}`;
    document.getElementById("posCartBox").innerHTML = posCart.map((it, i) => `<div class="flex justify-between bg-gray-50 px-2 py-1 rounded border"><span>${escapeHtml(it.name)} x${it.qty} = <b>₹${it.price}</b></span><button type="button" onclick="posCart.splice(${i},1); renderPosCart()" class="text-red-600 font-bold">✕</button></div>`).join("");
  }
  window.completePosSale = async () => {
    if (!posCart.length) return;
    const total = posCart.reduce((s, x) => s + x.price, 0);
    for (const it of posCart) {
      const p = (sd().products || []).find(x => x.id === it.prodId);
      if (p) { p.stock = Math.max(0, Number(p.stock || 0) - it.qty); await M().saveProductDocToCloud(p, false); }
    }
    sd().posSales.unshift({ id: "POS" + Date.now(), custName: document.getElementById("posCustName").value.trim() || "Walk-in", items: [...posCart], total, payMode: document.getElementById("posPayMode").value, dateStr: new Date().toISOString().slice(0, 10) });
    posCart = []; document.getElementById("posCustName").value = ""; renderPosCart();
    await M().syncToCloud();
    window.showToast("🧾 Walk-in Bill Saved!");
  };

  window.saveKhataEntry = async () => {
    const name = document.getElementById("khName").value.trim();
    const amount = Number(document.getElementById("khAmount").value || 0);
    if (!name || !amount) return;
    sd().khata.unshift({ id: "kh" + Date.now(), name, mobile: document.getElementById("khMobile").value.trim(), type: document.getElementById("khType").value, amount, note: document.getElementById("khNote").value.trim(), time: new Date().toLocaleDateString("en-IN") });
    ["khName", "khMobile", "khAmount", "khNote"].forEach(i => document.getElementById(i).value = "");
    await M().syncToCloud();
    window.showToast("📒 Khata Saved!");
  };

  // ==================== CUSTOMERS (NEW RED MARK + UNIFIED HELP/SUGGESTION + PERSONAL OFFERS) ====================
  window.setAdminCustFilter = (f) => {
    st().adminCustFilter = f;
    document.querySelectorAll(".cust-filter-btn").forEach(b => {
      const act = b.getAttribute("data-cfilter") === f;
      b.classList.toggle("bg-gray-900", act); b.classList.toggle("text-white", act);
      b.classList.toggle("bg-gray-100", !act); b.classList.toggle("text-gray-700", !act);
    });
    window.refreshAllUI();
  };

  window.sendWhatsAppVerifyPin = function (mobile) {
    const c = sd().customers?.[mobile]; if (!c) return;
    const msg = `Namaste *${c.name}*,\n${sd().settings?.appName || "Daily Avenue"} par aapka Blue Tick PIN hai: *${c.pin}*`;
    window.open(`https://wa.me/91${mobile}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  window.openDpZoomModal = function (src, name) {
    if (!src) return;
    document.getElementById("dpZoomImg").src = src;
    document.getElementById("dpZoomCaption").textContent = name || "";
    document.getElementById("dpZoomModal")?.classList.remove("hidden");
  };
  window.closeDpZoomModal = () => document.getElementById("dpZoomModal")?.classList.add("hidden");

  window.openAdminChat = async function (mobile) {
    activeChatMobile = mobile;
    const c = sd().customers?.[mobile];
    if (!c) return;

    // Clear New Customer Red Mark as soon as Admin views them!
    if (c.isSeenByAdmin === false) {
      c.isSeenByAdmin = true;
      await M().saveCustomerToCloud(c);
    }

    document.getElementById("admChatTitle").innerHTML = `${escapeHtml(c.name)} ${c.verified ? M().VERIFIED_TICK_SVG : ""}`;
    document.getElementById("admCustomerInfoCard").innerHTML = `
      <div class="flex items-center gap-3">
        ${c.dp ? `<img onclick="openDpZoomModal('${escapeHtml(c.dp)}', '${escapeHtml(c.name)}')" src="${escapeHtml(c.dp)}" class="w-14 h-14 rounded-full object-cover border-2 border-emerald-600 cursor-pointer shrink-0" />` : `<div class="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center text-xl shrink-0">👤</div>`}
        <div class="min-w-0 flex-1 space-y-1">
          <p class="font-extrabold text-sm flex items-center gap-1">${escapeHtml(c.name)} ${c.verified ? M().VERIFIED_TICK_SVG : ""} • <a href="tel:${c.mobile}" class="underline text-blue-700">${c.mobile}</a></p>
          <p class="text-gray-600">📍 ${escapeHtml(c.address || "-")} • 🪙 ${c.coins || 0} Coins • 💳 ₹${c.martCash || 0}</p>
          <div class="flex flex-wrap gap-1.5 pt-0.5">
            <button type="button" onclick="sendWhatsAppVerifyPin('${c.mobile}')" class="bg-sky-600 text-white text-[10px] font-bold px-2 py-1 rounded-lg">☑️ PIN (${c.pin})</button>
            <button type="button" onclick="toggleAdminVerifyCustomer('${c.mobile}')" class="bg-emerald-600 text-white text-[10px] font-bold px-2 py-1 rounded-lg">${c.verified ? 'Remove Tick' : 'Direct Blue Tick'}</button>
            <button type="button" onclick="toggleBlockCustomer('${c.mobile}')" class="bg-red-100 text-red-700 text-[10px] font-bold px-2 py-1 rounded-lg">${c.blocked ? 'Unblock' : '🚫 Block'}</button>
          </div>
        </div>
      </div>`;

    document.getElementById("admCustActiveOffersList").innerHTML = (c.personalOffers || []).map(of => `
      <div class="bg-white border rounded-xl p-2 flex justify-between items-center text-[11px]">
        <span><b>${escapeHtml(of.title)}</b> (${of.type} ${of.used ? '[Used]' : '[Active]'})</span>
        <button type="button" onclick="deleteCustomerPersonalOffer('${c.mobile}', '${of.id}')" class="text-red-600 font-bold">Del</button>
      </div>`).join("");

    document.getElementById("admChatMessages").innerHTML = (c.chat || []).map(m => `
      <div class="p-2 rounded-xl text-xs max-w-[82%] ${m.sender === 'admin' ? 'bg-emerald-600 text-white ml-auto' : 'bg-white border'}">
        ${m.sender !== "admin" ? `<span class="inline-block text-[9px] font-extrabold px-1.5 py-0.5 rounded mb-0.5 ${m.kind === 'suggestion' ? 'bg-amber-100 text-amber-900' : 'bg-blue-100 text-blue-900'}">${m.kind === 'suggestion' ? '💡 Suggestion' : '💬 Help'}</span>` : ""}
        <p>${escapeHtml(m.text)}</p>
      </div>`).join("") || `<p class="text-xs text-gray-400 text-center py-6">Abhi koi message ya suggestion nahi hai</p>`;

    document.getElementById("adminChatModal")?.classList.remove("hidden");
    window.refreshAllUI();
  };
  window.closeAdminChatModal = () => { activeChatMobile = null; document.getElementById("adminChatModal")?.classList.add("hidden"); };

  window.toggleAdminVerifyCustomer = async (mob) => { const c = sd().customers[mob]; if (c) { c.verified = !c.verified; await M().saveCustomerToCloud(c); window.openAdminChat(mob); } };
  window.toggleBlockCustomer = async (mob) => {
    const c = sd().customers[mob]; if (!c) return;
    c.blocked = !c.blocked;
    sd().blockedDevices = sd().blockedDevices || {};
    if (c.blocked && c.lastDeviceFp) sd().blockedDevices[c.lastDeviceFp] = mob;
    await M().saveCustomerToCloud(c);
    window.openAdminChat(mob);
  };

  window.saveCustomerPersonalOffer = async () => {
    if (!activeChatMobile) return;
    const c = sd().customers[activeChatMobile]; if (!c) return;
    const type = document.getElementById("admOfferType").value;
    const title = document.getElementById("admOfferTitle").value.trim() || "Special Offer";
    const value = Number(document.getElementById("admOfferValue").value || 0);
    const minOrder = Number(document.getElementById("admOfferMinOrder").value || 0);
    if (type === "mart_cash") {
      if (value <= 0) return;
      c.martCash = Number(c.martCash || 0) + value;
    } else {
      c.personalOffers = Array.isArray(c.personalOffers) ? c.personalOffers : [];
      c.personalOffers.unshift({ id: "OFR" + Date.now(), type, title, value, minOrder, used: false });
    }
    ["admOfferTitle", "admOfferValue", "admOfferMinOrder"].forEach(i => document.getElementById(i).value = "");
    await M().saveCustomerToCloud(c);
    window.openAdminChat(activeChatMobile);
    window.showToast("🎁 Personal Offer Saved!");
  };
  window.deleteCustomerPersonalOffer = async (mob, oid) => {
    const c = sd().customers[mob]; if (!c) return;
    c.personalOffers = (c.personalOffers || []).filter(x => x.id !== oid);
    await M().saveCustomerToCloud(c);
    window.openAdminChat(mob);
  };

  window.giveCustomerBonusCoins = async () => {
    if (!activeChatMobile) return;
    const c = sd().customers[activeChatMobile]; if (!c) return;
    const amt = Math.round(Number(document.getElementById("admBonusCoinAmt").value || 0));
    const reason = document.getElementById("admBonusCoinReason").value.trim() || "Admin Bonus";
    if (!amt) return;
    c.coins = Math.max(0, Number(c.coins || 0) + amt);
    c.coinHistory = Array.isArray(c.coinHistory) ? c.coinHistory : [];
    c.coinHistory.unshift({ delta: amt, reason, time: new Date().toLocaleDateString("en-IN") });
    document.getElementById("admBonusCoinAmt").value = ""; document.getElementById("admBonusCoinReason").value = "";
    await M().saveCustomerToCloud(c);
    window.openAdminChat(activeChatMobile);
    window.showToast(`🪙 ${amt} Coins Jama Ho Gaye!`);
  };

  window.sendAdminReply = async () => {
    if (!activeChatMobile) return;
    const inp = document.getElementById("admChatInput"); const text = inp.value.trim(); if (!text) return;
    const c = sd().customers[activeChatMobile];
    c.chat = Array.isArray(c.chat) ? c.chat : [];
    c.chat.push({ sender: "admin", text, time: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) });
    c.unreadCustomer = true; inp.value = "";
    await M().saveCustomerToCloud(c);
    window.openAdminChat(activeChatMobile);
  };

  // ==================== STAFF ACCESS (ALL 12 PERMISSIONS + 1-CLICK REMOVE) & RIDERS ====================
  window.saveDynamicStaff = async () => {
    const name = document.getElementById("stfName").value.trim();
    const id = document.getElementById("stfId").value.trim();
    const pin = document.getElementById("stfPin").value.trim();
    if (!name || !id || !pin) { window.showToast("Naam, ID aur PIN teeno zaroori hain"); return; }

    const perms = {};
    (M().STAFF_PERMISSIONS_LIST || []).forEach(pm => {
      perms[pm.key] = Boolean(document.getElementById("permChk_" + pm.key)?.checked);
    });
    sd().staffMembers = Array.isArray(sd().staffMembers) ? sd().staffMembers : [];
    sd().staffMembers.push({ id, name, pin, perms });
    ["stfName", "stfId", "stfPin"].forEach(i => document.getElementById(i).value = "");
    await M().syncToCloud();
    window.showToast("👥 Staff Access Saved!");
  };

  window.deleteDynamicStaff = (id) => {
    window.openConfirmModal("Is Staff ka access turant hatayein?", async () => {
      sd().staffMembers = (sd().staffMembers || []).filter(x => String(x.id) !== String(id));
      await M().syncToCloud();
      window.showToast("🔒 Staff Access Turant Hata Diya Gaya!");
    });
  };

  window.saveDeliveryBoy = async () => {
    const name = document.getElementById("dbName").value.trim();
    const phone = document.getElementById("dbPhone").value.trim();
    const pin = document.getElementById("dbPin").value.trim();
    if (!name || !pin) return;
    sd().deliveryPartners.push({ id: "db" + Date.now(), name, phone, pin });
    ["dbName", "dbPhone", "dbPin"].forEach(i => document.getElementById(i).value = "");
    await M().syncToCloud();
    window.showToast("🛵 Rider Added!");
  };
  window.deleteDeliveryBoy = (id) => window.openConfirmModal("Rider hatayein?", async () => { sd().deliveryPartners = sd().deliveryPartners.filter(d => d.id !== id); await M().syncToCloud(); });

  // ==================== SETTINGS, BROADCAST PUSH & BACKUP ====================
  window.toggleStoreOpen = async () => { sd().settings.storeOpen = sd().settings.storeOpen === false; await M().saveSettingsToCloud(); };
  window.toggleFastFoodOpen = async () => { sd().settings.fastFoodOpen = sd().settings.fastFoodOpen === false; await M().saveSettingsToCloud(); };
  window.toggleReferEnabled = async () => { sd().settings.referEnabled = sd().settings.referEnabled === false; await M().saveSettingsToCloud(); };

  window.addFamilyCombo = async () => {
    const title = document.getElementById("cbTitle").value.trim();
    const section = document.getElementById("cbSection").value || "daily";
    const price = Number(document.getElementById("cbPrice").value || 0);
    const mrp = Number(document.getElementById("cbMrp").value || price);
    if (!title || !price) return;
    sd().combos.push({ id: "cb_" + Date.now(), title, section, price, mrp });
    ["cbTitle", "cbPrice", "cbMrp"].forEach(i => document.getElementById(i).value = "");
    await M().syncToCloud();
  };
  window.deleteFamilyCombo = async (id) => { sd().combos = (sd().combos || []).filter(c => c.id !== id); await M().syncToCloud(); };

  window.saveAdminSettings = async () => {
    const s = sd().settings;
    s.appName = document.getElementById("setAppName").value.trim() || "Daily Avenue";
    s.defaultDeliveryTime = document.getElementById("setDefaultDeliveryTime").value.trim() || "20 minutes";
    s.phone = document.getElementById("setPhone").value.trim();
    s.upi = document.getElementById("setUpi").value.trim();
    s.upiQr = document.getElementById("setUpiQr").value.trim();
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

  window.enableStaffPushAlerts = async (role) => {
    const pid = role === "delivery" ? (st().staffSession?.partnerId || "default") : "";
    await M().registerFcmToken(role, pid, false);
  };

  window.sendAdminBroadcastPush = async () => {
    const title = document.getElementById("bcTitleInput").value.trim();
    const message = document.getElementById("bcMsgInput").value.trim();
    if (!title || !message) { window.showToast("Heading aur Message dono likhein"); return; }
    window.showToast("🚀 Sabhi customers ko notification bhej raha hai...");
    const res = await M().sendPushAlert({ target: "broadcast", title, message, url: "/" });
    if (res?.ok) {
      document.getElementById("bcTitleInput").value = "";
      document.getElementById("bcMsgInput").value = "";
      window.showToast(`✅ Broadcast Bhej Diya! (${res.sent || 0} phones par gaya)`);
    } else window.showToast("⚠️ Netlify deploy ke baad push live hoga");
  };

  window.changeAdminPasswordSecure = async () => {
    const oldP = document.getElementById("oldPassInput").value.trim();
    const newP = document.getElementById("newPassInput").value.trim();
    if (oldP !== sd().settings.adminPassword || newP.length < 4) { window.showToast("❌ Purana password galat ya chhota hai"); return; }
    sd().settings.adminPassword = newP;
    document.getElementById("oldPassInput").value = ""; document.getElementById("newPassInput").value = "";
    await M().saveSettingsToCloud();
    window.showToast("🔑 Password Updated!");
  };

  window.downloadStoreBackup = () => {
    const blob = new Blob([JSON.stringify(sd(), null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `daily-avenue-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  };

  // ==================== DELIVERY PARTNER PANEL ====================
  window.setDeliveryTab = (t) => {
    st().currentDeliveryTab = t;
    document.getElementById("deliveryOrdersList")?.classList.toggle("hidden", t !== "active");
    document.getElementById("deliveryHistoryList")?.classList.toggle("hidden", t !== "history");
    document.getElementById("delTabActive").className = t === "active" ? "bg-gray-900 text-white text-xs font-extrabold py-2 rounded-xl" : "bg-gray-100 text-gray-700 text-xs font-extrabold py-2 rounded-xl";
    document.getElementById("delTabHistory").className = t === "history" ? "bg-gray-900 text-white text-xs font-extrabold py-2 rounded-xl" : "bg-gray-100 text-gray-700 text-xs font-extrabold py-2 rounded-xl";
  };

  window.openDeliveryQrModal = () => {
    const qr = sd().settings?.upiQr || "";
    const img = document.getElementById("delModalQrImg");
    if (qr && img) { img.src = qr; img.classList.remove("hidden"); }
    document.getElementById("delModalUpiId").textContent = sd().settings?.upi || "UPI QR";
    document.getElementById("deliveryQrModal")?.classList.remove("hidden");
  };
  window.closeDeliveryQrModal = () => document.getElementById("deliveryQrModal")?.classList.add("hidden");

  window.completeDeliveryWithOtp = async (orderId) => {
    const o = (sd().orders || []).find(x => x.id === orderId); if (!o) return;
    if (sd().settings?.deliveryOtpEnabled !== false && !o.otpBypassed && o.deliveryOtp) {
      const inp = document.getElementById("delOtpInp_" + orderId)?.value.trim();
      if (inp !== String(o.deliveryOtp)) { window.showToast("❌ Galat 4-Digit Delivery OTP!"); return; }
    }
    await window.updateOrderStatus(orderId, "Delivered");
  };

  window.Marto.refreshDeliveryUI = function () {
    if (st().currentAppMode !== "delivery") return;
    const pid = st().staffSession?.partnerId;
    const allOrds = (sd().orders || []).filter(o => !pid || pid === "default" || !o.deliveryBoyId || o.deliveryBoyId === pid);
    const activeOrds = allOrds.filter(o => ["Accepted", "Packed", "Out for Delivery"].includes(o.status));
    const histOrds = allOrds.filter(o => o.status === "Delivered");
    const todayIso = new Date().toISOString().slice(0, 10);
    const todayDel = histOrds.filter(o => o.dateStr === todayIso);
    const cashSum = todayDel.filter(o => o.payment.includes("Cash")).reduce((a, o) => a + Number(o.total || 0), 0);

    document.getElementById("deliveryCashTotalVal").textContent = `₹${cashSum}`;
    document.getElementById("deliveryDeliveredCountVal").textContent = `${todayDel.length} Delivered Today`;

    document.getElementById("deliveryOrdersList").innerHTML = activeOrds.map(o => `
      <div class="bg-white rounded-2xl p-3 border space-y-2">
        <div class="flex justify-between font-extrabold text-xs"><span>${o.id} • ${escapeHtml(o.customerName)}</span><span class="text-emerald-700">₹${o.total} (${o.payment})</span></div>
        <p class="text-[11px] text-gray-600">📍 ${escapeHtml(o.address)} • <a href="tel:${o.mobile}" class="underline text-blue-700">${o.mobile}</a></p>
        <div class="flex gap-1.5">
          ${o.locationUrl ? `<a href="${escapeHtml(o.locationUrl)}" target="_blank" class="bg-blue-600 text-white text-[11px] font-bold px-3 py-1.5 rounded-xl">🗺️ Map</a>` : ""}
          ${sd().settings?.deliveryOtpEnabled !== false && !o.otpBypassed ? `<input id="delOtpInp_${o.id}" type="tel" maxlength="4" placeholder="OTP" class="w-20 border rounded-xl px-2 text-xs font-extrabold text-center" />` : ""}
          <button type="button" onclick="completeDeliveryWithOtp('${o.id}')" class="flex-1 bg-emerald-600 text-white text-xs font-extrabold py-2 rounded-xl">✅ Delivered</button>
        </div>
      </div>`).join("") || `<p class="text-xs text-gray-400 text-center py-8">Abhi koi active delivery nahi hai</p>`;

    document.getElementById("deliveryHistoryList").innerHTML = histOrds.slice(0, 30).map(o => `
      <div class="bg-white rounded-xl p-2.5 border flex justify-between text-xs">
        <span><b>${o.id}</b> • ${escapeHtml(o.customerName)}</span><b>₹${o.total}</b>
      </div>`).join("");
  };

  // ==================== MASTER ADMIN UI REFRESH ====================
  window.Marto.refreshAdminUI = function () {
    const s = sd().settings || {};
    const secs = sd().sections || M().DEFAULT_SECTIONS;
    const isMaster = st().staffSession?.role === "admin";

    // Role-based tab visibility
    const tabPermMap = {
      orders: hasPerm("ordersDaily") || hasPerm("ordersFastfood"),
      stock: hasPerm("stock"),
      products: hasPerm("products"),
      sections: hasPerm("ridersZones"),
      categories: hasPerm("catBanner"),
      banners: hasPerm("catBanner"),
      shelves: hasPerm("shelvesDeals"),
      coupons: hasPerm("couponsOffers"),
      customers: hasPerm("customersChat"),
      hisab: hasPerm("hisabPos") || hasPerm("khata"),
      staff: isMaster,
      settings: isMaster || hasPerm("storeToggle")
    };
    Object.entries(tabPermMap).forEach(([k, ok]) => {
      const cap = k.charAt(0).toUpperCase() + k.slice(1);
      document.getElementById("admTab" + cap)?.classList.toggle("hidden", !ok);
    });

    // Populate Dropdowns
    ["pSection", "newCatSection", "cbSection"].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        const cur = el.value;
        el.innerHTML = secs.map(x => `<option value="${x.id}">${escapeHtml(x.name)}</option>`).join("");
        if (cur) el.value = cur;
      }
    });
    ["bSection", "shSection"].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        const cur = el.value;
        el.innerHTML = `<option value="ALL">🌐 All Sections</option>` + secs.map(x => `<option value="${x.id}">${escapeHtml(x.name)}</option>`).join("");
        if (cur) el.value = cur;
      }
    });
    const shCat = document.getElementById("shCategory");
    if (shCat) shCat.innerHTML = (sd().categories || ["All"]).map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    if (document.getElementById("pCategory") && !document.getElementById("pCategory").options.length) window.onProdSectionChange("add");

    // 1. Orders
    const secF = document.getElementById("adminOrderSectionFilter")?.value || "ALL";
    const stF = document.getElementById("adminOrderStatusFilter")?.value || "ALL";
    const orders = (sd().orders || []).filter(o => {
      if (!isMaster) {
        if (o.section === "fastfood" && !hasPerm("ordersFastfood")) return false;
        if (o.section !== "fastfood" && !hasPerm("ordersDaily")) return false;
      }
      return (secF === "ALL" || o.section === secF) && (stF === "ALL" || o.status === stF);
    });
    const pendingCnt = orders.filter(o => o.status === "Pending").length;
    const bOrd = document.getElementById("badgeAdmOrders");
    if (bOrd) { bOrd.textContent = pendingCnt; bOrd.classList.toggle("hidden", pendingCnt <= 0); }

    const statuses = ["Pending", "Accepted", "Packed", "Out for Delivery", "Delivered", "Returned", "Cancelled"];
    const ordBox = document.getElementById("adminOrdersContainer");
    if (ordBox) {
      ordBox.innerHTML = orders.slice(0, 40).map(o => `
        <div class="bg-white rounded-2xl p-3 border space-y-2">
          <div class="flex justify-between items-start gap-2">
            <div>
              <p class="text-xs font-extrabold flex items-center gap-1">
                <span>${o.section === 'fastfood' ? '🍕' : (o.section === 'mixed' ? '🔀' : '🛒')} ${o.id} • ${escapeHtml(o.customerName)}</span>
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
          <div class="flex flex-wrap gap-1.5">
            ${o.parchaImgUrl ? `<button type="button" onclick="openDpZoomModal('${escapeHtml(o.parchaImgUrl)}', '📝 Parcha — ${escapeHtml(o.customerName)}')" class="bg-amber-500 text-gray-950 text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg">📝 Parcha</button>` : ""}
            <button type="button" onclick="sendAdminWhatsAppBill('${o.id}')" class="bg-emerald-600 text-white text-[11px] font-bold px-2.5 py-1.5 rounded-lg">📲 WhatsApp Bill</button>
            ${o.locationUrl ? `<a href="${escapeHtml(o.locationUrl)}" target="_blank" class="bg-blue-600 text-white text-[11px] font-bold px-2.5 py-1.5 rounded-lg">🗺️ Map</a>` : ""}
            ${isMaster ? `<button type="button" onclick="deleteAdminOrder('${o.id}')" class="bg-red-100 text-red-700 text-[11px] font-bold px-2.5 py-1.5 rounded-lg">🗑️ Del</button>` : ""}
            ${(sd().deliveryPartners || []).length ? `<select onchange="assignOrderDeliveryBoy('${o.id}', this.value)" class="border rounded-lg px-2 py-1 text-[11px] font-bold bg-gray-50"><option value="">🛵 Rider</option>${sd().deliveryPartners.map(d => `<option value="${d.id}" ${o.deliveryBoyId === d.id ? 'selected' : ''}>${escapeHtml(d.name)}</option>`).join("")}</select>` : ""}
          </div>
        </div>`).join("") || `<p class="text-xs text-gray-400 text-center py-6">Koi order nahi hai</p>`;
    }

    // 2. Stock & Demand
    const lowLimit = Number(s.lowStockLimit || 3);
    const lowStkCount = (sd().products || []).filter(p => M().getEffectiveStock(p) <= lowLimit).length + (sd().stockDemands?.length || 0);
    const bStk = document.getElementById("badgeAdmStock");
    if (bStk) { bStk.textContent = lowStkCount; bStk.classList.toggle("hidden", lowStkCount <= 0); }
    document.getElementById("adminDemandSection")?.classList.toggle("hidden", !(sd().stockDemands?.length));
    document.getElementById("adminDemandList").innerHTML = (sd().stockDemands || []).map(dm => `<div class="bg-white rounded-lg p-2 text-[11px] flex justify-between"><span><b>${escapeHtml(dm.productName)}</b> — ${escapeHtml(dm.custName)} (${dm.mobile})</span><span class="text-gray-400">${dm.time}</span></div>`).join("");
    const sortedStk = [...(sd().products || [])].sort((a, b) => M().getEffectiveStock(a) - M().getEffectiveStock(b)).slice(0, 50);
    document.getElementById("adminStockList").innerHTML = sortedStk.map(p => `
      <div class="bg-white rounded-xl p-2.5 border flex items-center justify-between gap-2">
        <span class="text-xs font-extrabold truncate">${escapeHtml(p.name)}</span>
        <div class="flex items-center gap-1.5 shrink-0">
          <input id="stkInp_${p.id}" type="number" value="${p.stock}" class="w-16 border rounded-lg px-2 py-1 text-xs font-bold text-center" />
          <button type="button" onclick="saveDirectStock('${p.id}')" class="bg-emerald-600 text-white px-2.5 py-1 rounded-lg text-xs font-bold">Save</button>
        </div>
      </div>`).join("");

    // 3. Products List (Count inside search bar + Pin + Hide + Edit + Admin-Only Delete)
    const allProds = sd().products || [];
    const cntNum = document.getElementById("adminProdTotalCountNum");
    if (cntNum) cntNum.textContent = String(allProds.length);
    const pq = (document.getElementById("adminProdSearchInput")?.value || "").trim();
    const pFilt = allProds.filter(p => (st().adminSelectedCat === "All" || p.category === st().adminSelectedCat) && M().isFuzzyMatch(`${p.name} ${p.aliases} ${p.category}`, pq));
    document.getElementById("adminProductsList").innerHTML = pFilt.slice(0, 45).map(p => `
      <div class="bg-white rounded-xl p-2.5 border flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0 flex-1">
          ${p.img ? `<img src="${escapeHtml(p.img)}" class="w-9 h-9 rounded-lg object-cover border shrink-0" />` : `<span class="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center shrink-0">🛍️</span>`}
          <div class="min-w-0 flex-1">
            <p class="text-xs font-extrabold truncate">${p.pinned ? '📌 ' : ''}${escapeHtml(p.name)}</p>
            ${bulkEditActive
              ? `<div class="flex gap-1.5 mt-1"><input id="bulkPr_${p.id}" type="number" value="${p.price}" class="w-20 border rounded px-1.5 py-0.5 text-xs font-bold" /><input id="bulkSt_${p.id}" type="number" value="${p.stock}" class="w-16 border rounded px-1.5 py-0.5 text-xs font-bold" /></div>`
              : `<p class="text-[10px] text-gray-500">₹${p.price} • Stock: ${p.stock} • ${escapeHtml(p.category)}</p>`}
          </div>
        </div>
        ${!bulkEditActive ? `
          <div class="flex gap-1 shrink-0">
            <button type="button" onclick="toggleProductPin('${p.id}')" class="bg-gray-100 text-[10px] px-2 py-1 rounded-lg">${p.pinned ? '📌' : '📍'}</button>
            <button type="button" onclick="toggleProductHide('${p.id}')" class="bg-gray-100 text-[10px] px-2 py-1 rounded-lg">${p.hidden ? '🙈' : '👁️'}</button>
            <button type="button" onclick="editProduct('${p.id}')" class="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-1 rounded-lg">Edit</button>
            ${isMaster ? `<button type="button" onclick="deleteProduct('${p.id}')" class="bg-red-100 text-red-700 text-[10px] font-bold px-2 py-1 rounded-lg">Del</button>` : ""}
          </div>` : ""}
      </div>`).join("");

    // 4. Sections & Zones
    if (s.shopLat && s.shopLng) document.getElementById("shopGpsInfo").textContent = `✅ Locked: ${Number(s.shopLat).toFixed(5)}, ${Number(s.shopLng).toFixed(5)}`;
    document.getElementById("adminSectionsList").innerHTML = secs.map(sec => `
      <div class="bg-gray-50 border rounded-xl p-2.5 flex justify-between items-center text-xs gap-2">
        <div class="min-w-0">
          <p class="font-extrabold truncate">${escapeHtml(sec.name)}</p>
          <p class="text-[10px] text-gray-500">Min ₹${sec.minOrder || 49} • Charge ₹${sec.charge || 9} • Free ₹${sec.freeAbove || 99}+</p>
        </div>
        <div class="flex gap-1 shrink-0">
          <button type="button" onclick="editMainSection('${sec.id}')" class="bg-blue-100 text-blue-800 px-2 py-1 rounded-lg font-bold">Edit</button>
          <button type="button" onclick="toggleMainSectionActive('${sec.id}')" class="px-2 py-1 rounded-lg font-bold ${sec.active !== false ? 'bg-emerald-600 text-white' : 'bg-gray-300'}">${sec.active !== false ? 'ON' : 'OFF'}</button>
          <button type="button" onclick="deleteMainSection('${sec.id}')" class="bg-red-100 text-red-700 px-2 py-1 rounded-lg font-bold">Del</button>
        </div>
      </div>`).join("");

    document.getElementById("adminZonesList").innerHTML = (sd().deliveryZones || []).map(z => `
      <div class="bg-gray-50 border rounded-xl p-2 flex justify-between items-center text-xs gap-2">
        <div class="min-w-0">
          <p class="font-extrabold truncate">${escapeHtml(z.name)} (${z.maxKm || 2} km)</p>
          <p class="text-[10px] text-gray-500">⚡ ${escapeHtml(z.deliveryTime || "20 min")} • Min ₹${z.minOrder} • ₹${z.charge} (Free ₹${z.freeAbove}+)</p>
        </div>
        <div class="flex gap-1 shrink-0">
          <button type="button" onclick="editDeliveryZone('${z.id}')" class="bg-blue-100 text-blue-800 px-2 py-1 rounded font-bold">Edit</button>
          <button type="button" onclick="deleteDeliveryZone('${z.id}')" class="bg-red-100 text-red-700 px-2 py-1 rounded font-bold">Del</button>
        </div>
      </div>`).join("");

    // 5. Categories (Section-Wise Groups with Up/Down Reorder, Edit, Photo, Delete)
    const meta = sd().categoryMeta || {};
    const allCats = (sd().categories || []).filter(c => c !== "All");
    document.getElementById("adminCategoriesList").innerHTML = secs.map(sec => {
      const groupCats = allCats.filter(c => (meta[c]?.section || "daily") === sec.id);
      return `
        <div class="bg-white rounded-2xl p-3 border space-y-2">
          <h4 class="text-xs font-extrabold text-gray-800">${sec.id === 'fastfood' ? '🍕' : '🛒'} ${escapeHtml(sec.name)} Categories</h4>
          ${groupCats.map(c => `
            <div class="bg-gray-50 rounded-xl p-2 border flex items-center justify-between gap-2 text-xs">
              <div class="flex items-center gap-2 min-w-0">
                ${meta[c]?.img ? `<img src="${escapeHtml(meta[c].img)}" class="w-7 h-7 rounded object-contain bg-white border" />` : ""}
                <span class="font-extrabold truncate">${escapeHtml(c)}</span>
              </div>
              <div class="flex gap-1 shrink-0">
                <button type="button" onclick="moveCategory('${escapeHtml(c)}', -1)" class="bg-white border px-2 py-1 rounded font-bold">⬆️</button>
                <button type="button" onclick="moveCategory('${escapeHtml(c)}', 1)" class="bg-white border px-2 py-1 rounded font-bold">⬇️</button>
                <button type="button" onclick="editCategory('${escapeHtml(c)}')" class="bg-blue-100 text-blue-800 px-2 py-1 rounded font-bold">Edit</button>
                <button type="button" onclick="removeCategory('${escapeHtml(c)}')" class="bg-red-100 text-red-700 px-2 py-1 rounded font-bold">Del</button>
              </div>
            </div>`).join("") || `<p class="text-[11px] text-gray-400">Koi category nahi</p>`}
        </div>`;
    }).join("");

    // 6. Banners & Shelves
    document.getElementById("toggleHeroEnabledBtn").textContent = s.heroEnabled !== false ? "🟢 ON" : "🔴 OFF";
    document.getElementById("adminBannersList").innerHTML = (sd().banners || []).map(b => `
      <div class="bg-white rounded-xl p-2.5 border flex justify-between items-center text-xs">
        <span>🖼️ ${escapeHtml(b.title || "Mid Banner")} (${b.section || "ALL"} • ${b.position})</span>
        <div class="flex gap-1"><button type="button" onclick="editBanner('${b.id}')" class="bg-blue-100 text-blue-800 px-2 py-1 rounded">Edit</button><button type="button" onclick="deleteBanner('${b.id}')" class="bg-red-100 text-red-700 px-2 py-1 rounded">Del</button></div>
      </div>`).join("");

    document.getElementById("adminShelvesList").innerHTML = (sd().shelves || []).map(sh => `
      <div class="bg-white rounded-xl p-2.5 border flex justify-between items-center text-xs">
        <span><b>${escapeHtml(sh.title)}</b> (${sh.section || "ALL"} • ${sh.category})</span>
        <button type="button" onclick="deleteHomeShelf('${sh.id}')" class="bg-red-100 text-red-700 px-2 py-1 rounded">Del</button>
      </div>`).join("");

    // 7. Coupons
    document.getElementById("adminCouponsList").innerHTML = (sd().coupons || []).map(c => `
      <div class="bg-white border rounded-xl p-2.5 flex justify-between text-xs">
        <span><b>🎟️ ${escapeHtml(c.code)}</b> (${c.type} • Min ₹${c.minOrder || 0})${c.influencerName ? ` • 🌟 ${escapeHtml(c.influencerName)}` : ""}</span>
        <button type="button" onclick="deleteCoupon('${c.id}')" class="text-red-600 font-bold">Del</button>
      </div>`).join("");

    // 8. Customers (Newest Top + Red Mark + Total Count Inside Search Bar)
    const cq = (document.getElementById("adminCustSearchInput")?.value || "").trim().toLowerCase();
    const allCusts = Object.values(sd().customers || {}).sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
    const cCountEl = document.getElementById("adminCustTotalCountNum");
    if (cCountEl) cCountEl.textContent = String(allCusts.length);
    const unseenCnt = allCusts.filter(c => c.isSeenByAdmin === false || c.unreadAdmin).length;
    document.getElementById("badgeNewCustDot")?.classList.toggle("hidden", unseenCnt <= 0);

    const filtCusts = allCusts.filter(c => {
      if (cq && !c.name.toLowerCase().includes(cq) && !c.mobile.includes(cq)) return false;
      if (st().adminCustFilter === "NO_ORDER") return !(sd().orders || []).some(o => o.mobile === c.mobile);
      if (st().adminCustFilter === "VERIFIED") return Boolean(c.verified);
      if (st().adminCustFilter === "HAS_OFFER") return (c.personalOffers || []).some(o => !o.used) || Number(c.martCash || 0) > 0;
      return true;
    }).slice(0, 50);

    document.getElementById("adminCustomersList").innerHTML = filtCusts.map(c => `
      <div onclick="openAdminChat('${c.mobile}')" class="bg-white rounded-2xl p-3 border flex items-center justify-between gap-2 cursor-pointer">
        <div class="min-w-0 flex-1">
          <p class="text-xs font-extrabold flex items-center gap-1.5 truncate">
            <span>${escapeHtml(c.name)} (${c.mobile})</span>
            ${c.verified ? M().VERIFIED_TICK_SVG : ""}
            ${(c.isSeenByAdmin === false || c.unreadAdmin) ? `<span class="w-2.5 h-2.5 rounded-full bg-red-600 red-dot-pulse shrink-0"></span>` : ""}
          </p>
          <p class="text-[10.5px] text-gray-500 truncate">📍 ${escapeHtml(c.address || "Address pending")} • 🪙 ${c.coins || 0}</p>
        </div>
        <span class="bg-gray-900 text-white text-[10px] font-bold px-2.5 py-1.5 rounded-xl shrink-0">Open</span>
      </div>`).join("");

    // 9. Dual Hisab & Khata
    const todayIso = new Date().toISOString().slice(0, 10);
    const todayDel = (sd().orders || []).filter(o => o.status === "Delivered" && (o.dateStr === todayIso || !o.dateStr));
    const kiranaTotal = todayDel.filter(o => o.section === "daily").reduce((a, o) => a + Number(o.total || 0), 0);
    const ffTotal = todayDel.filter(o => o.section === "fastfood").reduce((a, o) => a + Number(o.total || 0), 0);
    const mixTotal = todayDel.filter(o => o.section === "mixed").reduce((a, o) => a + Number(o.total || 0), 0);
    const posTotal = (sd().posSales || []).filter(ps => ps.dateStr === todayIso).reduce((a, ps) => a + Number(ps.total || 0), 0);

    document.getElementById("todayHisabGrid").innerHTML = `
      <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5"><p class="text-gray-600">🛒 Kirana + POS</p><p class="text-base font-extrabold text-emerald-900">₹${kiranaTotal + posTotal}</p></div>
      <div class="bg-orange-50 border border-orange-200 rounded-xl p-2.5"><p class="text-gray-600">🍕 Fast Food + Mix</p><p class="text-base font-extrabold text-orange-900">₹${ffTotal + mixTotal}</p></div>
      <div class="col-span-2 bg-gray-900 text-white rounded-xl p-2.5 flex justify-between"><span>💰 Kul Aaj Ki Sale</span><b class="text-amber-300 text-base">₹${kiranaTotal + ffTotal + mixTotal + posTotal}</b></div>
    `;
    const posSel = document.getElementById("posProdSelect");
    if (posSel) posSel.innerHTML = (sd().products || []).map(p => `<option value="${p.id}">${escapeHtml(p.name)} — ₹${p.price}</option>`).join("");
    document.getElementById("adminKhataList").innerHTML = (sd().khata || []).map(k => `<div class="bg-gray-50 rounded-xl p-2 border flex justify-between text-xs"><span><b>${escapeHtml(k.name)}</b> (${escapeHtml(k.note || "-")})</span><b class="${k.type === 'UDHAAR' ? 'text-red-600' : 'text-emerald-700'}">${k.type === 'UDHAAR' ? '-' : '+'}₹${k.amount}</b></div>`).join("");

    // 10. Staff 12 Permissions Checkboxes & Riders
    const permGrid = document.getElementById("staffPermissionsCheckboxesGrid");
    if (permGrid && !permGrid.innerHTML.trim()) {
      permGrid.innerHTML = (M().STAFF_PERMISSIONS_LIST || []).map(pm => `
        <label class="flex items-center gap-1.5 font-bold cursor-pointer"><input type="checkbox" id="permChk_${pm.key}" class="accent-emerald-600" /><span>${pm.label}</span></label>
      `).join("");
    }
    document.getElementById("adminStaffList").innerHTML = (sd().staffMembers || []).map(stf => `
      <div class="bg-gray-50 border rounded-xl p-2 flex justify-between items-center text-xs">
        <span><b>${escapeHtml(stf.name)}</b> (ID: ${escapeHtml(stf.id)} | PIN: ${escapeHtml(stf.pin)})</span>
        <button type="button" onclick="deleteDynamicStaff('${escapeHtml(stf.id)}')" class="bg-red-100 text-red-700 px-2.5 py-1 rounded-lg font-extrabold">✕ Remove</button>
      </div>`).join("");

    document.getElementById("adminDboysList").innerHTML = (sd().deliveryPartners || []).map(d => `
      <div class="bg-gray-50 border rounded-xl p-2 flex justify-between items-center text-xs">
        <span><b>🛵 ${escapeHtml(d.name)}</b> (${d.phone || "-"} • PIN: ${d.pin})</span>
        <button type="button" onclick="deleteDeliveryBoy('${d.id}')" class="text-red-600 font-bold">Del</button>
      </div>`).join("");

    // 11. Settings Inputs
    if (!document.activeElement?.closest?.("#admPaneSettings") && !document.activeElement?.closest?.("#admPaneSections")) {
      const setV = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
      setV("setAppName", s.appName || "Daily Avenue");
      setV("setDefaultDeliveryTime", s.defaultDeliveryTime || "20 minutes");
      setV("setPhone", s.phone || "");
      setV("setUpi", s.upi || "");
      setV("setUpiQr", s.upiQr || "");
      setV("setMixedMinOrder", s.mixedMinOrder ?? 60);
      setV("setMixedCharge", s.mixedCharge ?? 12);
      setV("setMixedFreeAbove", s.mixedFreeAbove ?? 129);
      setV("setLootPrice", s.lootDealPrice || "");
      setV("setFfLootPrice", s.fastFoodLootPrice || "");
      setV("setReferCoins", s.referCoins ?? 100);
      setV("setReferFriendCoins", s.referFriendCoins ?? 50);
      setV("setReferMinOrder", s.referMinOrder ?? 99);

      const pOpts = `<option value="">-- Product Chunein --</option>` + (sd().products || []).filter(p => !p.hidden).map(p => `<option value="${p.id}">${escapeHtml(p.name)} (₹${p.price})</option>`).join("");
      ["setLootProdId", "setFfLootProdId"].forEach(id => { const el = document.getElementById(id); if (el) el.innerHTML = pOpts; });
      setV("setLootProdId", s.lootDealProdId || "");
      setV("setFfLootProdId", s.fastFoodLootProdId || "");
    }
    document.getElementById("toggleStoreOpenBtn").textContent = s.storeOpen !== false ? "🟢 Store: OPEN" : "🔴 Store: CLOSED";
    document.getElementById("toggleFastFoodOpenBtn").textContent = s.fastFoodOpen !== false ? "🍕 Fast Food: OPEN" : "🔴 Fast Food: CLOSED";
    document.getElementById("toggleReferBtn").textContent = s.referEnabled !== false ? "🟢 ON" : "🔴 OFF";
    document.getElementById("adminCombosList").innerHTML = (sd().combos || []).map(c => `
      <div class="bg-white border rounded-lg px-2 py-1 flex justify-between text-[11px]">
        <span>${c.section === 'fastfood' ? '🍕' : '🛒'} <b>${escapeHtml(c.title)}</b> — ₹${c.price}</span>
        <button type="button" onclick="deleteFamilyCombo('${c.id}')" class="text-red-600 font-bold">✕</button>
      </div>`).join("");
  };
})();
