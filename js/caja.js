let sesionActiva = null;
let dniBuffer = '';
let trabajadorCargado = null;
let turnoOlvidadoActual = null;
let offsetServidorMs = Number(localStorage.getItem(STORAGE_KEYS.OFFSET) || 0);
let relojIniciado = false;
let buscandoDNI = false;

window.addEventListener('load', () => {
  const hoy = new Date();
  document.getElementById('histMes').value = hoy.getMonth() + 1;
  document.getElementById('histAnio').value = hoy.getFullYear();

  sesionActiva = obtenerSesionLocal();
  if (sesionActiva) {
    cargarVistaSegunRol();
  }
  actualizarEstadoRed();
});

window.addEventListener('online', async () => {
  actualizarEstadoRed();
  if (sesionActiva && sesionActiva.rol === 'CAJA') {
    const res = await sincronizarColaOffline();
    if (res.sincronizados > 0) {
      mostrarMensaje('appMsg', `☁️ Se sincronizaron ${res.sincronizados} marcación(es) guardadas sin internet.`, 'ok');
    }
    descargarCatalogoOffline();
  }
});

window.addEventListener('offline', actualizarEstadoRed);

function actualizarEstadoRed() {
  const pill = document.getElementById('netStatus');
  if (!pill) return;
  const pendientes = obtenerColaOffline().length;
  if (navigator.onLine) {
    pill.textContent = pendientes > 0 ? `🟢 Online (${pendientes} sync)` : '🟢 Online';
    pill.className = 'net-pill net-online';
  } else {
    pill.textContent = pendientes > 0 ? `🔴 Offline (${pendientes} pend.)` : '🔴 Modo Offline';
    pill.className = 'net-pill net-offline';
  }
}

// Teclado físico / lector de código de barras
document.addEventListener('keydown', e => {
  if (!sesionActiva || sesionActiva.rol !== 'CAJA') return;
  const algunModal = Array.from(document.querySelectorAll('.modal-bg')).some(m => !m.classList.contains('hidden'));
  if (algunModal || !document.getElementById('panelConfirmacion').classList.contains('hidden')) return;

  if (e.key >= '0' && e.key <= '9') agregarDigito(e.key);
  else if (e.key === 'Backspace') borrarDigito();
  else if (e.key === 'Escape') limpiarDNI();
});

// ==========================================
// LOGIN / LOGOUT
// ==========================================
async function iniciarSesion() {
  const usuario = document.getElementById('loginUser').value.trim();
  const contrasena = document.getElementById('loginPass').value.trim();
  const msg = document.getElementById('loginMsg');
  const btn = document.getElementById('btnLogin');
  msg.classList.add('hidden');

  if (!usuario || !contrasena) return;
  btn.disabled = true; btn.textContent = 'Verificando...';

  try {
    const res = await apiPost('login', { usuario, contrasena, deviceId: getDeviceId() });
    if (!res.ok) {
      msg.textContent = res.msg;
      msg.classList.remove('hidden');
      return;
    }
    sesionActiva = res.sesion;
    guardarSesionLocal(res.token, sesionActiva);
    cargarVistaSegunRol();
  } catch (e) {
    msg.textContent = 'Sin conexión con el servidor. Verifica tu internet para iniciar sesión.';
    msg.classList.remove('hidden');
  } finally {
    btn.disabled = false; btn.textContent = 'Ingresar';
  }
}

function cargarVistaSegunRol() {
  document.getElementById('loginView').classList.add('hidden');
  document.documentElement.style.setProperty('--primary', sesionActiva.color || '#1b4332');

  if (sesionActiva.rol === 'ADMIN') {
    document.getElementById('adminEmpresa').textContent = sesionActiva.empresa;
    document.getElementById('adminNombre').textContent = `Administrador: ${sesionActiva.admin}`;
    document.getElementById('adminView').classList.remove('hidden');
    iniciarAdminDashboard();
  } else {
    document.getElementById('empNombre').textContent = sesionActiva.empresa;
    document.getElementById('empLocalAdmin').textContent = `${sesionActiva.local} • Admin: ${sesionActiva.admin}`;
    const logo = document.getElementById('empLogo');
    if (sesionActiva.logo) { logo.src = sesionActiva.logo; logo.classList.remove('hidden'); }
    else { logo.classList.add('hidden'); }

    document.getElementById('cajaView').classList.remove('hidden');
    if (!relojIniciado) iniciarReloj();
    descargarCatalogoOffline();
    sincronizarColaOffline().then(actualizarEstadoRed);
  }
}

async function cerrarSesion() {
  if (!confirm('¿Cerrar sesión y liberar este dispositivo?')) return;
  try {
    if (navigator.onLine) await apiPost('logout');
  } catch (e) {}
  limpiarSesionLocal();
  sesionActiva = null;
  location.reload();
}

async function descargarCatalogoOffline() {
  if (!navigator.onLine) return;
  try {
    const res = await apiPost('obtenerCatalogoOffline');
    if (res.ok) {
      localStorage.setItem(STORAGE_KEYS.CATALOG, JSON.stringify(res.trabajadores));
      if (res.servidor && res.servidor.timestamp) {
        offsetServidorMs = res.servidor.timestamp - Date.now();
        localStorage.setItem(STORAGE_KEYS.OFFSET, String(offsetServidorMs));
      }
    }
  } catch (e) {}
}

function iniciarReloj() {
  relojIniciado = true;
  setInterval(() => {
    const ahora = new Date(Date.now() + offsetServidorMs);
    document.getElementById('relojHora').textContent = ahora.toTimeString().split(' ')[0];
    document.getElementById('relojFecha').textContent = ahora.toLocaleDateString('es-PE', {
      weekday: 'long', day: '2-digit', month: 'long', year: 'numeric'
    });
  }, 1000);
}

// ==========================================
// TECLADO 8 DÍGITOS Y MARCACIÓN
// ==========================================
function actualizarDisplayDNI() {
  const disp = document.getElementById('dniDisplay');
  disp.innerHTML = dniBuffer ? dniBuffer : '<span class="dni-placeholder">Ingresa tu DNI (8 dígitos)</span>';
}

function agregarDigito(d) {
  if (buscandoDNI || dniBuffer.length >= 8) return;
  document.getElementById('appMsg').classList.add('hidden');
  dniBuffer += d;
  actualizarDisplayDNI();
  if (dniBuffer.length === 8) buscarTrabajador(dniBuffer);
}

function borrarDigito() {
  if (buscandoDNI) return;
  dniBuffer = dniBuffer.slice(0, -1);
  actualizarDisplayDNI();
}

function limpiarDNI() {
  if (buscandoDNI) return;
  dniBuffer = '';
  actualizarDisplayDNI();
  document.getElementById('appMsg').classList.add('hidden');
}

async function buscarTrabajador(dni) {
  buscandoDNI = true;
  mostrarMensaje('appMsg', '⏳ Buscando trabajador...', 'ok');

  if (!navigator.onLine) {
    // Búsqueda en catálogo local offline
    const cat = JSON.parse(localStorage.getItem(STORAGE_KEYS.CATALOG) || '[]');
    const encontrado = cat.find(t => t.dni === dni);
    buscandoDNI = false;
    if (!encontrado) {
      mostrarMensaje('appMsg', 'DNI no encontrado en memoria offline.', 'err');
      limpiarDNI();
      return;
    }
    document.getElementById('appMsg').classList.add('hidden');
    mostrarTarjetaTrabajador({ ...encontrado, offlineMode: true });
    return;
  }

  try {
    const res = await apiPost('previsualizarTrabajador', { dni });
    buscandoDNI = false;
    if (!res.ok) {
      mostrarMensaje('appMsg', res.msg, 'err');
      limpiarDNI();
      return;
    }
    document.getElementById('appMsg').classList.add('hidden');
    trabajadorCargado = res.trabajador;

    // Si tiene turno olvidado de un día anterior, exigir regularización
    if (trabajadorCargado.turnoOlvidado) {
      turnoOlvidadoActual = trabajadorCargado.turnoOlvidado;
      document.getElementById('regInfo').textContent =
        `${trabajadorCargado.nombre} dejó abierto su ${turnoOlvidadoActual.turno} del ${turnoOlvidadoActual.fecha} (Entrada: ${turnoOlvidadoActual.horaEntrada}). Un supervisor debe fijar su hora de salida para continuar.`;
      document.getElementById('regCodigo').value = '';
      document.getElementById('regMsg').classList.add('hidden');
      document.getElementById('modalRegularizar').classList.remove('hidden');
      return;
    }

    mostrarTarjetaTrabajador(trabajadorCargado);
  } catch (e) {
    buscandoDNI = false;
    mostrarMensaje('appMsg', 'Error de conexión. Intenta nuevamente.', 'err');
    limpiarDNI();
  }
}

function mostrarTarjetaTrabajador(t) {
  trabajadorCargado = t;
  document.getElementById('wFoto').src = t.foto || 'https://cdn-icons-png.flaticon.com/512/149/149071.png';
  document.getElementById('wNombre').textContent = t.nombre;
  document.getElementById('wMeta').textContent = `${t.cargo} • DNI: ${t.dni}`;

  const pill = document.getElementById('wEstado');
  const bEnt = document.getElementById('btnConfEntrada');
  const bSal = document.getElementById('btnConfSalida');

  if (t.offlineMode) {
    pill.textContent = '📡 Modo Offline: se sincronizará al volver internet';
    pill.className = 'status-pill pill-open';
    bEnt.classList.remove('btn-dim');
    bSal.classList.remove('btn-dim');
  } else if (t.tieneTurnoAbiertoHoy) {
    pill.textContent = `Turno abierto desde ${t.horaEntradaAbierta} → Corresponde SALIDA`;
    pill.className = 'status-pill pill-open';
    bEnt.classList.add('btn-dim');
    bSal.classList.remove('btn-dim');
  } else {
    pill.textContent = `Sin turno abierto hoy (${t.turnosHoy} previos) → Corresponde ENTRADA`;
    pill.className = 'status-pill pill-closed';
    bEnt.classList.remove('btn-dim');
    bSal.classList.add('btn-dim');
  }

  document.getElementById('panelTeclado').classList.add('hidden');
  document.getElementById('panelConfirmacion').classList.remove('hidden');
}

function volverATeclado() {
  trabajadorCargado = null;
  dniBuffer = '';
  actualizarDisplayDNI();
  document.getElementById('panelConfirmacion').classList.add('hidden');
  document.getElementById('panelTeclado').classList.remove('hidden');
}

async function confirmarMarcacion(tipo, forzarSalida) {
  if (!trabajadorCargado) return;
  cerrarModal('modalAntiRebote');

  const ahora = new Date(Date.now() + offsetServidorMs);
  const fechaStr = `${String(ahora.getDate()).padStart(2,'0')}/${String(ahora.getMonth()+1).padStart(2,'0')}/${ahora.getFullYear()}`;
  const horaStr = `${String(ahora.getHours()).padStart(2,'0')}:${String(ahora.getMinutes()).padStart(2,'0')}`;

  const payload = {
    uuid: generarUUID(),
    dni: trabajadorCargado.dni,
    tipo,
    forzarSalida,
    adminOverride: sesionActiva.admin,
    esOffline: !navigator.onLine,
    fechaOffline: fechaStr,
    horaOffline: horaStr
  };

  if (!navigator.onLine) {
    guardarEnColaOffline(payload);
    actualizarEstadoRed();
    mostrarMensaje('appMsg', `📡 ${tipo} guardada en modo OFFLINE para ${trabajadorCargado.nombre} (${horaStr}). Se enviará al volver internet.`, 'ok');
    volverATeclado();
    return;
  }

  mostrarMensaje('appMsg', `⏳ Registrando ${tipo}...`, 'ok');
  try {
    const res = await apiPost('registrarAsistencia', payload);
    if (res.requiereConfirmacionSalida) {
      document.getElementById('appMsg').classList.add('hidden');
      document.getElementById('reboteMsg').textContent = res.msg;
      document.getElementById('modalAntiRebote').classList.remove('hidden');
      return;
    }
    mostrarMensaje('appMsg', res.msg, res.ok ? 'ok' : 'err');
    if (res.ok) {
      volverATeclado();
      setTimeout(() => document.getElementById('appMsg').classList.add('hidden'), 4500);
    }
  } catch (e) {
    payload.esOffline = true;
    guardarEnColaOffline(payload);
    actualizarEstadoRed();
    mostrarMensaje('appMsg', `📡 Sin respuesta del servidor. ${tipo} guardada en cola offline (${horaStr}).`, 'warn');
    volverATeclado();
  }
}

// ==========================================
// REGULARIZACIÓN, RELEVO, ADELANTOS E HISTORIAL
// ==========================================
async function enviarRegularizacion() {
  const horaSalida = document.getElementById('regHoraSalida').value;
  const codigoO_Pin = document.getElementById('regCodigo').value.trim();
  mostrarMensaje('regMsg', 'Validando...', 'ok');

  try {
    const res = await apiPost('regularizarSalidaOlvidada', {
      uuid: turnoOlvidadoActual.uuid,
      dni: trabajadorCargado.dni,
      horaSalida,
      codigoO_Pin
    });
    mostrarMensaje('regMsg', res.msg, res.ok ? 'ok' : 'err');
    if (res.ok) {
      setTimeout(() => {
        cerrarModal('modalRegularizar');
        buscarTrabajador(trabajadorCargado.dni);
      }, 1600);
    }
  } catch (e) {
    mostrarMensaje('regMsg', 'Error de conexión.', 'err');
  }
}

function abrirModalRelevo() {
  document.getElementById('relevoPIN').value = '';
  document.getElementById('relevoMsg').classList.add('hidden');
  document.getElementById('modalRelevo').classList.remove('hidden');
}

async function enviarRelevo() {
  const pin = document.getElementById('relevoPIN').value.trim();
  mostrarMensaje('relevoMsg', 'Validando PIN...', 'ok');
  try {
    const res = await apiPost('relevoEncargado', { pin });
    mostrarMensaje('relevoMsg', res.msg, res.ok ? 'ok' : 'err');
    if (res.ok) {
      sesionActiva.admin = res.nuevoAdmin;
      guardarSesionLocal(localStorage.getItem(STORAGE_KEYS.TOKEN), sesionActiva);
      document.getElementById('empLocalAdmin').textContent = `${sesionActiva.local} • Admin: ${sesionActiva.admin}`;
      setTimeout(() => cerrarModal('modalRelevo'), 1400);
    }
  } catch (e) {
    mostrarMensaje('relevoMsg', 'Requiere conexión a internet.', 'err');
  }
}

function abrirModalAdelanto() {
  ['adDNI','adMonto','adMotivo','adPIN'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('adMsg').classList.add('hidden');
  document.getElementById('adBotonesNormales').classList.remove('hidden');
  document.getElementById('adBotonesForzar').classList.add('hidden');
  document.getElementById('modalAdelanto').classList.remove('hidden');
}

async function enviarAdelanto(forzar) {
  mostrarMensaje('adMsg', 'Validando...', 'ok');
  try {
    const res = await apiPost('registrarAdelanto', {
      dni: document.getElementById('adDNI').value.trim(),
      monto: document.getElementById('adMonto').value,
      motivo: document.getElementById('adMotivo').value.trim(),
      pin: document.getElementById('adPIN').value.trim(),
      forzar
    });
    if (res.requiereConfirmacion) {
      mostrarMensaje('adMsg', res.msg, 'warn');
      document.getElementById('adBotonesNormales').classList.add('hidden');
      document.getElementById('adBotonesForzar').classList.remove('hidden');
      return;
    }
    mostrarMensaje('adMsg', res.msg, res.ok ? 'ok' : 'err');
    if (res.ok) setTimeout(() => cerrarModal('modalAdelanto'), 2000);
  } catch (e) {
    mostrarMensaje('adMsg', 'Los adelantos requieren conexión a internet.', 'err');
  }
}

function abrirModalHistorial() {
  document.getElementById('histMsg').classList.add('hidden');
  document.getElementById('histResultado').classList.add('hidden');
  document.getElementById('modalHistorial').classList.remove('hidden');
}

async function consultarHistorial() {
  const msg = document.getElementById('histMsg');
  msg.classList.add('hidden');
  try {
    const res = await apiPost('consultarHistorial', {
      dni: document.getElementById('histDNI').value.trim(),
      pin: document.getElementById('histPIN').value.trim(),
      mes: Number(document.getElementById('histMes').value),
      anio: Number(document.getElementById('histAnio').value)
    });
    if (!res.ok) { msg.textContent = res.msg; msg.classList.remove('hidden'); return; }

    document.getElementById('histNombre').textContent = res.trabajador;
    document.getElementById('histCargo').textContent = `${res.cargo} • ${res.resumenMes.tipoPago} (Base: S/ ${res.resumenMes.sueldoBase.toFixed(2)})`;
    document.getElementById('kpiGanado').textContent = `S/ ${res.resumenMes.ganadoHastaHoy.toFixed(2)}`;
    document.getElementById('kpiAdelantos').textContent = `S/ ${res.resumenMes.adelantosMes.toFixed(2)}`;

    const deudaBox = document.getElementById('kpiDeudaBox');
    if (res.resumenMes.deudaActual > 0) {
      deudaBox.classList.add('kpi-deuda');
      document.getElementById('kpiDeuda').textContent = `DEBE S/ ${res.resumenMes.deudaActual.toFixed(2)}`;
    } else {
      deudaBox.classList.remove('kpi-deuda');
      document.getElementById('kpiDeuda').textContent = `A favor S/ ${res.resumenMes.saldoActual.toFixed(2)}`;
    }

    let htmlPagos = '<p style="font-size:12px; color:#64748b;">Sin pagos registrados.</p>';
    if (res.pagos.length > 0) {
      htmlPagos = '<table><thead><tr><th>Mes</th><th>Adelantos</th><th>Neto</th><th>Estado</th><th>Fecha</th></tr></thead><tbody>';
      res.pagos.forEach(p => {
        const cls = p.estado.toUpperCase() === 'PAGADO' ? 'b-pagado' : 'b-pendiente';
        htmlPagos += `<tr><td>${p.mesAnio}</td><td>${p.adelantos}</td><td><strong>${p.neto}</strong></td><td><span class="badge ${cls}">${p.estado}</span></td><td>${p.fechaPago}</td></tr>`;
      });
      htmlPagos += '</tbody></table>';
    }
    document.getElementById('tablaPagosWrap').innerHTML = htmlPagos;

    let htmlAsist = '<p style="font-size:12px; color:#64748b;">Sin asistencias en este mes.</p>';
    if (res.resumenMes.asistencias.length > 0) {
      htmlAsist = '<table><thead><tr><th>Fecha</th><th>Turno</th><th>Entrada</th><th>Salida</th><th>Estado</th><th>Obs.</th></tr></thead><tbody>';
      res.resumenMes.asistencias.forEach(a => {
        htmlAsist += `<tr><td>${a.fecha}</td><td>${a.turno}</td><td>${a.entrada}</td><td>${a.salida}</td><td>${a.tardanza}</td><td>${a.obs}</td></tr>`;
      });
      htmlAsist += '</tbody></table>';
    }
    document.getElementById('tablaAsistWrap').innerHTML = htmlAsist;
    document.getElementById('histResultado').classList.remove('hidden');
  } catch (e) {
    msg.textContent = 'Error de conexión al consultar historial.';
    msg.classList.remove('hidden');
  }
}

function cerrarModal(id) { document.getElementById(id).classList.add('hidden'); }
function mostrarMensaje(id, texto, tipo) {
  const el = document.getElementById(id);
  el.textContent = texto;
  el.className = 'alert alert-' + tipo;
}