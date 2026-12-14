/* =============================================================================
   Katalog Publik — tab dan pricelist dari Supabase (fallback statis)
   ============================================================================= */
(function () {
  const tabBtns = Array.from(document.querySelectorAll('.cat-tab-btn'));
  const tabPanels = document.querySelectorAll('.cat-tab-panel');

  function activate(btn, updateHash) {
    const targetId = btn.dataset.target;

    tabBtns.forEach((b) => {
      const active = b === btn;
      b.setAttribute('aria-selected', String(active));
      b.tabIndex = active ? 0 : -1;
      b.classList.toggle('border-[#008080]', active);
      b.classList.toggle('text-[#111111]', active);
      b.classList.toggle('border-transparent', !active);
      b.classList.toggle('text-gray-600', !active);
    });

    tabPanels.forEach((p) => {
      const active = p.id === targetId;
      p.classList.toggle('hidden', !active);
      p.setAttribute('aria-hidden', String(!active));
    });

    if (updateHash !== false) {
      const slug = targetId.replace(/^tab-/, '');
      try {
        history.replaceState(null, '', '#' + slug);
      } catch (e) {
        /* file:// atau browser lama: abaikan */
      }
    }

    // Pastikan isi tab yang baru tampil tidak tertinggal transparan (animasi scroll).
    requestAnimationFrame(() => window.dispatchEvent(new Event('scroll')));
  }

  function activateFromHash() {
    const slug = decodeURIComponent((window.location.hash || '').replace(/^#/, '')).toLowerCase();
    if (!slug) {
      const current = tabBtns.find((b) => b.getAttribute('aria-selected') === 'true') || tabBtns[0];
      if (current) activate(current, false);
      return;
    }
    const btn = tabBtns.find((b) => b.dataset.target === 'tab-' + slug);
    if (btn) activate(btn, false);
  }

  tabBtns.forEach((btn, index) => {
    btn.addEventListener('click', () => activate(btn));

    btn.addEventListener('keydown', (event) => {
      const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
      if (!keys.includes(event.key)) return;
      event.preventDefault();

      let nextIndex;
      if (event.key === 'Home') nextIndex = 0;
      else if (event.key === 'End') nextIndex = tabBtns.length - 1;
      else nextIndex = (index + (event.key === 'ArrowRight' ? 1 : -1) + tabBtns.length) % tabBtns.length;

      activate(tabBtns[nextIndex]);
      tabBtns[nextIndex].focus();
    });
  });

  window.addEventListener('hashchange', activateFromHash);
  activateFromHash();

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  async function loadPrices() {
    if (!window.sb) return;
    try {
      const [secRes, priceRes] = await Promise.all([
        window.sb.from('catalog_sections').select('*').order('sort_order', { ascending: true }),
        window.sb.from('catalog_prices').select('*').order('sort_order', { ascending: true })
      ]);
      if (secRes.error) throw secRes.error;
      if (priceRes.error) throw priceRes.error;

      const sections = secRes.data || [];
      const prices = priceRes.data || [];

      sections.forEach((sec) => {
        const tbody = document.querySelector(`tbody[data-section="${sec.id}"]`);
        if (!tbody) return;

        const rows = prices.filter((p) => p.section_id === sec.id);
        const colCount = Math.min(Math.max(Number(sec.col_count) || 1, 1), 3);
        const pad = colCount === 1 ? 'py-3' : 'py-2';

        tbody.innerHTML = rows.map((r, i) => {
          const bg = i % 2 ? 'bg-[#F5F5F5]/60' : 'bg-white';
          const accent = sec.accent ? 'text-[#008080]' : '';
          const priceCells = [r.price_1, r.price_2, r.price_3]
            .slice(0, colCount)
            .map((v) => `<td class="${pad} px-4 font-bold ${accent}">${esc(v || '-')}</td>`)
            .join('');
          return `<tr class="border-b border-gray-100 ${bg}"><td class="${pad} px-4 font-semibold">${esc(r.label)}</td>${priceCells}</tr>`;
        }).join('');
      });
    } catch (err) {
      console.warn('Gagal memuat pricelist dari Supabase, memakai data statis.', err);
    }
  }

  loadPrices();
})();
