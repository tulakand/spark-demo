/* =============================================================================
   Spark Apparel — Welcome / splash screen
   Muncul sekali per browser (localStorage) dan hanya di index.html.
   Overlay disembunyikan secara default, jadi kalau JS gagal beranda tetap aman.
   ============================================================================= */
(function () {
  const KEY = 'sparkWelcomeSeen';
  const overlay = document.getElementById('sparkWelcome');
  const button = document.getElementById('sparkWelcomeBtn');
  if (!overlay || !button) return;

  const params = new URLSearchParams(window.location.search);
  const force = params.get('welcome');

  let seen = false;
  try {
    // localStorage dipakai (bukan sessionStorage) supaya refresh tidak memunculkan splash lagi.
    seen = window.localStorage.getItem(KEY) === '1';
  } catch (e) {
    seen = false;
  }

  // ?welcome=1 memaksa tampil (untuk demo), ?welcome=0 melewati.
  if (force === '0' || (seen && force !== '1')) return;

  const root = document.documentElement;
  let closed = false;

  function lockScroll(lock) {
    root.classList.toggle('spark-welcome-lock', lock);
    document.body.classList.toggle('spark-welcome-lock', lock);
  }

  function rememberSeen() {
    try {
      window.localStorage.setItem(KEY, '1');
    } catch (e) {
      /* private mode / storage penuh: abaikan */
    }
  }

  function close() {
    if (closed) return;
    closed = true;
    rememberSeen();
    overlay.classList.add('is-closing');
    // Scroll tetap dikunci sampai overlay benar-benar hilang.
    window.setTimeout(function () {
      overlay.hidden = true;
      overlay.classList.remove('is-closing', 'is-open');
      lockScroll(false);
    }, 500);

    // Kembalikan fokus ke konten utama agar keyboard user tidak "hilang".
    const target = document.getElementById('heroHeadline') || document.body;
    if (target && typeof target.focus === 'function') {
      if (target !== document.body && !target.hasAttribute('tabindex')) {
        target.setAttribute('tabindex', '-1');
        target.addEventListener('blur', function onBlur() {
          target.removeAttribute('tabindex');
          target.removeEventListener('blur', onBlur);
        });
      }
      target.focus({ preventScroll: true });
    }
  }

  overlay.hidden = false;
  lockScroll(true);

  // Tambahkan is-open di frame berikutnya supaya animasi masuk berjalan.
  window.requestAnimationFrame(function () {
    overlay.classList.add('is-open');
    button.focus({ preventScroll: true });
  });

  button.addEventListener('click', close);

  overlay.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    // Fokus terkunci di tombol selama splash tampil.
    if (event.key === 'Tab') {
      event.preventDefault();
      button.focus({ preventScroll: true });
    }
  });
})();
