/* =====================================================================
   MÓDULO AGENDAMIENTO DE TUTORÍAS
   - El estudiante solicita una tutoría en un horario disponible.
   - El docente la acepta, la rechaza o la reprograma.
   - Se puede cancelar una solicitud.
   - Se validan los choques de horario.
   - Listado de tutorías por estado (pendiente, confirmada, cancelada).

   Datos que usa (colecciones compartidas del proyecto):
     "usuarios"        -> estudiantes y docentes (módulo Usuarios)
     "materias"        -> materias de cada docente (módulo Materias)
     "disponibilidad"  -> horarios libres de cada docente (módulo Materias)
     "tutorias"        -> las tutorías que se registran aquí
   La sesión (sessionStorage "sesionActual") la guarda login.html.
   ===================================================================== */
"use strict";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- Configuración ---------- */
const DURACION_TUTORIA = 60;      // minutos que dura cada tutoría
const DIAS_ANTICIPACION = 60;     // máximo de días de anticipación
const DIAS_SEMANA = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const ORDEN_DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

/* ---------------------------------------------------------------------
   Acceso a datos
   --------------------------------------------------------------------- */
function leer(clave) {
  try {
    const datos = JSON.parse(localStorage.getItem(clave));
    return Array.isArray(datos) ? datos : [];
  } catch (error) {
    return [];
  }
}

function guardarTutorias(lista) {
  localStorage.setItem("tutorias", JSON.stringify(lista));
}

function leerUsuarios() {
  const lista = leer("usuarios");
  let cambios = false;
  lista.forEach((u) => {          // las cuentas antiguas pueden no tener id
    if (!u.id) {
      u.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      cambios = true;
    }
  });
  if (cambios) localStorage.setItem("usuarios", JSON.stringify(lista));
  return lista;
}

function leerSesion() {
  try { return JSON.parse(sessionStorage.getItem("sesionActual")); } catch (error) { return null; }
}

const nombreUsuario = (id) => {
  const u = leerUsuarios().find((x) => String(x.id) === String(id));
  return u ? u.nombres + " " + u.apellidos : "Usuario no disponible";
};
const nombreMateria = (cod) => {
  const m = leer("materias").find((x) => x.cod === cod);
  return m ? m.cod + " · " + m.nom : cod;
};

/* ---------------------------------------------------------------------
   Utilidades de fecha y hora
   --------------------------------------------------------------------- */
const aMin = (h) => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };
const aHora = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
const fechaISO = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const fechaLegible = (iso) => iso.split("-").reverse().join("/");
const minutosAhora = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const diaDeFecha = (iso) => DIAS_SEMANA[new Date(iso + "T00:00:00").getDay()];

/* Horarios (inicio en minutos) que el docente tiene libres en un día para una materia */
function slotsDelDia(doc, mat, dia) {
  const slots = [];
  leer("disponibilidad")
    .filter((x) => String(x.doc) === String(doc) && x.mat === mat && x.dia === dia)
    .forEach((x) => {
      for (let m = aMin(x.ini); m + DURACION_TUTORIA <= aMin(x.fin); m += DURACION_TUTORIA) slots.push(m);
    });
  return [...new Set(slots)].sort((a, b) => a - b);
}

const solapa = (a, b) => a < b + DURACION_TUTORIA && b < a + DURACION_TUTORIA;

// El docente ya tiene una tutoría (no cancelada) que se cruza con ese horario
function docenteOcupado(doc, fecha, min, excluirId) {
  return leer("tutorias").some((t) => t.id !== excluirId && String(t.idDocente) === String(doc) &&
    t.fecha === fecha && t.estado !== "cancelada" && solapa(min, aMin(t.hora)));
}
// El estudiante ya tiene otra tutoría (no cancelada) que se cruza con ese horario
function estudianteOcupado(est, fecha, min, excluirId) {
  return leer("tutorias").some((t) => t.id !== excluirId && String(t.idEstudiante) === String(est) &&
    t.fecha === fecha && t.estado !== "cancelada" && solapa(min, aMin(t.hora)));
}

/* ---------------------------------------------------------------------
   VALIDACIONES (cada función devuelve "" si es correcto o el mensaje)
   --------------------------------------------------------------------- */

// VALIDACIÓN 2, 2.1 y 2.2: fecha no pasada, límite de anticipación y coincidencia con el día
function errorFecha(valor, diaEsperado) {
  if (!valor) return "La fecha es obligatoria.";
  const fecha = new Date(valor + "T00:00:00");
  if (isNaN(fecha.getTime())) return "La fecha ingresada no es válida.";

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  if (fecha < hoy) return "No puede seleccionar una fecha pasada.";

  const limite = new Date(hoy);
  limite.setDate(limite.getDate() + DIAS_ANTICIPACION);
  if (fecha > limite) return "Solo se puede agendar con hasta " + DIAS_ANTICIPACION + " días de anticipación.";

  const nombreDia = DIAS_SEMANA[fecha.getDay()];
  if (diaEsperado && nombreDia !== diaEsperado)
    return "La fecha no corresponde al día seleccionado (cae en " + nombreDia + ").";
  return "";
}

// VALIDACIÓN 3 y 4: horario disponible, hora vigente y choques de horario
function errorHora(valor, c) {
  if (!c.fecha)  return "Seleccione primero una fecha válida.";
  if (!valor)    return "Seleccione un horario disponible.";
  const min = aMin(valor);

  // VALIDACIÓN 3: el horario debe estar dentro de la disponibilidad del docente
  if (!slotsDelDia(c.doc, c.mat, diaDeFecha(c.fecha)).includes(min))
    return "El horario seleccionado no está disponible.";

  // VALIDACIÓN 3.1: si la fecha es hoy, la hora no puede haber pasado
  if (c.fecha === fechaISO(new Date()) && min <= minutosAhora())
    return "Esa hora ya pasó. Elija un horario posterior.";

  // VALIDACIÓN 4: choques de horario del docente y del estudiante
  if (docenteOcupado(c.doc, c.fecha, min, c.excluir))
    return "Ya existe una tutoría registrada en ese horario.";
  if (estudianteOcupado(c.estudiante, c.fecha, min, c.excluir))
    return "El estudiante ya tiene otra tutoría en ese mismo horario.";
  return "";
}

// VALIDACIÓN 5: motivo de la tutoría (obligatorio, 10 a 200 caracteres, con letras)
function errorMotivo(valor) {
  const v = valor.trim();
  if (!v) return "El motivo es obligatorio.";
  if (v.length < 10) return "Mínimo 10 caracteres (actual: " + v.length + ").";
  if (v.length > 200) return "Máximo 200 caracteres.";
  if (!/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{3,}/.test(v)) return "Describe el motivo con palabras.";
  return "";
}

// VALIDACIÓN 6: motivo del rechazo (obligatorio, 10 a 150 caracteres)
function errorRechazo(valor) {
  const v = valor.trim();
  if (!v) return "Debes indicar el motivo del rechazo.";
  if (v.length < 10) return "Mínimo 10 caracteres (actual: " + v.length + ").";
  if (v.length > 150) return "Máximo 150 caracteres.";
  return "";
}

/* ---------- Mostrar el resultado de una validación ---------- */
function marcar(id, msg) {
  const el = $(id), er = $("e-" + id);
  er.textContent = msg;
  el.classList.toggle("bad", !!msg);
  el.classList.toggle("ok", !msg && el.value !== "");
  return !msg;
}
function limpiarEstado(ids) {
  ids.forEach((i) => { $(i).classList.remove("ok", "bad"); $("e-" + i).textContent = ""; });
}
function aviso(caja, tipo, texto) {
  const m = $(caja);
  m.className = "msg " + tipo;
  m.textContent = texto;
}
function ocultarAviso(caja) { $(caja).className = "msg"; $(caja).textContent = ""; }

/* ---------------------------------------------------------------------
   Control de acceso: se necesita una sesión iniciada
   --------------------------------------------------------------------- */
const sesion = leerSesion();
const esEstudiante = sesion && sesion.rol === "estudiante";
const esDocente = sesion && sesion.rol === "docente";

if (!sesion || (!esEstudiante && !esDocente)) {
  const a = $("avisoDatos");
  a.innerHTML = 'Debes <a href="../login.html">iniciar sesión</a> para usar este módulo.';
  a.hidden = false;
  ["solicitud", "listado"].forEach((id) => { $(id).hidden = true; });
} else {
  iniciar();
}

function iniciar() {
  /* ---------- Rellenar selects ---------- */
  function poner(id, vacio, opciones, habilitar) {
    $(id).innerHTML = '<option value="">' + vacio + "</option>" +
      opciones.map((o) => '<option value="' + esc(o.v) + '"' + (o.off ? " disabled" : "") + ">" + esc(o.t) + "</option>").join("");
    $(id).disabled = !habilitar;
  }

  function llenarDocentes() {
    const conHorario = [...new Set(leer("disponibilidad").map((x) => String(x.doc)))];
    const docentes = leerUsuarios().filter((u) => u.rol === "docente" && conHorario.includes(String(u.id)));
    poner("docente", docentes.length ? "Seleccione un docente" : "No hay docentes con horarios",
      docentes.map((d) => ({ v: String(d.id), t: d.nombres + " " + d.apellidos })), docentes.length > 0);
    if (docentes.length === 0) {
      const a = $("avisoDatos");
      a.innerHTML = 'Todavía no hay docentes con horarios libres. Un docente debe registrar su disponibilidad en el módulo <a href="../materias/index.html">Materias</a>.';
      a.hidden = false;
    }
  }

  function llenarMaterias(doc) {
    const cods = [...new Set(leer("disponibilidad").filter((x) => String(x.doc) === String(doc)).map((x) => x.mat))];
    poner("materia", doc ? "Seleccione una materia" : "Seleccione primero un docente",
      cods.map((c) => ({ v: c, t: nombreMateria(c) })), cods.length > 0);
  }

  function llenarDias(doc, mat) {
    const dias = [...new Set(leer("disponibilidad")
      .filter((x) => String(x.doc) === String(doc) && x.mat === mat).map((x) => x.dia))]
      .sort((a, b) => ORDEN_DIAS.indexOf(a) - ORDEN_DIAS.indexOf(b));
    poner("dia", mat ? "Seleccione un día" : "Seleccione primero una materia",
      dias.map((d) => ({ v: d, t: d })), dias.length > 0);
  }

  // Rellena los horarios libres de una fecha (deshabilita los ya ocupados)
  function llenarHoras(idSelect, c, vacioSinFecha) {
    if (!c.fecha) { poner(idSelect, vacioSinFecha, [], false); return; }
    const slots = slotsDelDia(c.doc, c.mat, diaDeFecha(c.fecha));
    const opciones = slots.map((m) => {
      const ocupado = docenteOcupado(c.doc, c.fecha, m, c.excluir);
      return { v: aHora(m), t: aHora(m) + " – " + aHora(m + DURACION_TUTORIA) + (ocupado ? " (ocupado)" : ""), off: ocupado };
    });
    const libres = opciones.filter((o) => !o.off).length;
    poner(idSelect, libres ? "Seleccione un horario" : "No hay horarios libres ese día", opciones, libres > 0);
  }

  /* ---------- Formulario de solicitud (solo estudiante) ---------- */
  const ctxForm = () => ({ doc: $("docente").value, mat: $("materia").value,
    fecha: $("fecha").value, estudiante: sesion.id });

  function reiniciarFormulario() {
    $("miFormulario").reset();
    poner("estudiante", "", [{ v: String(sesion.id), t: sesion.nombres + " " + sesion.apellidos }], false);
    $("estudiante").value = String(sesion.id);
    llenarDocentes();
    llenarMaterias("");
    poner("dia", "Seleccione primero una materia", [], false);
    poner("hora", "Seleccione primero una fecha", [], false);
    $("fecha").value = ""; $("fecha").disabled = true;
    $("cnt").textContent = "0/200";
    limpiarEstado(["docente", "materia", "dia", "fecha", "hora", "motivo"]);
  }

  if (esEstudiante) {
    $("subLista").textContent = "Estas son tus solicitudes de tutoría.";
    reiniciarFormulario();

    $("docente").addEventListener("change", () => {
      limpiarEstado(["materia", "dia", "fecha", "hora"]);
      llenarMaterias($("docente").value);
      poner("dia", "Seleccione primero una materia", [], false);
      $("fecha").value = ""; $("fecha").disabled = true;
      poner("hora", "Seleccione primero una fecha", [], false);
      marcar("docente", $("docente").value ? "" : "Seleccione un docente.");
    });

    $("materia").addEventListener("change", () => {
      limpiarEstado(["dia", "fecha", "hora"]);
      llenarDias($("docente").value, $("materia").value);
      $("fecha").value = ""; $("fecha").disabled = true;
      poner("hora", "Seleccione primero una fecha", [], false);
      marcar("materia", $("materia").value ? "" : "Seleccione una materia.");
    });

    $("dia").addEventListener("change", () => {
      limpiarEstado(["fecha", "hora"]);
      $("fecha").value = "";
      $("fecha").min = fechaISO(new Date());
      $("fecha").disabled = !$("dia").value;
      poner("hora", "Seleccione primero una fecha", [], false);
      marcar("dia", $("dia").value ? "" : "Seleccione un día.");
    });

    $("fecha").addEventListener("change", () => {
      limpiarEstado(["hora"]);
      const ok = marcar("fecha", errorFecha($("fecha").value, $("dia").value));
      llenarHoras("hora", ok ? ctxForm() : { fecha: "" }, "Seleccione primero una fecha válida");
    });

    $("hora").addEventListener("change", () => marcar("hora", errorHora($("hora").value, ctxForm())));
    $("motivo").addEventListener("input", () => { $("cnt").textContent = $("motivo").value.length + "/200"; });
    $("motivo").addEventListener("blur", () => marcar("motivo", errorMotivo($("motivo").value)));
    $("btnNuevaSolicitud").addEventListener("click", () => { reiniciarFormulario(); ocultarAviso("msgSol"); });

    // ENVÍO: no se registra si hay datos incorrectos
    $("miFormulario").addEventListener("submit", (e) => {
      e.preventDefault();
      const c = ctxForm();
      // VALIDACIÓN 1: campos obligatorios (cada uno con su mensaje)
      const resultados = [
        marcar("docente", c.doc ? "" : "Seleccione un docente."),
        marcar("materia", c.mat ? "" : "Seleccione una materia."),
        marcar("dia", $("dia").value ? "" : "Seleccione un día."),
        marcar("fecha", errorFecha(c.fecha, $("dia").value)),
        marcar("hora", errorHora($("hora").value, c)),
        marcar("motivo", errorMotivo($("motivo").value))
      ];
      if (resultados.includes(false)) {
        aviso("msgSol", "e", "Hay datos incorrectos: corrige los campos marcados antes de solicitar la tutoría.");
        return;
      }

      const hora = $("hora").value;
      const tutoria = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        idEstudiante: String(sesion.id),
        idDocente: c.doc,
        idMateria: c.mat,
        dia: diaDeFecha(c.fecha),
        fecha: c.fecha,
        hora: hora,
        horaFin: aHora(aMin(hora) + DURACION_TUTORIA),
        motivo: $("motivo").value.trim(),
        estado: "pendiente",
        creada: new Date().toISOString()
      };
      const lista = leer("tutorias");
      lista.push(tutoria);
      guardarTutorias(lista);

      reiniciarFormulario();
      aviso("msgSol", "s", "Solicitud registrada correctamente: " + nombreMateria(tutoria.idMateria) +
        " con " + nombreUsuario(tutoria.idDocente) + " el " + fechaLegible(tutoria.fecha) +
        " a las " + tutoria.hora + ". Queda pendiente de aprobación del docente.");
      dibujarTabla();
    });
  } else {
    // El docente no solicita tutorías: solo gestiona las que le piden
    $("solicitud").hidden = true;
    $("subLista").textContent = "Solicitudes de tus estudiantes: acepta, rechaza o reprograma.";
  }

  /* ---------- Listado por estado ---------- */
  function tutoriasVisibles() {
    const propia = esEstudiante
      ? (t) => String(t.idEstudiante) === String(sesion.id)
      : (t) => String(t.idDocente) === String(sesion.id);
    return leer("tutorias").filter(propia)
      .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  }

  function botonesDe(t) {
    const b = (act, texto, clase) =>
      '<button type="button" class="btn btn-pequeno ' + clase + '" data-act="' + act + '" data-id="' + esc(t.id) + '">' + texto + "</button>";
if (t.estado === "cancelada" || t.estado === "realizada") return "—";
    if (esEstudiante) return b("cancelar", "Cancelar", "btn-eliminar");
    if (t.estado === "pendiente")
      return b("aceptar", "Aceptar", "btn-verde") + b("reprogramar", "Reprogramar", "btn-editar") + b("rechazar", "Rechazar", "btn-eliminar");
    return b("reprogramar", "Reprogramar", "btn-editar") + b("cancelar", "Cancelar", "btn-eliminar");
  }

  function dibujarTabla() {
    const todas = tutoriasVisibles();
    const filtro = $("filtroEstado").value;
    const lista = filtro ? todas.filter((t) => t.estado === filtro) : todas;
    const cuenta = (e) => todas.filter((t) => t.estado === e).length;

    $("resumen").innerHTML =
      '<span class="estado estado-pendiente">Pendientes: ' + cuenta("pendiente") + "</span>" +
      '<span class="estado estado-confirmada">Confirmadas: ' + cuenta("confirmada") + "</span>" +
      '<span class="estado estado-cancelada">Canceladas: ' + cuenta("cancelada") + "</span>";

    $("tTut").innerHTML = lista.length ? lista.map((t, i) => {
      let nota = '<span class="nota">Motivo: ' + esc(t.motivo) + "</span>";
      if (t.estado === "cancelada" && t.motivoRechazo)
        nota += '<span class="nota">Rechazada por el docente: ' + esc(t.motivoRechazo) + "</span>";
      else if (t.estado === "cancelada" && t.canceladaPor)
        nota += '<span class="nota">Cancelada por el ' + esc(t.canceladaPor) + "</span>";
      if (t.reprogramada)
        nota += '<span class="nota">Reprogramada (antes: ' + fechaLegible(t.reprogramada.fecha) + " " + esc(t.reprogramada.hora) + ")</span>";
      return "<tr><td>" + (i + 1) + "</td><td>" + esc(nombreUsuario(t.idEstudiante)) + "</td><td>" +
        esc(nombreUsuario(t.idDocente)) + "</td><td>" + esc(nombreMateria(t.idMateria)) + nota + "</td><td>" +
        fechaLegible(t.fecha) + " (" + esc(t.dia) + ")</td><td>" + esc(t.hora) + " – " + esc(t.horaFin) + "</td>" +
        '<td><span class="estado estado-' + esc(t.estado) + '">' + esc(t.estado) + "</span></td><td>" + botonesDe(t) + "</td></tr>";
    }).join("") : '<tr><td colspan="8" class="empty">' +
      (todas.length ? "No hay tutorías con ese estado." : "Aún no hay tutorías registradas.") + "</td></tr>";
  }
  $("filtroEstado").addEventListener("change", dibujarTabla);

  /* ---------- Acciones de la tabla ---------- */
  let tutoriaActiva = null;

  function actualizarTutoria(id, cambios) {
    const lista = leer("tutorias");
    const i = lista.findIndex((t) => t.id === id);
    if (i === -1) return;
    lista[i] = Object.assign(lista[i], cambios);
    guardarTutorias(lista);
  }

  function cerrarPaneles() {
    $("panelReprogramar").hidden = true;
    $("panelRechazo").hidden = true;
    tutoriaActiva = null;
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-act]");
    if (!b) return;
    const t = leer("tutorias").find((x) => x.id === b.dataset.id);
    if (!t) return;
    ocultarAviso("msgLista");
    cerrarPaneles();

    if (b.dataset.act === "cancelar") {
      if (!confirm("¿Seguro que deseas cancelar esta tutoría?\nEsta acción no se puede deshacer.")) return;
      actualizarTutoria(t.id, { estado: "cancelada", canceladaPor: sesion.rol });
      aviso("msgLista", "s", "La tutoría fue cancelada correctamente.");
      dibujarTabla();
    } else if (b.dataset.act === "aceptar") {
      if (!confirm("¿Aceptar la tutoría de " + nombreUsuario(t.idEstudiante) + " el " + fechaLegible(t.fecha) + " a las " + t.hora + "?")) return;
      actualizarTutoria(t.id, { estado: "confirmada" });
      aviso("msgLista", "s", "Tutoría confirmada correctamente.");
      dibujarTabla();
    } else if (b.dataset.act === "rechazar") {
      tutoriaActiva = t.id;
      $("resumenRechazo").textContent = nombreUsuario(t.idEstudiante) + " · " + nombreMateria(t.idMateria) +
        " · " + fechaLegible(t.fecha) + " " + t.hora;
      $("rzMotivo").value = ""; $("cntRz").textContent = "0/150"; limpiarEstado(["rzMotivo"]);
      $("panelRechazo").hidden = false;
      $("panelRechazo").scrollIntoView({ behavior: "smooth", block: "center" });
    } else if (b.dataset.act === "reprogramar") {
      tutoriaActiva = t.id;
      $("resumenRepro").textContent = nombreUsuario(t.idEstudiante) + " · " + nombreMateria(t.idMateria) +
        " · Actualmente: " + fechaLegible(t.fecha) + " " + t.hora;
      $("rFecha").value = ""; $("rFecha").min = fechaISO(new Date());
      poner("rHora", "Seleccione primero una fecha", [], false);
      limpiarEstado(["rFecha", "rHora"]); ocultarAviso("msgRepro");
      $("panelReprogramar").hidden = false;
      $("panelReprogramar").scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });

  /* ---------- Rechazar (docente) ---------- */
  $("rzMotivo").addEventListener("input", () => { $("cntRz").textContent = $("rzMotivo").value.length + "/150"; });
  $("rzMotivo").addEventListener("blur", () => marcar("rzMotivo", errorRechazo($("rzMotivo").value)));
  $("btnCerrarRechazo").addEventListener("click", cerrarPaneles);
  $("fRechazo").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!marcar("rzMotivo", errorRechazo($("rzMotivo").value))) return;
    actualizarTutoria(tutoriaActiva, { estado: "cancelada", canceladaPor: "docente", motivoRechazo: $("rzMotivo").value.trim() });
    cerrarPaneles();
    aviso("msgLista", "s", "Solicitud rechazada correctamente. El estudiante verá el motivo.");
    dibujarTabla();
  });

  /* ---------- Reprogramar (docente) ---------- */
  const ctxRepro = () => {
    const t = leer("tutorias").find((x) => x.id === tutoriaActiva);
    return { doc: t.idDocente, mat: t.idMateria, fecha: $("rFecha").value, estudiante: t.idEstudiante, excluir: t.id };
  };
  function errorFechaRepro(c) {
    const e = errorFecha(c.fecha, null);
    if (e) return e;
    const dia = diaDeFecha(c.fecha);
    if (slotsDelDia(c.doc, c.mat, dia).length === 0)
      return "El docente no tiene horarios libres los " + dia + " para esta materia.";
    return "";
  }

  $("rFecha").addEventListener("change", () => {
    limpiarEstado(["rHora"]);
    const c = ctxRepro();
    const ok = marcar("rFecha", errorFechaRepro(c));
    llenarHoras("rHora", ok ? c : { fecha: "" }, "Seleccione primero una fecha válida");
  });
  $("rHora").addEventListener("change", () => marcar("rHora", errorHora($("rHora").value, ctxRepro())));
  $("btnCerrarRepro").addEventListener("click", cerrarPaneles);
  $("fRepro").addEventListener("submit", (e) => {
    e.preventDefault();
    const c = ctxRepro();
    const r = [marcar("rFecha", errorFechaRepro(c)), marcar("rHora", errorHora($("rHora").value, c))];
    if (r.includes(false)) {
      aviso("msgRepro", "e", "Hay datos incorrectos: corrige los campos marcados antes de guardar.");
      return;
    }
    const t = leer("tutorias").find((x) => x.id === tutoriaActiva);
    const hora = $("rHora").value;
    actualizarTutoria(t.id, {
      dia: diaDeFecha(c.fecha), fecha: c.fecha, hora: hora, horaFin: aHora(aMin(hora) + DURACION_TUTORIA),
      estado: "confirmada", reprogramada: { fecha: t.fecha, hora: t.hora }
    });
    cerrarPaneles();
    aviso("msgLista", "s", "Tutoría reprogramada correctamente para el " + fechaLegible(c.fecha) + " a las " + hora + ".");
    dibujarTabla();
  });

  dibujarTabla();
}
