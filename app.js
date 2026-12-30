(() => {
  "use strict";

  const seedProducts = [
    { id: "mug", name: "陶陶白釉马克杯", category: "杯壶", emoji: "☕", tone: "#e9e2d4", badge: "人气好物", description: "手作感釉面，握在手里刚刚好", price: 89, originalPrice: 119, rating: 4.9, reviews: 328, featured: 1 },
    { id: "tote", name: "轻轻帆布日常包", category: "包袋", emoji: "👜", tone: "#d8dfce", badge: "日常推荐", description: "轻便大容量，通勤出门都合适", price: 129, originalPrice: 159, rating: 4.8, reviews: 215, featured: 2 },
    { id: "lamp", name: "蘑菇云柔光小台灯", category: "家居", emoji: "🍄", tone: "#ead9c8", badge: "新到", description: "三档暖光，给睡前留一点温柔", price: 169, originalPrice: 199, rating: 4.9, reviews: 142, featured: 3 },
    { id: "candle", name: "雨后森林香氛蜡烛", category: "香氛", emoji: "🕯️", tone: "#dce2d4", badge: "编辑精选", description: "雪松与青苔气息，安静不甜腻", price: 98, originalPrice: 128, rating: 4.8, reviews: 186, featured: 4 },
    { id: "coffee", name: "慢煮手冲咖啡分享组", category: "杯壶", emoji: "🫖", tone: "#e4d8c8", badge: "组合优惠", description: "滤杯与分享壶，一人也有仪式感", price: 219, originalPrice: 269, rating: 5.0, reviews: 97, featured: 5 },
    { id: "plant", name: "窗边绿意小盆栽", category: "绿植", emoji: "🪴", tone: "#d4dfd0", badge: "治愈日常", description: "好养护的小绿植，附陶土花盆", price: 69, originalPrice: 89, rating: 4.7, reviews: 256, featured: 6 },
    { id: "lotion", name: "白茶气息身体乳", category: "护理", emoji: "🧴", tone: "#e8d9cf", badge: "温和配方", description: "轻润好吸收，留下一点淡淡白茶香", price: 109, originalPrice: 139, rating: 4.8, reviews: 173, featured: 7 },
    { id: "journal", name: "慢慢写布面手账本", category: "文具", emoji: "📔", tone: "#e7dfc9", badge: "拾集自留", description: "细纹布面与暖白纸，把灵感记下来", price: 59, originalPrice: 79, rating: 4.9, reviews: 121, featured: 8 }
  ];

  const products = [...seedProducts];
  const byId = new Map(products.map(product => [product.id, product]));
  const categories = [...new Set(seedProducts.map(product => product.category))];
  const sellerTones = ["#d9e2d5", "#e9dfd0", "#e6d9d4", "#d9e0e5", "#e7e2ca"];
  const STORAGE_KEY = "shiji-store:v1";
  const FREE_SHIPPING_AT = 299;
  const SHIPPING_FEE = 12;
  const currency = new Intl.NumberFormat("zh-CN", {
    style: "currency", currency: "CNY", maximumFractionDigits: 0
  });
  const $ = selector => document.querySelector(selector);

  const state = {
    category: "全部",
    query: "",
    sort: "featured",
    favoritesOnly: false,
    soundEnabled: true,
    cart: new Map(),
    favorites: new Set()
  };

  const categoryList = $("#category-list");
  const productGrid = $("#product-grid");
  const emptyState = $("#empty-state");
  const cartDrawer = $("#cart-drawer");
  const drawerBackdrop = $("#drawer-backdrop");
  const checkoutBackdrop = $("#checkout-backdrop");
  const toast = $("#toast");
  let toastTimer;
  let lastFocus = null;
  let audioContext = null;
  let audioWarningShown = false;

  function loadSavedState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      if (typeof saved.soundEnabled === "boolean") state.soundEnabled = saved.soundEnabled;
      if (Array.isArray(saved.products)) {
        saved.products.forEach((product, index) => {
          if (!isValidSellerProduct(product) || byId.has(product.id)) return;
          const restored = {
            id: product.id,
            name: product.name,
            category: product.category,
            emoji: product.emoji,
            tone: sellerTones[index % sellerTones.length],
            badge: "新上架",
            description: product.description,
            price: product.price,
            originalPrice: product.originalPrice,
            rating: 0,
            reviews: 0,
            featured: products.length + 1,
            custom: true
          };
          products.push(restored);
          byId.set(restored.id, restored);
        });
      }
      if (Array.isArray(saved.cart)) {
        state.cart = new Map(saved.cart
          .filter(([id, quantity]) => byId.has(id) && Number.isInteger(quantity) && quantity > 0)
          .map(([id, quantity]) => [id, Math.min(quantity, 99)]));
      }
      if (Array.isArray(saved.favorites)) {
        state.favorites = new Set(saved.favorites.filter(id => byId.has(id)));
      }
    } catch (error) {
      showToast("本机购物数据无法读取，已从空购物袋开始。");
    }
  }

  function isValidSellerProduct(product) {
    return product && typeof product === "object" &&
      typeof product.id === "string" && /^seller-[a-z0-9-]+$/.test(product.id) &&
      typeof product.name === "string" && product.name.trim().length > 0 && product.name.length <= 40 &&
      categories.includes(product.category) &&
      ["✨", "☕", "👜", "🪴", "🕯️", "📔", "🎁"].includes(product.emoji) &&
      Number.isInteger(product.price) && product.price > 0 && product.price <= 999999 &&
      (product.originalPrice === 0 || (Number.isInteger(product.originalPrice) && product.originalPrice > 0 && product.originalPrice <= 999999)) &&
      typeof product.description === "string" && product.description.length <= 100;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: 1,
        soundEnabled: state.soundEnabled,
        products: products.filter(product => product.custom).map(({ id, name, category, emoji, description, price, originalPrice }) =>
          ({ id, name, category, emoji, description, price, originalPrice })),
        cart: [...state.cart],
        favorites: [...state.favorites]
      }));
    } catch (error) {
      showToast("浏览器未能保存购物数据，请检查本机存储空间。");
    }
  }

  function money(amount) {
    return currency.format(amount);
  }

  function renderSoundToggle() {
    const button = $("#sound-toggle");
    button.querySelector("span").textContent = state.soundEnabled ? "🔊" : "🔇";
    button.setAttribute("aria-label", state.soundEnabled ? "关闭界面音效" : "开启界面音效");
    button.setAttribute("aria-pressed", String(state.soundEnabled));
  }

  function playSound(kind) {
    if (!state.soundEnabled) {
      if (kind === "preview") showToast("网页音效已关闭，请先点开喇叭。");
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      state.soundEnabled = false;
      renderSoundToggle();
      if (!audioWarningShown) {
        showToast("当前浏览器不支持网页音效。");
        audioWarningShown = true;
      }
      return;
    }

    const patterns = {
      add: [{ frequency: 660, delay: 0 }, { frequency: 880, delay: .055 }],
      favorite: [{ frequency: 587, delay: 0 }, { frequency: 784, delay: .05 }],
      tap: [{ frequency: 520, delay: 0, duration: .055, volume: .075 }],
      remove: [{ frequency: 350, delay: 0, duration: .09, volume: .09 }],
      success: [{ frequency: 523, delay: 0 }, { frequency: 659, delay: .075 }, { frequency: 784, delay: .15 }],
      enable: [{ frequency: 620, delay: 0, duration: .12 }],
      preview: [
        { frequency: 523, delay: 0, duration: .2, volume: .14, type: "sine" },
        { frequency: 659, delay: .12, duration: .2, volume: .14, type: "sine" },
        { frequency: 784, delay: .24, duration: .28, volume: .14, type: "sine" }
      ]
    };

    try {
      audioContext ||= new AudioContextClass();
      const scheduleNotes = () => {
        if (audioContext.state !== "running") {
          if (!audioWarningShown) {
            showToast("浏览器未启动音频，请再次点“试听”或检查静音设置。");
            audioWarningShown = true;
          }
          return;
        }
        const now = audioContext.currentTime + .015;
        (patterns[kind] || patterns.tap).forEach(note => {
          const oscillator = audioContext.createOscillator();
          const gain = audioContext.createGain();
          const start = now + note.delay;
          const duration = note.duration || .09;
          const volume = note.volume || .12;
          oscillator.type = note.type || "triangle";
          oscillator.frequency.setValueAtTime(note.frequency, start);
          oscillator.frequency.exponentialRampToValueAtTime(note.frequency * .92, start + duration);
          gain.gain.setValueAtTime(.0001, start);
          gain.gain.exponentialRampToValueAtTime(volume, start + .012);
          gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
          oscillator.connect(gain);
          gain.connect(audioContext.destination);
          oscillator.start(start);
          oscillator.stop(start + duration + .01);
        });
        if (kind === "preview") showToast("正在试听音效；若听不到，请检查网页静音和设备音量。");
      };

      if (audioContext.state === "closed") audioContext = new AudioContextClass();
      if (audioContext.state === "running") scheduleNotes();
      else audioContext.resume().then(scheduleNotes).catch(() => {
        if (!audioWarningShown) {
          showToast("浏览器阻止了音频，请检查网站声音权限或静音设置。");
          audioWarningShown = true;
        }
      });
    } catch (error) {
      if (!audioWarningShown) {
        showToast("网页音效暂时无法播放。");
        audioWarningShown = true;
      }
    }
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function cartQuantity() {
    return [...state.cart.values()].reduce((sum, quantity) => sum + quantity, 0);
  }

  function subtotal() {
    return [...state.cart].reduce((sum, [id, quantity]) => sum + byId.get(id).price * quantity, 0);
  }

  function shipping() {
    const amount = subtotal();
    return amount === 0 || amount >= FREE_SHIPPING_AT ? 0 : SHIPPING_FEE;
  }

  function total() {
    return subtotal() + shipping();
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
  }

  function renderCategories() {
    const availableCategories = ["全部", ...new Set(products.map(product => product.category))];
    categoryList.innerHTML = availableCategories.map(category => `
      <button class="category-chip ${state.category === category ? "active" : ""}"
        type="button" data-category="${category}" aria-pressed="${state.category === category}">
        ${category}
      </button>`).join("");
  }

  function visibleProducts() {
    const query = state.query.trim().toLocaleLowerCase("zh-CN");
    const filtered = products.filter(product => {
      const matchesCategory = state.category === "全部" || product.category === state.category;
      const matchesFavorite = !state.favoritesOnly || state.favorites.has(product.id);
      const matchesQuery = !query || `${product.name} ${product.category} ${product.description}`
        .toLocaleLowerCase("zh-CN").includes(query);
      return matchesCategory && matchesFavorite && matchesQuery;
    });

    return filtered.sort((a, b) => {
      if (state.sort === "price-asc") return a.price - b.price;
      if (state.sort === "price-desc") return b.price - a.price;
      if (state.sort === "rating") return b.rating - a.rating || b.reviews - a.reviews;
      return a.featured - b.featured;
    });
  }

  function productCard(product) {
    const favorite = state.favorites.has(product.id);
    const previousPrice = product.originalPrice > product.price
      ? `<del>${money(product.originalPrice)}</del>`
      : "";
    const rating = product.rating > 0
      ? `<span class="product-rating" aria-label="${product.rating}分，${product.reviews}条示例评价">★ ${product.rating} <span>(${product.reviews})</span></span>`
      : `<span class="product-rating new-product-label">新上架</span>`;
    const name = escapeHTML(product.name);
    const description = escapeHTML(product.description);
    return `
      <article class="product-card">
        <div class="product-visual" style="--tone:${product.tone}" aria-label="${name}示意图">
          <span class="product-badge">${escapeHTML(product.badge)}</span>
          <span class="product-emoji" aria-hidden="true">${product.emoji}</span>
          <button class="product-favorite ${favorite ? "active" : ""}" type="button"
            data-action="favorite" data-id="${product.id}"
            aria-label="${favorite ? "取消收藏" : "加入收藏"}：${name}" aria-pressed="${favorite}">${favorite ? "♥" : "♡"}</button>
          <button class="product-add" type="button" data-action="add" data-id="${product.id}"
            aria-label="加入购物袋：${name}">+</button>
        </div>
        <div class="product-info">
          <p class="product-category">${escapeHTML(product.category)}</p>
          <h3 class="product-title">${name}</h3>
          <p class="product-description">${description}</p>
          <div class="product-bottom">
            <span class="product-price">${money(product.price)} ${previousPrice}</span>
            ${rating}
          </div>
        </div>
      </article>`;
  }

  function renderProducts() {
    const items = visibleProducts();
    productGrid.innerHTML = items.map(productCard).join("");
    productGrid.hidden = items.length === 0;
    emptyState.hidden = items.length !== 0;
    $("#product-count").textContent = state.favoritesOnly
      ? `收藏 ${items.length} 件`
      : `共 ${items.length} 件`;
    $("#favorites-button").classList.toggle("is-active", state.favoritesOnly);
    $("#favorites-button").setAttribute("aria-pressed", String(state.favoritesOnly));
  }

  function cartLine(id, quantity) {
    const product = byId.get(id);
    const decrementLabel = quantity === 1 ? `移除${product.name}` : `减少${product.name}数量`;
    return `
      <article class="cart-line">
        <div class="cart-line-visual" style="--tone:${product.tone}" aria-hidden="true">${product.emoji}</div>
        <div class="cart-line-info">
          <h3>${escapeHTML(product.name)}</h3>
          <p>${escapeHTML(product.category)} · ${money(product.price)} / 件</p>
          <div class="quantity-control" aria-label="${escapeHTML(product.name)}数量">
            <button type="button" data-action="decrease" data-id="${id}" aria-label="${escapeHTML(decrementLabel)}">−</button>
            <span>${quantity}</span>
            <button type="button" data-action="increase" data-id="${id}" aria-label="增加${escapeHTML(product.name)}数量">+</button>
          </div>
        </div>
        <div class="cart-line-end">
          <b>${money(product.price * quantity)}</b>
          <button class="remove-item" type="button" data-action="remove" data-id="${id}">移除</button>
        </div>
      </article>`;
  }

  function renderCart() {
    const items = [...state.cart];
    const count = cartQuantity();
    const amount = subtotal();
    const fee = shipping();
    $("#header-cart-count").textContent = count;
    $("#drawer-item-count").textContent = `(${count})`;
    $("#cart-items").innerHTML = items.map(([id, quantity]) => cartLine(id, quantity)).join("");
    $("#cart-empty").hidden = items.length !== 0;
    $("#cart-footer").hidden = items.length === 0;

    if (amount > 0 && amount < FREE_SHIPPING_AT) {
      $("#shipping-progress").innerHTML = `再选 <b>${money(FREE_SHIPPING_AT - amount)}</b> 就能享受免费配送
        <div class="shipping-track"><span style="width:${Math.min(100, amount / FREE_SHIPPING_AT * 100)}%"></span></div>`;
    } else if (amount >= FREE_SHIPPING_AT) {
      $("#shipping-progress").innerHTML = "已享受 <b>免费配送</b>，好物即将出发 ✳";
    } else {
      $("#shipping-progress").innerHTML = `满 <b>${money(FREE_SHIPPING_AT)}</b> 即可享受免费配送`;
    }
    $("#subtotal").textContent = money(amount);
    $("#shipping-fee").textContent = fee === 0 ? (amount > 0 ? "免费" : money(0)) : money(fee);
    $("#total").textContent = money(amount + fee);
    $("#checkout-total").textContent = money(amount + fee);
  }

  function renderSellerListings() {
    const listings = products.filter(product => product.custom);
    $("#seller-list").innerHTML = listings.length
      ? listings.map(product => `
        <div class="seller-listing">
          <span class="seller-listing-icon" style="--tone:${product.tone}">${product.emoji}</span>
          <span class="seller-listing-copy"><b>${escapeHTML(product.name)}</b><small>${escapeHTML(product.category)} · ${money(product.price)}</small></span>
          <button type="button" class="remove-item" data-action="delete-listing" data-id="${product.id}">下架</button>
        </div>`).join("")
      : `<p class="seller-list-empty">还没有发布商品，填写上方表单试试看。</p>`;
  }

  function renderAll() {
    renderCategories();
    renderProducts();
    renderCart();
    renderSellerListings();
    renderSoundToggle();
  }

  function openCart() {
    lastFocus = document.activeElement;
    drawerBackdrop.hidden = false;
    cartDrawer.inert = false;
    cartDrawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("lock-scroll");
    requestAnimationFrame(() => cartDrawer.classList.add("open"));
    $("#cart-close").focus();
  }

  function closeCart() {
    cartDrawer.classList.remove("open");
    cartDrawer.inert = true;
    cartDrawer.setAttribute("aria-hidden", "true");
    drawerBackdrop.hidden = true;
    document.body.classList.remove("lock-scroll");
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
  }

  function openCheckout() {
    if (state.cart.size === 0) return;
    closeCart();
    checkoutBackdrop.hidden = false;
    document.body.classList.add("lock-scroll");
    $("#checkout-form").reset();
    $("#checkout-form").querySelector("input").focus();
  }

  function closeCheckout() {
    checkoutBackdrop.hidden = true;
    document.body.classList.remove("lock-scroll");
    $("#cart-open").focus();
  }

  function changeQuantity(id, amount) {
    const next = (state.cart.get(id) || 0) + amount;
    if (next <= 0) state.cart.delete(id);
    else state.cart.set(id, Math.min(next, 99));
    saveState();
    renderCart();
  }

  function toggleFavorite(id) {
    if (state.favorites.has(id)) {
      state.favorites.delete(id);
      showToast("已从收藏中移除。");
    } else {
      state.favorites.add(id);
      showToast("已加入收藏，喜欢的好物先收好。");
    }
    saveState();
    renderProducts();
  }

  function setCategory(category) {
    state.category = category;
    state.favoritesOnly = false;
    renderCategories();
    renderProducts();
  }

  document.addEventListener("click", event => {
    const actionButton = event.target.closest("[data-action]");
    if (actionButton) {
      const { action, id } = actionButton.dataset;
      if (action === "add") {
        changeQuantity(id, 1);
        playSound("add");
        showToast(`${byId.get(id).name}已加入购物袋。`);
      } else if (action === "favorite") {
        toggleFavorite(id);
      } else if (action === "increase") {
        if ((state.cart.get(id) || 0) < 99) { changeQuantity(id, 1); playSound("tap"); }
        else showToast("单件商品最多选择 99 件。");
      } else if (action === "decrease") {
        changeQuantity(id, -1);
        playSound("tap");
      } else if (action === "remove") {
        state.cart.delete(id);
        saveState();
        renderCart();
        playSound("remove");
        showToast("商品已移出购物袋。");
      } else if (action === "delete-listing") {
        const index = products.findIndex(product => product.id === id && product.custom);
        if (index >= 0) {
          products.splice(index, 1);
          byId.delete(id);
          state.cart.delete(id);
          state.favorites.delete(id);
          if (state.category !== "全部" && !products.some(product => product.category === state.category)) {
            state.category = "全部";
          }
          saveState();
          renderAll();
          showToast("演示商品已下架。");
        }
      }
      return;
    }

    const categoryButton = event.target.closest("[data-category]");
    if (categoryButton) { setCategory(categoryButton.dataset.category); playSound("tap"); }
  });

  $("#search-form").addEventListener("submit", event => event.preventDefault());
  $("#search-input").addEventListener("input", event => {
    state.query = event.target.value;
    renderProducts();
  });
  $("#sort-select").addEventListener("change", event => {
    state.sort = event.target.value;
    renderProducts();
  });
  $("#favorites-button").addEventListener("click", () => {
    state.favoritesOnly = !state.favoritesOnly;
    renderProducts();
    playSound("tap");
    $("#products").scrollIntoView({ behavior: "smooth" });
  });
  $("#sound-toggle").addEventListener("click", () => {
    state.soundEnabled = !state.soundEnabled;
    saveState();
    renderSoundToggle();
    if (state.soundEnabled) playSound("enable");
  });
  $("#sound-test").addEventListener("click", () => playSound("preview"));
  $("#clear-filters").addEventListener("click", () => {
    state.category = "全部";
    state.query = "";
    state.sort = "featured";
    state.favoritesOnly = false;
    $("#search-input").value = "";
    $("#sort-select").value = "featured";
    renderAll();
  });

  $("#cart-open").addEventListener("click", openCart);
  $("#cart-close").addEventListener("click", closeCart);
  $("#continue-shopping").addEventListener("click", closeCart);
  drawerBackdrop.addEventListener("click", closeCart);
  $("#checkout-open").addEventListener("click", openCheckout);
  $("#checkout-close").addEventListener("click", closeCheckout);
  checkoutBackdrop.addEventListener("click", event => {
    if (event.target === checkoutBackdrop) closeCheckout();
  });

  $("#checkout-form").addEventListener("submit", event => {
    event.preventDefault();
    if (!event.currentTarget.reportValidity() || state.cart.size === 0) return;
    const orderNumber = `SJ${Date.now().toString().slice(-8)}`;
    state.cart.clear();
    saveState();
    renderCart();
    closeCheckout();
    event.currentTarget.reset();
    playSound("success");
    showToast(`演示订单 ${orderNumber} 已提交；未创建真实订单，也未扣款。`);
  });

  $("#seller-open").addEventListener("click", () => {
    $("#seller-backdrop").hidden = false;
    document.body.classList.add("lock-scroll");
    renderSellerListings();
    $("#seller-form").querySelector("input").focus();
  });
  $("#seller-close").addEventListener("click", closeSeller);
  $("#seller-backdrop").addEventListener("click", event => {
    if (event.target === $("#seller-backdrop")) closeSeller();
  });
  $("#seller-form").addEventListener("submit", event => {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;
    const formData = new FormData(event.currentTarget);
    const price = Number(formData.get("price"));
    const rawOriginalPrice = Number(formData.get("originalPrice"));
    const product = {
      id: `seller-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      name: String(formData.get("name")).trim(),
      category: String(formData.get("category")),
      emoji: String(formData.get("emoji")),
      tone: sellerTones[products.filter(item => item.custom).length % sellerTones.length],
      badge: "新上架",
      description: String(formData.get("description")).trim() || "卖家发布的演示商品",
      price,
      originalPrice: Number.isInteger(rawOriginalPrice) && rawOriginalPrice > price ? rawOriginalPrice : 0,
      rating: 0,
      reviews: 0,
      featured: products.length + 1,
      custom: true
    };
    if (!isValidSellerProduct(product)) {
      showToast("商品资料不符合要求，请检查名称、分类与价格。");
      return;
    }
    products.push(product);
    byId.set(product.id, product);
    saveState();
    renderAll();
    event.currentTarget.reset();
    $("#seller-form").querySelector("input").focus();
    playSound("success");
    showToast("演示商品已上架，可以在商品目录中查看。");
  });

  function closeSeller() {
    $("#seller-backdrop").hidden = true;
    document.body.classList.remove("lock-scroll");
    $("#seller-open").focus();
  }

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      if (!$("#seller-backdrop").hidden) closeSeller();
      else if (!checkoutBackdrop.hidden) closeCheckout();
      else if (!drawerBackdrop.hidden) closeCart();
    }
  });

  loadSavedState();
  renderAll();
})();
