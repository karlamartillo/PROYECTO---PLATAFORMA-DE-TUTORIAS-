/* =====================================================================
   MÓDULO SEGUIMIENTO DE SESIONES
   - El docente marca una tutoría confirmada como realizada (o con inasistencia),
     registra la asistencia, los temas tratados y los acuerdos.
   - Se consulta el historial por estudiante, docente, materia y estado.

   Datos que usa (colecciones compartidas del proyecto):
     "tutorias"  -> tutorías confirmadas (módulo Agendamiento)
     "usuarios"  -> estudiantes y docentes (módulo Usuarios)
     "materias"  -> materias (módulo Materias)
     "sesiones"  -> las sesiones que se registran aquí
   La sesión (sessionStorage "sesionActual") la guarda login.html.
   ===================================================================== */
"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- Acceso a datos ---------- */
  function leer(clave) {
    try {
      const datos = JSON.parse(localStorage.getItem(clave));
      return Array.isArray(datos) ? datos : [];
    } catch (error) {
      return [];
    }
  }
  const guardar = (clave, lista) => localStorage.setItem(clave, JSON.stringify(lista));

  function leerSesion() {
    try { return JSON.parse(sessionStorage.getItem("sesionActual")); } catch (error) { return null; }
  }
  const nombreUsuario = (id) => {
    const u = leer("usuarios").find((x) => String(x.id) === String(id));
    return u ? u.nombres + " " + u.apellidos : "Usuario no disponible";
  };
  const nombreMateria = (cod) => {
    const m = leer("materias").find((x) => x.cod === cod);
    return m ? m.cod + " · " + m.nom : cod;
  };

  /* ---------- Fechas y horas ---------- */
  const aMin = (h) => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };
  const fechaISO = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const fechaLegible = (iso) => iso.split("-").reverse().join("/");
  const minutosAhora = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

  /* ---------- Control de acceso: se necesita sesión iniciada ---------- */
  const usuarioActivo = leerSesion();
  const esDocente = !!usuarioActivo && usuarioActivo.rol === "docente";
  const esEstudiante = !!usuarioActivo && usuarioActivo.rol === "estudiante";

  if (!esDocente && !esEstudiante) {
    $("avisoDatos").innerHTML = 'Debes <a href="../login.html">iniciar sesión</a> para usar este módulo.';
    $("avisoDatos").hidden = false;
    $("registro").hidden = true;
    $("historial").hidden = true;
    return;
  }

  /* ---------- Elementos del formulario ---------- */
  const formulario = $("formSeguimientoSesion");
  const btnLimpiar = $("btnLimpiar");
  const mensajeConfirmacion = $("mensajeConfirmacion");
  const cuerpoHistorial = $("cuerpoHistorial");

  const tutoriaSelect = $("tutoriaSesion");
  const fechaInput = $("fechaSesion");
  const estadoSelect = $("estadoSesion");
  const asistenciaSelect = $("asistenciaEstudiante");
  const temasInput = $("temasTratados");
  const acuerdosInput = $("acuerdosCompromisos");

  // Expresión regular para exigir texto significativo (no solo números o símbolos)
  const regexTextoSignificativo = /[A-Za-zÁÉÍÓÚáéíóúñÑ]{3,}/;

  /* ---------- Mostrar el resultado de una validación ---------- */
  function establecerError(campo, idError, mensaje) {
    campo.classList.remove("campo-valido");
    campo.classList.add("campo-invalido");
    $(idError).textContent = mensaje;
  }
  function establecerValido(campo, idError) {
    campo.classList.remove("campo-invalido");
    campo.classList.add("campo-valido");
    $(idError).textContent = "";
  }
  function limpiarEstadoVisual(campo, idError) {
    campo.classList.remove("campo-invalido", "campo-valido");
    $(idError).textContent = "";
  }
  function mostrarMensaje(caja, tipo, texto) {
    caja.className = "msg " + tipo;
    caja.textContent = texto;
  }
  function ocultarMensaje(caja) { caja.className = "msg"; caja.textContent = ""; }

  /* ---------------------------------------------------------------------
     Tutorías que el docente puede registrar: confirmadas, de su propiedad,
     sin sesión registrada y cuya fecha y hora ya llegaron.
     --------------------------------------------------------------------- */
  function tutoriasPorRegistrar() {
    const hoy = fechaISO(new Date());
    const ahora = minutosAhora();
    return leer("tutorias").filter((t) =>
      String(t.idDocente) === String(usuarioActivo.id) && t.estado === "confirmada" && !t.idSesion &&
      (t.fecha < hoy || (t.fecha === hoy && aMin(t.hora) <= ahora)))
      .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  }
  function tutoriasProximas() {
    const hoy = fechaISO(new Date());
    const ahora = minutosAhora();
    return leer("tutorias").filter((t) =>
      String(t.idDocente) === String(usuarioActivo.id) && t.estado === "confirmada" && !t.idSesion &&
      (t.fecha > hoy || (t.fecha === hoy && aMin(t.hora) > ahora))).length;
  }
  const buscarTutoria = (id) => leer("tutorias").find((t) => t.id === id);

  function llenarTutorias() {
    const lista = tutoriasPorRegistrar();
    tutoriaSelect.innerHTML = '<option value="">' +
      (lista.length ? "-- Seleccione una tutoría --" : "No hay tutorías por registrar") + "</option>" +
      lista.map((t) => '<option value="' + esc(t.id) + '">' + fechaLegible(t.fecha) + " " + esc(t.hora) + " · " +
        esc(nombreUsuario(t.idEstudiante)) + " · " + esc(nombreMateria(t.idMateria)) + "</option>").join("");
    tutoriaSelect.disabled = lista.length === 0;
    const proximas = tutoriasProximas();
    $("ayudaTutoria").textContent = lista.length
      ? "Solo aparecen tutorías confirmadas cuya fecha ya llegó."
      : "Aún no tienes tutorías confirmadas listas para registrar" +
        (proximas ? " (" + proximas + " programada(s) para una fecha futura)." : ". Primero acepta solicitudes en el módulo Agendar.");
    $("infoTutoria").hidden = true;
  }

  /* ---------------------------------------------------------------------
     VALIDACIONES (se conservan las del módulo original y se agregan las de
     la tutoría seleccionada)
     --------------------------------------------------------------------- */

  // Validación 1: la tutoría es obligatoria, debe existir y no tener sesión registrada
  function validarTutoria() {
    if (tutoriaSelect.value === "") {
      establecerError(tutoriaSelect, "error-tutoriaSesion", "Seleccione la tutoría que desea registrar.");
      return false;
    }
    const t = buscarTutoria(tutoriaSelect.value);
    if (!t || t.estado !== "confirmada") {
      establecerError(tutoriaSelect, "error-tutoriaSesion", "La tutoría seleccionada ya no está disponible.");
      return false;
    }
    if (t.idSesion || leer("sesiones").some((s) => s.idTutoria === t.id)) {
      establecerError(tutoriaSelect, "error-tutoriaSesion", "Esta tutoría ya tiene una sesión registrada.");
      return false;
    }
    establecerValido(tutoriaSelect, "error-tutoriaSesion");
    return true;
  }

  // Validación 2: fecha obligatoria, no futura y no anterior a la fecha de la tutoría
  function validarFechaSesion() {
    const valorFecha = fechaInput.value;
    if (!valorFecha) {
      establecerError(fechaInput, "error-fechaSesion", "Debe seleccionar la fecha de la sesión.");
      return false;
    }
    const [anio, mes, dia] = valorFecha.split("-").map(Number);
    const fechaSeleccionada = new Date(anio, mes - 1, dia);
    const ahora = new Date();
    const hoySinHora = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());

    if (fechaSeleccionada > hoySinHora) {
      establecerError(fechaInput, "error-fechaSesion", "La fecha de la sesión no puede ser futura.");
      return false;
    }
    const t = buscarTutoria(tutoriaSelect.value);
    if (t && valorFecha < t.fecha) {
      establecerError(fechaInput, "error-fechaSesion",
        "La sesión no puede ser anterior a la fecha de la tutoría (" + fechaLegible(t.fecha) + ").");
      return false;
    }
    establecerValido(fechaInput, "error-fechaSesion");
    return true;
  }

  // Validación 3: estado obligatorio
  function validarEstado() {
    if (estadoSelect.value === "") {
      establecerError(estadoSelect, "error-estadoSesion", "Seleccione el estado de la sesión.");
      return false;
    }
    establecerValido(estadoSelect, "error-estadoSesion");
    return true;
  }

  // Validación 3.1: asistencia obligatoria y coherente con el estado de la sesión
  function validarAsistencia() {
    const estado = estadoSelect.value;
    const asistencia = asistenciaSelect.value;

    if (asistencia === "") {
      establecerError(asistenciaSelect, "error-asistenciaEstudiante", "Seleccione la asistencia del estudiante.");
      return false;
    }
    if (estado === "Realizada" && asistencia === "Ausente") {
      establecerError(asistenciaSelect, "error-asistenciaEstudiante",
        "Si la sesión está 'Realizada', la asistencia no puede ser 'Ausente'.");
      return false;
    }
    if (estado === "Inasistencia del estudiante" && asistencia !== "Ausente") {
      establecerError(asistenciaSelect, "error-asistenciaEstudiante",
        "Si hubo 'Inasistencia del estudiante', debe marcar 'Ausente'.");
      return false;
    }
    establecerValido(asistenciaSelect, "error-asistenciaEstudiante");
    return true;
  }

  // Validación 4: temas tratados obligatorios, longitud y texto válido
  function validarTemasTratados() {
    const texto = temasInput.value.trim();
    if (texto === "") {
      establecerError(temasInput, "error-temasTratados", "Debe registrar los temas tratados en la sesión.");
      return false;
    }
    if (texto.length < 10) {
      establecerError(temasInput, "error-temasTratados", "Ingrese al menos 10 caracteres para describir los temas tratados.");
      return false;
    }
    if (texto.length > 500) {
      establecerError(temasInput, "error-temasTratados", "Los temas tratados no pueden superar los 500 caracteres.");
      return false;
    }
    if (!regexTextoSignificativo.test(texto)) {
      establecerError(temasInput, "error-temasTratados", "Ingrese texto descriptivo válido en los temas tratados.");
      return false;
    }
    establecerValido(temasInput, "error-temasTratados");
    return true;
  }

  // Validación 5: acuerdos obligatorios si la sesión es Realizada; longitud si se escriben
  function validarAcuerdosCompromisos() {
    const acuerdos = acuerdosInput.value.trim();
    const esRealizada = estadoSelect.value === "Realizada";

    if (esRealizada && acuerdos === "") {
      establecerError(acuerdosInput, "error-acuerdosCompromisos",
        "Los acuerdos son obligatorios cuando la sesión se marca como 'Realizada'.");
      return false;
    }
    if (esRealizada && acuerdos.length < 10) {
      establecerError(acuerdosInput, "error-acuerdosCompromisos", "Describa los acuerdos con al menos 10 caracteres.");
      return false;
    }
    if (!esRealizada && acuerdos.length > 0 && acuerdos.length < 5) {
      establecerError(acuerdosInput, "error-acuerdosCompromisos", "Si registra acuerdos, escriba al menos 5 caracteres.");
      return false;
    }
    if (acuerdos.length > 500) {
      establecerError(acuerdosInput, "error-acuerdosCompromisos", "Los acuerdos no pueden superar los 500 caracteres.");
      return false;
    }
    establecerValido(acuerdosInput, "error-acuerdosCompromisos");
    return true;
  }

  /* ---------------------------------------------------------------------
     Historial de sesiones (con filtros)
     --------------------------------------------------------------------- */
  function sesionesPropias() {
    const propia = esDocente
      ? (s) => String(s.idDocente) === String(usuarioActivo.id)
      : (s) => String(s.idEstudiante) === String(usuarioActivo.id);
    return leer("sesiones").filter(propia)
      .sort((a, b) => (b.fechaSesion + b.horaTutoria).localeCompare(a.fechaSesion + a.horaTutoria));
  }

  // Rellena un filtro con los valores que existen en el historial (conservando la selección)
  function llenarFiltro(id, etiquetaTodos, pares) {
    const actual = $(id).value;
    const unicos = [...new Map(pares).entries()];
    $(id).innerHTML = '<option value="">' + etiquetaTodos + "</option>" +
      unicos.map(([v, t]) => '<option value="' + esc(v) + '">' + esc(t) + "</option>").join("");
    $(id).value = unicos.some(([v]) => v === actual) ? actual : "";
  }

  function actualizarFiltros(todas) {
    llenarFiltro("filtroEstudiante", "Todos", todas.map((s) => [String(s.idEstudiante), nombreUsuario(s.idEstudiante)]));
    llenarFiltro("filtroDocente", "Todos", todas.map((s) => [String(s.idDocente), nombreUsuario(s.idDocente)]));
    llenarFiltro("filtroMateria", "Todas", todas.map((s) => [s.idMateria, nombreMateria(s.idMateria)]));
  }

  function dibujarHistorial() {
    const todas = sesionesPropias();
    actualizarFiltros(todas);

    const fe = $("filtroEstudiante").value, fd = $("filtroDocente").value,
          fm = $("filtroMateria").value, fs = $("filtroEstado").value;
    const lista = todas.filter((s) =>
      (!fe || String(s.idEstudiante) === fe) && (!fd || String(s.idDocente) === fd) &&
      (!fm || s.idMateria === fm) && (!fs || s.estado === fs));

    cuerpoHistorial.innerHTML = lista.length ? lista.map((s, i) => {
      const clase = s.estado === "Realizada" ? "estado-realizada" : "estado-inasistencia";
      const acciones = esDocente
        ? '<td><button type="button" class="btn btn-pequeno btn-eliminar" data-act="eliminar" data-id="' + esc(s.id) + '">Eliminar</button></td>'
        : "";
      // Se oculta la columna redundante: el docente ya sabe que es él, y el estudiante también
      const celdaPersona = esDocente
        ? "<td>" + esc(nombreUsuario(s.idEstudiante)) + "</td>"
        : "<td>" + esc(nombreUsuario(s.idDocente)) + "</td>";
      return "<tr><td>" + (i + 1) + "</td><td>" + fechaLegible(s.fechaSesion) + "</td>" + celdaPersona + "<td>" +
        esc(nombreMateria(s.idMateria)) + '</td><td><span class="estado ' + clase + '">' + esc(s.estado) +
        "</span></td><td>" + esc(s.asistencia) + '</td><td><strong>Temas:</strong> ' + esc(s.temas) +
        '<span class="nota"><strong>Acuerdos:</strong> ' + (s.acuerdos ? esc(s.acuerdos) : "No aplica") + "</span></td>" +
        acciones + "</tr>";
    }).join("") : '<tr><td colspan="' + (esDocente ? 8 : 7) + '" class="empty">' +
      (todas.length ? "No hay sesiones con esos filtros." : "Aún no hay sesiones registradas.") + "</td></tr>";
  }

  /* ---------------------------------------------------------------------
     Configuración según el rol
     --------------------------------------------------------------------- */
  if (esDocente) {
    $("subtitulo").textContent = "Registra cómo fue cada tutoría confirmada y consulta tu historial.";
    $("subHistorial").textContent = "Sesiones que has registrado. Filtra por estudiante, materia o estado.";
    $("grupoFiltroDocente").hidden = true;
    llenarTutorias();
  } else {
    $("subtitulo").textContent = "Consulta cómo fueron tus tutorías.";
    $("subHistorial").textContent = "Historial de tus sesiones. Filtra por docente, materia o estado.";
    $("registro").hidden = true;
    $("grupoFiltroEstudiante").hidden = true;
    $("thAcciones").hidden = true;
  }
  $("thPersona").textContent = esDocente ? "Estudiante" : "Docente";

  /* ---------------------------------------------------------------------
     EVENTOS: retroalimentación en tiempo real
     --------------------------------------------------------------------- */
  tutoriaSelect.addEventListener("change", () => {
    const t = buscarTutoria(tutoriaSelect.value);
    if (t) {
      fechaInput.value = t.fecha;       // por defecto, la fecha de la tutoría
      fechaInput.max = fechaISO(new Date());
      $("infoTutoria").innerHTML = "<strong>Estudiante:</strong> " + esc(nombreUsuario(t.idEstudiante)) +
        " · <strong>Materia:</strong> " + esc(nombreMateria(t.idMateria)) +
        " · <strong>Horario:</strong> " + fechaLegible(t.fecha) + " " + esc(t.hora) + " – " + esc(t.horaFin) +
        '<span class="nota"><strong>Motivo:</strong> ' + esc(t.motivo) + "</span>";
      $("infoTutoria").hidden = false;
    } else {
      $("infoTutoria").hidden = true;
    }
    validarTutoria();
    if (fechaInput.value) validarFechaSesion();
  });
  fechaInput.addEventListener("change", validarFechaSesion);
  estadoSelect.addEventListener("change", () => {
    validarEstado();
    if (asistenciaSelect.value !== "") validarAsistencia();
    if (acuerdosInput.value !== "" || estadoSelect.value === "Realizada") validarAcuerdosCompromisos();
  });
  asistenciaSelect.addEventListener("change", validarAsistencia);
  temasInput.addEventListener("input", () => {
    $("cntTemas").textContent = temasInput.value.length + "/500";
    validarTemasTratados();
  });
  acuerdosInput.addEventListener("input", validarAcuerdosCompromisos);

  /* ---------------------------------------------------------------------
     ENVÍO: bloquea si hay errores y confirma si todo es válido
     --------------------------------------------------------------------- */
  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    ocultarMensaje(mensajeConfirmacion);

    const v1 = validarTutoria();
    const v2 = validarFechaSesion();
    const v3 = validarEstado();
    const v4 = validarAsistencia();
    const v5 = validarTemasTratados();
    const v6 = validarAcuerdosCompromisos();

    if (!(v1 && v2 && v3 && v4 && v5 && v6)) {
      mostrarMensaje(mensajeConfirmacion, "e", "Hay datos incorrectos: corrige los campos marcados antes de guardar.");
      const primerError = formulario.querySelector(".campo-invalido");
      if (primerError) primerError.focus();
      return;
    }

    const tutoria = buscarTutoria(tutoriaSelect.value);
    const sesion = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      idTutoria: tutoria.id,
      idEstudiante: tutoria.idEstudiante,
      idDocente: tutoria.idDocente,
      idMateria: tutoria.idMateria,
      fechaTutoria: tutoria.fecha,
      horaTutoria: tutoria.hora,
      fechaSesion: fechaInput.value,
      estado: estadoSelect.value,
      asistencia: asistenciaSelect.value,
      temas: temasInput.value.trim(),
      acuerdos: acuerdosInput.value.trim(),
      creada: new Date().toISOString()
    };
    const sesiones = leer("sesiones");
    sesiones.push(sesion);
    guardar("sesiones", sesiones);

    // La tutoría cambia de estado: realizada, o cancelada si hubo inasistencia
    const cambios = sesion.estado === "Realizada"
      ? { estado: "realizada", idSesion: sesion.id }
      : { estado: "cancelada", idSesion: sesion.id,
          canceladaPor: sesion.estado === "Inasistencia del estudiante" ? "estudiante" : "docente" };
    guardar("tutorias", leer("tutorias").map((t) => (t.id === tutoria.id ? Object.assign(t, cambios) : t)));

    mostrarMensaje(mensajeConfirmacion, "s", "Sesión registrada correctamente: " + nombreUsuario(sesion.idEstudiante) +
      " · " + nombreMateria(sesion.idMateria) + " (Estado: " + sesion.estado + " | Asistencia: " + sesion.asistencia + ").");
    reiniciarFormulario();
    llenarTutorias();
    dibujarHistorial();
  });

  /* ---------- Limpiar ---------- */
  function reiniciarFormulario() {
    formulario.reset();
    [[tutoriaSelect, "error-tutoriaSesion"], [fechaInput, "error-fechaSesion"], [estadoSelect, "error-estadoSesion"],
     [asistenciaSelect, "error-asistenciaEstudiante"], [temasInput, "error-temasTratados"],
     [acuerdosInput, "error-acuerdosCompromisos"]].forEach(([campo, id]) => limpiarEstadoVisual(campo, id));
    $("cntTemas").textContent = "0/500";
    $("infoTutoria").hidden = true;
  }
  btnLimpiar.addEventListener("click", () => { reiniciarFormulario(); ocultarMensaje(mensajeConfirmacion); });

  /* ---------- Filtros y eliminación ---------- */
  ["filtroEstudiante", "filtroDocente", "filtroMateria", "filtroEstado"].forEach((id) =>
    $(id).addEventListener("change", dibujarHistorial));

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-act='eliminar']");
    if (!b) return;
    const sesion = leer("sesiones").find((s) => s.id === b.dataset.id);
    if (!sesion) return;
    if (!confirm("¿Seguro que deseas eliminar esta sesión?\nLa tutoría volverá a estado «confirmada».")) return;

    guardar("sesiones", leer("sesiones").filter((s) => s.id !== sesion.id));
    guardar("tutorias", leer("tutorias").map((t) => {
      if (t.id !== sesion.idTutoria) return t;
      const { idSesion, canceladaPor, ...resto } = t;   // se quita lo que puso esta sesión
      return Object.assign(resto, { estado: "confirmada" });
    }));
    mostrarMensaje($("msgHistorial"), "s", "Sesión eliminada correctamente. La tutoría volvió a «confirmada».");
    if (esDocente) llenarTutorias();
    dibujarHistorial();
  });

  dibujarHistorial();
});
