const API_URL = 'https://script.google.com/macros/s/AKfycbw-9xy74ceamIIUweb124j4LS6kwOYSJ5MFRf635_XdcW3C37AMFZ-_Xw97GAk-K7d6og/exec';

const STORAGE_KEYS = {
  SESSION: 'zm_v2_sesion',
  TOKEN: 'zm_v2_token',
  DEVICE: 'zm_v2_device_id',
  CATALOG: 'zm_v2_catalogo_offline',
  QUEUE: 'zm_v2_cola_offline',
  OFFSET: 'zm_v2_clock_offset'
};

function getDeviceId() {
  let id = localStorage.getItem(STORAGE_KEYS.DEVICE);
  if (!id) {
    id = 'DEV-' + Math.random().toString(36).substring(2, 10).toUpperCase() + '-' + Date.now();
    localStorage.setItem(STORAGE_KEYS.DEVICE, id);
  }
  return id;
}

function generarUUID() {
  return 'REG-' + Date.now() + '-' + Math.random().toString(36).substring(2, 9).toUpperCase();
}

async function apiPost(accion, data = {}) {
  const token = localStorage.getItem(STORAGE_KEYS.TOKEN) || '';
  const payload = JSON.stringify({ accion, data, token });

  const resp = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // Evita bloqueo CORS en Apps Script
    body: payload
  });

  if (!resp.ok) throw new Error('Error de red: ' + resp.status);
  const json = await resp.json();

  if (json.authError) {
    limpiarSesionLocal();
    location.reload();
  }
  return json;
}

function guardarSesionLocal(token, sesion) {
  localStorage.setItem(STORAGE_KEYS.TOKEN, token);
  localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(sesion));
}

function obtenerSesionLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SESSION);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function limpiarSesionLocal() {
  localStorage.removeItem(STORAGE_KEYS.TOKEN);
  localStorage.removeItem(STORAGE_KEYS.SESSION);
}

// --- COLA OFFLINE ---
function obtenerColaOffline() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.QUEUE) || '[]');
  } catch (e) {
    return [];
  }
}

function guardarEnColaOffline(registro) {
  const cola = obtenerColaOffline();
  cola.push(registro);
  localStorage.setItem(STORAGE_KEYS.QUEUE, JSON.stringify(cola));
}

async function sincronizarColaOffline() {
  if (!navigator.onLine) return { sincronizados: 0, pendientes: obtenerColaOffline().length };
  const cola = obtenerColaOffline();
  if (cola.length === 0) return { sincronizados: 0, pendientes: 0 };

  const restantes = [];
  let sincronizados = 0;

  for (const item of cola) {
    try {
      const res = await apiPost('registrarAsistencia', item);
      if (res.ok || res.duplicado) {
        sincronizados++;
      } else {
        restantes.push(item);
      }
    } catch (e) {
      restantes.push(item);
    }
  }

  localStorage.setItem(STORAGE_KEYS.QUEUE, JSON.stringify(restantes));
  return { sincronizados, pendientes: restantes.length };
}