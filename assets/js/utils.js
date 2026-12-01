/* ==========================================================================
   ClassTrack V2 — utils.js
   Fonctions transverses : DOM, dates, calculs GPS, formatage, stockage.
   ========================================================================== */
window.CT = window.CT || {};

CT.utils = (function () {
  'use strict';

  /* ---------------- DOM ---------------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /** Crée un élément depuis une chaîne HTML. */
  function el(html) {
    const tpl = document.createElement('template');
    tpl.innerHTML = html.trim();
    return tpl.content.firstElementChild;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** Échappe les attributs insérés dans des templates. */
  const esc = escapeHtml;

  /* ---------------- Identifiants ---------------- */
  let idCounter = 0;
  function uid(prefix) {
    idCounter += 1;
    return (prefix || 'id') + '_' + Date.now().toString(36) + idCounter.toString(36) + Math.random().toString(36).slice(2, 6);
  }

  /* ---------------- Stockage ---------------- */
  const PREFIX = CT.config.STORAGE_PREFIX;

  function storageGet(key, fallback) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }
  function storageSet(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }
  function storageRemove(key) {
    try { localStorage.removeItem(PREFIX + key); } catch (e) { /* ignore */ }
  }
  function sessionGet(key, fallback) {
    try {
      const raw = sessionStorage.getItem(PREFIX + key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }
  function sessionSet(key, value) {
    try { sessionStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch (e) { /* ignore */ }
  }
  function sessionRemove(key) {
    try { sessionStorage.removeItem(PREFIX + key); } catch (e) { /* ignore */ }
  }

  /* ---------------- Dates ---------------- */
  const MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const MONTHS_FR_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const DAYS_FR = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const DAYS_FR_SHORT = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function todayISO() {
    const d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function toISODate(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  /** '2026-12-01' + '08:00' -> Date locale */
  function parseDateTime(dateStr, timeStr) {
    const [y, m, d] = String(dateStr).split('-').map(Number);
    const [hh, mm] = String(timeStr || '00:00').split(':').map(Number);
    return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
  }

  function addMinutes(date, minutes) {
    return new Date(date.getTime() + minutes * 60000);
  }
  function addDays(date, days) {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    return d;
  }

  function formatTime(value) {
    const d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return '—';
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function formatDate(value, opts) {
    const d = value instanceof Date ? value : (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseDateTime(value, '00:00') : new Date(value));
    if (isNaN(d.getTime())) return '—';
    if (opts && opts.short) {
      return d.getDate() + ' ' + MONTHS_FR_SHORT[d.getMonth()] + (opts.year === false ? '' : ' ' + d.getFullYear());
    }
    return d.getDate() + ' ' + MONTHS_FR[d.getMonth()] + ' ' + d.getFullYear();
  }

  function formatDateTime(value) {
    const d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return '—';
    return DAYS_FR_SHORT[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS_FR_SHORT[d.getMonth()] + ' · ' + formatTime(d);
  }

  function formatDayLabel(dateStr) {
    const d = parseDateTime(dateStr, '00:00');
    const t = parseDateTime(todayISO(), '00:00');
    const diff = Math.round((d - t) / 86400000);
    if (diff === 0) return "Aujourd'hui";
    if (diff === 1) return 'Demain';
    if (diff === -1) return 'Hier';
    return DAYS_FR[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS_FR_SHORT[d.getMonth()];
  }

  function timeAgo(value) {
    const d = value instanceof Date ? value : new Date(value);
    const s = Math.max(1, Math.round((Date.now() - d.getTime()) / 1000));
    if (s < 60) return "à l'instant";
    const m = Math.round(s / 60);
    if (m < 60) return 'il y a ' + m + ' min';
    const h = Math.round(m / 60);
    if (h < 24) return 'il y a ' + h + ' h';
    const days = Math.round(h / 24);
    if (days < 7) return 'il y a ' + days + ' j';
    return formatDate(d, { short: true });
  }

  function minutesBetween(a, b) {
    return Math.round((b.getTime() - a.getTime()) / 60000);
  }

  function formatDuration(minutes) {
    const m = Math.max(0, Math.round(minutes));
    if (m < 60) return m + ' min';
    const h = Math.floor(m / 60);
    const r = m % 60;
    return r ? h + ' h ' + pad(r) : h + ' h';
  }

  function isoWeekKey(date) {
    const d = new Date(date);
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return t.getUTCFullYear() + '-S' + pad(Math.ceil(((t - yearStart) / 86400000 + 1) / 7));
  }

  /* ---------------- Nombres ---------------- */
  function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
  function pct(part, total) {
    if (!total) return 0;
    return Math.round((part / total) * 100);
  }
  function round1(n) { return Math.round(n * 10) / 10; }
  function formatNumber(n) {
    return new Intl.NumberFormat('fr-FR').format(n);
  }
  function pluralize(n, singular, plural) {
    return n + ' ' + (n > 1 ? (plural || singular + 's') : singular);
  }

  /* ---------------- Tableaux ---------------- */
  function sumBy(arr, fn) {
    return arr.reduce((acc, item) => acc + (fn ? fn(item) : item), 0);
  }
  function groupBy(arr, fn) {
    return arr.reduce((acc, item) => {
      const key = typeof fn === 'function' ? fn(item) : item[fn];
      (acc[key] = acc[key] || []).push(item);
      return acc;
    }, {});
  }
  function sortBy(arr, fn, desc) {
    return arr.slice().sort((a, b) => {
      const va = fn(a), vb = fn(b);
      if (va === vb) return 0;
      const res = va > vb ? 1 : -1;
      return desc ? -res : res;
    });
  }
  function unique(arr) { return Array.from(new Set(arr)); }
  function chunk(arr, size) {
    const out = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
  }

  /* ---------------- Divers ---------------- */
  function initials(first, last) {
    const a = String(first || '').trim().charAt(0);
    const b = String(last || '').trim().charAt(0);
    return (a + b).toUpperCase() || '?';
  }

  function fullName(user) {
    if (!user) return '';
    return [user.firstName, user.lastName].filter(Boolean).join(' ');
  }

  function debounce(fn, wait) {
    let t;
    return function () {
      const args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(() => fn.apply(ctx, args), wait || 250);
    };
  }

  function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise((resolve, reject) => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        resolve();
      } catch (e) { reject(e); }
    });
  }

  /** Télécharge un fichier CSV (utf-8, séparateur ';'). */
  function downloadCSV(filename, headers, rows) {
    const escCell = (v) => {
      const s = v == null ? '' : String(v);
      return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const content = [headers.map(escCell).join(';')]
      .concat(rows.map((r) => r.map(escCell).join(';')))
      .join('\r\n');
    const blob = new Blob(['\ufeff' + content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  /**
   * Distance orthodromique (formule de Haversine) en mètres.
   * Calcul INDICATIF côté client — la validation officielle est faite par le backend.
   */
  function haversine(lat1, lng1, lat2, lng2) {
    const R = 6371000;
    const toRad = (x) => (x * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return Math.round(2 * R * Math.asin(Math.sqrt(a)));
  }

  /** Génère un générateur pseudo-aléatoire déterministe (données de démo stables). */
  function seededRandom(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  /** Aléa dans une fourchette (démonstration uniquement). */
  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function randomLatency() {
    const [min, max] = CT.config.DEMO_LATENCY;
    return min + Math.random() * (max - min);
  }

  /* ---------------- Compteurs de statuts ---------------- */
  function countStatuses(records) {
    const c = { present: 0, late: 0, absent: 0, total: records.length };
    records.forEach((r) => {
      if (c[r.status] != null) c[r.status] += 1;
    });
    c.rate = c.total ? Math.round(((c.present + c.late) / c.total) * 100) : 0;
    return c;
  }

  return {
    $, $$, el, escapeHtml, esc, uid,
    storageGet, storageSet, storageRemove, sessionGet, sessionSet, sessionRemove,
    MONTHS_FR, MONTHS_FR_SHORT, DAYS_FR, DAYS_FR_SHORT,
    pad, todayISO, toISODate, parseDateTime, addMinutes, addDays,
    formatTime, formatDate, formatDateTime, formatDayLabel, timeAgo,
    minutesBetween, formatDuration, isoWeekKey,
    clamp, pct, round1, formatNumber, pluralize,
    sumBy, groupBy, sortBy, unique, chunk,
    initials, fullName, debounce, sleep, copyToClipboard, downloadCSV,
    haversine, seededRandom, randomBetween, randomLatency, countStatuses
  };
})();
