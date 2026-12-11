/* ==========================================================================
   GRAFIK — Ruang Bercerita
   Application script
   --------------------------------------------------------------------------
   Fitur:
   - Loading screen dengan fallback timeout
   - Render postingan dari data seed + localStorage
   - Filter berdasarkan kanal
   - Pencarian teks (judul, isi, penulis)
   - Modal composer dengan validasi + focus trap
   - Upload media (gambar/video) dengan validasi ukuran
   - Hapus postingan
   - Notifikasi toast
   - Aksesibilitas: Escape, focus restoration, aria-* updates
   ========================================================================== */

(() => {
  "use strict";

  /* ---------- Konfigurasi --------------------------------------------- */
  const CONFIG = {
    maxImageSize: 5 * 1024 * 1024,   // 5 MB
    maxVideoSize: 50 * 1024 * 1024,  // 50 MB
    loadingTimeout: 1800,            // ms — fallback jika load event lambat
    storageKey: "grafik.posts.v1",
    excerptLength: 130,
    seedVersion: 1,
  };

  const COVER_COLORS = ["yellow", "blue", "red", "green"];

  /* ---------- Data seed ----------------------------------------------- */
  const SEED_POSTS = [
    {
      id: "seed-1",
      author: "Rani Pradnya",
      category: "Budaya",
      title: "Tenun yang Tak Pernah Selesai",
      content: "Di kampung ibu, alat tenun berbunyi sejak subuh. Setiap helai kain menyimpan hitungan hari dan tangan yang tidak boleh berhenti. Ketika kita membeli kain tenun, kita sebenarnya membeli waktu seseorang — waktu yang tidak bisa diulang. Maka jangan tawar harga tenun seolah ia hanya kain. Ia adalah kalender yang ditenun.",
      media: null,
      createdAt: "2026-11-19T08:00:00.000Z",
      seed: true,
    },
    {
      id: "seed-2",
      author: "Bagas Anindya",
      category: "Sosial",
      title: "Kebun Tetangga, Lumbung Kota",
      content: "Lahan kosong di ujung gang kini ditanami kangkung dan tomat. Awalnya hanya satu ibu yang menanam, lalu tetangga ikut. Sekarang ada panen kecil setiap dua minggu. Bukan soal pangan gratis — soal melihat bahwa kota masih bisa dirawat oleh tangan-tangan kecil. Kebun komunitas bukan proyek, ia kebiasaan.",
      media: null,
      createdAt: "2026-11-17T10:30:00.000Z",
      seed: true,
    },
    {
      id: "seed-3",
      author: "Sinta Larasati",
      category: "Teknologi",
      title: "Perangkat Lunak yang Mengenal Bahasa Kita",
      content: "Sebagian besar model bahasa dilatih dengan teks bahasa Inggris. Tapi ada tim kecil yang mengumpulkan teks bahasa daerah — Jawa, Sunda, Bugis — agar teknologi tidak hanya bicara satu bahasa. Ini bukan soal nasionalisme, soal agar nenek kita bisa membaca resep digital tanpa harus belajar bahasa asing dulu.",
      media: null,
      createdAt: "2026-11-15T14:00:00.000Z",
      seed: true,
    },
    {
      id: "seed-4",
      author: "Yuda Mahendra",
      category: "Catatan",
      title: "Surat untuk Kota yang Berubah",
      content: "Sore ini saya lewat jalan yang dulu saya kenal. Toko buku itu sudah jadi kafe. Kafe itu sudah jadi minimarket. Saya tidak marah, hanya ingin mencatat bahwa ingatan juga punya masa kedaluwarsa. Maka saya tulis ini sebelum lupa: di sudut ini pernah ada seseorang yang menjual buku bekas dan tersenyum setiap kali pelanggan datang.",
      media: null,
      createdAt: "2026-11-13T16:45:00.000Z",
      seed: true,
    },
    {
      id: "seed-5",
      author: "Wira Santosa",
      category: "Budaya",
      title: "Makan Malam di Pinggir Jalan",
      content: "Warung tenda buka saat malam tumbuh. Lampu jalan jadi atap, trotoar jadi meja. Di sini orang tidak terburu-buru — ada waktu untuk cerita, untuk tawa yang lambat. Kita sering menyebut ini tempat murah, padahal yang dijual bukan hanya makanan. Yang dijual adalah waktu untuk diam bersama, dan itu mahal di tempat lain.",
      media: null,
      createdAt: "2026-11-11T19:00:00.000Z",
      seed: true,
    },
    {
      id: "seed-6",
      author: "Citra Wulandari",
      category: "Sosial",
      title: "Perpustakaan di Teras Rumah",
      content: "Bu Mira menyimpan buku-bukunya di teras. Siapa saja boleh pinjam, cukup tulis nama di buku catatan. Tidak ada denda, tidak ada tenggat. Katanya, buku yang tidak dibaca adalah buku yang mati. Maka biarkan saja ia berjalan dari tangan ke tangan. Sekarang terasnya selalu ramai setiap sore.",
      media: null,
      createdAt: "2026-11-09T11:15:00.000Z",
      seed: true,
    },
  ];

  /* ---------- State ---------------------------------------------------- */
  const state = {
    posts: [],
    activeCategory: "Semua",
    searchQuery: "",
  };

  /* ---------- DOM refs ------------------------------------------------ */
  const $ = (sel) => document.querySelector(sel);
  const els = {
    loading: $("#loadingScreen"),
    posts: $("#posts"),
    postCount: $("#postCount"),
    filters: $("#filters"),
    searchInput: $("#searchInput"),
    searchJump: $("#searchJump"),
    openComposer: $("#openComposer"),
    modal: $("#modal"),
    closeComposer: $("#closeComposer"),
    postForm: $("#postForm"),
    formMessage: $("#formMessage"),
    author: $("#author"),
    category: $("#category"),
    title: $("#title"),
    content: $("#content"),
    media: $("#media"),
    toast: $("#toast"),
  };

  /* ---------- Utilities ----------------------------------------------- */
  const escapeHtml = (str) =>
    String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");

  const formatDate = (iso) => {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch {
      return "—";
    }
  };

  const makeExcerpt = (text) => {
    const clean = String(text).replace(/\s+/g, " ").trim();
    if (clean.length <= CONFIG.excerptLength) return clean;
    return clean.slice(0, CONFIG.excerptLength).trimEnd() + "…";
  };

  const initials = (name) =>
    String(name)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] || "")
      .join("")
      .toUpperCase();

  const uid = () =>
    "p-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);

  /* ---------- Toast --------------------------------------------------- */
  let toastTimer = null;
  function showToast(message, isError = false) {
    if (!els.toast) return;
    clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.classList.toggle("is-error", isError);
    els.toast.hidden = false;
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 2800);
  }

  /* ---------- Persistence --------------------------------------------- */
  function loadPosts() {
    let saved = [];
    try {
      const raw = localStorage.getItem(CONFIG.storageKey);
      if (raw) saved = JSON.parse(raw) || [];
    } catch {
      saved = [];
    }
    // Seed selalu hadir; postingan user disisipkan di depan.
    const userPosts = saved.filter((p) => p && !p.seed);
    state.posts = [...userPosts, ...SEED_POSTS];
  }

  function savePosts() {
    try {
      const userPosts = state.posts.filter((p) => !p.seed);
      localStorage.setItem(CONFIG.storageKey, JSON.stringify(userPosts));
    } catch (err) {
      console.warn("Gagal menyimpan:", err);
      showToast("Penyimpanan penuh, perubahan tidak tersimpan.", true);
    }
  }

  /* ---------- Render -------------------------------------------------- */
  function getFilteredPosts() {
    const q = state.searchQuery.toLowerCase();
    return state.posts.filter((p) => {
      const matchCat =
        state.activeCategory === "Semua" || p.category === state.activeCategory;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        p.author.toLowerCase().includes(q)
      );
    });
  }

  function renderPosts() {
    const list = getFilteredPosts();
    els.postCount.textContent = String(state.posts.length).padStart(2, "0");

    if (list.length === 0) {
      els.posts.innerHTML =
        '<div class="empty">Belum ada tulisan di kanal ini.</div>';
      els.posts.setAttribute("aria-busy", "false");
      return;
    }

    const html = list
      .map((p, idx) => {
        const coverColor = COVER_COLORS[idx % COVER_COLORS.length];
        const mark = String(idx + 1).padStart(2, "0");
        const mediaHtml = p.media
          ? p.media.type === "video"
            ? `<video src="${p.media.src}" autoplay muted loop playsinline></video>`
            : `<img src="${p.media.src}" alt="Media untuk ${escapeHtml(p.title)}" loading="lazy">`
          : "";
        const hasMediaClass = p.media ? " has-media" : "";
        const deleteBtn = p.seed
          ? ""
          : `<button class="post-delete" type="button" data-action="delete" data-id="${p.id}" aria-label="Hapus tulisan ${escapeHtml(p.title)}">×</button>`;

        return `
          <article class="post-card" data-id="${p.id}">
            ${deleteBtn}
            <div class="post-cover ${coverColor}${hasMediaClass}" data-mark="${mark}">
              ${mediaHtml}
            </div>
            <div class="post-body">
              <div class="post-meta">
                <span>${escapeHtml(p.category)}</span>
                <time datetime="${p.createdAt}">${formatDate(p.createdAt)}</time>
              </div>
              <h3>${escapeHtml(p.title)}</h3>
              <p>${escapeHtml(makeExcerpt(p.content))}</p>
              <div class="post-author">
                <span class="avatar" aria-hidden="true">${escapeHtml(initials(p.author))}</span>
                <span>${escapeHtml(p.author)}</span>
              </div>
            </div>
          </article>`;
      })
      .join("");

    els.posts.innerHTML = html;
    els.posts.setAttribute("aria-busy", "false");
  }

  /* ---------- Filter & search ----------------------------------------- */
  function setCategory(cat) {
    state.activeCategory = cat;
    Array.from(els.filters.querySelectorAll(".filter")).forEach((btn) => {
      const active = btn.dataset.category === cat;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    renderPosts();
  }

  function setSearch(q) {
    state.searchQuery = q.trim();
    renderPosts();
  }

  /* ---------- Modal --------------------------------------------------- */
  let lastFocused = null;

  function openModal() {
    lastFocused = document.activeElement;
    els.modal.classList.add("is-open");
    els.modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    // Fokus pertama ke field judul agar siap menulis
    window.requestAnimationFrame(() => {
      els.title.focus();
    });
    document.addEventListener("keydown", onModalKeydown);
  }

  function closeModal() {
    els.modal.classList.remove("is-open");
    els.modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    document.removeEventListener("keydown", onModalKeydown);
    if (lastFocused && typeof lastFocused.focus === "function") {
      lastFocused.focus();
    }
  }

  function onModalKeydown(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.key === "Tab") {
      trapFocus(e);
    }
  }

  function trapFocus(e) {
    const focusable = els.modal.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const visible = Array.from(focusable).filter(
      (el) => el.offsetParent !== null || el === document.activeElement
    );
    if (visible.length === 0) return;

    const first = visible[0];
    const last = visible[visible.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  /* ---------- Form & validation --------------------------------------- */
  function validateForm(data) {
    if (!data.author.trim()) return "Nama penulis wajib diisi.";
    if (!data.title.trim()) return "Judul wajib diisi.";
    if (!data.content.trim()) return "Cerita tidak boleh kosong.";
    if (data.title.length > 90) return "Judul terlalu panjang (maks 90 karakter).";
    if (data.content.length > 10000)
      return "Cerita terlalu panjang (maks 10.000 karakter).";
    return null;
  }

  function handleFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        resolve(null);
        return;
      }
      const isImage = file.type.startsWith("image/");
      const isVideo = file.type.startsWith("video/");
      if (!isImage && !isVideo) {
        reject(new Error("Format file tidak didukung."));
        return;
      }
      if (isImage && file.size > CONFIG.maxImageSize) {
        reject(new Error("Ukuran foto melebihi 5 MB."));
        return;
      }
      if (isVideo && file.size > CONFIG.maxVideoSize) {
        reject(new Error("Ukuran video melebihi 50 MB."));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Gagal membaca file."));
      reader.onload = () => {
        resolve({
          type: isImage ? "image" : "video",
          src: reader.result,
        });
      };
      reader.readAsDataURL(file);
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const data = {
      author: els.author.value,
      category: els.category.value,
      title: els.title.value,
      content: els.content.value,
    };

    const error = validateForm(data);
    if (error) {
      showFormError(error);
      return;
    }

    let media = null;
    const file = els.media.files && els.media.files[0];
    if (file) {
      try {
        media = await handleFile(file);
      } catch (err) {
        showFormError(err.message);
        return;
      }
    }

    const post = {
      id: uid(),
      author: data.author.trim(),
      category: data.category,
      title: data.title.trim(),
      content: data.content.trim(),
      media,
      createdAt: new Date().toISOString(),
      seed: false,
    };

    state.posts.unshift(post);
    savePosts();
    renderPosts();

    els.postForm.reset();
    hideFormError();
    closeModal();
    showToast("Cerita diterbitkan.");
  }

  function showFormError(msg) {
    els.formMessage.textContent = msg;
    els.formMessage.hidden = false;
  }
  function hideFormError() {
    els.formMessage.textContent = "";
    els.formMessage.hidden = true;
  }

  /* ---------- Delete -------------------------------------------------- */
  function deletePost(id) {
    const idx = state.posts.findIndex((p) => p.id === id);
    if (idx === -1) return;
    if (!confirm("Hapus tulisan ini? Tindakan tidak bisa dibatalkan.")) return;
    state.posts.splice(idx, 1);
    savePosts();
    renderPosts();
    showToast("Tulisan dihapus.");
  }

  /* ---------- Event binding ------------------------------------------- */
  function bindEvents() {
    // Filter (event delegation)
    els.filters.addEventListener("click", (e) => {
      const btn = e.target.closest(".filter");
      if (!btn) return;
      setCategory(btn.dataset.category);
    });

    // Search
    let searchTimer = null;
    els.searchInput.addEventListener("input", (e) => {
      clearTimeout(searchTimer);
      const value = e.target.value;
      searchTimer = setTimeout(() => setSearch(value), 120);
    });

    // Search jump
    els.searchJump.addEventListener("click", () => {
      els.searchInput.focus();
      els.searchInput.scrollIntoView({ behavior: "smooth", block: "center" });
    });

    // Composer
    els.openComposer.addEventListener("click", openModal);
    els.closeComposer.addEventListener("click", closeModal);
    els.modal.addEventListener("click", (e) => {
      if (e.target === els.modal) closeModal();
    });
    els.postForm.addEventListener("submit", handleSubmit);

    // Post delete (event delegation)
    els.posts.addEventListener("click", (e) => {
      const btn = e.target.closest('[data-action="delete"]');
      if (!btn) return;
      deletePost(btn.dataset.id);
    });

    // Clear form error on input
    els.postForm.addEventListener("input", hideFormError, true);
  }

  /* ---------- Loading screen ------------------------------------------ */
  function hideLoadingScreen() {
    if (!els.loading) return;
    els.loading.classList.add("is-hidden");
    window.setTimeout(() => {
      if (els.loading && els.loading.parentNode) {
        els.loading.parentNode.removeChild(els.loading);
      }
    }, 700);
  }

  /* ---------- Init ---------------------------------------------------- */
  function init() {
    loadPosts();
    renderPosts();
    bindEvents();

    // Sembunyikan loading screen saat window load, atau fallback timeout
    let dismissed = false;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      hideLoadingScreen();
    };

    if (document.readyState === "complete") {
      window.requestAnimationFrame(dismiss);
    } else {
      window.addEventListener("load", dismiss, { once: true });
    }
    window.setTimeout(dismiss, CONFIG.loadingTimeout);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
