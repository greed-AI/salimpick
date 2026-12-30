/* ============================================================
   살림픽 — 가전 살림사전 · 가성비 큐레이션
   - 상품 데이터: products.json (수정 후 새로고침만 하면 반영)
   - 협업 이메일: index.html의 <body data-contact-email="이메일">
   - 협업 메일 제목: 아래 CONTACT_SUBJECT
   ============================================================ */
(() => {
  'use strict';

  const SOURCE_META = {
    coupang: { label: '쿠팡', className: 'chip--coupang' },
    naver: { label: '네이버', className: 'chip--naver' },
    oliveyoung: { label: '올리브영', className: 'chip--oliveyoung' },
  };

  const FALLBACK_IMAGE = 'assets/thumb-placeholder.svg';
  const TOAST_DURATION = 2200;
  /* 협업 문의 버튼이 여는 메일의 제목 (mailto:?subject=...). */
  const CONTACT_SUBJECT = '[살림픽 협업·광고 문의]';
  const ARROW_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M5 12h13"/><path d="m13 6 6 6-6 6"/></svg>';

  const grid = document.getElementById('productGrid');
  const countEl = document.getElementById('productCount');
  const tabs = Array.from(document.querySelectorAll('.tab'));
  const toast = document.getElementById('toast');
  const modal = document.getElementById('contact-info');
  const contactInfo = document.getElementById('contactInfo');

  const state = { products: [], filter: 'all' };

  /* ── 유틸 ─────────────────────────────────────────────── */

  /** url이 실제 http(s) 링크일 때만 '준비됨'으로 본다. 비어 있으면 준비 중 토스트. */
  const isLinkReady = (p) => typeof p.url === 'string' && /^https?:\/\//i.test(p.url.trim());

  function formatPrice(p) {
    if (typeof p.price === 'number' && Number.isFinite(p.price)) {
      return p.price.toLocaleString('ko-KR') + '원';
    }
    if (typeof p.price === 'string' && p.price.trim()) return p.price.trim();
    return '가격 확인 중';
  }

  function formatCount(n) {
    return typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('ko-KR') : '';
  }

  /* ── GA4 (gtag.js) 이벤트 ────────────────────────────────
     index.html의 gtag.js가 차단·미로드된 환경에서도 오류 없이 동작하도록 가드한다. */
  function trackEvent(name, params) {
    if (typeof window.gtag !== 'function') return;
    if (params === undefined) {
      window.gtag('event', name);
    } else {
      window.gtag('event', name, params);
    }
  }

  let toastTimer;
  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), TOAST_DURATION);
  }

  /* ── 상품 카드 렌더링 ─────────────────────────────────── */

  function createCard(product) {
    const p = product;
    const card = document.createElement('article');
    card.className = 'card';

    /* 썸네일 + 샘플 배지 */
    const thumb = document.createElement('div');
    thumb.className = 'card__thumb';

    const img = document.createElement('img');
    img.src = p.image || FALLBACK_IMAGE;
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = 400;
    img.height = 400;
    img.addEventListener('error', () => { img.src = FALLBACK_IMAGE; }, { once: true });
    thumb.appendChild(img);

    const badgeText =
      typeof p.badge === 'string' && p.badge.trim()
        ? p.badge.trim()
        : (p.sample !== false ? '샘플 상품(준비 중)' : '');
    if (badgeText) {
      const badge = document.createElement('span');
      badge.className = 'card__badge';
      badge.textContent = badgeText;
      thumb.appendChild(badge);
    }

    card.appendChild(thumb);

    /* 본문 */
    const body = document.createElement('div');
    body.className = 'card__body';

    const meta = document.createElement('div');
    meta.className = 'card__meta';

    const source = SOURCE_META[p.source] || { label: p.source || '추천', className: '' };
    const chip = document.createElement('span');
    chip.className = 'chip ' + source.className;
    chip.textContent = source.label;
    meta.appendChild(chip);

    if (p.category) {
      const cat = document.createElement('span');
      cat.className = 'card__cat';
      cat.textContent = p.category;
      meta.appendChild(cat);
    }
    body.appendChild(meta);

    const name = document.createElement('h3');
    name.className = 'card__name';
    name.textContent = p.name || '상품명 준비 중';
    body.appendChild(name);

    const price = document.createElement('p');
    price.className = 'card__price';
    price.textContent = formatPrice(p);
    if (p.priceNote) {
      const note = document.createElement('span');
      note.className = 'card__price-note';
      note.textContent = p.priceNote;
      price.appendChild(note);
    }
    body.appendChild(price);

    if (typeof p.rating === 'number' && Number.isFinite(p.rating)) {
      const rating = document.createElement('p');
      rating.className = 'card__rating';

      const star = document.createElement('span');
      star.className = 'star';
      star.setAttribute('aria-hidden', 'true');
      star.textContent = '★';
      rating.appendChild(star);

      const score = document.createElement('span');
      score.textContent = Number.isInteger(p.rating) ? p.rating.toFixed(1) : String(p.rating);
      rating.appendChild(score);

      const reviewsText = formatCount(p.reviews);
      if (reviewsText) {
        const reviews = document.createElement('span');
        reviews.className = 'card__reviews';
        reviews.textContent = '리뷰 ' + reviewsText;
        rating.appendChild(reviews);
      }
      body.appendChild(rating);
    }

    const cta = document.createElement('span');
    cta.className = 'card__cta';
    cta.setAttribute('aria-hidden', 'true');
    cta.innerHTML = '제휴 링크 보기 ' + ARROW_SVG;
    body.appendChild(cta);

    card.appendChild(body);

    /* 카드 전체 클릭 영역: 링크가 준비된 상품은 실제 링크(<a target="_blank">)로, 아니면 토스트 버튼으로 */
    const ariaLabel = (p.name || '상품') + ' — ' + (isLinkReady(p) ? '제휴 링크 새 창으로 열기' : '제휴 링크 준비 중');
    if (isLinkReady(p)) {
      const hit = document.createElement('a');
      hit.className = 'card__hit';
      hit.href = p.url.trim();
      hit.target = '_blank';
      hit.rel = 'noopener noreferrer sponsored';
      hit.setAttribute('aria-label', ariaLabel);
      hit.addEventListener('click', () => {
        trackEvent('affiliate_click', {
          product_id: p.id || '',
          product_name: p.name || '',
          source: p.source || '',
          category: p.category || '',
          price: typeof p.price === 'number' ? p.price : (p.price || ''),
        });
      });
      card.appendChild(hit);
    } else {
      const hit = document.createElement('button');
      hit.type = 'button';
      hit.className = 'card__hit';
      hit.setAttribute('aria-label', ariaLabel);
      hit.addEventListener('click', () => {
        showToast('제휴 링크 준비 중입니다');
      });
      card.appendChild(hit);
    }

    return card;
  }

  function render() {
    if (!grid) return;

    const list =
      state.filter === 'all'
        ? state.products
        : state.products.filter((p) => p.source === state.filter);

    grid.textContent = '';

    if (!list.length) {
      const empty = document.createElement('p');
      empty.className = 'grid__empty';
      empty.textContent = '이 카테고리의 상품을 준비 중입니다.';
      grid.appendChild(empty);
    } else {
      const frag = document.createDocumentFragment();
      list.forEach((p) => frag.appendChild(createCard(p)));
      grid.appendChild(frag);
    }

    if (countEl) countEl.textContent = '총 ' + list.length + '개';
  }

  /* ── 카테고리 필터 ────────────────────────────────────── */

  function applyFilter(filter) {
    state.filter = filter;
    trackEvent('filter_click', { filter: filter });
    tabs.forEach((tab) => {
      const active = tab.dataset.filter === filter;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    render();
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => applyFilter(tab.dataset.filter));
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const dir = event.key === 'ArrowRight' ? 1 : -1;
      const next = tabs[(index + dir + tabs.length) % tabs.length];
      next.focus();
      applyFilter(next.dataset.filter);
    });
  });

  /* ── 협업 문의 모달 ───────────────────────────────────── */

  let lastFocused = null;
  let closeTimer = null;

  /** 이메일 주소를 메일 앱 링크(mailto:)로 만든다. 제목은 CONTACT_SUBJECT. */
  function buildMailto(email) {
    return 'mailto:' + email + '?subject=' + encodeURIComponent(CONTACT_SUBJECT);
  }

  /** 클립보드 복사: Clipboard API를 못 쓰는 환경(일부 인앱 브라우저)에서는 임시 textarea로 대체한다. */
  async function copyToClipboard(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (err) {
      /* 아래 대체 방법으로 */
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (err) {
      return false;
    }
  }

  function renderContactInfo() {
    if (!contactInfo) return;
    contactInfo.textContent = '';

    const email = (document.body.dataset.contactEmail || '').trim();

    if (email) {
      const mailtoHref = buildMailto(email);

      const mailto = document.createElement('a');
      mailto.className = 'btn-primary';
      mailto.href = mailtoHref;
      mailto.textContent = '이메일 보내기';
      mailto.addEventListener('click', () => trackEvent('contact_email_click'));
      contactInfo.appendChild(mailto);

      const address = document.createElement('a');
      address.className = 'modal__email';
      address.href = mailtoHref;
      address.textContent = email;
      address.addEventListener('click', () => trackEvent('contact_email_click'));
      contactInfo.appendChild(address);

      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'btn-ghost';
      copy.textContent = '주소 복사';
      copy.addEventListener('click', async () => {
        const copied = await copyToClipboard(email);
        trackEvent('contact_email_copy');
        showToast(copied ? '이메일 주소를 복사했어요' : '주소를 길게 눌러 복사해 주세요');
      });
      contactInfo.appendChild(copy);
      return;
    }

    const pending = document.createElement('div');
    pending.className = 'contact-pending';
    const title = document.createElement('strong');
    title.textContent = '문의 이메일 준비 중입니다';
    const desc = document.createElement('span');
    desc.textContent = '곧 이 자리에서 안내드릴게요.';
    pending.append(title, desc);
    contactInfo.appendChild(pending);
  }

  function openContact(position) {
    if (!modal) return;
    renderContactInfo();
    trackEvent('contact_modal_open', { position: position || 'top_banner' });
    lastFocused = document.activeElement;
    clearTimeout(closeTimer);
    modal.hidden = false;
    void modal.offsetWidth; /* transition 시작용 reflow */
    modal.classList.add('is-open');
    document.body.classList.add('is-locked');
    const closeBtn = modal.querySelector('.modal__close');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closeContact() {
    if (!modal || modal.hidden) return;
    modal.classList.remove('is-open');
    document.body.classList.remove('is-locked');
    closeTimer = setTimeout(() => { modal.hidden = true; }, 220);
    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus({ preventScroll: true });
    }
  }

  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const openBtn = target.closest('[data-open-contact]');
    if (openBtn) {
      const position = openBtn.closest('.sticky-bar') ? 'bottom_bar' : 'top_banner';
      openContact(position);
      return;
    }
    if (target.closest('[data-close-contact]')) {
      closeContact();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modal && !modal.hidden) {
      closeContact();
      return;
    }

    if (event.key === 'Tab' && modal && !modal.hidden) {
      const focusable = Array.from(
        modal.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])')
      ).filter((el) => !el.disabled && el.offsetParent !== null);
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  /* ── 데이터 로드 ──────────────────────────────────────── */

  async function init() {
    if (!grid) return;
    try {
      const response = await fetch('products.json', { cache: 'no-store' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      const products = Array.isArray(data)
        ? data
        : (Array.isArray(data.products) ? data.products : []);
      state.products = products.filter((p) => p && typeof p === 'object');
      grid.setAttribute('aria-busy', 'false');
      render();
    } catch (error) {
      grid.setAttribute('aria-busy', 'false');
      grid.textContent = '';
      const empty = document.createElement('p');
      empty.className = 'grid__empty';
      empty.textContent = '상품 목록을 불러오지 못했어요. 잠시 후 다시 새로고침해 주세요.';
      grid.appendChild(empty);
      console.error('[살림픽] products.json을 불러오지 못했습니다.', error);
    }
  }

  init();
})();
