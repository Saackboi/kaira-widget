/* KAIRA editorial demo interactions — strict-CSP external script, no inline handlers */
(() => {
  'use strict';

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  function isMotionSuppressed() {
    return (
      reducedMotionQuery.matches ||
      document.documentElement.classList.contains('kaira-paused')
    );
  }

  /* 1. Responsive site navigation (wide inline vs narrow popover) */
  const header = document.querySelector('.site-header');
  const headerInner = document.querySelector('.header-inner');
  const menu = document.getElementById('site-menu');
  let lastHeaderWidth = 0;

  function syncNavLayout() {
    if (!header || !headerInner || !menu) return;
    const width = headerInner.clientWidth;
    if (!header.classList.contains('is-wide') && width <= lastHeaderWidth && lastHeaderWidth !== 0) {
      return;
    }
    lastHeaderWidth = width;

    const wasOpen = menu.matches(':popover-open');
    header.classList.add('is-measuring');
    header.classList.add('is-wide');
    const fitsInline = headerInner.scrollWidth <= headerInner.clientWidth;

    if (fitsInline) {
      menu.removeAttribute('popover');
    } else {
      header.classList.remove('is-wide');
      menu.setAttribute('popover', 'auto');
      if (wasOpen && typeof menu.showPopover === 'function') {
        try {
          menu.showPopover();
        } catch {
          // Ignore if already open or unsupported
        }
      }
    }

    requestAnimationFrame(() => {
      header.classList.remove('is-measuring');
    });
  }

  if (header && headerInner && menu && typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => syncNavLayout());
    observer.observe(headerInner);
    observer.observe(menu);
    syncNavLayout();
  }

  /* Close mobile popover menu after selecting an in-page anchor */
  if (menu) {
    menu.addEventListener('click', (event) => {
      const target = event.target;
      if (target instanceof HTMLAnchorElement && menu.hasAttribute('popover') && typeof menu.hidePopover === 'function') {
        menu.hidePopover();
      }
    });
  }

  /* 2. Reading Lab: measure & font toggles with interruptible swap blur */
  const essay = document.getElementById('essay-body');
  const measureButtons = document.querySelectorAll('[data-measure]');
  const fontButtons = document.querySelectorAll('[data-font]');
  let swapTimer = 0;

  function pulseEssaySwap() {
    if (!essay || isMotionSuppressed()) return;
    window.clearTimeout(swapTimer);
    essay.classList.add('is-swapping');
    requestAnimationFrame(() => {
      swapTimer = window.setTimeout(() => {
        essay.classList.remove('is-swapping');
      }, 90);
    });
  }

  measureButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!essay) return;
      const mode = btn.getAttribute('data-measure');
      pulseEssaySwap();
      essay.classList.toggle('is-narrow', mode === 'narrow');
      measureButtons.forEach((b) => {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
    });
  });

  fontButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!essay) return;
      const mode = btn.getAttribute('data-font');
      pulseEssaySwap();
      essay.classList.toggle('is-serif', mode === 'serif');
      fontButtons.forEach((b) => {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
    });
  });

  /* 3. Pause/Resume preview motion button */
  const motionToggle = document.getElementById('motion-toggle');
  const tickerTrack = document.getElementById('ticker-track');
  const pulseDot = document.getElementById('pulse-dot');
  let motionPaused = false;

  if (motionToggle) {
    motionToggle.addEventListener('click', () => {
      motionPaused = !motionPaused;
      if (tickerTrack) tickerTrack.classList.toggle('is-paused', motionPaused);
      if (pulseDot) pulseDot.classList.toggle('is-paused', motionPaused);
      motionToggle.textContent = motionPaused ? 'Resume preview motion' : 'Pause preview motion';
    });
  }

  /* 4. Accessible disclosure panels (progressive grid-rows + inert) */
  document.querySelectorAll('.faq-trigger').forEach((trigger) => {
    const panelId = trigger.getAttribute('aria-controls');
    const panel = panelId ? document.getElementById(panelId) : null;
    if (!panel) return;

    panel.hidden = false;
    panel.setAttribute('data-enhanced', 'true');
    panel.setAttribute('data-open', 'false');
    panel.inert = true;

    trigger.addEventListener('click', () => {
      const expanded = trigger.getAttribute('aria-expanded') === 'true';
      const nextOpen = !expanded;
      trigger.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
      panel.setAttribute('data-open', nextOpen ? 'true' : 'false');
      panel.inert = !nextOpen;
    });
  });

  /* 5. Local-only reading note form */
  const notesForm = document.getElementById('notes-form');
  const formStatus = document.getElementById('form-status');
  const readerName = document.getElementById('reader-name');
  const readerNote = document.getElementById('reader-note');

  if (notesForm && formStatus) {
    notesForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const nameVal = readerName instanceof HTMLInputElement ? readerName.value.trim() : '';
      const noteVal = readerNote instanceof HTMLTextAreaElement ? readerNote.value.trim() : '';
      const selectedSurface = notesForm.querySelector('input[name="surface"]:checked');
      const surfaceVal = selectedSurface instanceof HTMLInputElement ? selectedSurface.value : 'warm paper';

      if (!noteVal) {
        formStatus.textContent = 'Please add a short reading note before saving.';
        if (readerNote instanceof HTMLTextAreaElement) readerNote.focus();
        return;
      }

      const who = nameVal ? `for ${nameVal}` : 'locally';
      formStatus.textContent = `Note recorded ${who} (${surfaceVal} surface). Preferences stay in your browser.`;
      notesForm.reset();
    });
  }

  /* 6. Below-fold section & pillar entrances (progressive enhancement) */
  const belowFoldTargets = [
    ...document.querySelectorAll('#principles, #reading-lab, #media-motion, #keyboard-lab, .site-footer'),
    ...document.querySelectorAll('.pillar-card'),
  ];

  function revealTarget(el) {
    if (el.getAttribute('data-reveal') === 'pending') {
      el.setAttribute('data-reveal', 'visible');
    }
  }

  function revealAllPending() {
    belowFoldTargets.forEach(revealTarget);
  }

  function revealHashTarget() {
    const hash = window.location.hash;
    if (!hash || hash.length < 2) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    const section = target.closest('[data-reveal]') || target;
    revealTarget(section);
    section.querySelectorAll('[data-reveal="pending"]').forEach(revealTarget);
  }

  if (
    belowFoldTargets.length > 0 &&
    typeof IntersectionObserver !== 'undefined' &&
    !isMotionSuppressed()
  ) {
    document.querySelectorAll('.pillar-card').forEach((card, idx) => {
      if (idx > 0) card.setAttribute('data-stagger', String(idx));
    });

    const viewportH = window.innerHeight || document.documentElement.clientHeight;
    belowFoldTargets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top >= viewportH * 0.92) {
        el.setAttribute('data-reveal', 'pending');
      }
    });

    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            revealTarget(entry.target);
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' },
    );

    belowFoldTargets.forEach((el) => {
      if (el.getAttribute('data-reveal') === 'pending') {
        revealObserver.observe(el);
      }
    });

    /* Reveal immediately on keyboard focus, deep-link hash, reduced-motion change, or KAIRA pause */
    document.addEventListener(
      'focusin',
      (event) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        const container = target.closest('[data-reveal="pending"]');
        if (container) {
          revealTarget(container);
          revealObserver.unobserve(container);
        }
        target.querySelectorAll?.('[data-reveal="pending"]').forEach(revealTarget);
      },
      true,
    );

    window.addEventListener('hashchange', revealHashTarget);
    revealHashTarget();

    reducedMotionQuery.addEventListener('change', () => {
      if (reducedMotionQuery.matches) revealAllPending();
    });

    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(() => {
        if (document.documentElement.classList.contains('kaira-paused')) {
          revealAllPending();
        }
      }).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class'],
      });
    }
  }
})();
