/**
 * SISTEMA DE ASISTENCIA V2 - ZM GLOBAL SACS
 * ARCHIVO: ApiServidor.gs (Backend JSON API + Registro_Master + LockService + Auditoría)
 */

const TZ = Session.getScriptTimeZone();

function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('📋 Sistema Asistencia V2')
    .addItem('⚙️ Inicializar / Actualizar Estructura V2', 'inicializarSistemaV2')
    .addItem('🔑 Generar Código Temporal (15 min)', 'generarCodigoTemporalUI')
    .addSeparator()
    .addItem('🔔 Configurar Llaves OneSignal (Push)', 'configurarOneSignalUI')
    .addItem('🤖 Configurar API Key Gemini (IA)', 'configurarGeminiV2UI')
    .addItem('⏰ Activar Alerta Diaria de Cierre (Turnos Abiertos)', 'instalarTriggerCierre')
    .addToUi();
}
// ==========================================
// 1. INICIALIZADOR DE ESTRUCTURA V2
// ==========================================
function inicializarSistemaV2() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const estructura = [
    {
      nombre: 'Empresas_Admins',
      headers: [
        'ID_Empresa', 'Nombre_Empresa', 'RUC', 'Direccion', 'Representante_Legal',
        'Local', 'Horario_Comercial', 'Administrador_Encargado', 'Usuario_Login',
        'Contrasena', 'PIN_Adelantos', 'URL_Logo', 'Color_Tema', 'ID_Dispositivo_Autorizado',
        'ID_Plantilla_Contrato', 'Rol', 'Estado', 'Token_Sesion'
      ],
      ejemplos: [
        [
          'EMP-01', 'ZM GLOBAL SACS', '20613441442', 'Jr. 28 de julio 916 - Huánuco', 'Richar Yimi Muñoz Colqui',
          'Oficina principal', '08:00-21:00', 'Jerry Zambrano', 'caja_oficina1',
          '123456', '4321', 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png', '#1b4332', '',
          '', 'CAJA', 'Activo', ''
        ],
        [
          'EMP-01', 'ZM GLOBAL SACS', '20613441442', 'Jr. 28 de julio 916 - Huánuco', 'Richar Yimi Muñoz Colqui',
          'Oficina principal', '08:00-21:00', 'Richar Muñoz', 'admin_gerencia',
          'admin123', '9999', 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png', '#1b4332', '',
          '', 'ADMIN', 'Activo', ''
        ]
      ]
    },
    {
      nombre: 'Configuracion_Horarios',
      headers: ['Codigo_Horario', 'Hora_Entrada', 'Hora_Salida', '', 'Parametro_Tardanza', 'Min_Desde', 'Min_Hasta', 'Valor_Config'],
      ejemplos: [
        ['FULL-TIME', '08:00', '17:00', '', 'A Tiempo', 0, 0, '0'],
        ['T-MAÑANA', '08:00', '13:00', '', 'Tolerable', 1, 5, '0'],
        ['T-TARDE', '15:00', '20:00', '', 'Leve', 6, 20, '5'],
        ['FLEXIBLE', '', '', '', 'Grave', 21, 30, '15'],
        ['', '', '', '', 'Muy Grave', 31, 999, '30'],
        ['', '', '', '', 'MODO_DESCUENTO', '', '', 'Proporcional']
      ]
    },
    {
      nombre: 'Base_Datos',
      headers: [
        'DNI', 'NOMBRE Y APELLIDO', 'CARGO', 'LOCAL', 'EMPRESA', 'FECHA DE INGRESO',
        'HORARIO', 'AREA', 'CELULAR', 'ENCARGADO', 'CORREO ELECTRONICO', 'CUMPLEAÑOS',
        'GENERO', 'ESTADO CIVIL', 'NUMERO DE HIJOS', 'MODALIDAD_HORARIO',
        'TIPO_CONTRATO', 'TIPO_PAGO', 'MONTO_BASE', 'URL_FOTO', 'ESTADO', 'NOMBRE_PESTAÑA'
      ],
      ejemplos: [
        [
          '61579280', 'CLEISSY FERMIN RAMOS', 'Vendedor', 'Oficina principal', 'ZM GLOBAL SACS', '12/11/2026',
          'FULL-TIME', 'VENTAS', '901566233', 'Jerry Zambrano', 'cleissy@correo.com', '15/05/2000',
          'Femenino', 'Soltero(a)', 0, 'Fijo', 'Planilla', 'Sueldo Mensual', 1200, '', 'Activo', '61579280_CLEISSY'
        ]
      ]
    },
    {
      nombre: 'Registro_Master',
      headers: [
        'UUID', 'Fecha', 'N_Turno', 'Empresa', 'Local', 'Admin_Encargado',
        'DNI', 'Trabajador', 'Hora_Entrada', 'Hora_Salida',
        'Min_Dentro', 'Min_Fuera', 'Min_Tardanza', 'Nivel_Tardanza',
        'Adelantos', 'Obs', 'Origen'
      ],
      ejemplos: []
    },
    {
      nombre: 'Registro_Adelantos',
      headers: [
        'ID_Adelanto', 'Fecha', 'Hora', 'Empresa', 'Local',
        'DNI', 'Trabajador', 'N_Turno', 'Monto', 'Autorizado_Por', 'Motivo'
      ],
      ejemplos: []
    },
    {
      nombre: 'Historial_Pagos',
      headers: [
        'ID_Pago', 'Mes_Anio', 'DNI', 'Trabajador', 'Empresa', 'Sueldo_Base_Horas',
        'Descuento_Faltas', 'Descuento_Tardanzas', 'Total_Adelantos',
        'Bono_Monto', 'Bono_Descripcion', 'Neto_Pagar', 'Estado',
        'Pagado_Por', 'Fecha_Pago', 'URL_Comprobante', 'URL_Boleta_RH'
      ],
      ejemplos: []
    },
    {
      nombre: 'Codigos_Temporales',
      headers: ['Codigo', 'Creado_Por', 'Fecha_Creacion', 'Expira_En_Ms', 'Usado', 'Usado_En_DNI'],
      ejemplos: []
    },
    {
      nombre: 'Bitacora_Auditoria',
      headers: ['Fecha_Hora', 'Usuario_Admin', 'Accion', 'Detalle'],
      ejemplos: []
    }
  ];

  estructura.forEach(item => {
    let sheet = ss.getSheetByName(item.nombre);
    if (!sheet) {
      sheet = ss.insertSheet(item.nombre);
      sheet.getRange(1, 1, 1, item.headers.length).setValues([item.headers])
        .setBackground('#1b4332').setFontColor('#ffffff').setFontWeight('bold');
      sheet.setFrozenRows(1);
      if (item.ejemplos && item.ejemplos.length > 0) {
        sheet.getRange(2, 1, item.ejemplos.length, item.headers.length).setValues(item.ejemplos);
      }
    }
  });

  SpreadsheetApp.getUi().alert(
    '✅ Estructura V2 inicializada correctamente.\n\n' +
    '• Usuario CAJA: caja_oficina1 / 123456 (PIN: 4321)\n' +
    '• Usuario ADMIN: admin_gerencia / admin123 (PIN: 9999)'
  );
}

// ==========================================
// 2. ROUTER API JSON (SIN BLOQUEO CORS)
// ==========================================
function doGet(e) {
  return responderJSON({ ok: true, msg: 'API Sistema Asistencia V2 - ZM GLOBAL SACS operativa', hora: obtenerHoraServidor() });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    // Espera hasta 15 seg si dos tablets escriben al mismo tiempo
    lock.waitLock(15000);

    const raw = e.postData ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const accion = body.accion || '';
    const data = body.data || {};
    const token = body.token || '';

    // Acciones públicas (no requieren token previo)
    if (accion === 'ping') return responderJSON({ ok: true, servidor: obtenerHoraServidor() });
    if (accion === 'login') return responderJSON(apiLogin(data.usuario, data.contrasena, data.deviceId));

    // Validar Token de Sesión para todo lo demás
    const sesion = validarTokenSesion(token);
    if (!sesion) {
      return responderJSON({ ok: false, authError: true, msg: 'Sesión expirada o cerrada. Vuelve a iniciar sesión.' });
    }

    switch (accion) {
      case 'logout':
        return responderJSON(apiLogout(sesion));
      case 'relevoEncargado':
        return responderJSON(apiRelevoEncargado(sesion, data.pin));
      case 'obtenerCatalogoOffline':
        return responderJSON(apiObtenerCatalogoOffline());
      case 'previsualizarTrabajador':
        return responderJSON(apiPrevisualizarTrabajador(data.dni));
      case 'registrarAsistencia':
        return responderJSON(apiRegistrarAsistencia(data, sesion));
      case 'regularizarSalidaOlvidada':
        return responderJSON(apiRegularizarSalidaOlvidada(data, sesion));
      case 'registrarAdelanto':
        return responderJSON(apiRegistrarAdelanto(data, sesion));
      case 'consultarHistorial':
        return responderJSON(apiConsultarHistorial(data, sesion));
      case 'generarCodigoTemporal':
        return responderJSON(apiGenerarCodigoTemporal(sesion));
    // --- RUTAS EXCLUSIVAS DE ADMINISTRADOR ---
      case 'adminDashboard':
        return responderJSON(apiAdminDashboard(data, sesion));
      case 'adminGuardarPago':
        return responderJSON(apiAdminGuardarPago(data, sesion));
      case 'adminJustificarDia':
        return responderJSON(apiAdminJustificarDia(data, sesion));
      case 'adminListarGestion':
        return responderJSON(apiAdminListarGestion(sesion));
      case 'adminToggleEstado':
        return responderJSON(apiAdminToggleEstado(data, sesion));
      case 'adminCrearTrabajador':
        return responderJSON(apiAdminCrearTrabajador(data, sesion));
      case 'adminGenerarReporte':
        return responderJSON(apiAdminGenerarReporte(data, sesion));
        // --- RUTAS ETAPA 4 (PUSH + IMPORT/EXPORT + MIGRADOR IA) ---
      case 'obtenerConfigPush':
        return responderJSON({
          ok: true,
          appId: PropertiesService.getScriptProperties().getProperty('ONESIGNAL_APP_ID') || ''
        });
      case 'adminExportarDatos':
        return responderJSON(apiAdminExportarDatos(data, sesion));
      case 'adminImportarMasivo':
        return responderJSON(apiAdminImportarMasivo(data, sesion));
      case 'adminMigrarAsistenciasIA':
        return responderJSON(apiAdminMigrarAsistenciasIA(data, sesion));
      default:
        return responderJSON({ ok: false, msg: 'Acción no reconocida: ' + accion });
    }
  } catch (err) {
    return responderJSON({ ok: false, msg: 'Error en servidor: ' + err.message });
  } finally {
    lock.releaseLock();
  }
}

function responderJSON(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function obtenerHoraServidor() {
  const ahora = new Date();
  return {
    hora: Utilities.formatDate(ahora, TZ, 'HH:mm:ss'),
    fecha: Utilities.formatDate(ahora, TZ, 'dd/MM/yyyy'),
    timestamp: ahora.getTime()
  };
}

// ==========================================
// 3. AUTENTICACIÓN, ROLES, LOGOUT Y RELEVO
// ==========================================
function apiLogin(usuario, contrasena, deviceId) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Empresas_Admins');
  if (!sheet) return { ok: false, msg: 'Falta inicializar el sistema V2 en Google Sheets.' };

  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (String(r[8]).trim() === String(usuario).trim() && String(r[9]).trim() === String(contrasena).trim()) {
      const estado = String(r[16] || 'Activo').trim().toLowerCase();
      if (estado !== 'activo') {
        return { ok: false, msg: '⛔ Esta cuenta o empresa se encuentra INACTIVA.' };
      }

      const rol = String(r[15] || 'CAJA').trim().toUpperCase();
      const deviceAutorizado = String(r[13] || '').trim();

      // Bloqueo de dispositivo solo aplica a terminales de CAJA
      if (rol === 'CAJA') {
        if (!deviceAutorizado) {
          sheet.getRange(i + 1, 14).setValue(deviceId);
        } else if (deviceAutorizado !== deviceId) {
          return {
            ok: false,
            msg: '⛔ Dispositivo NO autorizado. Esta caja ya está abierta en otro equipo. Cierra sesión allá primero o libera el equipo desde Admin.'
          };
        }
      }

      const nuevoToken = 'TK-' + Utilities.getUuid().replace(/-/g, '');
      sheet.getRange(i + 1, 18).setValue(nuevoToken);

      registrarAuditoria(r[7], 'LOGIN_' + rol, `Inicio de sesión en ${r[1]} (${r[5]})`);

      return {
        ok: true,
        token: nuevoToken,
        sesion: {
          filaEmp: i + 1,
          idEmpresa: String(r[0]),
          empresa: String(r[1]),
          ruc: String(r[2] || ''),
          local: String(r[5]),
          admin: String(r[7]),
          logo: String(r[11] || ''),
          color: String(r[12] || '#1b4332'),
          rol: rol
        }
      };
    }
  }
  return { ok: false, msg: 'Usuario o contraseña incorrectos.' };
}

function validarTokenSesion(token) {
  if (!token) return null;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Empresas_Admins');
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][17]).trim() === String(token).trim()) {
      if (String(rows[i][16] || 'Activo').trim().toLowerCase() !== 'activo') return null;
      return {
        filaEmp: i + 1,
        idEmpresa: String(rows[i][0]),
        empresa: String(rows[i][1]),
        local: String(rows[i][5]),
        admin: String(rows[i][7]),
        rol: String(rows[i][15] || 'CAJA').toUpperCase()
      };
    }
  }
  return null;
}

function apiLogout(sesion) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Empresas_Admins');
  // Limpia ID_Dispositivo_Autorizado (col 14) y Token_Sesion (col 18) para dejar libre la cuenta
  sheet.getRange(sesion.filaEmp, 14).setValue('');
  sheet.getRange(sesion.filaEmp, 18).setValue('');
  registrarAuditoria(sesion.admin, 'LOGOUT', `Cerró sesión y liberó dispositivo en ${sesion.local}`);
  return { ok: true, msg: 'Sesión cerrada y dispositivo liberado correctamente.' };
}

function apiRelevoEncargado(sesion, pin) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const rows = ss.getSheetByName('Empresas_Admins').getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][10]).trim() === String(pin).trim() && String(rows[i][16] || 'Activo').toLowerCase() === 'activo') {
      const nuevoAdmin = String(rows[i][7]);
      registrarAuditoria(nuevoAdmin, 'RELEVO_CAJA', `Tomó el relevo de caja en ${sesion.local} (antes: ${sesion.admin})`);
      return { ok: true, nuevoAdmin, msg: `👤 Relevo exitoso. Encargado activo: ${nuevoAdmin}` };
    }
  }
  return { ok: false, msg: '❌ PIN no reconocido o cuenta inactiva.' };
}

// ==========================================
// 4. CATÁLOGO OFFLINE Y PREVISUALIZACIÓN (8 DÍGITOS)
// ==========================================
function apiObtenerCatalogoOffline() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const bd = ss.getSheetByName('Base_Datos').getDataRange().getValues();
  const trabajadores = [];

  for (let i = 1; i < bd.length; i++) {
    if (bd[i][0] && String(bd[i][20] || '').trim().toLowerCase() === 'activo') {
      trabajadores.push({
        dni: String(bd[i][0]).trim(),
        nombre: String(bd[i][1]),
        cargo: String(bd[i][2]),
        empresa: String(bd[i][4]),
        horario: String(bd[i][6]),
        modalidad: String(bd[i][15] || 'Fijo'),
        foto: String(bd[i][19] || '')
      });
    }
  }
  return { ok: true, trabajadores, servidor: obtenerHoraServidor() };
}

function buscarTrabajadorPorDNI(dni) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const data = ss.getSheetByName('Base_Datos').getDataRange().getValues();
  const dniLimpio = String(dni).trim();

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === dniLimpio) {
      if (String(data[i][20]).trim().toLowerCase() !== 'activo') {
        return { ok: false, msg: 'El trabajador figura como INACTIVO.' };
      }
      return {
        ok: true,
        trabajador: {
          dni: dniLimpio,
          nombre: String(data[i][1]),
          cargo: String(data[i][2]),
          empresaBase: String(data[i][4]),
          horarioCod: String(data[i][6]),
          modalidad: String(data[i][15] || 'Fijo'),
          tipoPago: String(data[i][17] || 'Sueldo Mensual'),
          montoBase: parseFloat(data[i][18]) || 0,
          urlFoto: String(data[i][19] || ''),
          nombrePestana: String(data[i][21] || (dniLimpio + '_' + String(data[i][1]).split(' ')[0]))
        }
      };
    }
  }
  return { ok: false, msg: 'DNI no encontrado en la Base de Datos.' };
}

function apiPrevisualizarTrabajador(dni) {
  const res = buscarTrabajadorPorDNI(dni);
  if (!res.ok) return res;

  const trab = res.trabajador;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const master = ss.getSheetByName('Registro_Master');
  const fechaHoy = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy');
  const horaActualMin = horaAMinutos(Utilities.formatDate(new Date(), TZ, 'HH:mm'));

  let tieneTurnoAbiertoHoy = false;
  let horaEntradaAbierta = '';
  let minutosDesdeEntrada = 999;
  let turnosHoy = 0;
  let turnoOlvidado = null;

  if (master && master.getLastRow() >= 2) {
    const rows = master.getRange(2, 1, master.getLastRow() - 1, 10).getDisplayValues();
    for (let i = rows.length - 1; i >= 0; i--) {
      if (String(rows[i][6]).trim() !== trab.dni) continue;
      const f = String(rows[i][1]).trim();
      const ent = String(rows[i][8]).trim();
      const sal = String(rows[i][9]).trim();

      if (f === fechaHoy) {
        turnosHoy++;
        if (ent && !sal && !tieneTurnoAbiertoHoy) {
          tieneTurnoAbiertoHoy = true;
          horaEntradaAbierta = ent;
          const mEnt = horaAMinutos(ent);
          if (mEnt !== null && horaActualMin !== null) {
            minutosDesdeEntrada = Math.max(0, horaActualMin - mEnt);
          }
        }
      } else if (ent && !sal && !turnoOlvidado) {
        // Detectó un turno sin cerrar de un día anterior
        turnoOlvidado = {
          uuid: rows[i][0],
          fecha: f,
          turno: rows[i][2],
          horaEntrada: ent,
          local: rows[i][4]
        };
      }
    }
  }

  return {
    ok: true,
    trabajador: {
      dni: trab.dni,
      nombre: trab.nombre,
      cargo: trab.cargo,
      empresa: trab.empresaBase,
      foto: trab.urlFoto,
      tieneTurnoAbiertoHoy,
      horaEntradaAbierta,
      minutosDesdeEntrada,
      turnosHoy,
      turnoOlvidado
    }
  };
}

// ==========================================
// 5. REGISTRO DE ASISTENCIA (ONLINE + OFFLINE + MASTER + 5 MIN)
// ==========================================
function apiRegistrarAsistencia(data, sesion) {
  const resTrab = buscarTrabajadorPorDNI(data.dni);
  if (!resTrab.ok) return resTrab;

  const trab = resTrab.trabajador;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const master = ss.getSheetByName('Registro_Master');
  const uuid = data.uuid || ('REG-' + Utilities.getUuid());
  const esOffline = Boolean(data.esOffline);
  const adminActivo = data.adminOverride || sesion.admin;

  // Deduplicación por UUID (evita duplicados al sincronizar offline)
  if (master.getLastRow() >= 2) {
    const uuids = master.getRange(2, 1, master.getLastRow() - 1, 1).getValues().flat();
    if (uuids.includes(uuid)) {
      return { ok: true, duplicado: true, msg: 'Marcación ya sincronizada previamente.' };
    }
  }

  const ahora = new Date();
  const fechaReg = esOffline && data.fechaOffline ? data.fechaOffline : Utilities.formatDate(ahora, TZ, 'dd/MM/yyyy');
  const horaReg = esOffline && data.horaOffline ? data.horaOffline : Utilities.formatDate(ahora, TZ, 'HH:mm');
  const horaSync = Utilities.formatDate(ahora, TZ, 'HH:mm');
  const obsOffline = esOffline ? `Offline ${horaReg} | Sync ${horaSync}` : '';

  const sheetTrab = obtenerOCrearHojaTrabajador(trab);
  const lastRowMaster = master.getLastRow();

  let turnosDia = 0;
  let filaMasterAbierta = -1;
  let horaEntAbierta = '';

  if (lastRowMaster >= 2) {
    const mRows = master.getRange(2, 1, lastRowMaster - 1, 10).getDisplayValues();
    for (let i = 0; i < mRows.length; i++) {
      if (String(mRows[i][6]).trim() === trab.dni && String(mRows[i][1]).trim() === fechaReg) {
        turnosDia++;
        if (mRows[i][8] && !mRows[i][9]) {
          filaMasterAbierta = i + 2;
          horaEntAbierta = String(mRows[i][8]).trim();
        }
      }
    }
  }

  if (data.tipo === 'ENTRADA') {
    if (filaMasterAbierta !== -1) {
      return { ok: false, msg: `⚠️ ${trab.nombre} ya tiene un turno abierto el ${fechaReg}.` };
    }

    const numTurno = 'Turno ' + (turnosDia + 1);
    const tardanza = calcularTardanza(trab, horaReg, turnosDia + 1);

    // 1. Escribir en Registro_Master
    master.appendRow([
      uuid, fechaReg, numTurno, sesion.empresa, sesion.local, adminActivo,
      trab.dni, trab.nombre, horaReg, '', 0, 0, tardanza.minutos, tardanza.nivel,
      0, obsOffline, esOffline ? 'OFFLINE' : 'ONLINE'
    ]);

    // 2. Escribir en pestaña individual
    sheetTrab.appendRow([
      fechaReg, numTurno, sesion.empresa, sesion.local, adminActivo,
      horaReg, '', '', '', tardanza.minutos, tardanza.nivel, 0, obsOffline
    ]);
enviarPushEmpresa(sesion.idEmpresa, `🟢 Entrada: ${trab.nombre}`, `${numTurno} • ${horaReg} (${tardanza.nivel}) en ${sesion.local}`);
enviarPushEmpresa(sesion.idEmpresa, `💰 Adelanto: S/ ${montoNum.toFixed(2)}`, `${trab.nombre} • Autorizó: ${auth.nombre}`);
    return {
      ok: true,
      msg: `✅ ENTRADA (${numTurno}) registrada para ${trab.nombre} a las ${horaReg}. Estado: ${tardanza.nivel}`
    };
  }

  if (data.tipo === 'SALIDA') {
    if (filaMasterAbierta === -1) {
      return { ok: false, msg: `⚠️ ${trab.nombre} no tiene una entrada abierta el ${fechaReg}.` };
    }

    // Protección de 5 minutos (anti-rebote)
    const diffMin = (horaAMinutos(horaReg) || 0) - (horaAMinutos(horaEntAbierta) || 0);
    if (!data.forzarSalida && diffMin >= 0 && diffMin < 5) {
      return {
        ok: false,
        requiereConfirmacionSalida: true,
        msg: `⚠️ Acabas de marcar ENTRADA hace ${diffMin} min (${horaEntAbierta}). ¿Seguro que deseas marcar SALIDA ahora?`
      };
    }

    const calc = calcularHorasDentroYFuera(trab, horaEntAbierta, horaReg);

    // 1. Actualizar Registro_Master
    master.getRange(filaMasterAbierta, 10).setValue(horaReg);
    master.getRange(filaMasterAbierta, 11).setValue(calc.minDentro);
    master.getRange(filaMasterAbierta, 12).setValue(calc.minFuera);
    if (obsOffline) {
      const obsPrev = String(master.getRange(filaMasterAbierta, 16).getValue() || '');
      master.getRange(filaMasterAbierta, 16).setValue(obsPrev ? `${obsPrev} / ${obsOffline}` : obsOffline);
    }

    // 2. Actualizar pestaña individual (busca la última fila abierta del mismo día)
    const filaInd = buscarFilaAbiertaIndividual(sheetTrab, fechaReg);
    if (filaInd !== -1) {
      sheetTrab.getRange(filaInd, 7).setValue(horaReg);
      sheetTrab.getRange(filaInd, 8).setValue(calc.dentroNum).setNumberFormat('[h]:mm');
      sheetTrab.getRange(filaInd, 9).setValue(calc.fueraNum).setNumberFormat('[h]:mm');
      if (obsOffline) {
        const oPrev = String(sheetTrab.getRange(filaInd, 13).getValue() || '');
        sheetTrab.getRange(filaInd, 13).setValue(oPrev ? `${oPrev} / ${obsOffline}` : obsOffline);
      }
    }
enviarPushEmpresa(sesion.idEmpresa, `🔴 Salida: ${trab.nombre}`, `Hora: ${horaReg} • Dentro: ${calc.dentroTxt} | Fuera: ${calc.fueraTxt}`);
enviarPushEmpresa(sesion.idEmpresa, `💰 Adelanto: S/ ${montoNum.toFixed(2)}`, `${trab.nombre} • Autorizó: ${auth.nombre}`);
    return {
      ok: true,
      msg: `✅ SALIDA registrada para ${trab.nombre} a las ${horaReg}. (Dentro: ${calc.dentroTxt} | Fuera: ${calc.fueraTxt})`
    };
  }
}

// ==========================================
// 6. REGULARIZACIÓN DE SALIDA OLVIDADA (PIN O CÓDIGO TEMPORAL)
// ==========================================
function apiRegularizarSalidaOlvidada(data, sesion) {
  const autorizador = validarPinOCodigoTemporal(data.codigoO_Pin, data.dni);
  if (!autorizador.ok) return autorizador;

  const resTrab = buscarTrabajadorPorDNI(data.dni);
  if (!resTrab.ok) return resTrab;
  const trab = resTrab.trabajador;

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const master = ss.getSheetByName('Registro_Master');
  const mRows = master.getDataRange().getDisplayValues();
  let filaM = -1;
  let fechaOlvidada = '';
  let horaEnt = '';

  for (let i = 1; i < mRows.length; i++) {
    if (String(mRows[i][0]).trim() === String(data.uuid).trim()) {
      filaM = i + 1;
      fechaOlvidada = String(mRows[i][1]).trim();
      horaEnt = String(mRows[i][8]).trim();
      break;
    }
  }
  if (filaM === -1) return { ok: false, msg: 'No se encontró el turno pendiente.' };

  const horaSal = String(data.horaSalida).trim();
  const calc = calcularHorasDentroYFuera(trab, horaEnt, horaSal);
  const nota = `Salida regularizada (${autorizador.tipo}: ${autorizador.nombre})`;

  master.getRange(filaM, 10).setValue(horaSal);
  master.getRange(filaM, 11).setValue(calc.minDentro);
  master.getRange(filaM, 12).setValue(calc.minFuera);
  master.getRange(filaM, 16).setValue(nota);

  const sheetTrab = obtenerOCrearHojaTrabajador(trab);
  const filaInd = buscarFilaAbiertaIndividual(sheetTrab, fechaOlvidada);
  if (filaInd !== -1) {
    sheetTrab.getRange(filaInd, 7).setValue(horaSal);
    sheetTrab.getRange(filaInd, 8).setValue(calc.dentroNum).setNumberFormat('[h]:mm');
    sheetTrab.getRange(filaInd, 9).setValue(calc.fueraNum).setNumberFormat('[h]:mm');
    sheetTrab.getRange(filaInd, 13).setValue(nota);
  }

  registrarAuditoria(autorizador.nombre, 'REGULARIZAR_SALIDA', `Cerró turno de ${trab.nombre} (${fechaOlvidada}) a las ${horaSal}`);
  return { ok: true, msg: `✅ Turno del ${fechaOlvidada} regularizado a las ${horaSal}. Ya puede marcar su nueva entrada.` };
}

function apiGenerarCodigoTemporal(sesion) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Codigos_Temporales');
  const codigo = String(Math.floor(100000 + Math.random() * 900000)); // 6 dígitos
  const ahora = new Date();
  const expiraMs = ahora.getTime() + (15 * 60 * 1000); // 15 minutos
  sheet.appendRow([codigo, sesion.admin, Utilities.formatDate(ahora, TZ, 'dd/MM/yyyy HH:mm'), expiraMs, 'NO', '']);
  return { ok: true, codigo, expiraMin: 15 };
}

function generarCodigoTemporalUI() {
  const res = apiGenerarCodigoTemporal({ admin: 'Sheets_Admin' });
  SpreadsheetApp.getUi().alert(`🔑 Código Temporal de 1 solo uso:\n\n${res.codigo}\n\nVálido por 15 minutos para regularizar una salida olvidada.`);
}

function validarPinOCodigoTemporal(valor, dni) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const valLimpio = String(valor || '').trim();

  // 1. Verificar si es PIN de algún administrador activo
  const empRows = ss.getSheetByName('Empresas_Admins').getDataRange().getValues();
  for (let i = 1; i < empRows.length; i++) {
    if (String(empRows[i][10]).trim() === valLimpio && String(empRows[i][16] || 'Activo').toLowerCase() === 'activo') {
      return { ok: true, tipo: 'PIN Admin', nombre: String(empRows[i][7]) };
    }
  }

  // 2. Verificar si es Código Temporal vigente
  const sheetCod = ss.getSheetByName('Codigos_Temporales');
  if (sheetCod && sheetCod.getLastRow() >= 2) {
    const cRows = sheetCod.getDataRange().getValues();
    const ahoraMs = Date.now();
    for (let i = cRows.length - 1; i >= 1; i--) {
      if (String(cRows[i][0]).trim() === valLimpio) {
        if (String(cRows[i][4]).toUpperCase() === 'SI') return { ok: false, msg: '❌ Este código temporal ya fue utilizado.' };
        if (ahoraMs > Number(cRows[i][3])) return { ok: false, msg: '❌ El código temporal ha expirado (15 min).' };
        sheetCod.getRange(i + 1, 5).setValue('SI');
        sheetCod.getRange(i + 1, 6).setValue(dni);
        return { ok: true, tipo: 'Código Temporal', nombre: String(cRows[i][1]) };
      }
    }
  }
  return { ok: false, msg: '❌ PIN de administrador o código temporal inválido.' };
}

// ==========================================
// 7. ADELANTOS Y CONSULTA CON FILTRO DE MES (SIN ERROR DE FECHAS)
// ==========================================
function apiRegistrarAdelanto(data, sesion) {
  const auth = validarPinOCodigoTemporal(data.pin, data.dni);
  if (!auth.ok || auth.tipo !== 'PIN Admin') return { ok: false, msg: '❌ PIN de Administrador incorrecto.' };

  const resTrab = buscarTrabajadorPorDNI(data.dni);
  if (!resTrab.ok) return resTrab;

  const montoNum = parseFloat(data.monto);
  if (isNaN(montoNum) || montoNum <= 0) return { ok: false, msg: 'Ingresa un monto válido mayor a 0.' };

  const trab = resTrab.trabajador;
  const ahora = new Date();
  const mes = ahora.getMonth() + 1;
  const anio = ahora.getFullYear();
  const resumen = calcularResumenMesTrabajador(trab, mes, anio);
  const nuevoTotal = resumen.adelantosMes + montoNum;

  if (!data.forzar && nuevoTotal > resumen.ganadoHastaHoy) {
    const deuda = (nuevoTotal - resumen.ganadoHastaHoy).toFixed(2);
    return {
      ok: false,
      requiereConfirmacion: true,
      msg: `⚠️ Adelanto excede lo ganado hasta hoy, entrará en deuda.\n• Ganado: S/ ${resumen.ganadoHastaHoy.toFixed(2)}\n• Adelantos previos: S/ ${resumen.adelantosMes.toFixed(2)}\n• Deuda proyectada: S/ ${deuda}`
    };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const fechaHoy = Utilities.formatDate(ahora, TZ, 'dd/MM/yyyy');
  const horaActual = Utilities.formatDate(ahora, TZ, 'HH:mm');
  const idAd = 'AD-' + Utilities.formatDate(ahora, TZ, 'yyyyMMddHHmmss');

  ss.getSheetByName('Registro_Adelantos').appendRow([
    idAd, fechaHoy, horaActual, sesion.empresa, sesion.local,
    trab.dni, trab.nombre, 'Turno activo', montoNum, auth.nombre, data.motivo || '-'
  ]);

  registrarAuditoria(auth.nombre, 'ADELANTO', `S/ ${montoNum.toFixed(2)} a ${trab.nombre} (${data.motivo || '-'})`);
  return { ok: true, msg: `💰 Adelanto de S/ ${montoNum.toFixed(2)} registrado para ${trab.nombre}.` };
}

function apiConsultarHistorial(data, sesion) {
  const auth = validarPinOCodigoTemporal(data.pin, data.dni);
  if (!auth.ok || auth.tipo !== 'PIN Admin') return { ok: false, msg: '❌ PIN de Administrador incorrecto.' };

  const resTrab = buscarTrabajadorPorDNI(data.dni);
  if (!resTrab.ok) return resTrab;

  const trab = resTrab.trabajador;
  const ahora = new Date();
  const mes = Number(data.mes) || (ahora.getMonth() + 1);
  const anio = Number(data.anio) || ahora.getFullYear();

  const resumenMes = calcularResumenMesTrabajador(trab, mes, anio);

  // Leer Historial_Pagos usando getDisplayValues() -> NUNCA congela por objetos Date
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetPagos = ss.getSheetByName('Historial_Pagos');
  const pagos = [];
  if (sheetPagos && sheetPagos.getLastRow() >= 2) {
    const pRows = sheetPagos.getDataRange().getDisplayValues();
    for (let i = pRows.length - 1; i >= 1; i--) {
      if (String(pRows[i][2]).trim() === trab.dni) {
        pagos.push({
          mesAnio: String(pRows[i][1]),
          adelantos: String(pRows[i][8]),
          neto: String(pRows[i][11]),
          estado: String(pRows[i][12] || 'PENDIENTE'),
          fechaPago: String(pRows[i][14] || '-')
        });
      }
    }
  }

  return {
    ok: true,
    trabajador: trab.nombre,
    cargo: trab.cargo,
    mes,
    anio,
    resumenMes,
    pagos
  };
}

// ==========================================
// 8. UTILIDADES INTERNAS Y AUDITORÍA
// ==========================================
function calcularResumenMesTrabajador(trab, mes, anio) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const master = ss.getSheetByName('Registro_Master');
  let minTotales = 0;
  const asistencias = [];

  if (master && master.getLastRow() >= 2) {
    const rows = master.getRange(2, 1, master.getLastRow() - 1, 16).getDisplayValues();
    for (let i = rows.length - 1; i >= 0; i--) {
      if (String(rows[i][6]).trim() !== trab.dni) continue;
      const fObj = parsearFecha(rows[i][1]);
      if (!fObj || (fObj.getMonth() + 1) !== mes || fObj.getFullYear() !== anio) continue;

      const mD = Number(rows[i][10]) || 0;
      const mF = Number(rows[i][11]) || 0;
      minTotales += (mD + mF);

      asistencias.push({
        fecha: String(rows[i][1]),
        turno: String(rows[i][2]),
        entrada: String(rows[i][8]),
        salida: String(rows[i][9] || 'En curso'),
        tardanza: String(rows[i][13]),
        obs: String(rows[i][15] || '')
      });
    }
  }

  let adelantosMes = 0;
  const sheetAd = ss.getSheetByName('Registro_Adelantos');
  if (sheetAd && sheetAd.getLastRow() >= 2) {
    const adRows = sheetAd.getDataRange().getDisplayValues();
    for (let i = 1; i < adRows.length; i++) {
      if (String(adRows[i][5]).trim() === trab.dni) {
        const fAd = parsearFecha(adRows[i][1]);
        if (fAd && (fAd.getMonth() + 1) === mes && fAd.getFullYear() === anio) {
          adelantosMes += parseFloat(adRows[i][8]) || 0;
        }
      }
    }
  }

  let ganadoHastaHoy = 0;
  if (trab.tipoPago.toLowerCase().includes('hora')) {
    ganadoHastaHoy = (minTotales / 60) * trab.montoBase;
  } else {
    ganadoHastaHoy = Math.min(trab.montoBase, (minTotales / (208 * 60)) * trab.montoBase);
  }

  const saldo = ganadoHastaHoy - adelantosMes;
  return {
    horasTrabajadas: (minTotales / 60).toFixed(2),
    ganadoHastaHoy: Number(ganadoHastaHoy.toFixed(2)),
    sueldoBase: trab.montoBase,
    tipoPago: trab.tipoPago,
    adelantosMes: Number(adelantosMes.toFixed(2)),
    saldoActual: Number(saldo.toFixed(2)),
    deudaActual: saldo < 0 ? Number(Math.abs(saldo).toFixed(2)) : 0,
    asistencias
  };
}

function obtenerOCrearHojaTrabajador(trab) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(trab.nombrePestana);
  if (!sheet) {
    sheet = ss.insertSheet(trab.nombrePestana);
    sheet.getRange('A1:F2').setValues([
      ['TRABAJADOR:', trab.nombre, 'DNI:', trab.dni, 'MODALIDAD:', trab.modalidad],
      ['CARGO:', trab.cargo, 'EMPRESA BASE:', trab.empresaBase, 'HORARIO:', trab.horarioCod]
    ]).setFontWeight('bold').setBackground('#f0f4f1');

    const headers = [
      'Fecha', 'N° Turno', 'Empresa', 'Local', 'Admin Encargado',
      'Hora Entrada', 'Hora Salida', 'Horas Dentro Horario', 'Horas Fuera Horario',
      'Min. Tardanza', 'Nivel Tardanza', 'Adelantos (S/)', 'Obs.'
    ];
    sheet.getRange(4, 1, 1, headers.length).setValues([headers])
      .setBackground('#1b4332').setFontColor('#ffffff').setFontWeight('bold');
    sheet.setFrozenRows(4);
  }
  return sheet;
}

function buscarFilaAbiertaIndividual(sheet, fechaStr) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 5) return -1;
  const rows = sheet.getRange(5, 1, lastRow - 4, 7).getDisplayValues();
  for (let i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][0]).trim() === fechaStr && rows[i][5] && !rows[i][6]) {
      return i + 5;
    }
  }
  return -1;
}

function obtenerHorarioConfig(codigoHorario) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Configuracion_Horarios');
  const data = sheet.getDataRange().getDisplayValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(codigoHorario).trim()) {
      return { entrada: String(data[i][1]).trim(), salida: String(data[i][2]).trim() };
    }
  }
  return null;
}

function horaAMinutos(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return null;
  const p = hhmm.split(':');
  return parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
}

function minutosAHoraTexto(mins) {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60);
  const r = m % 60;
  return `${h < 10 ? '0' : ''}${h}:${r < 10 ? '0' : ''}${r}`;
}

function parsearFecha(str) {
  const p = String(str || '').trim().split('/');
  if (p.length === 3) return new Date(parseInt(p[2], 10), parseInt(p[1], 10) - 1, parseInt(p[0], 10));
  return null;
}

function calcularTardanza(trab, horaReal, nTurno) {
  if (trab.modalidad.toLowerCase() === 'flexible') return { minutos: 0, nivel: 'Flexible (Sin tardanza)' };
  const horario = obtenerHorarioConfig(trab.horarioCod);
  if (!horario || !horario.entrada || nTurno > 1) return { minutos: 0, nivel: 'A Tiempo' };

  const diff = (horaAMinutos(horaReal) || 0) - (horaAMinutos(horario.entrada) || 0);
  if (diff <= 0) return { minutos: 0, nivel: 'A Tiempo' };

  const conf = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Configuracion_Horarios').getDataRange().getValues();
  for (let i = 1; i < conf.length; i++) {
    const nivel = conf[i][4];
    const desde = Number(conf[i][5]);
    const hasta = Number(conf[i][6]);
    if (nivel && !isNaN(desde) && !isNaN(hasta) && diff >= desde && diff <= hasta) {
      return { minutos: diff, nivel: String(nivel) };
    }
  }
  return { minutos: diff, nivel: 'Tardanza' };
}

function calcularHorasDentroYFuera(trab, horaEnt, horaSal) {
  const mEnt = horaAMinutos(horaEnt);
  const mSal = horaAMinutos(horaSal);
  if (mEnt === null || mSal === null || mSal <= mEnt) {
    return { minDentro: 0, minFuera: 0, dentroNum: 0, fueraNum: 0, dentroTxt: '00:00', fueraTxt: '00:00' };
  }

  const total = mSal - mEnt;
  const horario = obtenerHorarioConfig(trab.horarioCod);
  if (!horario || !horario.entrada || !horario.salida || trab.modalidad.toLowerCase() === 'flexible') {
    return { minDentro: total, minFuera: 0, dentroNum: total / 1440, fueraNum: 0, dentroTxt: minutosAHoraTexto(total), fueraTxt: '00:00' };
  }

  const progEnt = horaAMinutos(horario.entrada);
  const progSal = horaAMinutos(horario.salida);
  const minDentro = Math.max(0, Math.min(mSal, progSal) - Math.max(mEnt, progEnt));
  const minFuera = Math.max(0, total - minDentro);

  return {
    minDentro,
    minFuera,
    dentroNum: minDentro / 1440,
    fueraNum: minFuera / 1440,
    dentroTxt: minutosAHoraTexto(minDentro),
    fueraTxt: minutosAHoraTexto(minFuera)
  };
}

function registrarAuditoria(usuario, accion, detalle) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Bitacora_Auditoria');
  if (!sheet) return;
  sheet.appendRow([Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm:ss'), usuario || 'Sistema', accion, detalle]);
}

function instalarTriggerCierre() {
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === 'revisarTurnosAbiertosAlCierre') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('revisarTurnosAbiertosAlCierre').timeBased().everyDays(1).atHour(21).nearMinute(30).create();
  SpreadsheetApp.getUi().alert('✅ Alerta diaria activada a las 9:30 PM para detectar turnos sin marcar salida.');
}

function revisarTurnosAbiertosAlCierre() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const master = ss.getSheetByName('Registro_Master');
  if (!master || master.getLastRow() < 2) return;
  const fechaHoy = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy');
  const rows = master.getRange(2, 1, master.getLastRow() - 1, 10).getDisplayValues();
  const abiertos = rows.filter(r => String(r[1]).trim() === fechaHoy && r[8] && !r[9]);
  if (abiertos.length > 0) {
    const lista = abiertos.map(a => `• ${a[7]} (Entrada: ${a[8]} en ${a[4]})`).join('\n');
    registrarAuditoria('TRIGGER_CIERRE', 'TURNOS_ABIERTOS', `${abiertos.length} sin salida:\n${lista}`);
  }
}
// ==========================================
// 9. MÓDULO ADMINISTRADOR / GERENCIA (ETAPA 3)
// ==========================================
const NOMBRES_MESES_V2 = [
  'ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO',
  'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'
];

function validarEsAdmin(sesion) {
  return sesion && String(sesion.rol).toUpperCase() === 'ADMIN';
}

function obtenerReglasDescuentoV2() {
  const conf = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Configuracion_Horarios').getDataRange().getValues();
  let modo = 'Proporcional';
  const penalidades = { Leve: 5, Grave: 15, 'Muy Grave': 30 };
  for (let i = 1; i < conf.length; i++) {
    const param = String(conf[i][4] || '').trim();
    const val = String(conf[i][7] || '').trim();
    if (param.toUpperCase() === 'MODO_DESCUENTO' && val) modo = val;
    else if (penalidades.hasOwnProperty(param) && !isNaN(parseFloat(val))) penalidades[param] = parseFloat(val);
  }
  return { modo, penalidades };
}

function apiAdminDashboard(data, sesion) {
  if (!validarEsAdmin(sesion)) return { ok: false, msg: '⛔ Acceso solo para Administradores.' };

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ahora = new Date();
  const mes = Number(data.mes) || (ahora.getMonth() + 1);
  const anio = Number(data.anio) || ahora.getFullYear();
  const empresaFiltro = String(data.empresa || 'TODAS').trim();
  const mesAnioStr = `${NOMBRES_MESES_V2[mes - 1]} ${anio}`;
  const fechaHoy = Utilities.formatDate(ahora, TZ, 'dd/MM/yyyy');

  const bdRows = ss.getSheetByName('Base_Datos').getDataRange().getValues();
  const masterSheet = ss.getSheetByName('Registro_Master');
  const masterRows = masterSheet.getLastRow() >= 2 ? masterSheet.getRange(2, 1, masterSheet.getLastRow() - 1, 17).getDisplayValues() : [];
  const adSheet = ss.getSheetByName('Registro_Adelantos');
  const adRows = adSheet.getLastRow() >= 2 ? adSheet.getRange(2, 1, adSheet.getLastRow() - 1, 11).getDisplayValues() : [];
  const pagosSheet = ss.getSheetByName('Historial_Pagos');
  const pagosRows = pagosSheet.getLastRow() >= 2 ? pagosSheet.getRange(2, 1, pagosSheet.getLastRow() - 1, 17).getDisplayValues() : [];
  const empRows = ss.getSheetByName('Empresas_Admins').getDataRange().getValues();

  const empresasSet = new Set();
  for (let i = 1; i < empRows.length; i++) {
    if (empRows[i][1]) empresasSet.add(String(empRows[i][1]).trim());
  }

  // Indexar asistencias del mes y del día desde Registro_Master (ultra rápido)
  const asistPorDni = {};
  const asistentesHoySet = new Set();
  let turnosAbiertosHoy = 0;

  masterRows.forEach(r => {
    const dni = String(r[6]).trim();
    const fStr = String(r[1]).trim();
    const emp = String(r[3]).trim();
    if (empresaFiltro !== 'TODAS' && emp !== empresaFiltro) return;

    if (fStr === fechaHoy) {
      asistentesHoySet.add(dni);
      if (r[8] && !r[9]) turnosAbiertosHoy++;
    }

    const fObj = parsearFecha(fStr);
    if (!fObj || (fObj.getMonth() + 1) !== mes || fObj.getFullYear() !== anio) return;

    if (!asistPorDni[dni]) {
      asistPorDni[dni] = { minTotales: 0, minTardanza: 0, sinSalida: 0, leves: 0, graves: 0, muyGraves: 0, dias: new Set() };
    }
    const st = asistPorDni[dni];
    st.dias.add(fStr);
    if (r[8] && !r[9]) st.sinSalida++;
    st.minTotales += (Number(r[10]) || 0) + (Number(r[11]) || 0);
    st.minTardanza += Number(r[12]) || 0;
    const niv = String(r[13] || '').trim();
    if (niv === 'Leve') st.leves++;
    else if (niv === 'Grave') st.graves++;
    else if (niv === 'Muy Grave') st.muyGraves++;
  });

  // Indexar adelantos del mes
  const adelPorDni = {};
  let totalAdelantosMes = 0;
  adRows.forEach(r => {
    const fObj = parsearFecha(r[1]);
    if (!fObj || (fObj.getMonth() + 1) !== mes || fObj.getFullYear() !== anio) return;
    if (empresaFiltro !== 'TODAS' && String(r[3]).trim() !== empresaFiltro) return;
    const dni = String(r[5]).trim();
    const m = parseFloat(r[8]) || 0;
    adelPorDni[dni] = (adelPorDni[dni] || 0) + m;
    totalAdelantosMes += m;
  });

  // Indexar pagos registrados del mes
  const pagosPorDni = {};
  pagosRows.forEach(r => {
    if (String(r[1]).trim() !== mesAnioStr) return;
    const dni = String(r[2]).trim();
    if (!pagosPorDni[dni]) pagosPorDni[dni] = [];
    pagosPorDni[dni].push({
      idPago: String(r[0]),
      neto: parseFloat(r[11]) || 0,
      estado: String(r[12] || 'PENDIENTE'),
      bono: parseFloat(r[9]) || 0,
      bonoDesc: String(r[10] || ''),
      base: parseFloat(r[5]) || 0,
      faltas: parseFloat(r[6]) || 0,
      tardanzas: parseFloat(r[7]) || 0
    });
  });

  const reglas = obtenerReglasDescuentoV2();
  const modoLower = reglas.modo.toLowerCase();
  const nomina = [];
  let totalTardanzasMes = 0;
  let trabajadoresConDeuda = 0;

  for (let i = 1; i < bdRows.length; i++) {
    const dni = String(bdRows[i][0] || '').trim();
    const emp = String(bdRows[i][4] || '').trim();
    const est = String(bdRows[i][20] || 'Activo').trim().toLowerCase();
    if (!dni || est !== 'activo') continue;
    if (empresaFiltro !== 'TODAS' && emp !== empresaFiltro) continue;

    const modalidad = String(bdRows[i][15] || 'Fijo');
    const tipoPago = String(bdRows[i][17] || 'Sueldo Mensual');
    const montoBase = parseFloat(bdRows[i][18]) || 0;
    const st = asistPorDni[dni] || { minTotales: 0, minTardanza: 0, sinSalida: 0, leves: 0, graves: 0, muyGraves: 0, dias: new Set() };
    const adelantos = Number((adelPorDni[dni] || 0).toFixed(2));
    totalTardanzasMes += st.minTardanza;

    const esPorHora = tipoPago.toLowerCase().includes('hora');
    const descPenal = (st.leves * reglas.penalidades.Leve) + (st.graves * reglas.penalidades.Grave) + (st.muyGraves * reglas.penalidades['Muy Grave']);
    let sueldoCalc = 0, descFaltas = 0, descTard = 0;

    if (esPorHora) {
      sueldoCalc = (st.minTotales / 60) * montoBase;
      if (modalidad.toLowerCase() !== 'flexible' && (modoLower === 'penalidades' || modoLower === 'mixto')) descTard = descPenal;
    } else {
      const MIN_BASE = 208 * 60;
      const vMin = montoBase / MIN_BASE;
      sueldoCalc = montoBase;
      const minFalt = Math.max(0, MIN_BASE - st.minTotales);
      if (modalidad.toLowerCase() === 'flexible') {
        descFaltas = minFalt * vMin;
      } else if (modoLower === 'penalidades') {
        descFaltas = minFalt * vMin;
        descTard = descPenal;
      } else if (modoLower === 'mixto') {
        const mT = Math.min(st.minTardanza, minFalt);
        descFaltas = (minFalt - mT) * vMin;
        descTard = (mT * vMin) + descPenal;
      } else {
        const mT = Math.min(st.minTardanza, minFalt);
        descFaltas = (minFalt - mT) * vMin;
        descTard = mT * vMin;
      }
    }

    const netoCalc = Number((sueldoCalc - descFaltas - descTard - adelantos).toFixed(2));
    if (netoCalc < 0) trabajadoresConDeuda++;

    const pagosExistentes = pagosPorDni[dni] || [];
    const yaPagado = pagosExistentes.some(p => p.estado.toUpperCase() === 'PAGADO');

    let semaforo = 'PENDIENTE';
    if (yaPagado) semaforo = 'PAGADO';
    else if (st.sinSalida > 0) semaforo = 'SIN_SALIDA';
    else if (netoCalc < 0) semaforo = 'CON_DEUDA';

    nomina.push({
      dni,
      nombre: String(bdRows[i][1]),
      cargo: String(bdRows[i][2]),
      empresa: emp,
      modalidad,
      tipoPago,
      tarifaBase: montoBase,
      horasTrabajadas: Number((st.minTotales / 60).toFixed(2)),
      horasTexto: minutosAHoraTexto(st.minTotales),
      diasAsistidos: st.dias.size,
      minTardanza: st.minTardanza,
      sinSalida: st.sinSalida,
      sueldoCalc: Number(sueldoCalc.toFixed(2)),
      descFaltas: Number(descFaltas.toFixed(2)),
      descTard: Number(descTard.toFixed(2)),
      adelantos,
      netoCalc,
      semaforo,
      pagosCount: pagosExistentes.length
    });
  }

  return {
    ok: true,
    mes,
    anio,
    mesAnioStr,
    empresas: Array.from(empresasSet),
    kpis: {
      asistentesHoy: asistentesHoySet.size,
      turnosAbiertosHoy,
      totalTardanzasMes,
      totalAdelantosMes: Number(totalAdelantosMes.toFixed(2)),
      trabajadoresConDeuda
    },
    nomina
  };
}

function apiAdminGuardarPago(data, sesion) {
  if (!validarEsAdmin(sesion)) return { ok: false, msg: '⛔ Acceso denegado.' };

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Historial_Pagos');
  const mesAnioStr = `${NOMBRES_MESES_V2[Number(data.mes) - 1]} ${data.anio}`;
  const dni = String(data.dni).trim();
  const modo = String(data.modoDuplicado || 'VERIFICAR').toUpperCase();

  // Buscar registros previos del mismo mes y DNI
  const rows = sheet.getLastRow() >= 2 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, 13).getDisplayValues() : [];
  const filasPrevias = [];
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][1]).trim() === mesAnioStr && String(rows[i][2]).trim() === dni) {
      filasPrevias.push(i + 2);
    }
  }

  if (filasPrevias.length > 0 && modo === 'VERIFICAR') {
    return {
      ok: false,
      duplicadoDetectado: true,
      msg: `⚠️ ${data.nombre} ya tiene ${filasPrevias.length} pago(s) registrado(s) en ${mesAnioStr}. ¿Qué deseas hacer?`
    };
  }

  if (modo === 'ELIMINAR') {
    for (let j = filasPrevias.length - 1; j >= 0; j--) {
      sheet.deleteRow(filasPrevias[j]);
    }
    registrarAuditoria(sesion.admin, 'ELIMINAR_PAGO', `Eliminó pago(s) previo(s) de ${data.nombre} (${mesAnioStr})`);
    return { ok: true, msg: `🗑️ Pago(s) anterior(es) de ${data.nombre} eliminado(s).` };
  }

  if (modo === 'REEMPLAZAR') {
    for (let j = filasPrevias.length - 1; j >= 0; j--) {
      sheet.deleteRow(filasPrevias[j]);
    }
  }

  // Subida opcional de comprobante/boleta a Drive
  let urlComp = '', urlBol = '';
  if (data.comprobanteFile || data.boletaFile) {
    const cRaiz = obtenerOCrearCarpetaV2('Pagos_RRHH');
    const cAnio = obtenerOCrearSubcarpetaV2(cRaiz, String(data.anio));
    const cMes = obtenerOCrearSubcarpetaV2(cAnio, NOMBRES_MESES_V2[Number(data.mes) - 1]);
    if (data.comprobanteFile) urlComp = guardarBase64Drive(cMes, data.comprobanteFile, `Comp_${dni}_${Date.now()}`);
    if (data.boletaFile) urlBol = guardarBase64Drive(cMes, data.boletaFile, `Bol_${dni}_${Date.now()}`);
  }

  const idPago = 'PAG-' + Date.now();
  const estado = data.confirmarPago ? 'PAGADO' : 'PENDIENTE';
  const fechaPago = data.confirmarPago ? Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm') : '';

  sheet.appendRow([
    idPago, mesAnioStr, dni, data.nombre, data.empresa,
    Number(data.sueldoBase) || 0, Number(data.descFaltas) || 0,
    Number(data.descTardanzas) || 0, Number(data.adelantos) || 0,
    Number(data.bonoMonto) || 0, data.bonoDesc || '',
    Number(data.neto) || 0, estado, sesion.admin, fechaPago, '', ''
  ]);

  const fila = sheet.getLastRow();
  if (urlComp) sheet.getRange(fila, 16).setFormula(`=HYPERLINK("${urlComp}", "📎 Comprobante")`);
  if (urlBol) sheet.getRange(fila, 17).setFormula(`=HYPERLINK("${urlBol}", "🧾 Boleta/RH")`);

  registrarAuditoria(sesion.admin, 'PAGO_' + estado, `${data.nombre} (${mesAnioStr}) Neto: S/ ${Number(data.neto).toFixed(2)} [Modo: ${modo}]`);
  return { ok: true, msg: `✅ Pago ${estado} guardado para ${data.nombre} (S/ ${Number(data.neto).toFixed(2)}).` };
}

function apiAdminJustificarDia(data, sesion) {
  if (!validarEsAdmin(sesion)) return { ok: false, msg: '⛔ Acceso denegado.' };
  const resTrab = buscarTrabajadorPorDNI(data.dni);
  if (!resTrab.ok) return resTrab;
  const trab = resTrab.trabajador;

  // Convertir YYYY-MM-DD a dd/MM/yyyy
  const p = String(data.fecha || '').split('-');
  const fechaStr = p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : data.fecha;
  const motivo = String(data.motivo || 'Feriado / Descanso Médico').trim();
  const minAcreditados = (Number(data.horas) || 8) * 60;
  const uuid = 'JUST-' + Utilities.getUuid();

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.getSheetByName('Registro_Master').appendRow([
    uuid, fechaStr, 'Justificado', trab.empresaBase, 'Justificación', sesion.admin,
    trab.dni, trab.nombre, '08:00', '16:00', minAcreditados, 0, 0, 'Justificado',
    0, `Justificado: ${motivo}`, 'ADMIN'
  ]);

  const sheetTrab = obtenerOCrearHojaTrabajador(trab);
  sheetTrab.appendRow([
    fechaStr, 'Justificado', trab.empresaBase, 'Justificación', sesion.admin,
    '08:00', '16:00', minAcreditados / 1440, 0, 0, 'Justificado', 0, `Justificado: ${motivo}`
  ]);
  sheetTrab.getRange(sheetTrab.getLastRow(), 8, 1, 2).setNumberFormat('[h]:mm');

  registrarAuditoria(sesion.admin, 'JUSTIFICAR_DIA', `${trab.nombre} el ${fechaStr} (${minAcreditados / 60}h) - ${motivo}`);
  return { ok: true, msg: `✅ Día ${fechaStr} justificado (${minAcreditados / 60}h acreditadas) para ${trab.nombre}.` };
}

function apiAdminListarGestion(sesion) {
  if (!validarEsAdmin(sesion)) return { ok: false, msg: '⛔ Acceso denegado.' };
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const bd = ss.getSheetByName('Base_Datos').getDataRange().getDisplayValues();
  const emp = ss.getSheetByName('Empresas_Admins').getDataRange().getDisplayValues();
  const hor = ss.getSheetByName('Configuracion_Horarios').getDataRange().getDisplayValues();

  const trabajadores = [];
  for (let i = 1; i < bd.length; i++) {
    if (!bd[i][0]) continue;
    trabajadores.push({
      fila: i + 1, dni: bd[i][0], nombre: bd[i][1], cargo: bd[i][2],
      empresa: bd[i][4], modalidad: bd[i][15], tipoPago: bd[i][17],
      montoBase: bd[i][18], estado: bd[i][20] || 'Activo'
    });
  }

  const cuentas = [];
  for (let i = 1; i < emp.length; i++) {
    if (!emp[i][0]) continue;
    cuentas.push({
      fila: i + 1, id: emp[i][0], empresa: emp[i][1], local: emp[i][5],
      admin: emp[i][7], usuario: emp[i][8], rol: emp[i][15] || 'CAJA',
      estado: emp[i][16] || 'Activo', dispositivo: emp[i][13] ? 'Vinculado' : 'Libre'
    });
  }

  const horarios = [];
  for (let i = 1; i < hor.length; i++) {
    if (hor[i][0]) horarios.push(hor[i][0]);
  }

  return { ok: true, trabajadores, cuentas, horarios };
}

function apiAdminToggleEstado(data, sesion) {
  if (!validarEsAdmin(sesion)) return { ok: false, msg: '⛔ Acceso denegado.' };
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  if (data.tipo === 'TRABAJADOR') {
    const sheet = ss.getSheetByName('Base_Datos');
    const nuevo = String(data.estadoActual).toLowerCase() === 'activo' ? 'Inactivo' : 'Activo';
    sheet.getRange(Number(data.fila), 21).setValue(nuevo);
    registrarAuditoria(sesion.admin, 'ESTADO_TRABAJADOR', `DNI ${data.ref} cambiado a ${nuevo}`);
    return { ok: true, msg: `✅ Trabajador actualizado a ${nuevo}.` };
  }

  if (data.tipo === 'CUENTA') {
    const sheet = ss.getSheetByName('Empresas_Admins');
    const nuevo = String(data.estadoActual).toLowerCase() === 'activo' ? 'Inactivo' : 'Activo';
    sheet.getRange(Number(data.fila), 17).setValue(nuevo);
    registrarAuditoria(sesion.admin, 'ESTADO_CUENTA', `Usuario ${data.ref} cambiado a ${nuevo}`);
    return { ok: true, msg: `✅ Cuenta actualizada a ${nuevo}.` };
  }

  if (data.tipo === 'LIBERAR_DISPOSITIVO') {
    const sheet = ss.getSheetByName('Empresas_Admins');
    sheet.getRange(Number(data.fila), 14).setValue('');
    sheet.getRange(Number(data.fila), 18).setValue('');
    registrarAuditoria(sesion.admin, 'LIBERAR_TABLET', `Liberó dispositivo de ${data.ref}`);
    return { ok: true, msg: `🔓 Dispositivo liberado para ${data.ref}.` };
  }

  return { ok: false, msg: 'Acción no válida.' };
}

function apiAdminCrearTrabajador(d, sesion) {
  if (!validarEsAdmin(sesion)) return { ok: false, msg: '⛔ Acceso denegado.' };
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Base_Datos');
  const dni = String(d.dni || '').trim();
  const existing = sheet.getDataRange().getDisplayValues();
  for (let i = 1; i < existing.length; i++) {
    if (String(existing[i][0]).trim() === dni) return { ok: false, msg: '⚠️ Ya existe un trabajador con ese DNI.' };
  }

  const primerNombre = String(d.nombre || '').trim().split(' ')[0].replace(/[^a-zA-Z0-9]/g, '');
  const nombrePestana = `${dni}_${primerNombre}`;
  const fechaIng = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy');

  sheet.appendRow([
    dni, String(d.nombre).toUpperCase(), d.cargo, d.local || 'Principal', d.empresa, fechaIng,
    d.horario || 'FULL-TIME', d.area || 'OPERACIONES', d.celular || '', sesion.admin, '', '',
    '', '', 0, d.modalidad || 'Fijo', d.tipoContrato || 'Planilla', d.tipoPago || 'Sueldo Mensual',
    Number(d.montoBase) || 0, '', 'Activo', nombrePestana
  ]);

  obtenerOCrearHojaTrabajador({
    dni, nombre: String(d.nombre).toUpperCase(), cargo: d.cargo, empresaBase: d.empresa,
    horarioCod: d.horario || 'FULL-TIME', modalidad: d.modalidad || 'Fijo', nombrePestana
  });

  registrarAuditoria(sesion.admin, 'NUEVO_TRABAJADOR', `Registró a ${d.nombre} (DNI ${dni})`);
  return { ok: true, msg: `✅ ${String(d.nombre).toUpperCase()} registrado correctamente.` };
}

// ==========================================
// 10. REPORTES PDF (GENERAL, SUNAFIL 8H, FICHA 36 FILAS / 2 TURNOS)
// ==========================================
function apiAdminGenerarReporte(data, sesion) {
  if (!validarEsAdmin(sesion)) return { ok: false, msg: '⛔ Acceso denegado.' };
  const tipo = String(data.tipo).toUpperCase();
  const mes = Number(data.mes);
  const anio = Number(data.anio);
  const empresa = String(data.empresa || 'TODAS');

  if (tipo === 'FICHA') return generarFicha36FilasV2(data.dni, mes, anio);
  if (tipo === 'SUNAFIL') return generarSunafilV2(mes, anio, empresa);
  return generarGeneralV2(mes, anio, empresa);
}

function generarGeneralV2(mes, anio, empresa) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const master = ss.getSheetByName('Registro_Master');
  const rows = master.getLastRow() >= 2 ? master.getRange(2, 1, master.getLastRow() - 1, 17).getDisplayValues() : [];

  let sheet = ss.getSheetByName('Reporte_General');
  if (!sheet) sheet = ss.insertSheet('Reporte_General');
  sheet.clear();

  sheet.getRange('A1:N1').merge()
    .setValue(`REPORTE GENERAL DE ASISTENCIA - ${empresa} (${NOMBRES_MESES_V2[mes - 1]} ${anio})`)
    .setBackground('#1b4332').setFontColor('#fff').setFontWeight('bold').setHorizontalAlignment('center');

  const headers = ['Fecha', 'Empresa', 'Local', 'DNI', 'Trabajador', 'Turno', 'Entrada', 'Salida', 'H. Dentro', 'H. Fuera', 'Total H.', 'Tardanza (m)', 'Nivel', 'Obs.'];
  sheet.getRange(3, 1, 1, headers.length).setValues([headers]).setBackground('#2d6a4f').setFontColor('#fff').setFontWeight('bold');

  const filas = [];
  let sD = 0, sF = 0, sT = 0;
  rows.forEach(r => {
    const fObj = parsearFecha(r[1]);
    if (!fObj || (fObj.getMonth() + 1) !== mes || fObj.getFullYear() !== anio) return;
    if (empresa !== 'TODAS' && String(r[3]).trim() !== empresa) return;
    const mD = Number(r[10]) || 0, mF = Number(r[11]) || 0;
    sD += mD; sF += mF; sT += (Number(r[12]) || 0);
    filas.push([r[1], r[3], r[4], r[6], r[7], r[2], r[8], r[9], mD / 1440, mF / 1440, (mD + mF) / 1440, Number(r[12]) || 0, r[13], r[15]]);
  });

  if (filas.length > 0) {
    sheet.getRange(4, 1, filas.length, headers.length).setValues(filas);
    sheet.getRange(4 + filas.length, 1, 1, headers.length).setValues([['TOTALES', '', '', '', `${filas.length} reg.`, '', '', '', sD / 1440, sF / 1440, (sD + sF) / 1440, sT, '', '']])
      .setBackground('#d8f3dc').setFontWeight('bold');
    sheet.getRange(4, 9, filas.length + 1, 3).setNumberFormat('[h]:mm');
  }
  sheet.autoResizeColumns(1, headers.length);
  const pdfUrl = `https://docs.google.com/spreadsheets/d/${ss.getId()}/export?format=pdf&gid=${sheet.getSheetId()}&size=A4&portrait=false&fitw=true&gridlines=false`;
  return { ok: true, msg: `✅ Reporte General listo (${filas.length} registros).`, pdfUrl };
}

function generarSunafilV2(mes, anio, empresa) {
  if (empresa === 'TODAS') return { ok: false, msg: '⚠️ Selecciona una empresa específica para SUNAFIL.' };
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const empRows = ss.getSheetByName('Empresas_Admins').getDataRange().getDisplayValues();
  let infoEmp = { nombre: empresa, ruc: '-', dir: '-', hc: '08:00-21:00' };
  for (let i = 1; i < empRows.length; i++) {
    if (String(empRows[i][1]).trim() === empresa) {
      infoEmp = { nombre: empRows[i][1], ruc: empRows[i][2], dir: empRows[i][3], hc: empRows[i][6] || '08:00-21:00' };
      break;
    }
  }

  const hoy = new Date();
  const limiteAyer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1, 23, 59, 59);
  const master = ss.getSheetByName('Registro_Master');
  const rows = master.getLastRow() >= 2 ? master.getRange(2, 1, master.getLastRow() - 1, 12).getDisplayValues() : [];

  const porFecha = {};
  rows.forEach(r => {
    const fObj = parsearFecha(r[1]);
    if (!fObj || (fObj.getMonth() + 1) !== mes || fObj.getFullYear() !== anio || fObj > limiteAyer) return;
    if (String(r[3]).trim() !== empresa) return;
    if (!porFecha[r[1]]) porFecha[r[1]] = {};
    if (!porFecha[r[1]][r[6]]) porFecha[r[1]][r[6]] = { fecha: r[1], dni: r[6], nombre: r[7], minEnt: null, minSal: null };
    const item = porFecha[r[1]][r[6]];
    const e = horaAMinutos(r[8]), s = horaAMinutos(r[9]);
    if (e !== null && (item.minEnt === null || e < item.minEnt)) item.minEnt = e;
    if (s !== null && (item.minSal === null || s > item.minSal)) item.minSal = s;
  });

  const hc = infoEmp.hc.split('-');
  const openMin = horaAMinutos(hc[0]) || 480;
  const closeMin = horaAMinutos(hc[1]) || 1260;
  const MAX_J = 480;
  const filas = [];

  Object.keys(porFecha).forEach(f => {
    const list = Object.values(porFecha[f]);
    const ultIni = Math.max(openMin, closeMin - MAX_J);
    list.forEach((t, idx) => {
      let ent = t.minEnt !== null ? t.minEnt : openMin;
      let sal = t.minSal !== null ? t.minSal : ent + MAX_J;
      let dur = sal - ent;
      if (dur > MAX_J || t.minSal === null) {
        ent = list.length === 1 ? openMin : Math.round((openMin + ((ultIni - openMin) / (list.length - 1)) * idx) / 5) * 5;
        sal = ent + MAX_J;
        dur = MAX_J;
      }
      filas.push([f, t.dni, t.nombre, minutosAHoraTexto(ent), minutosAHoraTexto(sal), dur / 1440, 'Jornada Ordinaria']);
    });
  });

  let sheet = ss.getSheetByName('Reporte_SUNAFIL');
  if (!sheet) sheet = ss.insertSheet('Reporte_SUNAFIL');
  sheet.clear();
  sheet.getRange('A1:G1').merge().setValue(`FORMATO SUNAFIL - ${infoEmp.nombre} (RUC: ${infoEmp.ruc})`).setBackground('#1b4332').setFontColor('#fff').setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRange(3, 1, 1, 7).setValues([['Fecha', 'DNI', 'Trabajador', 'Ingreso', 'Salida', 'Horas (Máx 8h)', 'Obs.']]).setBackground('#2d6a4f').setFontColor('#fff').setFontWeight('bold');
  if (filas.length > 0) {
    sheet.getRange(4, 1, filas.length, 7).setValues(filas);
    sheet.getRange(4, 6, filas.length, 1).setNumberFormat('[h]:mm');
  }
  sheet.autoResizeColumns(1, 7);
  const pdfUrl = `https://docs.google.com/spreadsheets/d/${ss.getId()}/export?format=pdf&gid=${sheet.getSheetId()}&size=A4&portrait=true&fitw=true&gridlines=false`;
  return { ok: true, msg: `✅ Reporte SUNAFIL listo (${filas.length} reg. hasta ayer).`, pdfUrl };
}

function generarFicha36FilasV2(dni, mes, anio) {
  const res = buscarTrabajadorPorDNI(dni);
  if (!res.ok) return res;
  const t = res.trabajador;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('Ficha_Manual_36');
  if (!sheet) sheet = ss.insertSheet('Ficha_Manual_36');
  sheet.clear();
  sheet.clearFormats();

  // 8 columnas: N° | Fecha | Ent. 1 | Sal. 1 | Ent. 2 | Sal. 2 | Firma | Adelantos
  [35, 80, 75, 75, 75, 75, 145, 75].forEach((w, i) => sheet.setColumnWidth(i + 1, w));
  sheet.getRange('A1:H1').merge().setValue(`FICHA INDIVIDUAL DE ASISTENCIA (RESPALDO MANUAL) - ${NOMBRES_MESES_V2[mes - 1]} ${anio}`).setFontWeight('bold').setHorizontalAlignment('center').setBackground('#1b4332').setFontColor('#fff');
  sheet.getRange('A2:H2').merge().setValue(`TRABAJADOR: ${t.nombre}  |  DNI: ${t.dni}  |  EMPRESA: ${t.empresaBase}  |  CARGO: ${t.cargo}`).setFontWeight('bold').setBackground('#f0f4f1');

  sheet.getRange(4, 1, 1, 8).setValues([['N°', 'Fecha', 'Ent. 1', 'Sal. 1', 'Ent. 2', 'Sal. 2', 'Firma', 'Adelantos']])
    .setBackground('#2d6a4f').setFontColor('#fff').setFontWeight('bold').setHorizontalAlignment('center');

  const filas = [];
  for (let i = 1; i <= 36; i++) filas.push([i, '', '', '', '', '', '', '']);
  sheet.getRange(5, 1, 36, 8).setValues(filas).setBorder(true, true, true, true, true, true);
  sheet.getRange(5, 1, 36, 1).setHorizontalAlignment('center');
  sheet.setRowHeights(5, 36, 19);

  const pdfUrl = `https://docs.google.com/spreadsheets/d/${ss.getId()}/export?format=pdf&gid=${sheet.getSheetId()}&size=A4&portrait=true&fitw=true&gridlines=false&top_margin=0.3&bottom_margin=0.3&left_margin=0.3&right_margin=0.3`;
  return { ok: true, msg: `✅ Ficha manual (36 filas / 2 turnos) lista para ${t.nombre}.`, pdfUrl };
}

function obtenerOCrearCarpetaV2(nombre) {
  const it = DriveApp.getFoldersByName(nombre);
  return it.hasNext() ? it.next() : DriveApp.createFolder(nombre);
}
function obtenerOCrearSubcarpetaV2(padre, nombre) {
  const it = padre.getFoldersByName(nombre);
  return it.hasNext() ? it.next() : padre.createFolder(nombre);
}
function guardarBase64Drive(carpeta, fileObj, prefijo) {
  const bytes = Utilities.base64Decode(fileObj.base64);
  const ext = fileObj.name.includes('.') ? '.' + fileObj.name.split('.').pop() : '';
  const file = carpeta.createFile(Utilities.newBlob(bytes, fileObj.mimeType, prefijo + ext));
  return file.getUrl();
}
// ==========================================
// 11. NOTIFICACIONES PUSH (ONESIGNAL) + IMPORT/EXPORT + MIGRADOR IA (ETAPA 4)
// ==========================================
function configurarOneSignalUI() {
  const ui = SpreadsheetApp.getUi();
  const props = PropertiesService.getScriptProperties();
  const r1 = ui.prompt('🔔 OneSignal App ID', 'Pega tu App ID de OneSignal:', ui.ButtonSet.OK_CANCEL);
  if (r1.getSelectedButton() !== ui.Button.OK) return;
  const r2 = ui.prompt('🔑 OneSignal REST API Key', 'Pega tu REST API Key de OneSignal:', ui.ButtonSet.OK_CANCEL);
  if (r2.getSelectedButton() !== ui.Button.OK) return;

  props.setProperty('ONESIGNAL_APP_ID', r1.getResponseText().trim());
  props.setProperty('ONESIGNAL_REST_KEY', r2.getResponseText().trim());
  ui.alert('✅ Llaves de OneSignal guardadas de forma segura.');
}

function configurarGeminiV2UI() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('🤖 API Key de Gemini', 'Pega tu API Key de Google AI Studio:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() === ui.Button.OK && r.getResponseText().trim()) {
    PropertiesService.getScriptProperties().setProperty('GEMINI_API_KEY', r.getResponseText().trim());
    ui.alert('✅ API Key de Gemini guardada correctamente.');
  }
}

function enviarPushEmpresa(idEmpresa, titulo, mensaje) {
  try {
    const props = PropertiesService.getScriptProperties();
    const appId = props.getProperty('ONESIGNAL_APP_ID');
    const restKey = props.getProperty('ONESIGNAL_REST_KEY');
    if (!appId || !restKey) return;

    const payload = {
      app_id: appId,
      filters: [
        { field: 'tag', key: 'empresa', relation: '=', value: String(idEmpresa) }
      ],
      headings: { es: titulo, en: titulo },
      contents: { es: mensaje, en: mensaje }
    };

    UrlFetchApp.fetch('https://api.onesignal.com/notifications', {
      method: 'post',
      contentType: 'application/json; charset=utf-8',
      headers: { Authorization: 'Key ' + restKey },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
  } catch (e) {
    // Nunca interrumpir la marcación si falla el push
  }
}

// Exportar Trabajadores o Empresas a CSV
function apiAdminExportarDatos(data, sesion) {
  if (!validarEsAdmin(sesion)) return { ok: false, msg: '⛔ Acceso denegado.' };
  const nombreHoja = data.tipo === 'EMPRESAS' ? 'Empresas_Admins' : 'Base_Datos';
  const rows = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nombreHoja).getDataRange().getDisplayValues();
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  return { ok: true, filename: `${nombreHoja}_${Utilities.formatDate(new Date(), TZ, 'yyyyMMdd')}.csv`, csv };
}

// Importar lista masiva (CSV separado por comas o tabulaciones desde Excel)
function apiAdminImportarMasivo(data, sesion) {
  if (!validarEsAdmin(sesion)) return { ok: false, msg: '⛔ Acceso denegado.' };
  const texto = String(data.texto || '').trim();
  if (!texto) return { ok: false, msg: 'Pega los datos primero.' };

  const lineas = texto.split(/\r?\n/).filter(l => l.trim());
  const sep = lineas[0].includes('\t') ? '\t' : ',';
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let insertados = 0;

  if (data.tipo === 'TRABAJADORES') {
    const sheet = ss.getSheetByName('Base_Datos');
    const existentes = new Set(sheet.getDataRange().getDisplayValues().map(r => String(r[0]).trim()));

    for (let i = 0; i < lineas.length; i++) {
      const c = lineas[i].split(sep).map(x => x.replace(/^"|"$/g, '').trim());
      const dni = c[0];
      if (!dni || !/^\d{8}$/.test(dni) || existentes.has(dni)) continue;

      const nombre = (c[1] || 'SIN NOMBRE').toUpperCase();
      const cargo = c[2] || 'Personal';
      const local = c[3] || sesion.local;
      const empresa = c[4] || sesion.empresa;
      const horario = c[5] || 'FULL-TIME';
      const modalidad = c[6] || 'Fijo';
      const tipoPago = c[7] || 'Sueldo Mensual';
      const monto = parseFloat(c[8]) || 0;
      const pestana = `${dni}_${nombre.split(' ')[0].replace(/[^a-zA-Z0-9]/g, '')}`;

      sheet.appendRow([
        dni, nombre, cargo, local, empresa, Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy'),
        horario, 'OPERACIONES', c[9] || '', sesion.admin, '', '', '', '', 0,
        modalidad, 'Planilla', tipoPago, monto, '', 'Activo', pestana
      ]);
      obtenerOCrearHojaTrabajador({ dni, nombre, cargo, empresaBase: empresa, horarioCod: horario, modalidad, nombrePestana: pestana });
      existentes.add(dni);
      insertados++;
    }
    registrarAuditoria(sesion.admin, 'IMPORTAR_TRABAJADORES', `Importó ${insertados} trabajadores`);
    return { ok: true, msg: `✅ Se importaron ${insertados} trabajadores nuevos.` };
  }

  if (data.tipo === 'EMPRESAS') {
    const sheet = ss.getSheetByName('Empresas_Admins');
    for (let i = 0; i < lineas.length; i++) {
      const c = lineas[i].split(sep).map(x => x.replace(/^"|"$/g, '').trim());
      if (!c[0] || c[0].toUpperCase() === 'ID_EMPRESA') continue;
      sheet.appendRow([
        c[0], c[1] || '', c[2] || '', c[3] || '', c[4] || '',
        c[5] || 'Principal', c[6] || '08:00-21:00', c[7] || 'Admin',
        c[8] || ('user_' + Date.now()), c[9] || '123456', c[10] || '4321',
        '', '#1b4332', '', '', c[11] || 'CAJA', 'Activo', ''
      ]);
      insertados++;
    }
    registrarAuditoria(sesion.admin, 'IMPORTAR_EMPRESAS', `Importó ${insertados} empresas/cuentas`);
    return { ok: true, msg: `✅ Se importaron ${insertados} cuentas/empresas.` };
  }
  return { ok: false, msg: 'Tipo no válido.' };
}

// Migrador de Asistencias Antiguas con IA (Gemini)
function apiAdminMigrarAsistenciasIA(data, sesion) {
  if (!validarEsAdmin(sesion)) return { ok: false, msg: '⛔ Acceso denegado.' };
  const apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!apiKey) return { ok: false, msg: '⚠️ Configura tu API Key de Gemini en Google Sheets primero.' };

  const textoCrudo = String(data.texto || '').trim();
  if (!textoCrudo) return { ok: false, msg: 'Pega los registros de asistencia antiguos.' };

  // Pasar lista de DNIs y nombres activos para que la IA pueda empatar incluso si solo pusieron nombres
  const bd = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Base_Datos').getDataRange().getDisplayValues();
  const catalogo = bd.slice(1).filter(r => r[0]).map(r => `${r[0]}:${r[1]}`).join(' | ');

  const prompt = `
Eres un migrador de datos de asistencia laboral. Convierte el siguiente texto desordenado en un arreglo JSON estricto.
Catálogo de trabajadores registrados (DNI:NOMBRE): ${catalogo}

Reglas:
- Devuelve SOLO un array JSON válido con objetos que tengan exactamente estas claves:
  {"dni": "8 dígitos", "fecha": "dd/MM/yyyy", "horaEntrada": "HH:mm", "horaSalida": "HH:mm", "obs": "Migrado IA"}
- Si en el texto viene el nombre pero no el DNI, busca el DNI correspondiente en el catálogo.
- Convierte cualquier formato de hora (ej. 8:05 am, 5pm, 17:30:00) a formato 24h HH:mm.
- Si falta horaSalida, déjala como "".

TEXTO A MIGRAR:
${textoCrudo}
`;

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
    const resp = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.1, responseMimeType: 'application/json' }
      }),
      muteHttpExceptions: true
    });

    const json = JSON.parse(resp.getContentText());
    if (json.error) return { ok: false, msg: 'Error Gemini: ' + json.error.message };

    const registros = JSON.parse(json.candidates[0].content.parts[0].text);
    if (!Array.isArray(registros) || registros.length === 0) {
      return { ok: false, msg: 'La IA no encontró registros válidos en el texto.' };
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const master = ss.getSheetByName('Registro_Master');
    let migrados = 0, omitidos = 0;

    registros.forEach(reg => {
      const resTrab = buscarTrabajadorPorDNI(reg.dni);
      if (!resTrab.ok || !reg.fecha || !reg.horaEntrada) { omitidos++; return; }

      const trab = resTrab.trabajador;
      const tardanza = calcularTardanza(trab, reg.horaEntrada, 1);
      const calc = reg.horaSalida
        ? calcularHorasDentroYFuera(trab, reg.horaEntrada, reg.horaSalida)
        : { minDentro: 0, minFuera: 0, dentroNum: 0, fueraNum: 0 };

      const uuid = 'MIG-' + Utilities.getUuid();
      const obs = reg.obs || 'Migrado con IA';

      master.appendRow([
        uuid, reg.fecha, 'Turno 1', trab.empresaBase, sesion.local, sesion.admin,
        trab.dni, trab.nombre, reg.horaEntrada, reg.horaSalida || '',
        calc.minDentro, calc.minFuera, tardanza.minutos, tardanza.nivel,
        0, obs, 'MIGRACION_IA'
      ]);

      const sheetTrab = obtenerOCrearHojaTrabajador(trab);
      sheetTrab.appendRow([
        reg.fecha, 'Turno 1', trab.empresaBase, sesion.local, sesion.admin,
        reg.horaEntrada, reg.horaSalida || '', calc.dentroNum, calc.fueraNum,
        tardanza.minutos, tardanza.nivel, 0, obs
      ]);
      sheetTrab.getRange(sheetTrab.getLastRow(), 8, 1, 2).setNumberFormat('[h]:mm');
      migrados++;
    });

    registrarAuditoria(sesion.admin, 'MIGRACION_IA', `Migró ${migrados} asistencias (omitidas: ${omitidos})`);
    return { ok: true, msg: `🤖 Migración completada: ${migrados} asistencias insertadas con horas calculadas (${omitidos} omitidas por DNI no encontrado).` };
  } catch (e) {
    return { ok: false, msg: 'Error en migración IA: ' + e.message };
  }
}