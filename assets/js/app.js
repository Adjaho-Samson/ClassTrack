/* ==========================================================================
   ClassTrack V2 — app.js
   Coquille applicative : barre latérale, barre supérieure, navigation mobile,
   menu utilisateur. Le rendu des pages est délégué à assets/js/pages/*.
   ========================================================================== */
window.CT = window.CT || {};

CT.app = (function () {
  'use strict';
  const U = CT.utils;
  const I = CT.icons;
  const S = CT.store;
  const UI = CT.ui;

  /* ---------------- Définition des navigations par rôle ---------------- */
  const NAV = {
    admin: [
      {
        label: 'Pilotage',
        items: [
          { path: '/admin/dashboard', label: 'Tableau de bord', icon: 'layout-dashboard', primary: true },
          { path: '/admin/sessions', label: 'Séances', icon: 'calendar-days', primary: true }
        ]
      },
      {
        label: 'Administration',
        items: [
          { path: '/admin/classes', label: 'Classes', icon: 'building-2', primary: true },
          { path: '/admin/users', label: 'Utilisateurs', icon: 'users', primary: true },
          { path: '/admin/history', label: 'Historique & contrôle', icon: 'clipboard-pen-line', primary: true }
        ]
      }
    ],
    manager: [
      {
        label: 'Ma classe',
        items: [
          { path: '/manager/dashboard', label: 'Tableau de bord', icon: 'layout-dashboard', primary: true },
          { path: '/manager/sessions', label: 'Mes séances', icon: 'calendar-days', primary: true }
        ]
      },
      {
        label: 'Pointage',
        items: [
          { path: '/manager/location', label: 'Pointage GPS', icon: 'map-pin', primary: true },
          { path: '/manager/qr', label: 'QR Code dynamique', icon: 'qr-code', primary: true },
          { path: '/manager/students', label: 'Étudiants', icon: 'users', primary: true }
        ]
      }
    ],
    student: [
      {
        label: 'Mes présences',
        items: [
          { path: '/student/dashboard', label: 'Tableau de bord', icon: 'layout-dashboard', primary: true },
          { path: '/student/scan', label: 'Scanner', icon: 'scan-line', primary: true },
          { path: '/student/history', label: 'Mon historique', icon: 'history', primary: true },
          { path: '/student/stats', label: 'Statistiques', icon: 'bar-chart-3', primary: true }
        ]
      }
    ]
  };

  const ACCOUNT_ITEMS = [
    { path: '/notifications', label: 'Notifications', icon: 'bell', badge: true, primary: true },
    { path: '/profile', label: 'Mon profil', icon: 'user-round' }
  ];

  let mounted = false;
  let offUserChange = null;

  /* ---------------- Barre latérale ---------------- */
  function navItemHtml(item, user) {
    const badge = item.badge ? '<span class="nav-badge hidden" data-unread></span>' : '';
    return '<a class="nav-item" href="#' + item.path + '" data-path="' + item.path + '">' +
      I.icon(item.icon) + '<span>' + U.esc(item.label) + '</span>' + badge + '</a>';
  }

  function sidebarHtml(user) {
    const groups = (NAV[user.role] || []).map((g) =>
      '<div class="sidebar-section"><div class="sidebar-label">' + U.esc(g.label) + '</div>' +
      g.items.map((it) => navItemHtml(it, user)).join('') + '</div>'
    ).join('');

    return '<div class="brand">' +
        '<span class="brand-mark">' + I.icon('qr-code') + '</span>' +
        '<span class="brand-text"><span class="brand-name">ClassTrack</span>' +
        '<span class="brand-sub">V2 · Présences</span></span>' +
      '</div>' +
      groups +
      '<div class="sidebar-section"><div class="sidebar-label">Compte</div>' +
        ACCOUNT_ITEMS.map((it) => navItemHtml(it, user)).join('') +
      '</div>' +
      '<div class="sidebar-foot">' +
        '<div class="sidebar-user">' + UI.avatar(user) +
          '<div class="person-info"><span class="sidebar-user-name">' + U.esc(U.fullName(user)) + '</span>' +
          '<span class="sidebar-user-role">' + U.esc(CT.ROLE_LABELS[user.role] || '') + '</span></div>' +
        '</div>' +
      '</div>';
  }

  /* ---------------- Barre supérieure ---------------- */
  function topbarHtml(user) {
    return '<button class="icon-btn mobile-only" id="menu-btn" aria-label="Ouvrir le menu">' + I.icon('menu') + '</button>' +
      '<div class="topbar-title"><h1 id="topbar-title">Tableau de bord</h1><span id="topbar-subtitle"></span></div>' +
      '<div class="topbar-actions">' +
        '<span class="chip desktop-only" id="mode-chip">' + I.icon(CT.api.isDemo ? 'flask-conical' : 'server') +
          (CT.api.isDemo ? 'Mode démonstration' : 'Connecté à l’API') + '</span>' +
        '<div class="user-menu" id="bell-host">' +
          '<button class="icon-btn bordered" id="bell-btn" aria-label="Notifications">' + I.icon('bell') +
            '<span class="dot hidden" data-unread></span></button>' +
        '</div>' +
        '<div class="user-menu" id="user-host">' +
          '<button class="user-menu-btn" id="user-btn" aria-haspopup="menu">' + UI.avatar(user) +
            '<span class="user-name small strong" style="color:var(--ct-text)">' + U.esc(user.firstName || '') + '</span>' +
            I.icon('chevron-down', 'chev') + '</button>' +
        '</div>' +
      '</div>';
  }

  /* ---------------- Navigation mobile ---------------- */
  function mobileNavHtml(user) {
    const items = [];
    (NAV[user.role] || []).forEach((g) => {
      g.items.forEach((it) => { if (it.primary && items.length < 4) items.push(it); });
    });
    ACCOUNT_ITEMS.forEach((it) => { if (it.primary && items.length < 5) items.push(it); });
    return items.map((it) =>
      '<a href="#' + it.path + '" data-path="' + it.path + '">' + I.icon(it.icon) +
      '<span>' + U.esc(it.label) + '</span>' +
      (it.badge ? '<span class="nav-badge hidden" data-unread></span>' : '') + '</a>'
    ).join('');
  }

  /* ---------------- Montage ---------------- */
  function mount(user) {
    if (!user) return;
    const sidebar = document.getElementById('sidebar');
    const topbar = document.getElementById('topbar');
    const mobileNav = document.getElementById('mobile-nav');

    sidebar.innerHTML = sidebarHtml(user);
    topbar.innerHTML = topbarHtml(user);
    mobileNav.innerHTML = mobileNavHtml(user);
    I.refresh();

    CT.notifications.bindBell(topbar.querySelector('#bell-btn'));
    bindUserMenu(user, topbar.querySelector('#user-host'));
    bindDrawer(sidebar);

    /* Fermer le tiroir après un clic sur un lien */
    sidebar.querySelectorAll('.nav-item').forEach((a) => a.addEventListener('click', closeDrawer));
    mobileNav.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeDrawer));

    offUserChange = S.on('user:change', (u) => {
      if (!u) return;
      sidebar.innerHTML = sidebarHtml(u);
      topbar.innerHTML = topbarHtml(u);
      mobileNav.innerHTML = mobileNavHtml(u);
      I.refresh();
      CT.notifications.bindBell(topbar.querySelector('#bell-btn'));
      bindUserMenu(u, topbar.querySelector('#user-host'));
      setActiveNav(CT.router.current());
      CT.notifications.refreshBadges();
    });

    mounted = true;
  }

  function unmount() {
    if (offUserChange) { offUserChange(); offUserChange = null; }
    mounted = false;
    const sidebar = document.getElementById('sidebar');
    if (sidebar) sidebar.classList.remove('open');
    removeBackdrop();
  }

  /* ---------------- Interactions ---------------- */
  let backdropEl = null;

  function removeBackdrop() {
    if (backdropEl) { backdropEl.remove(); backdropEl = null; }
  }

  function openDrawer() {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;
    sidebar.classList.add('open');
    removeBackdrop();
    backdropEl = U.el('<div class="backdrop" id="drawer-backdrop"></div>');
    document.body.appendChild(backdropEl);
    backdropEl.addEventListener('click', closeDrawer);
  }
  function closeDrawer() {
    const sidebar = document.getElementById('sidebar');
    if (sidebar) sidebar.classList.remove('open');
    removeBackdrop();
  }

  function bindDrawer(sidebar) {
    const menuBtn = document.getElementById('menu-btn');
    if (menuBtn) menuBtn.addEventListener('click', openDrawer);
    const closeBtn = sidebar.querySelector('.brand-mark');
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
  }

  function bindUserMenu(user, host) {
    if (!host) return;
    const btn = host.querySelector('#user-btn');
    if (!btn) return;
    let panel = null;

    function close() {
      if (panel) { panel.remove(); panel = null; }
    }

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (panel) { close(); return; }
      panel = U.el('<div class="menu"></div>');
      panel.innerHTML =
        '<div class="menu-head"><strong>' + U.esc(U.fullName(user)) + '</strong>' +
          '<span>' + U.esc(user.email || '') + '</span></div>' +
        '<button class="menu-item" data-go="/profile">' + I.icon('user-round') + 'Mon profil</button>' +
        '<button class="menu-item" data-go="/notifications">' + I.icon('bell') + 'Notifications</button>' +
        '<div class="menu-sep"></div>' +
        '<button class="menu-item danger" data-logout>' + I.icon('log-out') + 'Se déconnecter</button>';
      host.appendChild(panel);
      I.refresh();

      panel.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => {
        close();
        CT.router.navigate(b.dataset.go);
      }));
      panel.querySelector('[data-logout]').addEventListener('click', async () => {
        close();
        const ok = await UI.confirm({
          title: 'Se déconnecter ?',
          message: 'Vous devrez vous reconnecter pour accéder à votre espace.',
          confirmLabel: 'Se déconnecter',
          danger: false,
          icon: 'log-out'
        });
        if (ok) CT.auth.logout();
      });
    });

    document.addEventListener('click', (e) => {
      if (panel && !panel.contains(e.target) && !btn.contains(e.target)) close();
    });
  }

  /* ---------------- État actif + titre ---------------- */
  function setActiveNav(path) {
    if (!path) return;
    document.querySelectorAll('.nav-item, .mobile-nav a').forEach((a) => {
      a.classList.toggle('active', a.dataset.path === path);
    });
    const route = CT.router.currentRoute && CT.router.currentRoute();
    const title = document.getElementById('topbar-title');
    const subtitle = document.getElementById('topbar-subtitle');
    if (title && route) title.textContent = route.title || 'ClassTrack';
    if (subtitle && route && route.subtitle) subtitle.textContent = route.subtitle;
  }

  /* ---------------- Amorçage ---------------- */
  function boot() {
    CT.router.start();
    if (S.getStoredUser() && S.getToken()) {
      CT.auth.restore();
    } else {
      CT.auth.showLogin();
    }

    /* Enregistrement du service worker (coquille d'application uniquement) */
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('service-worker.js').catch((e) => {
          console.warn('[ClassTrack] service worker non enregistré :', e);
        });
      });
    }
  }

  return { mount, unmount, setActiveNav, boot, NAV };
})();

document.addEventListener('DOMContentLoaded', () => CT.app.boot());
