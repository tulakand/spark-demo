/* =============================================================================
   Galeri Produk Publik — filter, sort, CTA WhatsApp, dan data dari Supabase
   ============================================================================= */
(function () {
  const grid = document.getElementById('masonryGrid');
  if (!grid) return;

  const mainBtns = document.querySelectorAll('.main-filter-btn');
  const subFiltersEl = document.getElementById('subFilters');
  const sortSelect = document.getElementById('sortSelect');

  const subCategoryMap = {
    jersey: ['Jersey Bola', 'Jersey Komunitas', 'Jersey Futsal', 'Jersey Esport'],
    kaos: ['Kaos Gathering', 'Kaos Komunitas', 'Kaos Event', 'Kaos Promosi']
  };

  let activeCat = 'all';

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function waLink(name) {
    const text = encodeURIComponent(`Halo Spark, saya mau tanya produk ${name}.`);
    return `https://wa.me/6285138727374?text=${text}`;
  }

  // Upload lama untuk "Jersey Tim" ternyata berisi foto wajah, bukan produk.
  // Pakai gambar jersey sementara sampai foto produknya diganti dari admin.
  const INVALID_IMAGE = '1797052543962-max_a_buatkan_jadi_hd_dan_.png';
  const FALLBACK_IMAGE = 'assets/hero-apparel.jpg';

  // Selama foto produk di database masih memakai gambar placeholder bersama,
  // tampilkan foto yang lebih spesifik per produk. Upload admin tetap diutamakan.
  const LOCAL_IMAGES = {
    'Kaos Combed 30s': 'assets/kaos.jpg',
    'Lanyard Tissue': 'assets/lanyard.jpg',
    'Bendera Satin': 'assets/bendera.jpg',
    'Kemeja Seragam': 'assets/kemeja.jpg',
    'Jersey Pro Team': 'assets/jersey-detail.jpg'
  };

  function productImage(p) {
    const url = p.image_url || '';
    if (!url || url.includes(INVALID_IMAGE)) return FALLBACK_IMAGE;

    const isSharedPlaceholder = /^assets\/(featured-apparel|featured-accessories|hero-apparel)\.jpg$/.test(url);
    if (isSharedPlaceholder && LOCAL_IMAGES[p.name]) return LOCAL_IMAGES[p.name];

    return url;
  }

  function cardHTML(p) {
    const name = p.name || 'custom';
    const link = waLink(name);
    const image = productImage(p);
    return `
      <article class="masonry-item break-inside-avoid group relative overflow-hidden bg-gray-100"
        data-cat="${esc(p.category)}" data-sub="${esc(p.subcategory || '')}"
        data-created="${esc(p.created_at || '')}" data-order="${esc(p.sort_order || 0)}">
        <a aria-label="Tanya ${esc(name)} via WhatsApp" href="${esc(link)}" target="_blank" rel="noopener noreferrer" class="block">
          <img src="${esc(image)}" alt="${esc(name)}"
            class="w-full h-auto object-cover group-hover:scale-105 transition duration-500" loading="lazy" decoding="async">
        </a>
        <button type="button" data-name="${esc(name)}" aria-label="Sukai ${esc(name)}" aria-pressed="false"
          class="like-btn absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 flex items-center justify-center text-[#008080] hover:scale-110 transition shadow">
          <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/>
          </svg>
        </button>
      </article>`;
  }

  const LIKE_KEY = 'sparkLikes';

  function readLikes() {
    try {
      const raw = JSON.parse(window.localStorage.getItem(LIKE_KEY) || '[]');
      return new Set(Array.isArray(raw) ? raw : []);
    } catch (e) {
      return new Set();
    }
  }

  function writeLikes(names) {
    try {
      window.localStorage.setItem(LIKE_KEY, JSON.stringify([...names]));
    } catch (e) {
      /* localStorage diblokir: like tetap berfungsi selama halaman terbuka */
    }
  }

  let likedNames = readLikes();

  function paintLike(btn, liked) {
    const name = btn.dataset.name || 'produk';
    btn.setAttribute('aria-pressed', String(liked));
    btn.setAttribute('aria-label', `${liked ? 'Hapus suka dari' : 'Sukai'} ${name}`);
    btn.classList.toggle('text-red-500', liked);
    btn.classList.toggle('text-[#008080]', !liked);
    btn.style.color = liked ? '#ef4444' : '';
    const svg = btn.querySelector('svg');
    if (svg) svg.setAttribute('fill', liked ? 'currentColor' : 'none');
  }

  function initLikes() {
    grid.querySelectorAll('.like-btn').forEach((btn) => {
      if (btn.dataset.likeBound === '1') return;
      btn.dataset.likeBound = '1';

      const name = btn.dataset.name || '';
      paintLike(btn, likedNames.has(name));

      btn.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();

        const liked = btn.getAttribute('aria-pressed') !== 'true';
        if (liked) likedNames.add(name);
        else likedNames.delete(name);

        paintLike(btn, liked);
        writeLikes(likedNames);
      });
    });
  }

  function applyFilter(cat, sub) {
    grid.querySelectorAll('.masonry-item').forEach((item) => {
      const matchCat = cat === 'all' || item.dataset.cat === cat;
      const matchSub = !sub || sub === 'all' || item.dataset.sub === sub;
      item.classList.toggle('hidden', !(matchCat && matchSub));
    });
  }

  function renderSubFilters(cat) {
    if (!subFiltersEl) return;
    const subs = subCategoryMap[cat];
    if (subs) {
      subFiltersEl.innerHTML =
        '<button type="button" data-sub="all" aria-pressed="true" class="sub-filter-btn bg-[#008080] text-white px-4 py-1.5 rounded-full text-xs font-medium">Semua</button>' +
        subs.map((s) => `<button type="button" data-sub="${esc(s)}" aria-pressed="false" class="sub-filter-btn bg-[#F5F5F5] text-[#111111] px-4 py-1.5 rounded-full text-xs font-medium hover:bg-gray-200">${esc(s)}</button>`).join('');
      subFiltersEl.classList.remove('hidden');
      subFiltersEl.classList.add('flex');

      subFiltersEl.querySelectorAll('.sub-filter-btn').forEach((sBtn) => {
        sBtn.addEventListener('click', () => {
          subFiltersEl.querySelectorAll('.sub-filter-btn').forEach((sb) => {
            sb.classList.remove('bg-[#008080]', 'text-white');
            sb.classList.add('bg-[#F5F5F5]', 'text-[#111111]');
            sb.setAttribute('aria-pressed', 'false');
          });
          sBtn.classList.remove('bg-[#F5F5F5]', 'text-[#111111]');
          sBtn.classList.add('bg-[#008080]', 'text-white');
          sBtn.setAttribute('aria-pressed', 'true');
          applyFilter(activeCat, sBtn.dataset.sub);
        });
      });
    } else {
      subFiltersEl.classList.add('hidden');
      subFiltersEl.classList.remove('flex');
      subFiltersEl.innerHTML = '';
    }
  }

  mainBtns.forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.classList.contains('bg-[#111111]')));
    btn.addEventListener('click', () => {
      activeCat = btn.dataset.cat;
      mainBtns.forEach((b) => {
        b.classList.remove('bg-[#111111]', 'text-white');
        b.classList.add('bg-[#F5F5F5]', 'text-[#111111]');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.remove('bg-[#F5F5F5]', 'text-[#111111]');
      btn.classList.add('bg-[#111111]', 'text-white');
      btn.setAttribute('aria-pressed', 'true');
      renderSubFilters(activeCat);
      applyFilter(activeCat, 'all');
    });
  });

  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      const mode = sortSelect.value;
      const cards = Array.from(grid.querySelectorAll('.masonry-item'));

      if (mode === 'random') {
        cards.sort(() => Math.random() - 0.5);
      } else {
        cards.sort((a, b) => {
          const createdA = a.dataset.created || '';
          const createdB = b.dataset.created || '';
          const orderA = Number(a.dataset.order || 0);
          const orderB = Number(b.dataset.order || 0);
          if (createdA !== createdB) {
            return mode === 'terlama'
              ? createdA.localeCompare(createdB)
              : createdB.localeCompare(createdA);
          }
          return mode === 'terlama' ? orderB - orderA : orderA - orderB;
        });
      }
      cards.forEach((c) => grid.appendChild(c));
    });
  }

  async function loadProducts() {
    if (!window.sb) return;
    try {
      const { data, error } = await window.sb
        .from('products')
        .select('*')
        .eq('is_published', true)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data && data.length) {
        grid.innerHTML = data.map(cardHTML).join('');
      }
    } catch (err) {
      console.warn('Gagal memuat produk dari Supabase, memakai data statis.', err);
    } finally {
      initLikes();
      applyFilter(activeCat, 'all');
      if (window.SparkReveal) window.SparkReveal.scan();
    }
  }

  initLikes();
  loadProducts();
})();
