/**
 * responsive.js — Adaptation universelle multi-écrans (Mobile, Tablette, Desktop)
 * Harmonie-Retrouvailles
 */
(function () {
  if (window.__hrResponsiveInit) return;
  window.__hrResponsiveInit = true;

  // Inject JWT Authorization header automatically on authenticated same-origin /api/ requests
  if (typeof window.fetch === 'function' && !window.__hrFetchPatched) {
    window.__hrFetchPatched = true;
    const origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      try {
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        const isSameOriginApi =
          url.startsWith('/api/') ||
          url.startsWith(window.location.origin + '/api/');
        const isPublicEndpoint =
          url.includes('/api/auth/login') || url.includes('/api/inscription');

        if (isSameOriginApi && !isPublicEndpoint) {
          const token = localStorage.getItem('hr_token');
          if (token && token.split('.').length === 3) {
            const nextInit = Object.assign({}, init || {});
            const headers = new Headers(
              nextInit.headers || (typeof input !== 'string' && input && input.headers) || undefined
            );
            if (!headers.has('Authorization')) {
              headers.set('Authorization', 'Bearer ' + token);
            }
            nextInit.headers = headers;
            return origFetch(input, nextInit);
          }
        }
      } catch (_) {}
      return origFetch(input, init);
    };
  }

  const STYLE_ID = 'hr-universal-responsive-styles';

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      *, *::before, *::after {
        box-sizing: border-box;
      }

      html, body {
        max-width: 100% !important;
        overflow-x: hidden !important;
        -webkit-text-size-adjust: 100%;
      }

      img, video, canvas, iframe {
        max-width: 100%;
      }

      .hr-table-scroll {
        width: 100%;
        max-width: 100%;
        overflow-x: auto !important;
        -webkit-overflow-scrolling: touch;
      }

      .hr-table-scroll > table {
        width: 100%;
      }

      /* Modals always fit within viewport height */
      [id*="modal"] > div,
      [id*="Modal"] > div {
        max-height: 92dvh;
        overflow-y: auto;
      }

      /* Mobile top bar (hidden on md+ screens) */
      #hr-mobile-topbar {
        display: none;
      }

      #hr-drawer-backdrop {
        display: none;
      }

      #hr-drawer-close {
        display: none !important;
      }

      @media (max-width: 767px) {
        #hr-drawer-close {
          display: flex !important;
        }
        body.hr-has-sidebar {
          display: block !important;
          height: auto !important;
          min-height: 100dvh !important;
          overflow-y: auto !important;
          padding-top: 56px !important;
        }

        body.hr-has-sidebar #hr-mobile-topbar {
          display: flex !important;
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          height: 56px;
          z-index: 55;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 0 14px;
          background: rgba(7, 15, 30, 0.94);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
          color: #fff;
        }

        body.hr-has-sidebar > aside {
          position: fixed !important;
          top: 0 !important;
          left: 0 !important;
          bottom: 0 !important;
          width: min(82vw, 300px) !important;
          max-width: 85vw !important;
          height: 100dvh !important;
          min-height: 100dvh !important;
          overflow-y: auto !important;
          z-index: 70 !important;
          transform: translateX(-105%) !important;
          transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1) !important;
          background: rgba(10, 25, 47, 0.98) !important;
        }

        body.hr-has-sidebar.hr-drawer-open > aside {
          transform: translateX(0) !important;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.75) !important;
        }

        body.hr-has-sidebar.hr-drawer-open #hr-drawer-backdrop {
          display: block !important;
          position: fixed;
          inset: 0;
          z-index: 65;
          background: rgba(0, 0, 0, 0.65);
          backdrop-filter: blur(4px);
        }

        body.hr-has-sidebar > main {
          margin-left: 0 !important;
          width: 100% !important;
          max-width: 100% !important;
          height: auto !important;
          min-height: calc(100dvh - 56px) !important;
          overflow-x: hidden !important;
          overflow-y: visible !important;
        }

        body.hr-has-sidebar > main > header {
          position: static !important;
          height: auto !important;
          min-height: 0 !important;
          padding: 12px 14px !important;
          flex-wrap: wrap !important;
          gap: 10px !important;
        }

        body.hr-has-sidebar > main > header > div {
          width: 100% !important;
          flex-wrap: wrap !important;
          gap: 8px !important;
        }

        body.hr-has-sidebar #main-content {
          padding: 14px !important;
          overflow-y: visible !important;
        }

        /* Prevent fixed 3+ col grids from squishing on narrow phones */
        .grid-cols-3:not(.hr-keep-cols) {
          grid-template-columns: repeat(1, minmax(0, 1fr)) !important;
        }
      }

      @media (min-width: 640px) and (max-width: 767px) {
        .grid-cols-3:not(.hr-keep-cols) {
          grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
        }
      }

      @media (min-width: 768px) and (max-width: 1120px) {
        body.hr-has-sidebar > main > header {
          height: auto !important;
          min-height: 5rem;
          padding: 12px 18px !important;
          flex-wrap: wrap !important;
          gap: 10px !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function wrapTables(root) {
    if (!root || !root.querySelectorAll) return;
    const tables = root.querySelectorAll('table');
    tables.forEach((table) => {
      const parent = table.parentElement;
      if (!parent) return;
      if (
        parent.classList.contains('hr-table-scroll') ||
        parent.classList.contains('overflow-x-auto') ||
        parent.classList.contains('overflow-auto')
      ) {
        return;
      }
      const wrapper = document.createElement('div');
      wrapper.className = 'hr-table-scroll';
      parent.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    });
  }

  function setupSidebarDrawer() {
    const aside = document.querySelector('body > aside');
    const main = document.querySelector('body > main');
    if (!aside || !main) return;

    document.body.classList.add('hr-has-sidebar');

    if (!document.getElementById('hr-drawer-backdrop')) {
      const backdrop = document.createElement('div');
      backdrop.id = 'hr-drawer-backdrop';
      backdrop.addEventListener('click', closeDrawer);
      document.body.appendChild(backdrop);
    }

    if (!document.getElementById('hr-mobile-topbar')) {
      const topbar = document.createElement('div');
      topbar.id = 'hr-mobile-topbar';

      const portalName = (document.title || 'Harmonie-Retrouvailles').split('|')[0].trim();

      const menuBtn = document.createElement('button');
      menuBtn.type = 'button';
      menuBtn.setAttribute('aria-label', 'Ouvrir le menu');
      menuBtn.style.cssText =
        'display:inline-flex;align-items:center;gap:8px;padding:7px 12px;border-radius:10px;background:rgba(245,158,11,0.16);border:1px solid rgba(245,158,11,0.45);color:#fbbf24;font-weight:700;font-size:13px;cursor:pointer;flex-shrink:0;';
      menuBtn.innerHTML =
        '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg><span>Menu</span>';
      menuBtn.addEventListener('click', toggleDrawer);

      const titleSpan = document.createElement('span');
      titleSpan.textContent = portalName;
      titleSpan.style.cssText =
        'font-weight:700;font-size:13px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;text-align:right;';

      topbar.appendChild(menuBtn);
      topbar.appendChild(titleSpan);
      document.body.insertBefore(topbar, document.body.firstChild);
    }

    // Add close button inside mobile aside header if not already present
    if (!aside.querySelector('#hr-drawer-close')) {
      const closeBtn = document.createElement('button');
      closeBtn.id = 'hr-drawer-close';
      closeBtn.type = 'button';
      closeBtn.setAttribute('aria-label', 'Fermer le menu');
      closeBtn.className = 'md:hidden';
      closeBtn.style.cssText =
        'position:absolute;top:12px;right:12px;width:32px;height:32px;border-radius:9999px;background:rgba(255,255,255,0.1);color:#fff;border:1px solid rgba(255,255,255,0.18);align-items:center;justify-content:center;font-size:16px;cursor:pointer;z-index:5;';
      closeBtn.textContent = '✕';
      closeBtn.addEventListener('click', closeDrawer);
      aside.appendChild(closeBtn);
    }

    // Auto-close mobile drawer when clicking a navigation item
    aside.addEventListener('click', (e) => {
      if (window.innerWidth >= 768) return;
      const target = e.target.closest('a, button, .nav-item, .nav-btn, .tab-btn, .sidebar-link');
      if (target && target.id !== 'hr-drawer-close') {
        setTimeout(closeDrawer, 80);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDrawer();
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth >= 768) closeDrawer();
    });
  }

  function toggleDrawer() {
    document.body.classList.toggle('hr-drawer-open');
  }

  function closeDrawer() {
    document.body.classList.remove('hr-drawer-open');
  }

  function init() {
    injectStyles();
    setupSidebarDrawer();
    wrapTables(document.body);

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((node) => {
          if (node.nodeType === 1) {
            if (node.tagName === 'TABLE') {
              wrapTables(node.parentElement || document.body);
            } else if (node.querySelectorAll) {
              wrapTables(node);
            }
          }
        });
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
