/* ==========================================================================
   ClassTrack V2 — charts.js
   Encapsulation de Chart.js (assets/vendor/chart.umd.js) : palette ClassTrack,
   options homogènes et destruction automatique au changement de page.
   ========================================================================== */
window.CT = window.CT || {};

CT.charts = (function () {
  'use strict';

  const PALETTE = {
    blue: '#2457d6',
    blueSoft: '#8fa9ef',
    navy: '#101b36',
    green: '#16a34a',
    orange: '#dd8400',
    red: '#dc2626',
    gray: '#94a3b8',
    grid: '#e9edf5',
    text: '#7d8aa5'
  };

  const STATUS_COLORS = { present: PALETTE.green, late: PALETTE.orange, absent: PALETTE.red };
  const STATUS_LABELS = { present: 'Présent', late: 'Retard', absent: 'Absent' };

  let configured = false;

  function configure() {
    if (configured || typeof window.Chart === 'undefined') return;
    configured = true;
    Chart.defaults.font.family = '"Inter", "Manrope", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    Chart.defaults.font.size = 11.5;
    Chart.defaults.color = PALETTE.text;
    Chart.defaults.plugins.legend.display = false;
    Chart.defaults.plugins.tooltip.backgroundColor = PALETTE.navy;
    Chart.defaults.plugins.tooltip.titleColor = '#fff';
    Chart.defaults.plugins.tooltip.bodyColor = '#dbe4f6';
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.plugins.tooltip.cornerRadius = 9;
    Chart.defaults.plugins.tooltip.titleFont = { weight: '600', size: 12 };
    Chart.defaults.plugins.tooltip.bodyFont = { size: 12 };
    Chart.defaults.plugins.tooltip.displayColors = true;
    Chart.defaults.plugins.tooltip.boxWidth = 8;
    Chart.defaults.plugins.tooltip.boxHeight = 8;
    Chart.defaults.plugins.tooltip.boxPadding = 4;
    Chart.defaults.elements.point.radius = 0;
    Chart.defaults.elements.point.hoverRadius = 5;
    Chart.defaults.elements.point.hoverBackgroundColor = '#fff';
    Chart.defaults.elements.point.hoverBorderWidth = 2;
    Chart.defaults.animation.duration = 620;
    Chart.defaults.animation.easing = 'easeOutQuart';
  }

  const scalesStyle = {
    x: {
      grid: { display: false },
      border: { display: false },
      ticks: { color: PALETTE.text, font: { size: 11.5 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 12 }
    },
    y: {
      beginAtZero: true,
      grid: { color: PALETTE.grid },
      border: { display: false },
      ticks: { color: PALETTE.text, font: { size: 11.5 }, precision: 0, maxTicksLimit: 6 }
    }
  };

  function baseOptions(extra) {
    const opts = {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      scales: JSON.parse(JSON.stringify(scalesStyle)),
      plugins: { legend: { display: false } }
    };
    if (extra) {
      Object.keys(extra).forEach((k) => {
        if (k === 'scales' || k === 'plugins') {
          opts[k] = Object.assign(opts[k], extra[k]);
        } else {
          opts[k] = extra[k];
        }
      });
    }
    return opts;
  }

  /** Crée un graphique et l'enregistre pour destruction automatique. */
  function create(canvas, config) {
    if (typeof window.Chart === 'undefined') {
      console.warn('[ClassTrack] Chart.js indisponible');
      return null;
    }
    configure();
    if (!canvas) return null;
    const existing = Chart.getChart(canvas);
    if (existing) existing.destroy();
    const chart = new Chart(canvas, config);
    CT.store.onLeave(() => { try { chart.destroy(); } catch (e) { /* déjà détruit */ } });
    return chart;
  }

  /* ---------------- Graphiques métier ---------------- */

  /** Évolution (aire) — ex. taux de présence par jour. */
  function area(canvas, opts) {
    const data = opts.data || [];
    const labels = opts.labels || [];
    return create(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: opts.label || 'Valeur',
          data,
          borderColor: opts.color || PALETTE.blue,
          backgroundColor: (opts.color || PALETTE.blue) + '1f',
          borderWidth: 2.4,
          fill: true,
          tension: 0.36,
          pointRadius: data.length <= 12 ? 3 : 0,
          pointBackgroundColor: '#fff',
          pointBorderColor: opts.color || PALETTE.blue,
          pointBorderWidth: 2,
          pointHoverRadius: 5
        }]
      },
      options: baseOptions({
        plugins: {
          tooltip: {
            callbacks: {
              label: (c) => (opts.unit === '%' ? c.parsed.y + ' %' : c.parsed.y + ' ' + (opts.unit || ''))
            }
          }
        },
        scales: { y: Object.assign({}, scalesStyle.y, { max: opts.max != null ? opts.max : undefined, suggestedMax: opts.unit === '%' ? 100 : undefined }) }
      })
    });
  }

  /** Barres groupées — ex. présents / retards / absents par jour. */
  function bars(canvas, opts) {
    const labels = opts.labels || [];
    const datasets = (opts.series || []).map((s) => ({
      label: s.label,
      data: s.data,
      backgroundColor: s.color,
      borderRadius: 6,
      borderSkipped: false,
      maxBarThickness: 26,
      stack: opts.stacked ? 'total' : undefined
    }));
    return create(canvas, {
      type: 'bar',
      data: { labels, datasets },
      options: baseOptions({
        plugins: { tooltip: { callbacks: { label: (c) => ' ' + c.dataset.label + ' : ' + c.parsed.y } } },
        scales: opts.stacked
          ? { x: scalesStyle.x, y: Object.assign({}, scalesStyle.y, { stacked: true, ticks: { precision: 0, maxTicksLimit: 6 } }) }
          : { x: scalesStyle.x, y: scalesStyle.y }
      })
    });
  }

  /** Anneau de répartition des statuts. */
  function doughnut(canvas, opts) {
    return create(canvas, {
      type: 'doughnut',
      data: {
        labels: opts.labels || ['Présent', 'Retard', 'Absent'],
        datasets: [{
          data: opts.data,
          backgroundColor: opts.colors || [PALETTE.green, PALETTE.orange, PALETTE.red],
          borderColor: '#fff',
          borderWidth: 3,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '68%',
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (c) => {
                const total = c.dataset.data.reduce((a, b) => a + b, 0);
                const v = c.parsed;
                return ' ' + c.label + ' : ' + v + ' (' + (total ? Math.round((v / total) * 100) : 0) + ' %)';
              }
            }
          }
        }
      }
    });
  }

  /** Texte central d'un anneau (taux de présence). */
  function centerText(canvas, value, label) {
    const parent = canvas.parentElement;
    if (!parent) return;
    let node = parent.querySelector('.chart-center');
    if (!node) {
      node = document.createElement('div');
      node.className = 'chart-center';
      node.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;';
      parent.appendChild(node);
    }
    node.innerHTML = '<strong style="font-size:26px;font-weight:700;letter-spacing:-0.03em;color:var(--ct-text)">' +
      value + '</strong><span style="font-size:11.4px;color:var(--ct-text-3);font-weight:600;margin-top:2px">' + (label || '') + '</span>';
  }

  return { PALETTE, STATUS_COLORS, STATUS_LABELS, create, area, bars, doughnut, centerText };
})();
