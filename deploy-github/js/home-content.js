/* =============================================================================
   Konten Beranda — hero dari Supabase (fallback statis)
   ============================================================================= */
(function () {
  async function loadHero() {
    if (!window.sb) return;
    try {
      const { data, error } = await window.sb
        .from('site_content')
        .select('value')
        .eq('key', 'hero')
        .maybeSingle();

      if (error) throw error;
      const hero = data && data.value;
      if (!hero) return;

      const headline = document.getElementById('heroHeadline');
      const cta = document.getElementById('heroCta');
      const image = document.getElementById('heroImg');
      const subtitle = document.getElementById('heroSubtitle');

      if (headline && hero.headline) headline.textContent = hero.headline;
      if (subtitle && hero.subtitle) subtitle.textContent = hero.subtitle;
      if (cta && hero.cta_label) cta.textContent = hero.cta_label;
      if (cta && hero.cta_url) cta.setAttribute('href', hero.cta_url);
      if (image && hero.image_url) image.setAttribute('src', hero.image_url);
    } catch (err) {
      console.warn('Gagal memuat konten hero dari Supabase, memakai konten statis.', err);
    }
  }

  loadHero();
})();
