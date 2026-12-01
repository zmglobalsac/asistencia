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