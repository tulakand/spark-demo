/* =============================================================================
   Admin Dashboard — Spark Apparel (Supabase)
   ============================================================================= */
(function () {
  const sb = window.sb;
  const bucket = (window.SPARK_CONFIG && window.SPARK_CONFIG.bucket) || 'product-images';
  const $ = (id) => document.getElementById(id);

  let products = [];
  let sections = [];
  let activeSectionId = '';
  let currentProductImage = '';
  let currentHeroImage = '';

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function toast(message, ok) {
    const t = $('toast');
    if (!t) return;
    t.textContent = message;
    t.classList.remove('hidden', 'bg-[#008080]', 'bg-red-600');
    t.classList.add(ok === false ? 'bg-red-600' : 'bg-[#008080]');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => t.classList.add('hidden'), 3200);
  }

  // Kompres gambar di browser sebelum upload supaya file tidak membengkak
  // (mis. screenshot/PNG 2 MB menjadi WebP ±200 KB). SVG & GIF dibiarkan.
  async function optimizeImage(file) {
    if (!file || !file.type || !file.type.startsWith('image/')) return file;
    if (file.type === 'image/svg+xml' || file.type === 'image/gif') return file;
    if (typeof createImageBitmap !== 'function' || typeof document.createElement('canvas').toBlob !== 'function') return file;

    const MAX_SIDE = 1600;
    const QUALITY = 0.82;

    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));

      if (scale === 1 && file.size < 400 * 1024) {
        if (bitmap.close) bitmap.close();
        return file;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, width, height);
      if (bitmap.close) bitmap.close();

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', QUALITY));
      if (!blob || blob.size >= file.size) return file;

      const newName = file.name.replace(/\.[^.]+$/, '') + '.webp';
      return new File([blob], newName, { type: 'image/webp' });
    } catch (err) {
      console.warn('Gagal mengompres gambar, memakai file asli.', err);
      return file;
    }
  }

  async function uploadImage(file) {
    const optimized = await optimizeImage(file);
    const safe = optimized.name.replace(/[^a-zA-Z0-9._-]/g, '-').toLowerCase();
    const path = `products/${Date.now()}-${safe}`;
    const { error } = await sb.storage.from(bucket).upload(path, optimized, {
      cacheControl: '3600',
      upsert: false
    });
    if (error) throw error;
    const { data } = sb.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }

  function storagePathFromUrl(url) {
    if (!url) return null;
    const marker = `/object/public/${bucket}/`;
    const idx = url.indexOf(marker);
    return idx === -1 ? null : url.slice(idx + marker.length);
  }

  /* ------------------------------ NAVIGATION ------------------------------ */
  function bindNav() {
    document.querySelectorAll('.mod-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mod-btn').forEach((b) => {
          b.classList.remove('bg-[#111111]', 'text-white');
          b.classList.add('text-gray-600');
        });
        btn.classList.remove('text-gray-600');
        btn.classList.add('bg-[#111111]', 'text-white');
        const target = 'mod-' + btn.dataset.mod;
        document.querySelectorAll('.mod-panel').forEach((p) => p.classList.toggle('hidden', p.id !== target));
      });
    });
  }

  function bindLogout() {
    const btn = $('logoutBtn');
    if (!btn) return;
    btn.addEventListener('click', async () => {
      await sb.auth.signOut();
      window.location.replace('login.html');
    });
  }

  /* -------------------------------- PRODUK -------------------------------- */
  function bindProductForm() {
    $('productForm').addEventListener('submit', saveProduct);
    $('productCancel').addEventListener('click', resetProductForm);
    $('productList').addEventListener('click', (event) => {
      const btn = event.target.closest('[data-action]');
      if (!btn) return;
      if (btn.dataset.action === 'edit') editProduct(btn.dataset.id);
      if (btn.dataset.action === 'delete') deleteProduct(btn.dataset.id);
    });
  }

  async function loadProducts() {
    try {
      const { data, error } = await sb
        .from('products')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });
      if (error) throw error;
      renderProductList(data || []);
    } catch (err) {
      toast('Gagal memuat produk: ' + err.message, false);
    }
  }

  function renderProductList(list) {
    products = list;
    const el = $('productList');
    if (!list.length) {
      el.innerHTML = '<p class="text-sm text-gray-500 bg-white border border-dashed border-gray-300 p-6 text-center">Belum ada produk. Tambahkan produk pertama di atas.</p>';
      return;
    }
    el.innerHTML = list.map((p) => `
      <div class="bg-white border border-gray-200 flex items-center gap-3 md:gap-4 p-3">
        <img src="${esc(p.image_url || 'data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2264%22 height=%2264%22><rect width=%2264%22 height=%2264%22 fill=%22%23e5e5e5%22/></svg>')}" alt="" class="w-16 h-16 object-cover bg-gray-100 flex-shrink-0">
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <p class="font-semibold text-sm uppercase truncate">${esc(p.name)}</p>
            ${p.is_published ? '' : '<span class="text-[10px] font-bold uppercase bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full">Draft</span>'}
          </div>
          <p class="text-xs text-gray-500">${esc(p.category)}${p.subcategory ? ' &middot; ' + esc(p.subcategory) : ''}</p>
        </div>
        <div class="flex gap-2 flex-shrink-0">
          <button type="button" data-action="edit" data-id="${p.id}" class="text-xs font-semibold border border-gray-300 px-3 py-1.5 rounded-full hover:bg-gray-100">Edit</button>
          <button type="button" data-action="delete" data-id="${p.id}" class="text-xs font-semibold text-red-600 border border-red-200 px-3 py-1.5 rounded-full hover:bg-red-50">Hapus</button>
        </div>
      </div>`).join('');
  }

  function editProduct(id) {
    const p = products.find((item) => item.id === id);
    if (!p) return;
    $('productId').value = p.id;
    $('productName').value = p.name || '';
    $('productCategory').value = p.category || 'kaos';
    $('productSub').value = p.subcategory || '';
    $('productSort').value = p.sort_order || 0;
    $('productImageUrl').value = p.image_url || '';
    $('productPublished').checked = !!p.is_published;
    $('productImage').value = '';
    currentProductImage = p.image_url || '';
    $('productSubmit').textContent = 'Update Produk';
    $('productCancel').classList.remove('hidden');
    $('productForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function resetProductForm() {
    $('productForm').reset();
    $('productId').value = '';
    $('productSort').value = 0;
    $('productPublished').checked = true;
    currentProductImage = '';
    $('productSubmit').textContent = 'Tambah Produk';
    $('productCancel').classList.add('hidden');
  }

  async function saveProduct(event) {
    event.preventDefault();
    const id = $('productId').value;
    const name = $('productName').value.trim();
    const category = $('productCategory').value;

    if (!name) {
      toast('Nama produk wajib diisi.', false);
      return;
    }

    const btn = $('productSubmit');
    btn.disabled = true;
    const originalText = btn.textContent;
    btn.textContent = 'Menyimpan...';

    try {
      let imageUrl = $('productImageUrl').value.trim() || currentProductImage || '';
      const file = $('productImage').files[0];
      if (file) imageUrl = await uploadImage(file);

      const payload = {
        name,
        category,
        subcategory: $('productSub').value.trim() || null,
        image_url: imageUrl || null,
        sort_order: Number($('productSort').value) || 0,
        is_published: $('productPublished').checked
      };

      let error;
      if (id) {
        ({ error } = await sb.from('products').update(payload).eq('id', id));
      } else {
        ({ error } = await sb.from('products').insert(payload));
      }
      if (error) throw error;

      toast(id ? 'Produk diperbarui.' : 'Produk ditambahkan.');
      resetProductForm();
      await loadProducts();
    } catch (err) {
      toast('Gagal menyimpan: ' + err.message, false);
      btn.textContent = originalText;
    } finally {
      btn.disabled = false;
    }
  }

  async function deleteProduct(id) {
    const p = products.find((item) => item.id === id);
    if (!p) return;
    if (!window.confirm(`Hapus produk "${p.name}"?`)) return;

    try {
      const { error } = await sb.from('products').delete().eq('id', id);
      if (error) throw error;

      const path = storagePathFromUrl(p.image_url);
      if (path) await sb.storage.from(bucket).remove([path]);

      toast('Produk dihapus.');
      await loadProducts();
    } catch (err) {
      toast('Gagal menghapus: ' + err.message, false);
    }
  }

  /* -------------------------------- KATALOG ------------------------------- */
  function bindKatalog() {
    $('sectionSelect').addEventListener('change', async () => {
      activeSectionId = $('sectionSelect').value;
      await loadPrices(activeSectionId);
    });
    $('addPriceRowBtn').addEventListener('click', () => {
      appendPriceRow({ label: '', price_1: '', price_2: '', price_3: '' }, '');
    });
    $('savePricesBtn').addEventListener('click', savePrices);
    $('priceRows').addEventListener('click', (event) => {
      const btn = event.target.closest('[data-action="remove-row"]');
      if (btn) btn.closest('.price-row').remove();
    });
  }

  function sectionById(id) {
    return sections.find((s) => s.id === id);
  }

  async function loadSections() {
    try {
      const { data, error } = await sb
        .from('catalog_sections')
        .select('*')
        .order('sort_order', { ascending: true });
      if (error) throw error;

      sections = data || [];
      const sel = $('sectionSelect');
      sel.innerHTML = sections.map((s) => `<option value="${s.id}">${esc(s.title)}</option>`).join('');
      if (sections.length) {
        activeSectionId = sections[0].id;
        sel.value = activeSectionId;
        await loadPrices(activeSectionId);
      }
    } catch (err) {
      toast('Gagal memuat katalog: ' + err.message, false);
    }
  }

  function colCountFor(sectionId) {
    const sec = sectionById(sectionId);
    return Math.min(Math.max(Number(sec && sec.col_count) || 1, 1), 3);
  }

  async function loadPrices(sectionId) {
    if (!sectionId) return;
    try {
      const { data, error } = await sb
        .from('catalog_prices')
        .select('*')
        .eq('section_id', sectionId)
        .order('sort_order', { ascending: true });
      if (error) throw error;

      const container = $('priceRows');
      container.innerHTML = '';
      const cols = colCountFor(sectionId);
      (data || []).forEach((row) => appendPriceRow(row, cols));
    } catch (err) {
      toast('Gagal memuat pricelist: ' + err.message, false);
    }
  }

  function appendPriceRow(row, cols) {
    const count = Math.min(Math.max(Number(cols) || 1, 1), 3);
    const wrap = document.createElement('div');
    wrap.className = 'price-row flex flex-col md:flex-row gap-2 items-stretch md:items-center';
    wrap.dataset.id = row.id || '';

    const priceInputs = Array.from({ length: count }).map((_, i) => {
      const field = 'price_' + (i + 1);
      return `<input data-field="${field}" type="text" value="${esc(row[field] || '')}" placeholder="Harga ${i + 1}" class="w-full md:w-40 border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:border-[#008080]">`;
    }).join('');

    wrap.innerHTML = `
      <input data-field="label" type="text" value="${esc(row.label || '')}" placeholder="Nama item" class="flex-1 border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:border-[#008080]">
      ${priceInputs}
      <button type="button" data-action="remove-row" class="text-red-600 text-xs font-semibold px-2 md:px-3 py-2">Hapus</button>`;

    $('priceRows').appendChild(wrap);
  }

  async function savePrices() {
    if (!activeSectionId) return;

    const rows = Array.from(document.querySelectorAll('#priceRows .price-row')).map((el, idx) => {
      const row = {
        section_id: activeSectionId,
        label: el.querySelector('[data-field="label"]').value.trim(),
        sort_order: idx + 1
      };
      for (let i = 1; i <= 3; i++) {
        const input = el.querySelector(`[data-field="price_${i}"]`);
        row['price_' + i] = input ? (input.value.trim() || null) : null;
      }
      if (el.dataset.id) row.id = el.dataset.id;
      return row;
    });

    if (rows.some((r) => !r.label)) {
      toast('Nama item tidak boleh kosong.', false);
      return;
    }

    const btn = $('savePricesBtn');
    btn.disabled = true;
    const originalText = btn.textContent;
    btn.textContent = 'Menyimpan...';

    try {
      for (const row of rows) {
        const payload = { ...row };
        delete payload.id;
        if (row.id) {
          const { error } = await sb.from('catalog_prices').update(payload).eq('id', row.id);
          if (error) throw error;
        } else {
          const { error } = await sb.from('catalog_prices').insert(payload);
          if (error) throw error;
        }
      }

      const keepIds = rows.map((r) => r.id).filter(Boolean);
      const { data: existing, error: exErr } = await sb
        .from('catalog_prices')
        .select('id')
        .eq('section_id', activeSectionId);
      if (exErr) throw exErr;

      const toDelete = (existing || [])
        .map((e) => e.id)
        .filter((id) => !keepIds.includes(id));
      if (toDelete.length) {
        const { error } = await sb.from('catalog_prices').delete().in('id', toDelete);
        if (error) throw error;
      }

      toast('Pricelist disimpan.');
      await loadPrices(activeSectionId);
    } catch (err) {
      toast('Gagal menyimpan: ' + err.message, false);
    } finally {
      btn.disabled = false;
      btn.textContent = originalText;
    }
  }

  /* --------------------------------- HERO --------------------------------- */
  function bindHero() {
    $('heroForm').addEventListener('submit', saveHeroContent);
  }

  async function loadHeroContent() {
    try {
      const { data, error } = await sb
        .from('site_content')
        .select('value')
        .eq('key', 'hero')
        .maybeSingle();
      if (error) throw error;

      const hero = (data && data.value) || {};
      $('heroHeadline').value = hero.headline || '';
      $('heroSubtitle').value = hero.subtitle || '';
      $('heroCtaLabel').value = hero.cta_label || '';
      $('heroCtaUrl').value = hero.cta_url || '';
      $('heroImageUrl').value = hero.image_url || '';
      currentHeroImage = hero.image_url || '';
    } catch (err) {
      toast('Gagal memuat konten hero: ' + err.message, false);
    }
  }

  async function saveHeroContent(event) {
    event.preventDefault();
    const btn = $('heroSave');
    btn.disabled = true;
    const originalText = btn.textContent;
    btn.textContent = 'Menyimpan...';

    try {
      let imageUrl = $('heroImageUrl').value.trim() || currentHeroImage;
      const file = $('heroImage').files[0];
      if (file) imageUrl = await uploadImage(file);

      const value = {
        headline: $('heroHeadline').value.trim() || 'SPARK',
        subtitle: $('heroSubtitle').value.trim(),
        cta_label: $('heroCtaLabel').value.trim(),
        cta_url: $('heroCtaUrl').value.trim(),
        image_url: imageUrl
      };

      const { error } = await sb.from('site_content').upsert({
        key: 'hero',
        value,
        updated_at: new Date().toISOString()
      });
      if (error) throw error;

      currentHeroImage = imageUrl;
      $('heroImage').value = '';
      toast('Konten hero disimpan.');
    } catch (err) {
      toast('Gagal menyimpan: ' + err.message, false);
    } finally {
      btn.disabled = false;
      btn.textContent = originalText;
    }
  }

  /* --------------------------------- INIT --------------------------------- */
  function showLoginGate() {
    showGate('Belum Login', 'Silakan masuk dulu untuk mengakses dashboard admin.', 'Ke Halaman Login');
  }

  function showGate(title, message, ctaText) {
    document.body.innerHTML = `
      <div class="min-h-screen flex items-center justify-center bg-[#F5F5F5] px-4">
        <div class="w-full max-w-md bg-white border border-gray-200 p-8 text-center shadow-sm">
          <img src="assets/spark_logo.png" alt="Spark Logo" class="h-10 mx-auto mb-4 object-contain">
          <h1 class="font-headline font-black text-2xl uppercase tracking-tight mb-2">${title}</h1>
          <p class="text-sm text-gray-500 mb-6">${message}</p>
          <a href="login.html" class="inline-block bg-[#111111] text-white px-8 py-3 rounded-full text-sm font-semibold hover:bg-[#005A5A] transition">${ctaText}</a>
        </div>
      </div>`;
  }

  // Cek apakah akun ini terdaftar sebagai admin (fungsi is_admin dari harden.sql).
  // Kalau fungsi belum ada (belum menjalankan harden.sql), akses diteruskan.
  async function isAdminUser() {
    try {
      const { data, error } = await sb.rpc('is_admin');
      if (error) return true;
      return data === true;
    } catch (err) {
      return true;
    }
  }

  async function init() {
    if (!sb) {
      document.body.innerHTML = '<p class="p-8 text-center text-red-600">Supabase gagal dimuat. Periksa koneksi internet.</p>';
      return;
    }

    const { data } = await sb.auth.getSession();
    const session = data && data.session;
    if (!session) {
      showLoginGate();
      return;
    }

    if (!(await isAdminUser())) {
      await sb.auth.signOut();
      showGate(
        'Akses Ditolak',
        'Akun ini tidak terdaftar sebagai admin Spark Apparel. Hubungi pemilik website untuk mendapat akses.',
        'Masuk dengan Akun Lain'
      );
      return;
    }

    if ($('adminEmail')) $('adminEmail').textContent = (session.user && session.user.email) || '';

    bindNav();
    bindLogout();
    bindProductForm();
    bindKatalog();
    bindHero();

    await Promise.allSettled([loadProducts(), loadSections(), loadHeroContent()]);
  }

  init();
})();
