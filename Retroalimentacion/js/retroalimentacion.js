/* =====================================================================
   MÓDULO RETROALIMENTACIÓN Y REPORTES
   - El estudiante califica (1 a 5) y comenta una tutoría ya realizada.
   - El docente deja su comentario sobre la tutoría.
   - Se pueden generar reportes por docente o por materia con el promedio.

   Datos que usa (colecciones compartidas del proyecto):
     "tutorias"     -> solo las de estado "realizada" (se marcan en Seguimiento)
     "usuarios"     -> estudiantes y docentes (módulo Usuarios)
     "materias"     -> materias (módulo Materias)
     "evaluaciones" -> las evaluaciones que se guardan aquí:
                       { id, idTutoria, idAutor, rol, calificacion, comentario, fecha }
                       (calificacion es null cuando comenta el docente)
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
  const mismo = (a, b) => String(a) === String(b);
  const nombreUsuario = (id) => {
    const u = leer("usuarios").find((x) => mismo(x.id, id));
    return u ? u.nombres + " " + u.apellidos : "Usuario no disponible";
  };
  const nombreMateria = (cod) => {
    const m = leer("materias").find((x) => x.cod === cod);
    return m ? m.cod + " · " + m.nom : cod;
  };
  const fechaISO = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const fechaLegible = (iso) => iso ? iso.split("-").reverse().join("/") : "";
  const estrellas = (n) => "★".repeat(n) + "☆".repeat(5 - n);

  /* ---------- Control de acceso: se necesita sesión iniciada ---------- */
  const usuarioActivo = leerSesion();
  const esDocente = !!usuarioActivo && usuarioActivo.rol === "docente";
  const esEstudiante = !!usuarioActivo && usuarioActivo.rol === "estudiante";

  if (!esDocente && !esEstudiante) {
    $("avisoDatos").innerHTML = 'Debes <a href="../login.html">iniciar sesión</a> para usar este módulo.';
    $("avisoDatos").hidden = false;
    ["seccionEvaluar", "seccionLista", "seccionReporte"].forEach((id) => { $(id).hidden = true; });
    return;
  }

  /* ---------- Ajustes de pantalla según el rol ---------- */
  if (esDocente) {
    $("subEvaluar").textContent = "Deja tu comentario sobre las tutorías realizadas que todavía no has comentado.";
    $("grupoCalif").hidden = true;                    // el docente no califica, solo comenta
    $("thOtro").textContent = "Estudiante";
  } else {
    $("thEst").hidden = true;                         // el estudiante no ve nombres de otros estudiantes
  }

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
  function mostrarMensaje(caja, tipo, texto) { caja.className = "msg " + tipo; caja.textContent = texto; }
  function ocultarMensaje(caja) { caja.className = "msg"; caja.textContent = ""; }

  /* =====================================================================
     FORMULARIO 1: EVALUACIÓN Y COMENTARIO
     ===================================================================== */
  const formEval = $("formEvaluacion");
  const tutoriaSelect = $("tutoria");
  const comentario = $("comentario");
  const grupoRadios = document.querySelector("#grupoCalif .opciones-calif");

  const buscarTutoria = (id) => leer("tutorias").find((t) => mismo(t.id, id));
  const esMiaTutoria = (t) => esDocente ? mismo(t.idDocente, usuarioActivo.id) : mismo(t.idEstudiante, usuarioActivo.id);

  /* Tutorías realizadas, mías, que todavía no he evaluado */
  function tutoriasPorEvaluar() {
    const evals = leer("evaluaciones");
    return leer("tutorias").filter((t) =>
      t.estado === "realizada" && esMiaTutoria(t) &&
      !evals.some((e) => mismo(e.idTutoria, t.id) && mismo(e.idAutor, usuarioActivo.id)))
      .sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora));
  }
  const textoTutoria = (t) =>
    fechaLegible(t.fecha) + " " + t.hora + " · " +
    (esDocente ? nombreUsuario(t.idEstudiante) : nombreUsuario(t.idDocente)) + " · " + nombreMateria(t.idMateria);

  function llenarTutorias() {
    const lista = tutoriasPorEvaluar();
    tutoriaSelect.innerHTML = "";
    const primera = document.createElement("option");
    primera.value = "";
    primera.textContent = lista.length ? "-- Seleccione una tutoría --" : "No hay tutorías por evaluar";
    tutoriaSelect.appendChild(primera);
    lista.forEach((t) => {
      const o = document.createElement("option");
      o.value = t.id;
      o.textContent = textoTutoria(t);   // textContent: no interpreta HTML
      tutoriaSelect.appendChild(o);
    });
    $("ayudaTutoria").textContent = lista.length
      ? "Solo aparecen tutorías ya realizadas que todavía no has evaluado."
      : "Aún no tienes tutorías realizadas pendientes de evaluar. El docente las marca como realizadas en Seguimiento.";
    $("infoTutoria").hidden = true;
  }

  function mostrarInfoTutoria() {
    const t = buscarTutoria(tutoriaSelect.value);
    const caja = $("infoTutoria");
    if (!t) { caja.hidden = true; return; }
    caja.innerHTML =
      "<strong>Fecha:</strong> " + fechaLegible(t.fecha) + " " + esc(t.hora) +
      " &nbsp;|&nbsp; <strong>Docente:</strong> " + esc(nombreUsuario(t.idDocente)) +
      " &nbsp;|&nbsp; <strong>Estudiante:</strong> " + esc(nombreUsuario(t.idEstudiante)) +
      "<br><strong>Materia:</strong> " + esc(nombreMateria(t.idMateria));
    caja.hidden = false;
  }

  /* ---------- Validaciones del formulario 1 ---------- */
  function validarTutoria() {
    if (tutoriaSelect.value === "") {
      establecerError(tutoriaSelect, "error-tutoria", "Debe seleccionar la tutoría a evaluar.");
      return false;
    }
    const t = buscarTutoria(tutoriaSelect.value);
    if (!t || t.estado !== "realizada") {
      establecerError(tutoriaSelect, "error-tutoria", "La tutoría seleccionada ya no está disponible para evaluar.");
      return false;
    }
    if (t.fecha > fechaISO(new Date())) {
      establecerError(tutoriaSelect, "error-tutoria", "No se puede evaluar una tutoría con fecha futura.");
      return false;
    }
    establecerValido(tutoriaSelect, "error-tutoria");
    return true;
  }

  function validarCalificacion() {
    if (esDocente) return true;   // el docente solo comenta
    const sel = document.querySelector("input[name=calif]:checked");
    if (!sel) {
      grupoRadios.classList.add("campo-invalido");
      $("error-calif").textContent = "Debe seleccionar una calificación de 1 a 5.";
      return false;
    }
    const valor = parseInt(sel.value, 10);
    if (isNaN(valor) || valor < 1 || valor > 5) {
      grupoRadios.classList.add("campo-invalido");
      $("error-calif").textContent = "La calificación debe estar entre 1 y 5.";
      return false;
    }
    grupoRadios.classList.remove("campo-invalido");
    $("error-calif").textContent = "";
    return true;
  }

  function validarComentario() {
    const texto = comentario.value.trim();
    const permitido = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü0-9\s.,;:¿?¡!()\-"'%\/]+$/;   // sin < > { } etc.
    const repetido = /(.)\1{5,}/;                                         // mismo carácter 6+ veces
    const conLetras = /[A-Za-zÁÉÍÓÚáéíóúñÑ]{3,}/;

    if (texto === "") return establecerError(comentario, "error-comentario", "El comentario es obligatorio."), false;
    if (texto.length < 10) return establecerError(comentario, "error-comentario", "El comentario debe tener al menos 10 caracteres."), false;
    if (texto.length > 300) return establecerError(comentario, "error-comentario", "El comentario no puede superar los 300 caracteres."), false;
    if (!permitido.test(texto)) return establecerError(comentario, "error-comentario", "El comentario contiene caracteres no permitidos (<, >, {, }, etc.)."), false;
    if (!conLetras.test(texto)) return establecerError(comentario, "error-comentario", "El comentario debe contener palabras, no solo números o símbolos."), false;
    if (repetido.test(texto)) return establecerError(comentario, "error-comentario", "El comentario no puede tener un mismo carácter repetido varias veces seguidas."), false;
    establecerValido(comentario, "error-comentario");
    return true;
  }

  /* Eventos: validación en tiempo real */
  comentario.addEventListener("input", () => {
    $("contador").textContent = comentario.value.length + "/300";
    validarComentario();
  });
  tutoriaSelect.addEventListener("change", () => { mostrarInfoTutoria(); validarTutoria(); });
  document.querySelectorAll("input[name=calif]").forEach((r) => r.addEventListener("change", validarCalificacion));

  function limpiarFormEval() {
    formEval.reset();
    limpiarEstadoVisual(tutoriaSelect, "error-tutoria");
    limpiarEstadoVisual(comentario, "error-comentario");
    grupoRadios.classList.remove("campo-invalido");
    $("error-calif").textContent = "";
    $("contador").textContent = "0/300";
    $("infoTutoria").hidden = true;
  }
  $("btnLimpiarEval").addEventListener("click", () => { limpiarFormEval(); ocultarMensaje($("mensajeEvaluacion")); });

  formEval.addEventListener("submit", (e) => {
    e.preventDefault();
    const caja = $("mensajeEvaluacion");

    // Se ejecutan todas para mostrar todos los errores a la vez
    const resultados = [validarTutoria(), validarCalificacion(), validarComentario()];
    if (!resultados.every((r) => r === true)) {
      mostrarMensaje(caja, "e", "Hay datos incorrectos: corrige los campos marcados antes de guardar.");
      const primero = formEval.querySelector(".campo-invalido");
      if (primero) primero.scrollIntoView({ behavior: "smooth", block: "center" });
      return;                                    // impide el envío
    }

    const t = buscarTutoria(tutoriaSelect.value);
    const evals = leer("evaluaciones");
    if (evals.some((x) => mismo(x.idTutoria, t.id) && mismo(x.idAutor, usuarioActivo.id))) {
      mostrarMensaje(caja, "e", "Ya registraste una evaluación para esta tutoría.");
      return;
    }
    const sel = document.querySelector("input[name=calif]:checked");
    evals.push({
      id: "ev" + Date.now() + Math.floor(Math.random() * 1000),
      idTutoria: t.id,
      idAutor: usuarioActivo.id,
      rol: usuarioActivo.rol,
      calificacion: esEstudiante ? parseInt(sel.value, 10) : null,
      comentario: comentario.value.trim(),
      fecha: fechaISO(new Date())
    });
    guardar("evaluaciones", evals);

    limpiarFormEval();
    llenarTutorias();
    dibujarLista();
    mostrarMensaje(caja, "s", "Evaluación registrada correctamente. ¡Gracias por tu retroalimentación!");
  });

  /* =====================================================================
     LISTA DE EVALUACIONES (las de mis tutorías y las que yo escribí)
     ===================================================================== */
  function dibujarLista() {
    const tutorias = leer("tutorias");
    const visibles = leer("evaluaciones").filter((ev) => {
      if (mismo(ev.idAutor, usuarioActivo.id)) return true;
      const t = tutorias.find((x) => mismo(x.id, ev.idTutoria));
      return !!t && esMiaTutoria(t);
    });

    $("cuerpoEvaluaciones").innerHTML = visibles.length ? visibles.map((ev, i) => {
      const t = tutorias.find((x) => mismo(x.id, ev.idTutoria));
      const otro = t ? (esDocente ? nombreUsuario(t.idEstudiante) : nombreUsuario(t.idDocente)) : "—";
      const autor = mismo(ev.idAutor, usuarioActivo.id) ? "Tú" : nombreUsuario(ev.idAutor);
      const calif = ev.calificacion ? '<span class="estrellas">' + estrellas(ev.calificacion) + "</span> " + ev.calificacion + "/5" : "—";
      const acciones = mismo(ev.idAutor, usuarioActivo.id)
        ? '<button type="button" class="btn btn-pequeno btn-eliminar" data-id="' + esc(ev.id) + '">Eliminar</button>' : "—";
      return "<tr><td>" + (i + 1) + "</td><td>" + (t ? fechaLegible(t.fecha) : "—") + "</td><td>" +
        (t ? esc(nombreMateria(t.idMateria)) : "—") + "</td><td>" + esc(otro) + "</td><td>" + esc(autor) +
        ' <span class="rol-tag">' + esc(ev.rol) + "</span></td><td>" + calif + "</td><td>" + esc(ev.comentario) +
        "</td><td>" + acciones + "</td></tr>";
    }).join("") : '<tr><td colspan="8" class="empty">Todavía no hay evaluaciones registradas.</td></tr>';
  }

  $("cuerpoEvaluaciones").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-id]");
    if (!b) return;
    if (!confirm("¿Seguro que deseas eliminar esta evaluación?")) return;
    const evals = leer("evaluaciones");
    guardar("evaluaciones", evals.filter((x) => !(mismo(x.id, b.dataset.id) && mismo(x.idAutor, usuarioActivo.id))));
    llenarTutorias();
    dibujarLista();
    mostrarMensaje($("mensajeEvaluacion"), "s", "Evaluación eliminada correctamente.");
  });

  /* =====================================================================
     FORMULARIO 2: REPORTE
     ===================================================================== */
  const formRep = $("formReporte");
  const tipo = $("tipoReporte");
  const filtro = $("filtro");
  const desde = $("desde");
  const hasta = $("hasta");
  const califMin = $("califMin");

  /* Opciones del segundo select: salen de los datos reales.
     El docente solo ve las suyas; el estudiante ve todas. */
  function opcionesFiltro(t) {
    if (t === "docente") {
      return leer("usuarios").filter((u) => u.rol === "docente" && (!esDocente || mismo(u.id, usuarioActivo.id)))
        .map((u) => ({ valor: String(u.id), texto: u.nombres + " " + u.apellidos }));
    }
    return leer("materias").filter((m) => !esDocente || mismo(m.doc, usuarioActivo.id))
      .map((m) => ({ valor: m.cod, texto: m.cod + " · " + m.nom }));
  }

  /* El segundo select depende del tipo de reporte (regla de negocio) */
  tipo.addEventListener("change", () => {
    filtro.innerHTML = "";
    limpiarEstadoVisual(filtro, "error-filtro");
    if (tipo.value === "") {
      filtro.disabled = true;
      filtro.innerHTML = '<option value="">-- Primero elija el tipo --</option>';
      $("lblFiltro").textContent = "Docente / Materia *";
    } else {
      filtro.disabled = false;
      $("lblFiltro").textContent = (tipo.value === "docente" ? "Docente" : "Materia") + " *";
      const ops = opcionesFiltro(tipo.value);
      const primera = document.createElement("option");
      primera.value = "";
      primera.textContent = ops.length ? "-- Seleccione --" : "No hay datos registrados";
      filtro.appendChild(primera);
      ops.forEach((o) => {
        const op = document.createElement("option");
        op.value = o.valor;
        op.textContent = o.texto;
        filtro.appendChild(op);
      });
    }
    validarTipo();
  });

  function validarTipo() {
    if (tipo.value === "") {
      establecerError(tipo, "error-tipoReporte", "Seleccione el tipo de reporte.");
      return false;
    }
    establecerValido(tipo, "error-tipoReporte");
    return true;
  }
  function validarFiltro() {
    if (filtro.disabled || filtro.value === "") {
      establecerError(filtro, "error-filtro", "Seleccione el docente o la materia del reporte.");
      return false;
    }
    establecerValido(filtro, "error-filtro");
    return true;
  }
  function validarFechas() {
    const hoy = fechaISO(new Date());
    let ok = true;
    if (desde.value === "") { establecerError(desde, "error-desde", "La fecha inicial es obligatoria."); ok = false; }
    else if (desde.value > hoy) { establecerError(desde, "error-desde", "La fecha inicial no puede ser futura."); ok = false; }
    else establecerValido(desde, "error-desde");

    if (hasta.value === "") { establecerError(hasta, "error-hasta", "La fecha final es obligatoria."); ok = false; }
    else if (hasta.value > hoy) { establecerError(hasta, "error-hasta", "La fecha final no puede ser futura."); ok = false; }
    else if (desde.value !== "" && hasta.value < desde.value) { establecerError(hasta, "error-hasta", "La fecha final no puede ser anterior a la fecha inicial."); ok = false; }
    else establecerValido(hasta, "error-hasta");
    return ok;
  }
  function validarMin() {
    const v = califMin.value.trim();
    if (v === "") { limpiarEstadoVisual(califMin, "error-califMin"); return true; }   // opcional
    if (!/^[1-5]$/.test(v)) {
      establecerError(califMin, "error-califMin", "Ingrese un solo número entero entre 1 y 5.");
      return false;
    }
    establecerValido(califMin, "error-califMin");
    return true;
  }

  filtro.addEventListener("change", validarFiltro);
  desde.addEventListener("change", validarFechas);
  hasta.addEventListener("change", validarFechas);
  califMin.addEventListener("input", validarMin);

  function limpiarFormRep() {
    formRep.reset();
    [[tipo, "error-tipoReporte"], [filtro, "error-filtro"], [desde, "error-desde"], [hasta, "error-hasta"], [califMin, "error-califMin"]]
      .forEach(([c, id]) => limpiarEstadoVisual(c, id));
    filtro.disabled = true;
    filtro.innerHTML = '<option value="">-- Primero elija el tipo --</option>';
    $("lblFiltro").textContent = "Docente / Materia *";
    $("resultadoReporte").hidden = true;
  }
  $("btnLimpiarRep").addEventListener("click", () => { limpiarFormRep(); ocultarMensaje($("mensajeReporte")); });

  formRep.addEventListener("submit", (e) => {
    e.preventDefault();
    const caja = $("mensajeReporte");
    const resultados = [validarTipo(), validarFiltro(), validarFechas(), validarMin()];
    if (!resultados.every((r) => r === true)) {
      $("resultadoReporte").hidden = true;
      mostrarMensaje(caja, "e", "Hay datos incorrectos: corrige los campos marcados antes de generar el reporte.");
      const primero = formRep.querySelector(".campo-invalido");
      if (primero) primero.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    generarReporte();
  });

  function generarReporte() {
    const evals = leer("evaluaciones");
    const min = califMin.value.trim() === "" ? 0 : parseInt(califMin.value.trim(), 10);

    // Tutorías realizadas dentro del rango, según el tipo de reporte
    let filas = leer("tutorias").filter((t) =>
      t.estado === "realizada" && t.fecha >= desde.value && t.fecha <= hasta.value &&
      (tipo.value === "docente" ? mismo(t.idDocente, filtro.value) : t.idMateria === filtro.value) &&
      (!esDocente || mismo(t.idDocente, usuarioActivo.id)));

    // Calificación que puso el estudiante en cada tutoría
    filas = filas.map((t) => {
      const ev = evals.find((x) => mismo(x.idTutoria, t.id) && x.rol === "estudiante");
      return { t, calif: ev ? ev.calificacion : null, comentario: ev ? ev.comentario : "" };
    }).sort((a, b) => (a.t.fecha + a.t.hora).localeCompare(b.t.fecha + b.t.hora));

    if (min > 0) filas = filas.filter((f) => f.calif !== null && f.calif >= min);

    const evaluadas = filas.filter((f) => f.calif !== null);
    const promedio = evaluadas.length ? (evaluadas.reduce((s, f) => s + f.calif, 0) / evaluadas.length).toFixed(2) : "—";
    const nombreFiltro = tipo.value === "docente" ? nombreUsuario(filtro.value) : nombreMateria(filtro.value);

    $("tituloReporte").textContent = "Reporte por " + tipo.value + ": " + nombreFiltro +
      " (" + fechaLegible(desde.value) + " a " + fechaLegible(hasta.value) + (min ? ", calificación mínima " + min : "") + ")";
    $("resumenReporte").innerHTML =
      '<div class="dato"><strong>' + filas.length + "</strong><span>Tutorías realizadas</span></div>" +
      '<div class="dato"><strong>' + evaluadas.length + "</strong><span>Evaluadas</span></div>" +
      '<div class="dato"><strong>' + (filas.length - evaluadas.length) + "</strong><span>Sin evaluar</span></div>" +
      '<div class="dato"><strong>' + promedio + "</strong><span>Promedio (de 5)</span></div>";

    const columnas = esDocente ? 7 : 6;
    $("cuerpoReporte").innerHTML = filas.length ? filas.map((f, i) =>
      "<tr><td>" + (i + 1) + "</td><td>" + fechaLegible(f.t.fecha) + "</td><td>" + esc(nombreUsuario(f.t.idDocente)) +
      "</td><td>" + esc(nombreMateria(f.t.idMateria)) + "</td>" +
      (esDocente ? "<td>" + esc(nombreUsuario(f.t.idEstudiante)) + "</td>" : "") +
      "<td>" + (f.calif !== null ? '<span class="estrellas">' + estrellas(f.calif) + "</span> " + f.calif + "/5" : "Sin evaluar") +
      "</td><td>" + (f.comentario ? esc(f.comentario) : "—") + "</td></tr>"
    ).join("") : '<tr><td colspan="' + columnas + '" class="empty">No se encontraron tutorías realizadas con esos criterios.</td></tr>';

    $("resultadoReporte").hidden = false;
    mostrarMensaje($("mensajeReporte"), "s", "Reporte generado correctamente para " + nombreFiltro + " (" + filas.length + " tutoría(s)).");
    $("resultadoReporte").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------- Arranque ---------- */
  llenarTutorias();
  dibujarLista();
});
