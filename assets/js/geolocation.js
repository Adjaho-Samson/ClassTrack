/* ==========================================================================
   ClassTrack V2 — geolocation.js
   Encapsulation de l'API Geolocation du navigateur + calculs indicatifs.
   La validation OFFICIELLE de la position du responsable est faite par le
   backend PHP ; le frontend ne fournit qu'une indication visuelle.
   ========================================================================== */
window.CT = window.CT || {};

CT.geo = (function () {
  'use strict';
  const U = CT.utils;

  /** États possibles du pointage GPS du responsable. */
  const STATES = {
    idle: { label: 'En attente', icon: 'map-pin', tone: 'gray', hint: 'Cliquez sur « Vérifier ma position » pour lancer la géolocalisation.' },
    locating: { label: 'Localisation en cours…', icon: 'loader-2', tone: 'orange', hint: 'Le navigateur demande l’accès à votre position. Acceptez la demande.' },
    valid: { label: 'Position vérifiée — dans la zone', icon: 'shield-check', tone: 'green', hint: 'Vous êtes dans le rayon autorisé autour de la salle.' },
    out: { label: 'Position hors zone', icon: 'map-pin-off', tone: 'red', hint: 'Vous êtes trop éloigné de la salle de référence.' },
    accuracy: { label: 'Précision insuffisante', icon: 'crosshair', tone: 'orange', hint: 'Le signal GPS est imprécis. Essayez à l’extérieur ou près d’une fenêtre.' },
    denied: { label: 'Géolocalisation refusée', icon: 'ban', tone: 'red', hint: 'Autorisez la localisation dans les réglages du navigateur, puis réessayez.' },
    unavailable: { label: 'Position indisponible', icon: 'wifi-off', tone: 'red', hint: 'Aucune position n’a pu être obtenue pour le moment.' }
  };

  function supported() {
    return typeof navigator !== 'undefined' && 'geolocation' in navigator;
  }

  /** Demande une position haute précision (le navigateur demande l'autorisation). */
  function getPosition() {
    return new Promise((resolve, reject) => {
      if (!supported()) {
        reject({ code: 'UNSUPPORTED' });
        return;
      }
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      });
    });
  }

  /** Transforme une erreur Geolocation en état métier. */
  function stateFromError(err) {
    if (!err) return 'unavailable';
    if (err.code === 1 || err.code === 'PERMISSION_DENIED') return 'denied';
    if (err.code === 2 || err.code === 'POSITION_UNAVAILABLE') return 'unavailable';
    if (err.code === 3 || err.code === 'TIMEOUT') return 'unavailable';
    return 'unavailable';
  }

  function errorMessage(state) {
    return (STATES[state] || STATES.unavailable).hint;
  }

  /** Position relative (en %) d'un point par rapport à la salle, pour la vue radar. */
  function radarOffset(refLat, refLng, lat, lng, radiusM) {
    if (refLat == null || lat == null) return { x: 50, y: 50, distance: null };
    const dLat = (lat - refLat) * 111320;
    const dLng = (lng - refLng) * 111320 * Math.cos((refLat * Math.PI) / 180);
    const distance = Math.round(Math.hypot(dLat, dLng));
    const ratio = radiusM ? Math.min(1.6, distance / radiusM) : 0;
    const angle = Math.atan2(dLng, dLat);
    const R = 42;
    return {
      x: U.clamp(50 + Math.sin(angle) * ratio * R, 5, 95),
      y: U.clamp(50 - Math.cos(angle) * ratio * R, 5, 95),
      distance
    };
  }

  /** Génère des coordonnées de démonstration autour d'un point de référence. */
  function demoPosition(refLat, refLng, kind) {
    const toRad = (d) => (d * Math.PI) / 180;
    const degPerMeter = 1 / 111320;
    const meters = kind === 'out' ? 420 : kind === 'edge' ? 38 : 12;
    const bearing = toRad(kind === 'out' ? 205 : 118);
    const dLat = Math.cos(bearing) * meters * degPerMeter;
    const dLng = Math.sin(bearing) * meters * degPerMeter / Math.cos(toRad(refLat || 0));
    return {
      lat: Number((refLat + dLat).toFixed(6)),
      lng: Number((refLng + dLng).toFixed(6)),
      accuracy: kind === 'accuracy' ? 148 : kind === 'out' ? 12 : 8
    };
  }

  return { STATES, supported, getPosition, stateFromError, errorMessage, radarOffset, demoPosition };
})();
