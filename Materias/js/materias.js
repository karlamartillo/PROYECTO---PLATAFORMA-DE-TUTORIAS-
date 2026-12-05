"use strict";
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* Los docentes se leen del módulo Usuarios (colección "usuarios", rol = "docente"). */
function obtenerDocentes() {
  let lista = [];
  try { lista = JSON.parse(localStorage.getItem("usuarios")) || []; } catch (e) { return []; }
  // Las cuentas antiguas pueden no tener id: se les asigna uno
  let cambios = false;
  lista.forEach(u => {
    if (!u.id) { u.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); cambios = true; }
  });
  if (cambios) { try { localStorage.setItem("usuarios", JSON.stringify(lista)); } catch (e) {} }
  return lista.filter(u => u.rol === "docente")
              .map(u => ({id: String(u.id), n: u.nombres + " " + u.apellidos}));
}
const DOCENTES = obtenerDocentes();
const DIAS = ["Lunes","Martes","Miércoles","Jueves","Viernes","Sábado"];
const docName = id => (DOCENTES.find(d => d.id === String(id)) || {n:"Docente no disponible"}).n;


/* Colecciones compartidas con el resto del proyecto: "materias" y "disponibilidad" */
let materias = [], dispon = [], editando = null;
try {
  materias = JSON.parse(localStorage.getItem("materias") || "[]");
  dispon = JSON.parse(localStorage.getItem("disponibilidad") || "[]");
} catch (e) { /* sin almacenamiento: se usa memoria */ }
const siguienteId = () => dispon.reduce((mx, x) => Math.max(mx, x.id), 0) + 1;
const guardar = () => {
  try {
    localStorage.setItem("materias", JSON.stringify(materias));
    localStorage.setItem("disponibilidad", JSON.stringify(dispon));
  } catch (e) {}
};


function marcar(id, msg) {
  const el = $(id), er = $("e-" + id);
  er.textContent = msg;
  el.classList.toggle("bad", !!msg);
  el.classList.toggle("ok", !msg && el.value !== "");
  return !msg;
}
function aviso(box, tipo, texto) { const m = $(box); m.className = "msg " + tipo; m.textContent = texto; }
function limpiarEstado(ids) { ids.forEach(i => { $(i).classList.remove("ok", "bad"); $("e-" + i).textContent = ""; }); }
const aMin = h => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };


function llenarDocentes() {
  const opts = '<option value="">Seleccione…</option>' + DOCENTES.map(d => `<option value="${d.id}">${esc(d.n)}</option>`).join("");
  ["mDoc", "dDoc", "qDoc"].forEach(i => $(i).innerHTML = opts);
}
function llenarMateriasDe(docId) {
  const lista = materias.filter(m => String(m.doc) === String(docId));
  $("dMat").innerHTML = '<option value="">' + (docId ? (lista.length ? "Seleccione…" : "El docente no tiene materias") : "Seleccione un docente primero") + "</option>" +
    lista.map(m => `<option value="${esc(m.cod)}">${esc(m.cod)} · ${esc(m.nom)}</option>`).join("");
}

/* ---------- Validaciones: MATERIA ---------- */
const vCod = () => {
  const v = $("mCod").value.trim().toUpperCase();
  if (!v) return marcar("mCod", "El código es obligatorio.");
  if (!/^MAT-\d{3}$/.test(v)) return marcar("mCod", "Formato inválido. Use MAT-NNN (ej. MAT-001).");
  if (editando !== v && materias.some(m => m.cod === v)) return marcar("mCod", "Ya existe una materia con ese código.");
  return marcar("mCod", "");
};
const vNom = () => {
  const v = $("mNom").value.trim();
  if (!v) return marcar("mNom", "El nombre es obligatorio.");
  if (v.length < 3 || v.length > 50) return marcar("mNom", "El nombre debe tener entre 3 y 50 caracteres.");
  if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 .\-]+$/.test(v)) return marcar("mNom", "Solo se permiten letras, números, espacios, punto y guion.");
  if (!/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(v)) return marcar("mNom", "El nombre debe contener letras.");
  const cod = $("mCod").value.trim().toUpperCase();
  if (materias.some(m => m.nom.toLowerCase() === v.toLowerCase() && m.cod !== cod && m.cod !== editando)) return marcar("mNom", "Ya existe una materia con ese nombre.");
  return marcar("mNom", "");
};
const vMDoc = () => marcar("mDoc", $("mDoc").value ? "" : "Debe asignar un docente.");
const vCre = () => {
  const v = $("mCre").value.trim();
  if (v === "") return marcar("mCre", "Los créditos son obligatorios.");
  if (!/^\d+$/.test(v)) return marcar("mCre", "Ingrese un número entero.");
  if (+v < 1 || +v > 6) return marcar("mCre", "Los créditos deben estar entre 1 y 6.");
  return marcar("mCre", "");
};
const vDes = () => {
  const v = $("mDes").value.trim();
  if (!v) return marcar("mDes", "La descripción es obligatoria.");
  if (v.length < 10) return marcar("mDes", "Mínimo 10 caracteres (actual: " + v.length + ").");
  if (v.length > 200) return marcar("mDes", "Máximo 200 caracteres.");
  return marcar("mDes", "");
};

/* ---------- Validaciones: DISPONIBILIDAD ---------- */
const vDDoc = () => marcar("dDoc", $("dDoc").value ? "" : "Seleccione un docente.");
const vDMat = () => marcar("dMat", $("dMat").value ? "" : "Seleccione una materia del docente.");
const vDia = () => marcar("dDia", DIAS.includes($("dDia").value) ? "" : "Seleccione un día.");
const vIni = () => {
  const v = $("dIni").value;
  if (!v) return marcar("dIni", "La hora de inicio es obligatoria.");
  if (aMin(v) < 420 || aMin(v) > 1260) return marcar("dIni", "El inicio debe estar entre 07:00 y 21:00.");
  return marcar("dIni", "");
};
const vFin = () => {
  const v = $("dFin").value, i = $("dIni").value;
  if (!v) return marcar("dFin", "La hora de fin es obligatoria.");
  if (aMin(v) > 1260) return marcar("dFin", "El fin no puede ser después de las 21:00.");
  if (i && aMin(v) <= aMin(i)) return marcar("dFin", "La hora de fin debe ser posterior a la de inicio.");
  if (i && aMin(v) - aMin(i) < 30) return marcar("dFin", "La franja debe durar al menos 30 minutos.");
  return marcar("dFin", "");
};
function choque() {
  const d = $("dDoc").value, dia = $("dDia").value, i = aMin($("dIni").value), f = aMin($("dFin").value);
  return dispon.find(x => String(x.doc) === d && x.dia === dia && i < aMin(x.fin) && f > aMin(x.ini));
}

/* ---------- Render ---------- */
function renderMaterias() {
  $("tMat").innerHTML = materias.length ? materias.map(m => `<tr>
    <td>${esc(m.cod)}</td><td>${esc(m.nom)}</td><td>${esc(docName(m.doc))}</td><td>${m.cre}</td><td>${esc(m.des)}</td>
    <td><button class="btn btn-pequeno btn-editar" data-act="edit" data-id="${esc(m.cod)}">Editar</button>
    <button class="btn btn-pequeno btn-eliminar" data-act="delMat" data-id="${esc(m.cod)}">Eliminar</button></td></tr>`).join("")
    : '<tr><td colspan="6" class="empty">Aún no hay materias. Registra la primera arriba.</td></tr>';
}
function renderDispon() {
  const ord = [...dispon].sort((a, b) => b.id - a.id);
  $("tDis").innerHTML = ord.length ? ord.map(x => `<tr>
    <td>${esc(docName(x.doc))}</td><td>${esc(x.mat)}</td><td>${x.dia}</td><td>${x.ini} – ${x.fin}</td>
    <td><button class="btn btn-pequeno btn-eliminar" data-act="delDis" data-id="${x.id}">Eliminar</button></td></tr>`).join("")
    : '<tr><td colspan="5" class="empty">Aún no hay horarios registrados.</td></tr>';
}
function renderConsulta() {
  const d = $("qDoc").value, box = $("resQ");
  if (!d) { box.innerHTML = ""; return; }
  const ms = materias.filter(m => String(m.doc) === d), hs = dispon.filter(x => String(x.doc) === d);
  let h = `<strong>${esc(docName(d))}</strong><div class="hint">Materias: ${ms.length ? ms.map(m => esc(m.cod + " " + m.nom)).join(", ") : "ninguna asignada"}</div>`;
  if (!hs.length) h += '<div class="empty">Este docente no tiene horarios libres registrados.</div>';
  DIAS.forEach(dia => {
    const l = hs.filter(x => x.dia === dia).sort((a, b) => aMin(a.ini) - aMin(b.ini));
    if (l.length) h += `<div class="day">${dia}</div>` + l.map(x => `<span class="chip">${x.ini} – ${x.fin} · ${esc(x.mat)}</span>`).join("");
  });
  box.innerHTML = h;
}
function renderTodo() { renderMaterias(); renderDispon(); renderConsulta(); llenarMateriasDe($("dDoc").value); }

/* ---------- Eventos: MATERIA ---------- */
function resetMat() {
  $("fMat").reset(); editando = null; $("mCod").readOnly = false;
  $("btnMat").textContent = "Guardar materia"; $("cnt").textContent = "0/200";
  limpiarEstado(["mCod", "mNom", "mDoc", "mCre", "mDes"]);
}
$("mCod").addEventListener("blur", vCod); $("mNom").addEventListener("blur", vNom);
$("mDoc").addEventListener("change", vMDoc); $("mCre").addEventListener("blur", vCre);
$("mDes").addEventListener("input", () => { $("cnt").textContent = $("mDes").value.length + "/200"; });
$("mDes").addEventListener("blur", vDes);
$("clrMat").addEventListener("click", () => { resetMat(); $("msgMat").className = "msg"; });
$("fMat").addEventListener("submit", e => {
  e.preventDefault();
  const r = [vCod(), vNom(), vMDoc(), vCre(), vDes()];
  if (r.includes(false)) { aviso("msgMat", "e", "Hay datos incorrectos: corrige los campos marcados antes de guardar."); return; }
  const m = {cod: $("mCod").value.trim().toUpperCase(), nom: $("mNom").value.trim(), doc: $("mDoc").value, cre: +$("mCre").value, des: $("mDes").value.trim()};
  const accion = editando ? "actualizada" : "registrada";
  if (editando) materias = materias.map(x => x.cod === editando ? m : x); else materias.push(m);
  guardar(); renderTodo();
  aviso("msgMat", "s", `Materia ${m.cod} ${accion} correctamente (Docente: ${docName(m.doc)} | Créditos: ${m.cre}).`);
  resetMat();
});

/* ---------- Eventos: DISPONIBILIDAD ---------- */
$("dDoc").addEventListener("change", () => { vDDoc(); llenarMateriasDe($("dDoc").value); $("dMat").classList.remove("ok", "bad"); });
$("dMat").addEventListener("change", vDMat); $("dDia").addEventListener("change", vDia);
$("dIni").addEventListener("change", () => { vIni(); if ($("dFin").value) vFin(); }); $("dFin").addEventListener("change", vFin);
$("clrDis").addEventListener("click", () => { $("fDis").reset(); llenarMateriasDe(""); limpiarEstado(["dDoc", "dMat", "dDia", "dIni", "dFin"]); $("msgDis").className = "msg"; });
$("fDis").addEventListener("submit", e => {
  e.preventDefault();
  const r = [vDDoc(), vDMat(), vDia(), vIni(), vFin()];
  if (r.includes(false)) { aviso("msgDis", "e", "Hay datos incorrectos: corrige los campos marcados antes de guardar."); return; }
  const c = choque();
  if (c) { marcar("dIni", "Choque de horario: ya existe " + c.ini + " – " + c.fin + " ese día."); aviso("msgDis", "e", "El horario se cruza con otro ya registrado para este docente."); return; }
  const x = {id: siguienteId(), doc: $("dDoc").value, mat: $("dMat").value, dia: $("dDia").value, ini: $("dIni").value, fin: $("dFin").value};
  dispon.push(x); guardar(); renderTodo();
  aviso("msgDis", "s", `Disponibilidad registrada correctamente (${docName(x.doc)} | ${x.dia} ${x.ini} – ${x.fin} | ${x.mat}).`);
  $("fDis").reset(); llenarMateriasDe(""); limpiarEstado(["dDoc", "dMat", "dDia", "dIni", "dFin"]);
});

/* ---------- Consulta ---------- */
$("qDoc").addEventListener("change", () => { marcar("qDoc", $("qDoc").value ? "" : "Seleccione un docente para consultar."); renderConsulta(); });

/* ---------- Acciones de tabla (Editar / Eliminar con doble clic de confirmación) ---------- */
document.addEventListener("click", e => {
  const b = e.target.closest("button[data-act]"); if (!b) return;
  const act = b.dataset.act, id = b.dataset.id;
  if (act === "edit") {
    const m = materias.find(x => x.cod === id); if (!m) return;
    editando = m.cod; $("mCod").value = m.cod; $("mCod").readOnly = true; $("mNom").value = m.nom;
    $("mDoc").value = m.doc; $("mCre").value = m.cre; $("mDes").value = m.des; $("cnt").textContent = m.des.length + "/200";
    $("btnMat").textContent = "Actualizar materia"; limpiarEstado(["mCod", "mNom", "mDoc", "mCre", "mDes"]);
    aviso("msgMat", "s", "Editando " + m.cod + ". Modifica los campos y pulsa «Actualizar materia».");
    $("fMat").scrollIntoView({behavior: "smooth", block: "center"}); return;
  }
  if (!b.dataset.armed) {
    b.dataset.armed = "1"; b.textContent = "¿Confirmar?"; b.classList.add("arm");
    setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = "Eliminar"; b.classList.remove("arm"); } }, 3000); return;
  }
  if (act === "delMat") {
    const n = dispon.filter(x => x.mat === id).length;
    materias = materias.filter(m => m.cod !== id); dispon = dispon.filter(x => x.mat !== id);
    if (editando === id) resetMat();
    aviso("msgMat", "s", `Materia ${id} eliminada correctamente` + (n ? ` (se quitaron también ${n} horario(s) asociados).` : "."));
  } else if (act === "delDis") {
    dispon = dispon.filter(x => x.id !== +id); aviso("msgDis", "s", "Horario eliminado correctamente.");
  }
  guardar(); renderTodo();
});

llenarDocentes(); llenarMateriasDe(""); renderTodo();
if (DOCENTES.length === 0) $("avisoDocentes").hidden = false;
