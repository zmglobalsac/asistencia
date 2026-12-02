let adminNominaActual = [];
let pagoTrabActual = null;

function iniciarAdminDashboard() {
  const hoy = new Date();
  ['admMes', 'repMes'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = hoy.getMonth() + 1;
  });
  ['admAnio', 'repAnio'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = hoy.getFullYear();
  });

  verTabAdmin('NOMINA');
  cargarDashboardAdmin();
}

function verTabAdmin(tab) {
  document.querySelectorAll('.adm-tab').forEach(t => t.classList.remove('active'));
  ['tabNomina', 'tabGestion', 'tabReportes', 'tabIA'].forEach(id => document.getElementById(id).classList.add('hidden'));

  if (tab === 'NOMINA') {
    document.getElementById('btnTabNomina').classList.add('active');
    document.getElementById('tabNomina').classList.remove('hidden');
  } else if (tab === 'GESTION') {
    document.getElementById('btnTabGestion').classList.add('active');
    document.getElementById('tabGestion').classList.remove('hidden');
    cargarGestionAdmin();
  } else if (tab === 'REPORTES') {
    document.getElementById('btnTabReportes').classList.add('active');
    document.getElementById('tabReportes').classList.remove('hidden');
  } else if (tab === 'IA') {
  document.getElementById('btnTabIA').classList.add('active');
  document.getElementById('tabIA').classList.remove('hidden');
}
}

// ==========================================
// 1. DASHBOARD KPIS Y TABLA RÁPIDA DE NÓMINA
// ==========================================
async function cargarDashboardAdmin() {
  const mes = Number(document.getElementById('admMes').value);
  const anio = Number(document.getElementById('admAnio').value);
  const empresa = document.getElementById('admEmpresa').value || 'TODAS';
  const wrap = document.getElementById('tablaNominaWrap');
  wrap.innerHTML = '<p style="text-align:center; color:var(--muted);">⏳ Cargando KPIs y nómina...</p>';

  try {
    const res = await apiPost('adminDashboard', { mes, anio, empresa });
    if (!res.ok) {
      wrap.innerHTML = `<div class="alert alert-err">${res.msg}</div>`;
      return;
    }

    // Llenar selector de empresas (solo si aún tiene 1 opción)
    const selEmp = document.getElementById('admEmpresa');
    const selRepEmp = document.getElementById('repEmpresa');
    if (selEmp.options.length <= 1 && res.empresas.length > 0) {
      const opts = '<option value="TODAS">TODAS LAS EMPRESAS</option>' +
        res.empresas.map(e => `<option value="${e}">${e}</option>`).join('');
      selEmp.innerHTML = opts;
      selRepEmp.innerHTML = opts;
      selEmp.value = empresa;
    }

    // KPIs
    document.getElementById('kpiHoy').textContent = res.kpis.asistentesHoy;
    document.getElementById('kpiAbiertos').textContent = res.kpis.turnosAbiertosHoy;
    document.getElementById('kpiTard').textContent = `${res.kpis.totalTardanzasMes} min`;
    document.getElementById('kpiAdel').textContent = `S/ ${res.kpis.totalAdelantosMes.toFixed(2)}`;
    document.getElementById('kpiDeudores').textContent = res.kpis.trabajadoresConDeuda;

    adminNominaActual = res.nomina;

    // Llenar selector de trabajador para Ficha Manual (36 filas)
    const selFic = document.getElementById('repTrabajador');
    selFic.innerHTML = res.nomina.map(t => `<option value="${t.dni}">${t.nombre} (${t.dni})</option>`).join('');

    if (res.nomina.length === 0) {
      wrap.innerHTML = '<p style="text-align:center; color:var(--muted);">No hay trabajadores activos para estos filtros.</p>';
      return;
    }

    let html = `<table><thead><tr>
      <th>Trabajador</th><th>Horas</th><th>Tard.</th><th>Adelantos</th><th>Neto Est.</th><th>Estado</th><th>Acciones</th>
    </tr></thead><tbody>`;

    res.nomina.forEach((t, idx) => {
      let badge = '<span class="badge b-pendiente">PENDIENTE</span>';
      if (t.semaforo === 'PAGADO') badge = '<span class="badge b-pagado">PAGADO</span>';
      else if (t.semaforo === 'SIN_SALIDA') badge = `<span class="badge b-err">⚠️ ${t.sinSalida} SIN SALIDA</span>`;
      else if (t.semaforo === 'CON_DEUDA') badge = '<span class="badge b-err">EN DEUDA</span>';

      html += `<tr>
        <td><strong>${t.nombre}</strong><br><small style="color:var(--muted)">${t.cargo} • ${t.tipoPago}</small></td>
        <td>${t.horasTexto}</td>
        <td>${t.minTardanza}m</td>
        <td>S/ ${t.adelantos.toFixed(2)}</td>
        <td><strong>S/ ${t.netoCalc.toFixed(2)}</strong></td>
        <td>${badge}</td>
        <td style="white-space:nowrap;">
          <button class="btn-mini btn-mini-pay" onclick="abrirModalPagoAdmin(${idx})">💳 Pagar</button>
          <button class="btn-mini" onclick="abrirModalJustificar('${t.dni}', '${t.nombre.replace(/'/g, '')}')">📅 Justif.</button>
        </td>
      </tr>`;
    });

    html += '</tbody></table>';
    wrap.innerHTML = html;
  } catch (e) {
    wrap.innerHTML = '<div class="alert alert-err">Error de conexión al cargar Dashboard.</div>';
  }
}

// ==========================================
// 2. MODAL DE PAGO EDITABLE (TARIFA/HORA + DUPLICADOS)
// ==========================================
function abrirModalPagoAdmin(idx) {
  const t = adminNominaActual[idx];
  if (!t) return;
  pagoTrabActual = t;

  document.getElementById('mpTitulo').textContent = `💳 Pago: ${t.nombre}`;
  document.getElementById('mpSub').textContent = `${t.empresa} • ${t.tipoPago} • Horas: ${t.horasTexto} (${t.diasAsistidos} días)`;

  const esHora = t.tipoPago.toLowerCase().includes('hora');
  const bloqueTarifa = document.getElementById('mpBloqueTarifa');
  if (esHora) {
    bloqueTarifa.classList.remove('hidden');
    document.getElementById('mpTarifaHora').value = t.tarifaBase;
  } else {
    bloqueTarifa.classList.add('hidden');
  }

  document.getElementById('mpBase').value = t.sueldoCalc;
  document.getElementById('mpFaltas').value = t.descFaltas;
  document.getElementById('mpTard').value = t.descTard;
  document.getElementById('mpAdel').value = t.adelantos;
  document.getElementById('mpBono').value = 0;
  document.getElementById('mpBonoDesc').value = '';
  document.getElementById('mpComp').value = '';
  document.getElementById('mpBol').value = '';
  document.getElementById('mpMsg').classList.add('hidden');
  document.getElementById('mpBotonesNormales').classList.remove('hidden');
  document.getElementById('mpBotonesDuplicado').classList.add('hidden');

  recalcularNetoAdmin();
  document.getElementById('modalPagoAdmin').classList.remove('hidden');
}

function recalcularPorTarifaHora() {
  if (!pagoTrabActual) return;
  const tarifa = parseFloat(document.getElementById('mpTarifaHora').value) || 0;
  document.getElementById('mpBase').value = (pagoTrabActual.horasTrabajadas * tarifa).toFixed(2);
  recalcularNetoAdmin();
}

function recalcularNetoAdmin() {
  const base = parseFloat(document.getElementById('mpBase').value) || 0;
  const faltas = parseFloat(document.getElementById('mpFaltas').value) || 0;
  const tard = parseFloat(document.getElementById('mpTard').value) || 0;
  const adel = parseFloat(document.getElementById('mpAdel').value) || 0;
  const bono = parseFloat(document.getElementById('mpBono').value) || 0;
  document.getElementById('mpNeto').value = (base - faltas - tard - adel + bono).toFixed(2);
}

function leerBase64Admin(inputId) {
  return new Promise(resolve => {
    const inp = document.getElementById(inputId);
    if (!inp.files || !inp.files[0]) return resolve(null);
    const f = inp.files[0];
    const r = new FileReader();
    r.onload = e => resolve({ name: f.name, mimeType: f.type, base64: e.target.result.split(',')[1] });
    r.readAsDataURL(f);
  });
}

async function guardarPagoAdmin(confirmar, modoDuplicado) {
  if (!pagoTrabActual) return;
  mostrarMensaje('mpMsg', '⏳ Guardando pago...', 'ok');

  try {
    const compFile = await leerBase64Admin('mpComp');
    const bolFile = await leerBase64Admin('mpBol');

    const res = await apiPost('adminGuardarPago', {
      mes: Number(document.getElementById('admMes').value),
      anio: Number(document.getElementById('admAnio').value),
      dni: pagoTrabActual.dni,
      nombre: pagoTrabActual.nombre,
      empresa: pagoTrabActual.empresa,
      sueldoBase: document.getElementById('mpBase').value,
      descFaltas: document.getElementById('mpFaltas').value,
      descTardanzas: document.getElementById('mpTard').value,
      adelantos: document.getElementById('mpAdel').value,
      bonoMonto: document.getElementById('mpBono').value,
      bonoDesc: document.getElementById('mpBonoDesc').value,
      neto: document.getElementById('mpNeto').value,
      confirmarPago: confirmar,
      modoDuplicado,
      comprobanteFile: compFile,
      boletaFile: bolFile
    });

    if (res.duplicadoDetectado) {
      mostrarMensaje('mpMsg', res.msg, 'warn');
      document.getElementById('mpBotonesNormales').classList.add('hidden');
      document.getElementById('mpBotonesDuplicado').classList.remove('hidden');
      return;
    }

    mostrarMensaje('mpMsg', res.msg, res.ok ? 'ok' : 'err');
    if (res.ok) {
      setTimeout(() => {
        cerrarModal('modalPagoAdmin');
        cargarDashboardAdmin();
      }, 1400);
    }
  } catch (e) {
    mostrarMensaje('mpMsg', 'Error de conexión al guardar pago.', 'err');
  }
}

// ==========================================
// 3. JUSTIFICAR DÍA (FERIADO / DESCANSO MÉDICO)
// ==========================================
function abrirModalJustificar(dni, nombre) {
  document.getElementById('justDNI').value = dni;
  document.getElementById('justTitulo').textContent = `📅 Justificar Día: ${nombre}`;
  document.getElementById('justFecha').value = new Date().toISOString().split('T')[0];
  document.getElementById('justHoras').value = 8;
  document.getElementById('justMotivo').value = '';
  document.getElementById('justMsg').classList.add('hidden');
  document.getElementById('modalJustificar').classList.remove('hidden');
}

async function enviarJustificacion() {
  mostrarMensaje('justMsg', '⏳ Guardando justificación...', 'ok');
  try {
    const res = await apiPost('adminJustificarDia', {
      dni: document.getElementById('justDNI').value,
      fecha: document.getElementById('justFecha').value,
      horas: document.getElementById('justHoras').value,
      motivo: document.getElementById('justMotivo').value
    });
    mostrarMensaje('justMsg', res.msg, res.ok ? 'ok' : 'err');
    if (res.ok) {
      setTimeout(() => {
        cerrarModal('modalJustificar');
        cargarDashboardAdmin();
      }, 1300);
    }
  } catch (e) {
    mostrarMensaje('justMsg', 'Error de conexión.', 'err');
  }
}

// ==========================================
// 4. GESTIÓN DE PERSONAL Y EMPRESAS (ACTIVAR/DESACTIVAR)
// ==========================================
async function cargarGestionAdmin() {
  const wrapT = document.getElementById('gestionTrabWrap');
  const wrapC = document.getElementById('gestionCuentasWrap');
  wrapT.innerHTML = '<p style="color:var(--muted)">⏳ Cargando...</p>';

  try {
    const res = await apiPost('adminListarGestion');
    if (!res.ok) return;

    // Llenar horarios para modal de nuevo trabajador
    const selH = document.getElementById('ntHorario');
    selH.innerHTML = res.horarios.map(h => `<option value="${h}">${h}</option>`).join('');

    let htmlT = '<table><thead><tr><th>DNI</th><th>Nombre</th><th>Empresa</th><th>Pago</th><th>Estado</th><th>Acción</th></tr></thead><tbody>';
    res.trabajadores.forEach(t => {
      const activo = t.estado.toLowerCase() === 'activo';
      htmlT += `<tr>
        <td>${t.dni}</td>
        <td><strong>${t.nombre}</strong><br><small style="color:var(--muted)">${t.cargo}</small></td>
        <td>${t.empresa}</td>
        <td>S/ ${t.montoBase} (${t.tipoPago})</td>
        <td><span class="badge ${activo ? 'b-pagado' : 'b-err'}">${t.estado}</span></td>
        <td><button class="btn-mini" onclick="toggleEstadoAdmin('TRABAJADOR', ${t.fila}, '${t.estado}', '${t.dni}')">${activo ? 'Desactivar' : 'Activar'}</button></td>
      </tr>`;
    });
    htmlT += '</tbody></table>';
    wrapT.innerHTML = htmlT;

    let htmlC = '<table><thead><tr><th>Empresa / Local</th><th>Usuario</th><th>Rol</th><th>Tablet</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>';
    res.cuentas.forEach(c => {
      const activo = c.estado.toLowerCase() === 'activo';
      htmlC += `<tr>
        <td><strong>${c.empresa}</strong><br><small style="color:var(--muted)">${c.local} • ${c.admin}</small></td>
        <td>${c.usuario}</td>
        <td>${c.rol}</td>
        <td>${c.dispositivo}</td>
        <td><span class="badge ${activo ? 'b-pagado' : 'b-err'}">${c.estado}</span></td>
        <td style="white-space:nowrap;">
          <button class="btn-mini" onclick="toggleEstadoAdmin('CUENTA', ${c.fila}, '${c.estado}', '${c.usuario}')">${activo ? 'Desactivar' : 'Activar'}</button>
          ${c.dispositivo === 'Vinculado' ? `<button class="btn-mini btn-mini-warn" onclick="toggleEstadoAdmin('LIBERAR_DISPOSITIVO', ${c.fila}, '', '${c.usuario}')">🔓 Liberar</button>` : ''}
        </td>
      </tr>`;
    });
    htmlC += '</tbody></table>';
    wrapC.innerHTML = htmlC;
  } catch (e) {
    wrapT.innerHTML = '<div class="alert alert-err">Error al cargar gestión.</div>';
  }
}

async function toggleEstadoAdmin(tipo, fila, estadoActual, ref) {
  if (!confirm(`¿Confirmas esta acción sobre ${ref}?`)) return;
  try {
    const res = await apiPost('adminToggleEstado', { tipo, fila, estadoActual, ref });
    if (res.ok) cargarGestionAdmin();
    else alert(res.msg);
  } catch (e) {
    alert('Error de conexión.');
  }
}

function abrirModalNuevoTrabajador() {
  ['ntDNI','ntNombre','ntCargo','ntCelular','ntMonto'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('ntMsg').classList.add('hidden');
  document.getElementById('modalNuevoTrab').classList.remove('hidden');
}

async function guardarNuevoTrabajadorAdmin() {
  mostrarMensaje('ntMsg', '⏳ Guardando...', 'ok');
  try {
    const res = await apiPost('adminCrearTrabajador', {
      dni: document.getElementById('ntDNI').value.trim(),
      nombre: document.getElementById('ntNombre').value.trim(),
      cargo: document.getElementById('ntCargo').value.trim(),
      celular: document.getElementById('ntCelular').value.trim(),
      empresa: sesionActiva.empresa,
      local: sesionActiva.local,
      horario: document.getElementById('ntHorario').value,
      modalidad: document.getElementById('ntModalidad').value,
      tipoContrato: document.getElementById('ntContrato').value,
      tipoPago: document.getElementById('ntTipoPago').value,
      montoBase: document.getElementById('ntMonto').value
    });
    mostrarMensaje('ntMsg', res.msg, res.ok ? 'ok' : 'err');
    if (res.ok) {
      setTimeout(() => {
        cerrarModal('modalNuevoTrab');
        cargarGestionAdmin();
        cargarDashboardAdmin();
      }, 1300);
    }
  } catch (e) {
    mostrarMensaje('ntMsg', 'Error de conexión.', 'err');
  }
}

// ==========================================
// 5. REPORTES PDF Y CÓDIGO TEMPORAL (15 MIN)
// ==========================================
async function generarReporteAdmin(tipo) {
  const msg = document.getElementById('repMsg');
  const wrapPdf = document.getElementById('repPdfWrap');
  wrapPdf.classList.add('hidden');
  mostrarMensaje('repMsg', '⏳ Generando reporte PDF...', 'ok');

  try {
    const res = await apiPost('adminGenerarReporte', {
      tipo,
      mes: Number(document.getElementById('repMes').value),
      anio: Number(document.getElementById('repAnio').value),
      empresa: document.getElementById('repEmpresa').value,
      dni: document.getElementById('repTrabajador').value
    });
    mostrarMensaje('repMsg', res.msg, res.ok ? 'ok' : 'err');
    if (res.ok && res.pdfUrl) {
      document.getElementById('repPdfLink').href = res.pdfUrl;
      wrapPdf.classList.remove('hidden');
    }
  } catch (e) {
    mostrarMensaje('repMsg', 'Error de conexión.', 'err');
  }
}

async function generarCodigoTemporalAdmin() {
  try {
    const res = await apiPost('generarCodigoTemporal');
    if (res.ok) {
      alert(`🔑 Código Temporal (1 solo uso):\n\n${res.codigo}\n\nVálido por ${res.expiraMin} minutos para regularizar una salida olvidada en caja.`);
    }
  } catch (e) {
    alert('Error de conexión.');
  }
}
// ==========================================
// 6. NOTIFICACIONES PUSH (ONESIGNAL) + IMPORT/EXPORT + MIGRADOR IA
// ==========================================
async function activarPushAdmin() {
  const btn = document.getElementById('btnPushAdmin');
  btn.textContent = '⏳ Activando...';
  try {
    const cfg = await apiPost('obtenerConfigPush');
    if (!cfg.appId) {
      alert('⚠️ Primero configura el App ID de OneSignal en Google Sheets.');
      btn.textContent = '🔔 Activar Alertas';
      return;
    }

    window.OneSignalDeferred = window.OneSignalDeferred || [];
    OneSignalDeferred.push(async function(OneSignal) {
      await OneSignal.init({
         appId: cfg.appId,
         serviceWorkerPath: 'sw.js',
         serviceWorkerParam: { scope: '/' }
        });
      await OneSignal.Notifications.requestPermission();
      await OneSignal.User.addTags({
        empresa: sesionActiva.idEmpresa,
        rol: 'ADMIN',
        admin: sesionActiva.admin
      });
      btn.textContent = '🔔 Alertas Activas';
      btn.style.background = '#dcfce7';
      btn.style.color = '#166534';
      alert(`✅ Alertas Push activadas en este dispositivo para ${sesionActiva.empresa}.`);
    });
  } catch (e) {
    btn.textContent = '🔔 Activar Alertas';
    alert('Error al activar Push: ' + e.message);
  }
}

async function exportarDatosAdmin(tipo) {
  try {
    const res = await apiPost('adminExportarDatos', { tipo });
    if (!res.ok) return alert(res.msg);
    const blob = new Blob(['\uFEFF' + res.csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = res.filename;
    link.click();
  } catch (e) {
    alert('Error al exportar.');
  }
}

async function importarMasivoAdmin(tipo) {
  const texto = document.getElementById('impTexto').value.trim();
  if (!texto) return;
  mostrarMensaje('impMsg', '⏳ Importando registros...', 'ok');
  try {
    const res = await apiPost('adminImportarMasivo', { tipo, texto });
    mostrarMensaje('impMsg', res.msg, res.ok ? 'ok' : 'err');
    if (res.ok) {
      document.getElementById('impTexto').value = '';
      cargarGestionAdmin();
      cargarDashboardAdmin();
    }
  } catch (e) {
    mostrarMensaje('impMsg', 'Error de conexión.', 'err');
  }
}

async function migrarAsistenciasIAAdmin() {
  const texto = document.getElementById('migTexto').value.trim();
  if (!texto) return;
  const btn = document.getElementById('btnMigrarIA');
  btn.disabled = true; btn.textContent = '⏳ Analizando y calculando con IA...';
  mostrarMensaje('migMsg', '⏳ Enviando datos a Gemini...', 'ok');

  try {
    const res = await apiPost('adminMigrarAsistenciasIA', { texto });
    mostrarMensaje('migMsg', res.msg, res.ok ? 'ok' : 'err');
    if (res.ok) {
      document.getElementById('migTexto').value = '';
      cargarDashboardAdmin();
    }
  } catch (e) {
    mostrarMensaje('migMsg', 'Error de conexión con el migrador.', 'err');
  } finally {
    btn.disabled = false; btn.textContent = '✨ Procesar y Migrar con IA';
  }
}