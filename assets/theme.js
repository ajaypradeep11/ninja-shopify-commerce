document.documentElement.classList.remove('no-js');
document.documentElement.classList.add('js');

(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let toastTimer;

  const store = {
    get(key) {
      try { return window.localStorage.getItem(key); } catch (error) { return null; }
    },
    set(key, value) {
      try { window.localStorage.setItem(key, value); } catch (error) { /* private mode */ }
    }
  };

  function showToast(message, isError = false) {
    const toast = document.querySelector('[data-toast]');
    if (!toast) return;
    window.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.toggle('is-error', isError);
    toast.classList.add('is-visible');
    toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 3200);
  }

  function initSeasonalEffects(root = document) {
    const trigger = root.querySelector?.('[data-magic-mode]');
    if (!trigger) return;
    const mode = trigger.dataset.magicMode || 'off';
    document.body.classList.toggle('magic-mode', mode !== 'off');
    document.body.classList.toggle('halloween-mode', mode === 'halloween');
    if (mode === 'off' || reducedMotion.matches || !('IntersectionObserver' in window)) return;

    const revealTargets = document.querySelectorAll([
      '.section-pad .section-heading',
      '.collection-tile',
      '.product-rail__item',
      '.reviews-heading',
      '.site-footer'
    ].join(','));

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-revealed');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -7% 0px' });

    revealTargets.forEach((element, index) => {
      if (element.classList.contains('fx-reveal')) return;
      element.classList.add('fx-reveal');
      element.style.setProperty('--fx-delay', `${Math.min(index % 5, 4) * 65}ms`);
      observer.observe(element);
    });
  }

  function initMenus(root = document) {
    root.querySelectorAll('[data-header]:not([data-menu-bound])').forEach((header) => {
      header.dataset.menuBound = 'true';
      const openButton = header.querySelector('[data-menu-open]');
      const drawer = header.querySelector('[data-menu-drawer]');
      const closeButtons = header.querySelectorAll('[data-menu-close]');
      if (!openButton || !drawer) return;

      const open = () => {
        drawer.hidden = false;
        openButton.setAttribute('aria-expanded', 'true');
        document.body.classList.add('menu-open');
        drawer.querySelector('.menu-drawer__panel a, .menu-drawer__panel button, .menu-drawer__panel input')?.focus();
      };

      const close = () => {
        drawer.hidden = true;
        openButton.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('menu-open');
        openButton.focus();
      };

      openButton.addEventListener('click', open);
      closeButtons.forEach((button) => button.addEventListener('click', close));
      header.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !drawer.hidden) close();
        if (event.key === 'Escape') header.querySelector('[data-header-shop][open]')?.removeAttribute('open');
      });

      const shopDropdown = header.querySelector('[data-header-shop]');
      const supportsHover = window.matchMedia('(hover: hover) and (pointer: fine)');
      shopDropdown?.addEventListener('mouseenter', () => {
        if (supportsHover.matches) shopDropdown.open = true;
      });
      shopDropdown?.addEventListener('mouseleave', () => {
        if (supportsHover.matches) shopDropdown.open = false;
      });
      document.addEventListener('click', (event) => {
        if (shopDropdown?.open && !shopDropdown.contains(event.target)) shopDropdown.removeAttribute('open');
      });
    });
  }

  function initHero(root = document) {
    root.querySelectorAll('[data-hero]:not([data-hero-bound])').forEach((hero) => {
      hero.dataset.heroBound = 'true';
      const slides = [...hero.querySelectorAll('.hero__slide')];
      const dots = [...hero.querySelectorAll('[data-hero-dot]')];
      if (slides.length < 2) return;
      let active = Math.max(0, slides.findIndex((slide) => slide.classList.contains('is-active')));
      let timer;

      const cta = hero.querySelector('[data-hero-cta]');
      let ctas = [];
      try {
        ctas = JSON.parse(hero.querySelector('[data-hero-ctas]')?.textContent || '[]');
      } catch (error) {
        ctas = [];
      }

      const select = (index) => {
        active = (index + slides.length) % slides.length;
        slides.forEach((slide, i) => slide.classList.toggle('is-active', i === active));
        dots.forEach((dot, i) => {
          dot.classList.toggle('is-active', i === active);
          dot.setAttribute('aria-current', i === active ? 'true' : 'false');
        });
        const slideCta = ctas[active];
        if (cta && slideCta && slideCta.label) {
          cta.textContent = slideCta.label;
          cta.setAttribute('href', slideCta.href || cta.getAttribute('href'));
        }
      };

      const start = () => {
        if (reducedMotion.matches) return;
        window.clearInterval(timer);
        timer = window.setInterval(() => {
          if (!hero.querySelector('.hero__sale:is(:hover, :focus)')) select(active + 1);
        }, 10000);
      };

      dots.forEach((dot, index) => dot.addEventListener('click', () => {
        select(index);
        start();
      }));

      // Allow horizontal swipes without intercepting taps or vertical scrolling.
      const media = hero.querySelector('.hero__media');
      let swipeStart;
      media?.addEventListener('touchstart', (event) => {
        swipeStart = event.touches.length === 1 ? event.touches[0] : null;
      }, { passive: true });
      media?.addEventListener('touchend', (event) => {
        if (!swipeStart) return;
        const end = event.changedTouches[0];
        const dx = end.clientX - swipeStart.clientX;
        const dy = end.clientY - swipeStart.clientY;
        swipeStart = null;
        if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
        select(active + (dx < 0 ? 1 : -1));
        start();
      }, { passive: true });
      start();
    });
  }

  function initRails(root = document) {
    root.querySelectorAll('[data-auto-rail]:not([data-rail-bound])').forEach((rail) => {
      rail.dataset.railBound = 'true';
      if (reducedMotion.matches || rail.children.length < 2) return;
      let timer;
      const advance = () => {
        if (rail.querySelector('.card-quick-add details[open]')) return;
        const card = rail.firstElementChild;
        if (!card) return;
        const gap = parseFloat(getComputedStyle(rail).columnGap || '0');
        const step = card.getBoundingClientRect().width + gap;
        const atEnd = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4;
        rail.scrollTo({ left: atEnd ? 0 : rail.scrollLeft + step, behavior: 'smooth' });
      };
      const start = () => {
        window.clearInterval(timer);
        timer = window.setInterval(advance, 5000);
      };
      const stop = () => window.clearInterval(timer);
      rail.addEventListener('mouseenter', stop);
      rail.addEventListener('mouseleave', start);
      rail.addEventListener('focusin', stop);
      rail.addEventListener('focusout', start);
      start();
    });
  }

  function initGalleries(root = document) {
    root.querySelectorAll('[data-gallery]:not([data-gallery-bound])').forEach((gallery) => {
      gallery.dataset.galleryBound = 'true';
      const track = gallery.querySelector('[data-gallery-track]');
      if (!track) return;
      const slides = Array.from(track.children);
      const thumbs = Array.from(gallery.querySelectorAll('[data-gallery-thumb]'));
      const currentIndex = () => Math.round(track.scrollLeft / track.clientWidth);
      const setActive = (index) => {
        thumbs.forEach((button, i) => {
          button.classList.toggle('is-active', i === index);
          button.setAttribute('aria-current', i === index ? 'true' : 'false');
        });
      };
      const goTo = (index, behavior = 'smooth') => {
        const target = slides[(index + slides.length) % slides.length];
        track.scrollTo({ left: target.offsetLeft, behavior });
      };
      thumbs.forEach((thumb, i) => thumb.addEventListener('click', () => goTo(i)));
      gallery.querySelector('[data-gallery-prev]')?.addEventListener('click', () => goTo(currentIndex() - 1));
      gallery.querySelector('[data-gallery-next]')?.addEventListener('click', () => goTo(currentIndex() + 1));
      let scrollTimer;
      track.addEventListener(
        'scroll',
        () => {
          window.clearTimeout(scrollTimer);
          scrollTimer = window.setTimeout(() => setActive(currentIndex()), 80);
        },
        { passive: true }
      );

      const viewer = gallery.querySelector('[data-image-viewer]');
      const links = [...gallery.querySelectorAll('[data-gallery-zoom]')];
      if (!viewer || !links.length) return;
      const image = viewer.querySelector('[data-viewer-image]');
      const stage = viewer.querySelector('[data-viewer-stage]');
      const zoomButton = viewer.querySelector('[data-viewer-zoom]');
      let selected = 0;

      const setZoom = (zoomed) => {
        viewer.classList.toggle('is-zoomed', zoomed);
        zoomButton.setAttribute('aria-pressed', String(zoomed));
        zoomButton.textContent = zoomed ? 'Zoom out' : 'Zoom in';
        stage.scrollTo({
          left: zoomed ? (stage.scrollWidth - stage.clientWidth) / 2 : 0,
          top: zoomed ? (stage.scrollHeight - stage.clientHeight) / 2 : 0,
          behavior: 'instant'
        });
      };
      const showImage = (index) => {
        selected = (index + links.length) % links.length;
        const source = links[selected].querySelector('img');
        image.src = links[selected].href;
        image.alt = source.alt;
        viewer.querySelector('[data-viewer-count]').textContent = `Image ${selected + 1} of ${links.length}`;
        setZoom(false);
      };
      links.forEach((link, index) => link.addEventListener('click', (event) => {
        event.preventDefault();
        showImage(index);
        viewer.showModal();
        document.body.classList.add('image-viewer-open');
      }));
      viewer.querySelector('[data-viewer-close]').addEventListener('click', () => viewer.close());
      viewer.querySelector('[data-viewer-prev]')?.addEventListener('click', () => showImage(selected - 1));
      viewer.querySelector('[data-viewer-next]')?.addEventListener('click', () => showImage(selected + 1));
      zoomButton.addEventListener('click', () => setZoom(!viewer.classList.contains('is-zoomed')));
      image.addEventListener('click', () => {
        // A drag pans the enlarged image; only a click changes the zoom level.
        if (!imageDragged) setZoom(!viewer.classList.contains('is-zoomed'));
      });
      let imageDragged = false;
      let pointerStart;
      image.addEventListener('pointerdown', (event) => {
        pointerStart = { x: event.clientX, y: event.clientY, left: stage.scrollLeft, top: stage.scrollTop };
        imageDragged = false;
        if (viewer.classList.contains('is-zoomed')) image.setPointerCapture(event.pointerId);
      });
      image.addEventListener('pointermove', (event) => {
        if (!pointerStart) return;
        const dx = event.clientX - pointerStart.x;
        const dy = event.clientY - pointerStart.y;
        if (Math.hypot(dx, dy) > 8) imageDragged = true;
        if (imageDragged && viewer.classList.contains('is-zoomed')) {
          stage.scrollLeft = pointerStart.left - dx;
          stage.scrollTop = pointerStart.top - dy;
        }
      });
      image.addEventListener('pointerup', () => { pointerStart = null; });
      image.addEventListener('pointercancel', () => { pointerStart = null; imageDragged = true; });
      viewer.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          showImage(selected + (event.key === 'ArrowRight' ? 1 : -1));
        }
      });
      viewer.addEventListener('close', () => {
        document.body.classList.remove('image-viewer-open');
        setZoom(false);
        goTo(selected, 'instant');
        setActive(selected);
        links[selected].focus({ preventScroll: true });
      });
    });
  }

  function initQuantities(root = document) {
    root.querySelectorAll('[data-quantity]:not([data-quantity-bound])').forEach((quantity) => {
      quantity.dataset.quantityBound = 'true';
      const input = quantity.querySelector('input[type="number"]');
      if (!input) return;
      quantity.querySelector('[data-quantity-minus]')?.addEventListener('click', () => {
        input.stepDown();
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
      quantity.querySelector('[data-quantity-plus]')?.addEventListener('click', () => {
        input.stepUp();
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
    });
  }

  function updateCartCount(count, animate = false) {
    document.querySelectorAll('[data-cart-count]').forEach((badge) => {
      badge.textContent = count;
      badge.hidden = count === 0;
      const link = badge.closest('a');
      if (link) {
        link.setAttribute('aria-label', `Cart, ${count} items`);
        if (animate && document.body.classList.contains('magic-mode') && !reducedMotion.matches) {
          link.classList.remove('fx-cart-pop');
          void link.offsetWidth;
          link.classList.add('fx-cart-pop');
          window.setTimeout(() => link.classList.remove('fx-cart-pop'), 560);
        }
      }
    });
  }

  let cartCountRequest = 0;
  async function refreshCartCount() {
    const request = ++cartCountRequest;
    const response = await fetch(`${window.Shopify?.routes?.root || '/'}cart.js`, { headers: { Accept: 'application/json' } });
    if (!response.ok) return;
    const cart = await response.json();
    if (request === cartCountRequest) updateCartCount(cart.item_count, true);
  }

  function initCartDrawer() {
    const drawer = document.getElementById('CartDrawer');
    if (!drawer || typeof drawer.showModal !== 'function') return;
    const root = window.Shopify?.routes?.root || '/';
    const section = drawer.dataset.section;
    const error = drawer.querySelector('[data-bag-error]');
    const closeButton = drawer.querySelector('[data-bag-close]');
    let content = drawer.querySelector('[data-bag-content]');
    let pending = Promise.resolve();
    let changed = false;
    let opener;

    function setLocation(choice) {
      const ottawa = choice ? choice === 'ottawa' : drawer.dataset.ottawaAddress === 'true';
      document.documentElement.toggleAttribute('data-bag-ottawa', ottawa);
    }
    setLocation(store.get('localninja.deliveryChoice'));

    function render(html) {
      if (!html) throw new Error('Missing cart section');
      const next = new DOMParser().parseFromString(html, 'text/html').querySelector('[data-bag-content]');
      if (!next) throw new Error('Missing cart content');
      const scrollTop = content.scrollTop;
      content.replaceWith(next);
      content = next;
      content.scrollTop = scrollTop;
      ++cartCountRequest;
      updateCartCount(Number(content.dataset.count));
    }

    async function refresh() {
      const url = new URL(drawer.dataset.cartUrl, location.origin);
      url.searchParams.set('section_id', section);
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) throw new Error('Cart unavailable');
      render(await response.text());
    }

    function queue(work, message = 'We couldn’t refresh your bag.') {
      content.inert = true;
      content.setAttribute('aria-busy', 'true');
      error.hidden = true;
      const job = pending.then(work).catch(() => {
        error.querySelector('[data-bag-message]').textContent = message;
        error.hidden = false;
      });
      pending = job;
      job.then(() => {
        if (job !== pending) return;
        content.inert = false;
        content.removeAttribute('aria-busy');
      });
      return job;
    }

    document.addEventListener('click', (event) => {
      const link = event.target.closest('[data-bag-open]');
      if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = link;
      drawer.showModal();
      closeButton.focus();
      queue(refresh);
    });

    drawer.addEventListener('click', async (event) => {
      if (event.target === drawer || event.target.closest('[data-bag-close]')) {
        drawer.close();
        return;
      }
      const locationButton = event.target.closest('[data-bag-location]');
      if (locationButton) {
        const choice = locationButton.dataset.bagLocation;
        store.set('localninja.deliveryChoice', choice);
        setLocation(choice);
        drawer.querySelector(choice === 'ottawa' ? '[data-bag-location="shipping"]' : '[data-bag-location="ottawa"]').focus();
        return;
      }
      const button = event.target.closest('[data-bag-qty]');
      if (!button || content.inert) return;
      const row = button.closest('[data-bag-key]');
      const key = row.dataset.bagKey;
      const actionIndex = Array.from(row.querySelectorAll('[data-bag-qty]')).indexOf(button);
      await queue(async () => {
        const response = await fetch(root + 'cart/change.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ id: key, quantity: Number(button.dataset.bagQty), sections: [section], sections_url: drawer.dataset.cartUrl })
        });
        if (!response.ok) {
          await refresh();
          throw new Error('Cart update failed');
        }
        changed = true;
        const cart = await response.json();
        if (cart.sections?.[section]) render(cart.sections[section]);
        else await refresh();
      }, 'We couldn’t update that quantity. Check availability or open the cart.');
      if (drawer.open) {
        const sameRow = content.querySelector('[data-bag-key="' + CSS.escape(key) + '"]');
        (sameRow?.querySelectorAll('[data-bag-qty]')[actionIndex] || closeButton).focus({ preventScroll: true });
      }
    });

    drawer.addEventListener('close', () => {
      opener?.focus({ preventScroll: true });
      if (document.body.classList.contains('template-cart')) {
        pending.then(() => { if (changed && !drawer.open) location.reload(); });
      }
    });
    document.addEventListener('localninja:cart-added', () => {
      if (drawer.open) queue(refresh);
    });
  }

  function closeCardOptions(details) {
    if (details.contains(document.activeElement)) details.querySelector('summary').focus();
    details.open = false;
  }

  document.addEventListener('click', (event) => {
    document.querySelectorAll('.card-quick-add details[open]').forEach((details) => {
      if (!details.contains(event.target)) details.open = false;
    });
  });

  function initProductForms(root = document) {
    root.querySelectorAll('[data-product-form]:not([data-product-form-bound])').forEach((form) => {
      form.dataset.productFormBound = 'true';
      const submitButton = form.querySelector('[type="submit"]');
      const submitText = form.querySelector('[data-submit-text]');
      const optionLabel = form.querySelector('[data-option-label]');
      const stockLine = form.querySelector('[data-stock-line]');
      const cardOptions = form.querySelector('.card-quick-add details');
      const sizeButtons = form.querySelector('.card-quick-add__sizes');
      if (cardOptions) {
        cardOptions.addEventListener('keydown', (event) => {
          if (event.key === 'Escape' && cardOptions.open) closeCardOptions(cardOptions);
        });
        cardOptions.addEventListener('focusout', (event) => {
          if (event.relatedTarget && !cardOptions.contains(event.relatedTarget)) cardOptions.open = false;
        });
      }

      const selectedVariant = () => {
        const select = form.querySelector('select[name="id"]');
        if (select) return select.selectedOptions?.[0];
        const radios = form.querySelectorAll('input[type="radio"][name="id"]');
        if (radios.length) {
          return form.querySelector('input[type="radio"][name="id"]:checked') || radios[0];
        }
        return form.querySelector('input[name="id"]');
      };

      const syncVariant = () => {
        const option = selectedVariant();
        if (!option) return;

        const available = option.dataset.available === 'true';
        if (submitButton) submitButton.disabled = !available || form.hasAttribute('aria-busy');
        if (stockLine) {
          stockLine.classList.toggle('stock-line--out', !available);
          stockLine.textContent = available ? stockLine.dataset.inStock : stockLine.dataset.soldOut;
        }

        if (submitText) {
          submitText.textContent = available
            ? submitText.dataset.availableText
            : submitText.dataset.soldText;
        }

        if (optionLabel && option.dataset.variantTitle) {
          optionLabel.textContent = option.dataset.variantTitle;
        }

        if (option.dataset.price) {
          const price = document.querySelector('[data-product-price]');
          if (price) price.innerHTML = option.dataset.price;
        }
      };

      form.addEventListener('change', (event) => {
        if (event.target.name === 'id') syncVariant();
      });
      syncVariant();

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!submitButton || submitButton.disabled || form.hasAttribute('aria-busy')) return;
        const data = new FormData(form);
        if (sizeButtons) {
          const size = event.submitter;
          if (size?.name !== 'id') return;
          data.set('id', size.value);
        }
        const controls = sizeButtons || submitButton;
        controls.disabled = true;
        form.setAttribute('aria-busy', 'true');

        try {
          const response = await fetch(`${window.Shopify?.routes?.root || '/'}cart/add.js`, {
            method: 'POST',
            headers: { Accept: 'application/json' },
            body: data
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.description || 'Unable to add this item.');
          showToast('Added to cart');
          document.dispatchEvent(new Event('localninja:cart-added'));
          if (cardOptions) closeCardOptions(cardOptions);
          refreshCartCount().catch(() => { /* The item is already in the cart. */ });
        } catch (error) {
          showToast(error.message || 'Unable to add this item.', true);
        } finally {
          form.removeAttribute('aria-busy');
          controls.disabled = false;
          syncVariant();
        }
      });
    });
  }

  function initFilters(root = document) {
    root.querySelectorAll('[data-filter-root]:not([data-filter-bound])').forEach((filterRoot) => {
      filterRoot.dataset.filterBound = 'true';
      const drawer = filterRoot.querySelector('[data-filter-drawer]');
      const openButton = filterRoot.querySelector('[data-filter-open]');
      const closeButtons = filterRoot.querySelectorAll('[data-filter-close]');
      if (!drawer || !openButton) return;
      const panel = drawer.querySelector('.filter-drawer__panel');
      const form = drawer.querySelector('.filter-form');
      const desktop = window.matchMedia('(min-width: 1024px)');

      form?.addEventListener('change', (event) => {
        if (!event.target.matches('input, select')) return;
        form.requestSubmit();
      });

      const open = () => {
        if (desktop.matches) return;
        drawer.hidden = false;
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        openButton.setAttribute('aria-expanded', 'true');
        document.body.classList.add('drawer-open');
        panel.querySelector('[data-filter-close]')?.focus();
      };
      const close = (restoreFocus = true) => {
        drawer.hidden = !desktop.matches;
        panel.setAttribute('role', 'region');
        panel.removeAttribute('aria-modal');
        openButton.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('drawer-open');
        if (restoreFocus && !desktop.matches) openButton.focus();
      };
      const syncLayout = () => {
        const focusInDrawer = drawer.contains(document.activeElement);
        const focusOnButton = document.activeElement === openButton;
        close(false);
        if (desktop.matches && (focusInDrawer || focusOnButton)) panel.focus();
        else if (!desktop.matches && focusInDrawer) openButton.focus();
      };

      syncLayout();
      desktop.addEventListener('change', syncLayout);
      openButton.addEventListener('click', open);
      closeButtons.forEach((button) => button.addEventListener('click', () => close()));
      filterRoot.addEventListener('keydown', (event) => {
        if (desktop.matches || drawer.hidden) return;
        if (event.key === 'Escape') {
          event.preventDefault();
          close();
        }
        if (event.key === 'Tab') {
          const focusable = [...panel.querySelectorAll('a[href], button, input, select, summary, [tabindex="0"]')]
            .filter((element) => !element.disabled && element.getClientRects().length);
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }
      });
    });
  }

  function initScrollNavs(root = document) {
    root.querySelectorAll('[data-scroll-nav]:not([data-scroll-nav-bound])').forEach((section) => {
      section.dataset.scrollNavBound = 'true';
      const rail = section.querySelector('[data-scroll-rail]');
      if (!rail) return;
      const step = () => Math.max(rail.clientWidth * 0.7, 200);
      section.querySelector('[data-rail-prev]')?.addEventListener('click', () => {
        rail.scrollBy({ left: -step(), behavior: 'smooth' });
      });
      section.querySelector('[data-rail-next]')?.addEventListener('click', () => {
        rail.scrollBy({ left: step(), behavior: 'smooth' });
      });
    });
  }

  function initSortSelects(root = document) {
    root.querySelectorAll('[data-sort-select]:not([data-sort-bound])').forEach((select) => {
      select.dataset.sortBound = 'true';
      select.addEventListener('change', () => {
        const url = new URL(window.location.href);
        url.searchParams.set('sort_by', select.value);
        url.searchParams.delete('page');
        window.location.href = url.toString();
      });
    });
  }

  function initInstallBanner(root = document) {
    const banner = root.querySelector('[data-install-banner]:not([data-install-bound])');
    if (!banner) return;
    banner.dataset.installBound = 'true';

    const installed = window.matchMedia('(display-mode: standalone)').matches
      || window.navigator.standalone === true;
    if (installed) return;

    if (store.get('localninja.install.dismissed')) return;

    const ua = navigator.userAgent;
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isAndroid = /Android/.test(ua);
    if (!isIOS && !isAndroid) return;

    const steps = banner.querySelector('[data-install-steps]');
    if (steps) {
      steps.textContent = isIOS
        ? 'Tap Share, then "Add to Home Screen".'
        : 'Tap the browser menu, then "Install app".';
    }

    const cta = banner.querySelector('[data-install-cta]');
    let deferredPrompt = null;
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      deferredPrompt = event;
      if (cta) cta.hidden = false;
      if (steps) steps.textContent = 'One tap to install.';
    });

    cta?.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      banner.hidden = true;
      store.set('localninja.install.dismissed', '1');
    });

    banner.querySelector('[data-install-close]')?.addEventListener('click', () => {
      banner.hidden = true;
      store.set('localninja.install.dismissed', '1');
    });

    window.addEventListener('appinstalled', () => {
      banner.hidden = true;
      store.set('localninja.install.dismissed', '1');
    });

    window.setTimeout(() => { banner.hidden = false; }, 4000);
  }

  function initLocalization(root = document) {
    root
      .querySelectorAll('[data-localization]:not([data-localization-bound])')
      .forEach((wrapper) => {
        wrapper.dataset.localizationBound = 'true';

        const form = wrapper.querySelector('form');
        const input = wrapper.querySelector('[data-localization-input]');
        const button = wrapper.querySelector('[data-localization-button]');
        const list = wrapper.querySelector('[data-localization-list]');
        if (!form || !input || !button || !list) return;

        const close = () => {
          button.setAttribute('aria-expanded', 'false');
          list.hidden = true;
        };

        button.addEventListener('click', () => {
          const isOpen = !list.hidden;
          button.setAttribute('aria-expanded', String(!isOpen));
          list.hidden = isOpen;
        });

        wrapper.querySelectorAll('[data-localization-option]').forEach((option) => {
          option.addEventListener('click', () => {
            input.value = option.value;
            form.submit();
          });
        });

        wrapper.addEventListener('keyup', (event) => {
          if (event.key !== 'Escape') return;
          close();
          button.focus();
        });

        document.addEventListener('click', (event) => {
          if (!wrapper.contains(event.target)) close();
        });
      });
  }

  function initMarketBanner(root = document) {
    const banner = root.querySelector('[data-market-banner]:not([data-market-banner-bound])');
    if (!banner) return;
    banner.dataset.marketBannerBound = 'true';

    if (store.get('localninja.market.dismissed')) return;

    const shopify = window.Shopify || {};
    const rootUrl = shopify.routes?.root || '/';
    const currentCountry = shopify.country;
    if (!currentCountry) return;

    let currencies = {};
    const currencyData = document.querySelector('[data-market-currencies]');
    if (currencyData) {
      try { currencies = JSON.parse(currencyData.textContent); } catch (error) { return; }
    }

    const dismiss = () => {
      banner.hidden = true;
      store.set('localninja.market.dismissed', '1');
    };

    const switchTo = (countryCode) => {
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = `${rootUrl}localization`;
      form.hidden = true;

      [['_method', 'PUT'], ['country_code', countryCode]].forEach(([name, value]) => {
        const field = document.createElement('input');
        field.type = 'hidden';
        field.name = name;
        field.value = value;
        form.appendChild(field);
      });

      document.body.appendChild(form);
      form.submit();
    };

    const show = (country) => {
      const currency = currencies[country.handle];
      if (!currency) return;

      const title = banner.querySelector('[data-market-banner-title]');
      const text = banner.querySelector('[data-market-banner-text]');
      const accept = banner.querySelector('[data-market-banner-accept]');

      if (title) title.textContent = `Shopping from ${country.name}?`;
      if (text) text.textContent = `See prices in ${currency} and shipping for your address.`;
      if (accept) {
        accept.textContent = `Switch to ${currency}`;
        accept.addEventListener('click', () => switchTo(country.handle));
      }

      banner.querySelector('[data-market-banner-close]')?.addEventListener('click', dismiss);
      banner.hidden = false;
    };

    const query = `country[enabled]=true&country[exclude]=${encodeURIComponent(currentCountry)}`;

    fetch(`${rootUrl}browsing_context_suggestions.json?${query}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        const country = data?.suggestions?.[0]?.parts?.country;
        if (!country?.handle || country.handle === currentCountry) return;
        show(country);
      })
      .catch(() => { /* suggestions unavailable - leave the banner hidden */ });
  }

  function init(root = document) {
    initSeasonalEffects(root);
    initMenus(root);
    initHero(root);
    initRails(root);
    initGalleries(root);
    initQuantities(root);
    initProductForms(root);
    initFilters(root);
    initSortSelects(root);
    initScrollNavs(root);
    initInstallBanner(root);
    initLocalization(root);
    initMarketBanner(root);
  }

  document.addEventListener('DOMContentLoaded', () => {
    init();
    initCartDrawer();
  });
  document.addEventListener('shopify:section:load', (event) => init(event.target));
  function renamePaymentButton() {
    document
      .querySelectorAll('.shopify-payment-button__more-options')
      .forEach((button) => {
        if (button.textContent.trim() !== 'Checkout') {
          button.textContent = 'Checkout';
          button.setAttribute('aria-label', 'Checkout');
        }
      });
  }

  renamePaymentButton();

  new MutationObserver(renamePaymentButton).observe(document.body, {
    childList: true,
    subtree: true
  });
})();
