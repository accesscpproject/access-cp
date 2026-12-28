/**
 * ACCESS-CP Project - Main JavaScript Application
 * Handles feed filtering, search, sorting, modal lightbox,
 * language switching, accessibility options & toast notifications.
 */

document.addEventListener("DOMContentLoaded", () => {
  // State
  let currentLanguage = localStorage.getItem("accesscp_lang") || "tr";
  let currentFilter = "all";
  let currentSort = "desc"; // desc = newest first
  let searchQuery = "";

  // Elements
  const postsContainer = document.getElementById("postsGrid");
  const postCountEl = document.getElementById("postCount");
  const searchInput = document.getElementById("feedSearch");
  const sortSelect = document.getElementById("sortOrder");
  const filterButtons = document.querySelectorAll(".filter-chip");
  const langToggleBtn = document.getElementById("langToggleBtn");
  const contrastToggleBtn = document.getElementById("contrastToggleBtn");
  const fontToggleBtn = document.getElementById("fontToggleBtn");
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const mainNav = document.getElementById("mainNav");
  const toastEl = document.getElementById("toast");
  const modalOverlay = document.getElementById("mediaModal");
  const modalImage = document.getElementById("modalImage");
  const modalCaption = document.getElementById("modalCaption");
  const modalCloseBtn = document.getElementById("modalCloseBtn");

  // Translation Dictionary
  const I18N = {
    tr: {
      postCount: (n) => `${n} paylaşım`,
      directLinkBtn: "Paylaşımın aslına git",
      copyLinkBtn: "Bağlantıyı kopyala",
      copiedToast: "Bağlantı kopyalandı.",
      noPostsFound: "Aramanıza uyan paylaşım bulunamadı.",
      viewImage: "Görseli büyüt",
      readMore: "Devamını göster",
      readLess: "Daha az göster",
      langSwitch: "EN",
      fontToast: "Yazı boyutu:",
      fontNames: ["Normal", "Büyük", "Çok büyük"],
      emptyHint: "Başka bir kelime deneyin ya da filtreyi değiştirin.",
      emptyResetBtn: "Filtreleri temizle",
      prevSlide: "Önceki görsel",
      nextSlide: "Sonraki görsel",
      slideLabel: (i, n) => `${n} görselden ${i}. görsele git`,
      shareBtn: "Paylaş",
      shareLabel: (title) => `Bu paylaşımı paylaş: ${title}`,
      shareCopied: "Paylaşım bağlantısı kopyalandı.",
      copyOriginalLabel: "Paylaşımın aslının bağlantısını kopyala",
      videoBadge: "Video",
      watchVideoLabel: (p) => `Videoyu ${p}'da izle`
    },
    en: {
      postCount: (n) => (n === 1 ? "1 post" : `${n} posts`),
      directLinkBtn: "Open original post",
      copyLinkBtn: "Copy link",
      copiedToast: "Link copied.",
      noPostsFound: "No posts match your search.",
      viewImage: "Enlarge image",
      readMore: "Show more",
      readLess: "Show less",
      langSwitch: "TR",
      fontToast: "Text size:",
      fontNames: ["Normal", "Large", "Extra large"],
      emptyHint: "Try another word or change the filter.",
      emptyResetBtn: "Clear filters",
      prevSlide: "Previous image",
      nextSlide: "Next image",
      slideLabel: (i, n) => `Go to image ${i} of ${n}`,
      shareBtn: "Share",
      shareLabel: (title) => `Share this post: ${title}`,
      shareCopied: "Post link copied.",
      copyOriginalLabel: "Copy link to the original post",
      videoBadge: "Video",
      watchVideoLabel: (p) => `Watch the video on ${p}`
    }
  };

  const PLATFORM_NAMES = { instagram: "Instagram", facebook: "Facebook", x: "X", linkedin: "LinkedIn" };

  // Platform ikonları index.html içindeki SVG ikon setinden gelir (#i-instagram ...).
  const PLATFORMS = ["instagram", "facebook", "x", "linkedin"];

  // Paylaşım metinleri dış kaynaklardan (sosyal medya) gelir; HTML'e
  // yerleştirmeden önce özel karakterler etkisizleştirilir.
  const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
  }

  // Toast Function
  let toastTimeout;
  function showToast(message) {
    if (!toastEl) return;
    toastEl.querySelector(".toast-text").textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toastEl.classList.remove("show");
    }, 3200);
  }

  // Populate Header/Social profile cards
  function initSocialChannelLinks() {
    if (typeof SOCIAL_PROFILES === "undefined") return;

    Object.keys(SOCIAL_PROFILES).forEach((platform) => {
      const info = SOCIAL_PROFILES[platform];
      const linkElements = document.querySelectorAll(`[data-social-channel="${platform}"]`);
      linkElements.forEach((el) => {
        el.href = info.url;
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener noreferrer");
      });
    });
  }

  // Büyük/küçük harf ve aksan duyarsız arama: "TÜRKİYE", "Türkiye" ve
  // Türkçe klavyesi olmayan ortakların yazdığı "turkiye" aynı sonucu verir.
  function foldCase(value) {
    return String(value || "")
      .toLocaleLowerCase("tr")
      .replace(/ı/g, "i")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "");
  }

  function setFilter(filter) {
    currentFilter = filter;
    filterButtons.forEach((b) => {
      const isActive = b.dataset.filter === filter;
      b.classList.toggle("active", isActive);
      b.setAttribute("aria-pressed", String(isActive));
    });
  }

  // Filter & Sort Posts
  function getFilteredPosts() {
    if (typeof POSTS_DATA === "undefined") return [];

    let result = [...POSTS_DATA];

    // Filter by platform
    if (currentFilter !== "all") {
      result = result.filter((p) => p.platform.toLowerCase() === currentFilter.toLowerCase());
    }

    // Filter by search query
    const q = foldCase(searchQuery).trim();
    if (q !== "") {
      result = result.filter((p) => {
        const haystack = foldCase(
          [p.title?.tr, p.title?.en, p.caption?.tr, p.caption?.en, (p.tags || []).join(" "), p.author].join(" ")
        );
        return haystack.includes(q);
      });
    }

    // Sort by date (publishedAt if present for exact same-day ordering)
    result.sort((a, b) => {
      const dateA = new Date(a.publishedAt || a.date).getTime();
      const dateB = new Date(b.publishedAt || b.date).getTime();
      return currentSort === "desc" ? dateB - dateA : dateA - dateB;
    });

    return result;
  }

  // Render Post Cards
  function renderPosts() {
    if (!postsContainer) return;
    const posts = getFilteredPosts();
    const t = I18N[currentLanguage];

    if (postCountEl) {
      postCountEl.textContent = t.postCount(posts.length);
    }

    if (posts.length === 0) {
      postsContainer.innerHTML = `
        <div class="feed-empty">
          <svg class="icon empty-icon" aria-hidden="true"><use href="#i-search" /></svg>
          <h3 style="margin-bottom: 8px;">${t.noPostsFound}</h3>
          <p style="color: var(--text-muted); margin-bottom: 16px;">${t.emptyHint}</p>
          <button type="button" class="btn btn-secondary btn-reset-filters" id="resetFiltersBtn">${t.emptyResetBtn}</button>
        </div>
      `;
      document.getElementById("resetFiltersBtn")?.addEventListener("click", () => {
        setFilter("all");
        searchQuery = "";
        if (searchInput) {
          searchInput.value = "";
          searchInput.focus();
        }
        renderPosts();
      });
      return;
    }

    postsContainer.innerHTML = posts
      .map((post, index) => {
        const captionId = `post-caption-${index}`;
        const rawTitle = post.title?.[currentLanguage] || post.title?.tr || "";
        const title = esc(rawTitle);
        const caption = esc(post.caption?.[currentLanguage] || post.caption?.tr || "");
        const dateStr = esc(post.dateFormatted?.[currentLanguage] || post.date);
        const platform = PLATFORMS.includes(post.platform) ? post.platform : "";
        const iconSvg = platform
          ? `<svg class="icon" aria-hidden="true"><use href="#i-${platform}" /></svg>`
          : "";
        const platformName = esc(PLATFORM_NAMES[post.platform] || post.platform);
        const directUrl = /^https?:\/\//i.test(post.directUrl || "") ? esc(post.directUrl) : "#";
        const gallery = (Array.isArray(post.gallery) && post.gallery.length ? post.gallery : post.media ? [post.media] : [])
          .map((src) => esc(src));
        const encodedTitle = encodeURIComponent(rawTitle);

        const slideButton = (src, i, total) => `
                <button type="button" class="post-media-container${total > 1 ? " carousel-slide" : ""}${i === 0 ? " is-active" : ""}" data-media-url="${src}" data-title="${encodedTitle}" aria-label="${esc(t.viewImage)}: ${title}${total > 1 ? ` (${i + 1}/${total})` : ""}"${i === 0 ? "" : ' hidden tabindex="-1"'}>
                  <img src="${src}" alt="" class="post-media-img" loading="lazy" />
                  <span class="post-media-overlay" aria-hidden="true">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/></svg>
                    <span>${t.viewImage}</span>
                  </span>
                </button>`;

        let mediaHtml = "";
        const videoSrc = /^media\//.test(post.videoSrc || "") ? esc(post.videoSrc) : "";
        if (videoSrc) {
          mediaHtml = `
                <div class="post-video">
                  <video controls playsinline preload="none" poster="${gallery[0] || ""}" aria-label="${esc(t.videoBadge)}: ${title}">
                    <source src="${videoSrc}" type="${videoSrc.endsWith(".webm") ? "video/webm" : "video/mp4"}" />
                  </video>
                  <span class="video-badge" aria-hidden="true">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                    ${t.videoBadge}
                  </span>
                </div>`;
        } else if (post.isVideo && gallery.length >= 1 && directUrl !== "#") {
          mediaHtml = `
                <a href="${directUrl}" target="_blank" rel="noopener noreferrer" class="post-media-container is-video" aria-label="${esc(t.watchVideoLabel(platformName))}: ${title}">
                  <img src="${gallery[0]}" alt="" class="post-media-img" loading="lazy" />
                  <span class="video-badge" aria-hidden="true">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                    ${t.videoBadge}
                  </span>
                  <span class="post-media-overlay" aria-hidden="true">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                    <span>${esc(t.watchVideoLabel(platformName))}</span>
                  </span>
                </a>`;
        } else if (gallery.length === 1) {
          mediaHtml = slideButton(gallery[0], 0, 1);
        } else if (gallery.length > 1) {
          const dots = gallery
            .map(
              (_, i) =>
                `<button type="button" class="carousel-dot${i === 0 ? " is-active" : ""}" data-index="${i}" aria-label="${esc(t.slideLabel(i + 1, gallery.length))}"${i === 0 ? ' aria-current="true"' : ""}></button>`
            )
            .join("");
          mediaHtml = `
              <div class="post-carousel" role="group" aria-roledescription="carousel" aria-label="${title}" data-index="0">
                <div class="carousel-track">
                  ${gallery.map((src, i) => slideButton(src, i, gallery.length)).join("")}
                </div>
                <button type="button" class="carousel-arrow carousel-prev" aria-label="${esc(t.prevSlide)}" disabled>
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                </button>
                <button type="button" class="carousel-arrow carousel-next" aria-label="${esc(t.nextSlide)}">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                </button>
                <span class="carousel-counter" aria-live="polite">1 / ${gallery.length}</span>
                <div class="carousel-dots">${dots}</div>
              </div>`;
        }

        const tagsHtml = (post.tags || [])
          .map((tag) => `<span class="tag-pill">${esc(tag)}</span>`)
          .join("");

        return `
          <article class="post-card" id="post-${esc(post.id)}" data-post-id="${esc(post.id)}" tabindex="-1">
            <div class="post-header">
              <div class="post-author">
                <img src="assets/images/logo.png" alt="" class="post-avatar" width="40" height="40" />
                <div>
                  <div class="post-author-name">${esc(post.author || "ACCESS-CP")}</div>
                  <div class="post-date">${dateStr}</div>
                </div>
              </div>
              <span class="post-platform-badge ${platform}">
                ${iconSvg}
                <span>${platformName}</span>
              </span>
            </div>

            ${mediaHtml}

            <div class="post-body">
              <h3 class="post-title">${title}</h3>
              ${
                caption
                  ? `<p class="post-caption is-clamped" id="${captionId}">${caption}</p>
              <button type="button" class="btn-read-more" aria-expanded="false" aria-controls="${captionId}" hidden>${t.readMore}</button>`
                  : ""
              }
              ${tagsHtml ? `<div class="post-tags">${tagsHtml}</div>` : ""}
            </div>

            <div class="post-footer">
              <a href="${directUrl}" target="_blank" rel="noopener noreferrer" class="btn-direct-link">
                <span>${t.directLinkBtn}</span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
              </a>
              <button type="button" class="btn-share-post" data-post-id="${esc(post.id)}" aria-label="${esc(t.shareLabel(rawTitle))}" title="${esc(t.shareBtn)}">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98"/><path d="m15.41 6.51-6.82 3.98"/></svg>
                <span>${t.shareBtn}</span>
              </button>
              <button type="button" class="btn-copy-link" data-url="${directUrl}" title="${t.copyOriginalLabel}" aria-label="${t.copyOriginalLabel}">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
              </button>
            </div>
          </article>
        `;
      })
      .join("");

    attachPostCardEvents();
  }

  // "Devamını göster" düğmesi yalnızca metin gerçekten kesildiğinde görünür.
  function updateReadMoreButtons() {
    document.querySelectorAll(".btn-read-more").forEach((btn) => {
      const caption = document.getElementById(btn.getAttribute("aria-controls"));
      if (!caption) return;
      const isExpanded = btn.getAttribute("aria-expanded") === "true";
      const isCut = caption.scrollHeight > caption.clientHeight + 2;
      btn.hidden = !isExpanded && !isCut;
    });
  }

  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(updateReadMoreButtons, 150);
  });

  // Card Event Listeners
  function attachPostCardEvents() {
    document.querySelectorAll(".btn-read-more").forEach((btn) => {
      btn.addEventListener("click", () => {
        const caption = document.getElementById(btn.getAttribute("aria-controls"));
        if (!caption) return;
        const expand = btn.getAttribute("aria-expanded") !== "true";
        const t = I18N[currentLanguage];
        caption.classList.toggle("is-clamped", !expand);
        btn.setAttribute("aria-expanded", String(expand));
        btn.textContent = expand ? t.readLess : t.readMore;
      });
    });
    updateReadMoreButtons();

    // Copy link buttons
    document.querySelectorAll(".btn-copy-link").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        const url = btn.getAttribute("data-url");
        if (!url || url === "#") return;
        const t = I18N[currentLanguage];
        const manualCopy = () => prompt(t.copyLinkBtn, url);
        if (navigator.clipboard) {
          navigator.clipboard.writeText(url).then(() => showToast(t.copiedToast)).catch(manualCopy);
        } else {
          manualCopy();
        }
      });
    });

    // Çok görselli paylaşımlar: oklar, noktalar, klavye okları ve parmakla kaydırma.
    document.querySelectorAll(".post-carousel").forEach(initCarousel);

    // Paylaş: yalnızca bu paylaşımın bağlantısını paylaşır.
    document.querySelectorAll(".btn-share-post").forEach((btn) => {
      btn.addEventListener("click", () => sharePost(btn.dataset.postId));
    });

    // Video: oynarken etiketi gizle; bir video başlayınca diğerlerini durdur.
    document.querySelectorAll(".post-video video").forEach((video) => {
      video.addEventListener("play", () => {
        video.parentElement.classList.add("is-playing");
        document.querySelectorAll(".post-video video").forEach((other) => {
          if (other !== video && !other.paused) other.pause();
        });
      });
      video.addEventListener("ended", () => video.parentElement.classList.remove("is-playing"));
    });

    // Media click for Lightbox Modal
    document.querySelectorAll(".post-media-container:not(.is-video)").forEach((container) => {
      container.addEventListener("click", () => {
        const mediaUrl = container.getAttribute("data-media-url");
        const title = decodeURIComponent(container.getAttribute("data-title") || "");
        if (modalOverlay && modalImage) {
          modalOpener = container;
          modalImage.src = mediaUrl;
          modalImage.alt = title;
          if (modalCaption) modalCaption.textContent = title;
          modalOverlay.classList.add("open");
          document.body.style.overflow = "hidden";
          modalCloseBtn?.focus();
        }
      });
    });
  }

  function initCarousel(carousel) {
    const slides = [...carousel.querySelectorAll(".carousel-slide")];
    const dots = [...carousel.querySelectorAll(".carousel-dot")];
    const prevBtn = carousel.querySelector(".carousel-prev");
    const nextBtn = carousel.querySelector(".carousel-next");
    const counter = carousel.querySelector(".carousel-counter");
    const total = slides.length;
    if (total < 2) return;

    function goTo(index, moveFocus = false) {
      const current = Math.max(0, Math.min(total - 1, index));
      carousel.dataset.index = String(current);
      slides.forEach((slide, i) => {
        const active = i === current;
        slide.classList.toggle("is-active", active);
        slide.hidden = !active;
        if (active) slide.removeAttribute("tabindex");
        else slide.setAttribute("tabindex", "-1");
      });
      dots.forEach((dot, i) => {
        const active = i === current;
        dot.classList.toggle("is-active", active);
        if (active) dot.setAttribute("aria-current", "true");
        else dot.removeAttribute("aria-current");
      });
      if (prevBtn) prevBtn.disabled = current === 0;
      if (nextBtn) nextBtn.disabled = current === total - 1;
      if (counter) counter.textContent = `${current + 1} / ${total}`;
      if (moveFocus) slides[current].focus();
    }

    const currentIndex = () => Number(carousel.dataset.index) || 0;

    prevBtn?.addEventListener("click", () => goTo(currentIndex() - 1));
    nextBtn?.addEventListener("click", () => goTo(currentIndex() + 1));
    dots.forEach((dot) => dot.addEventListener("click", () => goTo(Number(dot.dataset.index))));

    carousel.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(currentIndex() - 1, true);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goTo(currentIndex() + 1, true);
      }
    });

    // Dokunmatik ekranda yatay kaydırma
    let startX = null;
    let startY = null;
    let swiped = false;
    carousel.addEventListener(
      "touchstart",
      (e) => {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        swiped = false;
      },
      { passive: true }
    );
    carousel.addEventListener(
      "touchend",
      (e) => {
        if (startX === null) return;
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
          swiped = true;
          goTo(currentIndex() + (dx < 0 ? 1 : -1));
        }
        startX = null;
      },
      { passive: true }
    );
    // Kaydırma hareketi görseli büyütme penceresini açmasın.
    carousel.addEventListener(
      "click",
      (e) => {
        if (swiped && e.target.closest(".carousel-slide")) {
          e.stopPropagation();
          e.preventDefault();
          swiped = false;
        }
      },
      true
    );
  }

  // Her paylaşımın kendi adresi: <site>/p/<id>/ — sosyal medyada o paylaşımın
  // görseli ve başlığıyla önizlenir, açılınca sitede o paylaşıma gider.
  function postShareUrl(id) {
    const base = new URL(".", location.href.split("#")[0].split("?")[0]);
    return new URL(`p/${encodeURIComponent(id)}/`, base).href;
  }

  function copyText(text, successMessage) {
    const manualCopy = () => prompt(I18N[currentLanguage].copyLinkBtn, text);
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => showToast(successMessage)).catch(manualCopy);
    } else {
      manualCopy();
    }
  }

  function sharePost(id) {
    if (typeof POSTS_DATA === "undefined") return;
    const post = POSTS_DATA.find((p) => p.id === id);
    if (!post) return;
    const t = I18N[currentLanguage];
    const url = postShareUrl(id);
    const title = post.title?.[currentLanguage] || post.title?.tr || "ACCESS-CP";

    if (navigator.share) {
      navigator.share({ title, text: title, url }).catch((err) => {
        // Kullanıcı paylaşım penceresini kapattıysa bir şey yapma.
        if (err && err.name !== "AbortError") copyText(url, t.shareCopied);
      });
    } else {
      copyText(url, t.shareCopied);
    }
  }

  // Adresteki #post-<id> ile gelen ziyaretçiyi o paylaşıma götürür ve vurgular.
  function openPostFromHash() {
    const match = location.hash.match(/^#post-(.+)$/);
    if (!match || typeof POSTS_DATA === "undefined") return;
    const id = decodeURIComponent(match[1]);
    if (!POSTS_DATA.some((p) => p.id === id)) return;

    let card = document.getElementById(`post-${id}`);
    if (!card) {
      // Süzgeç ya da arama paylaşımı gizliyorsa temizle.
      setFilter("all");
      searchQuery = "";
      if (searchInput) searchInput.value = "";
      renderPosts();
      card = document.getElementById(`post-${id}`);
    }
    if (!card) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    card.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    card.focus({ preventScroll: true });
    card.classList.remove("is-highlighted");
    void card.offsetWidth; // vurgulama animasyonunu yeniden başlat
    card.classList.add("is-highlighted");
    setTimeout(() => card.classList.remove("is-highlighted"), 3200);
  }

  window.addEventListener("hashchange", openPostFromHash);

  // Modal Close: odak, pencereyi açan görsele geri döner.
  let modalOpener = null;
  function isModalOpen() {
    return Boolean(modalOverlay?.classList.contains("open"));
  }
  function closeModal() {
    if (!isModalOpen()) return;
    modalOverlay.classList.remove("open");
    document.body.style.overflow = "";
    if (modalOpener && document.contains(modalOpener)) modalOpener.focus();
    modalOpener = null;
  }

  if (modalCloseBtn) {
    modalCloseBtn.addEventListener("click", closeModal);
  }
  if (modalOverlay) {
    modalOverlay.addEventListener("click", (e) => {
      if (e.target === modalOverlay) closeModal();
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (isModalOpen()) closeModal();
      else closeMobileMenu(true);
    }
    // Pencere açıkken Tab odağı arkadaki sayfaya kaçırmasın.
    if (e.key === "Tab" && isModalOpen()) {
      e.preventDefault();
      modalCloseBtn?.focus();
    }
  });

  // Filter Chips Click
  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      setFilter(btn.getAttribute("data-filter") || "all");
      renderPosts();
    });
  });

  // Search Input
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderPosts();
    });
  }

  // Sort Select
  if (sortSelect) {
    sortSelect.addEventListener("change", (e) => {
      currentSort = e.target.value;
      renderPosts();
    });
  }

  // Mobile Menu Toggle
  function closeMobileMenu(returnFocus = false) {
    if (!mainNav?.classList.contains("open")) return;
    mainNav.classList.remove("open");
    mobileMenuBtn?.setAttribute("aria-expanded", "false");
    if (returnFocus) mobileMenuBtn?.focus();
  }

  if (mobileMenuBtn && mainNav) {
    mobileMenuBtn.addEventListener("click", () => {
      const isExpanded = mainNav.classList.toggle("open");
      mobileMenuBtn.setAttribute("aria-expanded", String(isExpanded));
    });

    // Close menu when clicking nav links
    document.querySelectorAll(".nav-link").forEach((link) => {
      link.addEventListener("click", () => closeMobileMenu());
    });
  }

  // Language Toggle
  function updateLanguage(newLang) {
    currentLanguage = newLang;
    localStorage.setItem("accesscp_lang", newLang);
    document.documentElement.lang = newLang;

    // Toggle button label
    if (langToggleBtn) {
      langToggleBtn.querySelector(".lang-label").textContent = I18N[newLang].langSwitch;
    }

    // Update all elements with data-i18n-tr and data-i18n-en
    document.querySelectorAll("[data-i18n-tr]").forEach((el) => {
      const text = el.getAttribute(`data-i18n-${newLang}`);
      if (text) {
        el.textContent = text;
      }
    });

    // Update placeholders
    document.querySelectorAll("[data-placeholder-tr]").forEach((el) => {
      const ph = el.getAttribute(`data-placeholder-${newLang}`);
      if (ph) {
        el.setAttribute("placeholder", ph);
      }
    });

    // Görsel açıklamaları (alt) da seçilen dile geçer.
    document.querySelectorAll("[data-alt-tr]").forEach((el) => {
      const alt = el.getAttribute(`data-alt-${newLang}`);
      if (alt) {
        el.setAttribute("alt", alt);
      }
    });

    // Ekran okuyucu etiketleri de seçilen dile geçer.
    document.querySelectorAll("[data-aria-tr]").forEach((el) => {
      const label = el.getAttribute(`data-aria-${newLang}`);
      if (label) {
        el.setAttribute("aria-label", label);
      }
    });

    renderPosts();
  }

  if (langToggleBtn) {
    langToggleBtn.addEventListener("click", () => {
      const nextLang = currentLanguage === "tr" ? "en" : "tr";
      updateLanguage(nextLang);
    });
  }

  // Accessibility: High Contrast Toggle
  let isHighContrast = localStorage.getItem("accesscp_contrast") === "true";
  function applyContrast(enable) {
    isHighContrast = enable;
    document.body.classList.toggle("high-contrast", enable);
    localStorage.setItem("accesscp_contrast", enable);
    if (contrastToggleBtn) {
      contrastToggleBtn.setAttribute("aria-pressed", enable);
    }
  }

  if (contrastToggleBtn) {
    contrastToggleBtn.addEventListener("click", () => {
      applyContrast(!isHighContrast);
    });
  }
  if (isHighContrast) {
    applyContrast(true);
  }

  // Accessibility: Font Size Adjuster
  const fontSizes = ["normal", "large", "xlarge"];
  let fontIndex = parseInt(localStorage.getItem("accesscp_font_idx") || "0", 10);

  if (!(fontIndex >= 0 && fontIndex < fontSizes.length)) fontIndex = 0;

  // rem birimi <html> yazı boyutuna bağlı olduğu için sınıf <html>'e eklenir.
  function applyFontSize(idx) {
    fontIndex = idx % fontSizes.length;
    const root = document.documentElement;
    root.classList.toggle("font-large", fontSizes[fontIndex] === "large");
    root.classList.toggle("font-xlarge", fontSizes[fontIndex] === "xlarge");
    localStorage.setItem("accesscp_font_idx", fontIndex);
  }

  if (fontToggleBtn) {
    fontToggleBtn.addEventListener("click", () => {
      applyFontSize(fontIndex + 1);
      const t = I18N[currentLanguage];
      showToast(`${t.fontToast} ${t.fontNames[fontIndex]}`);
      updateReadMoreButtons();
    });
  }
  if (fontIndex > 0) {
    applyFontSize(fontIndex);
  }

  // Initial Boot
  initSocialChannelLinks();
  updateLanguage(currentLanguage);
  renderPosts();
  // Görseller yüklenip yerleşim oturduktan sonra paylaşıma kaydır.
  if (location.hash.startsWith("#post-")) {
    requestAnimationFrame(openPostFromHash);
    window.addEventListener("load", openPostFromHash, { once: true });
  }
});
