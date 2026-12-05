/* =====================================================================
   MÓDULO USUARIOS - Validación del formulario con JavaScript
   Formulario: Registro / edición de usuarios
   ===================================================================== */
"use strict";

// ---------- Configuración ----------
const DOMINIO_INSTITUCIONAL = "@ug.edu.ec";   // cambia aquí si aceptan otro dominio
const CLAVE_ALMACEN = "usuarios";             // mismo nombre que usa login.html

// ---------- Expresiones regulares ----------
const REGEX_NOMBRE   = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü]+(?:[ '-][A-Za-zÁÉÍÓÚáéíóúÑñÜü]+)*$/;
const REGEX_CORREO   = /^[A-Za-z0-9._-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
const REGEX_CELULAR  = /^09\d{8}$/;
const REGEX_SOLO_NUM = /^\d+$/;
const REGEX_ESPECIAL = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü0-9 .,'-]+$/;

// ---------- Elementos y estado ----------
const form  = document.getElementById("form-usuario");
const aviso = document.getElementById("aviso");
const tocados = new Set();                    // campos que el usuario ya visitó
const idEdicion = new URLSearchParams(location.search).get("id");
const modoEdicion = idEdicion !== null;

const v = (id) => document.getElementById(id).value;
const rolActual = () => v("rol");

/* ---------------------------------------------------------------------
   Acceso a los datos (localStorage)
   --------------------------------------------------------------------- */
function leerUsuarios() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_ALMACEN)) || [];
  } catch (error) {
    return [];
  }
}

function guardarUsuarios(lista) {
  localStorage.setItem(CLAVE_ALMACEN, JSON.stringify(lista));
}

// Usuarios que cuentan para el control de duplicados (excluye al que se edita)
function otrosUsuarios() {
  return leerUsuarios().filter((u) => u.id !== idEdicion);
}

/* ---------------------------------------------------------------------
   VALIDACIONES: cada función devuelve "" si es correcto
   o el mensaje de error si no cumple la regla.
   --------------------------------------------------------------------- */

// VALIDACIÓN 1 y 2: Nombres y apellidos (obligatorio, solo letras, longitud)
function validarNombrePersona(valor, etiqueta) {
  const texto = valor.trim();
  if (texto === "")            return etiqueta + " son obligatorios.";
  if (texto.length < 2)        return etiqueta + " deben tener al menos 2 caracteres.";
  if (texto.length > 40)       return etiqueta + " no pueden superar los 40 caracteres.";
  if (/\s{2,}/.test(texto))    return "No uses espacios seguidos.";
  if (!REGEX_NOMBRE.test(texto)) return "Solo se permiten letras (sin números ni símbolos).";
  return "";
}

// VALIDACIÓN 3: Cédula ecuatoriana (10 dígitos, provincia, tercer dígito, dígito verificador)
function cedulaEsValida(cedula) {
  const coeficientes = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let producto = Number(cedula[i]) * coeficientes[i];
    if (producto > 9) producto -= 9;
    suma += producto;
  }
  const verificador = (10 - (suma % 10)) % 10;
  return verificador === Number(cedula[9]);
}

function validarCedula(valor) {
  const cedula = valor.trim();
  if (cedula === "")                 return "La cédula es obligatoria.";
  if (!REGEX_SOLO_NUM.test(cedula))  return "La cédula solo debe contener números.";
  if (cedula.length !== 10)          return "La cédula debe tener exactamente 10 dígitos (tiene " + cedula.length + ").";

  const provincia = Number(cedula.substring(0, 2));
  if ((provincia < 1 || provincia > 24) && provincia !== 30)
    return "Los dos primeros dígitos deben corresponder a una provincia (01 a 24).";
  if (Number(cedula[2]) > 5)         return "El tercer dígito de una cédula debe ser menor a 6.";
  if (!cedulaEsValida(cedula))       return "La cédula no es válida (dígito verificador incorrecto).";
  if (otrosUsuarios().some((u) => u.cedula === cedula))
    return "Ya existe un usuario registrado con esta cédula.";
  return "";
}

// VALIDACIÓN 4: Fecha de nacimiento (no futura, edad entre 16 y 90 años)
function calcularEdad(fechaTexto) {
  const hoy = new Date();
  const nacimiento = new Date(fechaTexto + "T00:00:00");
  let edad = hoy.getFullYear() - nacimiento.getFullYear();
  const mes = hoy.getMonth() - nacimiento.getMonth();
  if (mes < 0 || (mes === 0 && hoy.getDate() < nacimiento.getDate())) edad--;
  return edad;
}

function validarFechaNacimiento(valor) {
  if (valor === "") return "La fecha de nacimiento es obligatoria.";
  const fecha = new Date(valor + "T00:00:00");
  if (isNaN(fecha.getTime())) return "La fecha ingresada no es válida.";
  if (fecha > new Date())     return "La fecha de nacimiento no puede ser futura.";
  const edad = calcularEdad(valor);
  if (edad < 16)              return "Debes tener al menos 16 años (tienes " + edad + ").";
  if (edad > 90)              return "La fecha ingresada no es realista (más de 90 años).";
  return "";
}

// VALIDACIÓN 5: Correo institucional (formato, dominio y duplicado)
function validarCorreo(valor) {
  const correo = valor.trim().toLowerCase();
  if (correo === "")            return "El correo es obligatorio.";
  if (/\s/.test(correo))        return "El correo no debe contener espacios.";
  if (!REGEX_CORREO.test(correo)) return "Formato inválido. Ejemplo: usuario" + DOMINIO_INSTITUCIONAL;
  if (!correo.endsWith(DOMINIO_INSTITUCIONAL))
    return "Debe ser un correo institucional que termine en " + DOMINIO_INSTITUCIONAL + ".";
  if (otrosUsuarios().some((u) => u.correo === correo))
    return "Ya existe un usuario registrado con este correo.";
  return "";
}

// VALIDACIÓN 6: Celular ecuatoriano (10 dígitos, empieza con 09)
function validarCelular(valor) {
  const celular = valor.trim();
  if (celular === "")                 return "El celular es obligatorio.";
  if (!REGEX_SOLO_NUM.test(celular))  return "El celular solo debe contener números.";
  if (!REGEX_CELULAR.test(celular))   return "Debe tener 10 dígitos y empezar con 09.";
  return "";
}

// VALIDACIÓN 7: Rol (obligatorio, solo valores permitidos)
function validarRol(valor) {
  if (valor === "") return "Selecciona un rol.";
  if (valor !== "estudiante" && valor !== "docente") return "El rol seleccionado no es válido.";
  return "";
}

// VALIDACIÓN 8: Campos que dependen del rol (carrera y nivel / especialidad)
function validarCarrera(valor) {
  return valor === "" ? "Selecciona la carrera del estudiante." : "";
}

function validarNivel(valor) {
  const nivel = valor.trim();
  if (nivel === "")                 return "El nivel es obligatorio.";
  if (!REGEX_SOLO_NUM.test(nivel))  return "El nivel debe ser un número entero.";
  if (Number(nivel) < 1 || Number(nivel) > 10) return "El nivel debe estar entre 1 y 10.";
  return "";
}

function validarEspecialidad(valor) {
  const texto = valor.trim();
  if (texto === "")               return "La especialidad es obligatoria para los docentes.";
  if (texto.length < 3)           return "La especialidad debe tener al menos 3 caracteres.";
  if (texto.length > 60)          return "La especialidad no puede superar los 60 caracteres.";
  if (!REGEX_ESPECIAL.test(texto)) return "La especialidad contiene caracteres no permitidos.";
  return "";
}

// VALIDACIÓN 9: Contraseña segura (longitud, mayúscula, minúscula, número, símbolo)
function validarClave(valor) {
  if (valor === "") return modoEdicion ? "" : "La contraseña es obligatoria.";
  if (/\s/.test(valor)) return "La contraseña no debe contener espacios.";

  const faltan = [];
  if (valor.length < 8)           faltan.push("mínimo 8 caracteres");
  if (!/[A-Z]/.test(valor))       faltan.push("una mayúscula");
  if (!/[a-z]/.test(valor))       faltan.push("una minúscula");
  if (!/\d/.test(valor))          faltan.push("un número");
  if (!/[^A-Za-z0-9]/.test(valor)) faltan.push("un símbolo (@, #, $, !, ...)");
  if (faltan.length > 0) return "Falta: " + faltan.join(", ") + ".";

  const cedula = v("cedula").trim();
  const nombreCorreo = v("correo").split("@")[0].toLowerCase();
  if (cedula.length === 10 && valor.includes(cedula))
    return "La contraseña no debe contener tu número de cédula.";
  if (nombreCorreo.length >= 4 && valor.toLowerCase().includes(nombreCorreo))
    return "La contraseña no debe contener el nombre de tu correo.";
  return "";
}

// VALIDACIÓN 10: Confirmación de contraseña (debe coincidir)
function validarConfirmacion(valor) {
  const clave = v("clave");
  if (clave === "" && valor === "") return modoEdicion ? "" : "Debes confirmar la contraseña.";
  if (valor === "")                 return "Debes confirmar la contraseña.";
  if (valor !== clave)              return "Las contraseñas no coinciden.";
  return "";
}

// VALIDACIÓN 11: Términos y condiciones
function validarTerminos() {
  return document.getElementById("terminos").checked
    ? "" : "Debes aceptar los términos y condiciones.";
}

/* ---------------------------------------------------------------------
   Tabla de validadores y utilidades de pantalla
   --------------------------------------------------------------------- */
const validadores = {
  nombres:         () => validarNombrePersona(v("nombres"), "Los nombres"),
  apellidos:       () => validarNombrePersona(v("apellidos"), "Los apellidos"),
  cedula:          () => validarCedula(v("cedula")),
  fechaNacimiento: () => validarFechaNacimiento(v("fechaNacimiento")),
  correo:          () => validarCorreo(v("correo")),
  celular:         () => validarCelular(v("celular")),
  rol:             () => validarRol(v("rol")),
  carrera:         () => validarCarrera(v("carrera")),
  nivel:           () => validarNivel(v("nivel")),
  especialidad:    () => validarEspecialidad(v("especialidad")),
  clave:           () => validarClave(v("clave")),
  confirmarClave:  () => validarConfirmacion(v("confirmarClave")),
  terminos:        () => validarTerminos()
};

// Campos que se validan según el rol elegido
function camposActivos() {
  return Object.keys(validadores).filter((id) => {
    if (id === "carrera" || id === "nivel") return rolActual() === "estudiante";
    if (id === "especialidad")              return rolActual() === "docente";
    return true;
  });
}

function mostrarEstado(id, mensaje) {
  const campo  = document.getElementById(id);
  const salida = document.getElementById("msg-" + id);
  const correcto = mensaje === "";
  campo.classList.toggle("invalido", !correcto);
  campo.classList.toggle("valido", correcto);
  campo.setAttribute("aria-invalid", correcto ? "false" : "true");
  salida.textContent = correcto ? "Correcto" : "" + mensaje;
  salida.className = "mensaje " + (correcto ? "mensaje-ok" : "mensaje-error");
}

function limpiarEstado(id) {
  const campo = document.getElementById(id);
  campo.classList.remove("invalido", "valido");
  campo.removeAttribute("aria-invalid");
  const salida = document.getElementById("msg-" + id);
  salida.textContent = "";
  salida.className = "mensaje";
  tocados.delete(id);
}

function validarCampo(id) {
  const mensaje = validadores[id]();
  mostrarEstado(id, mensaje);
  return mensaje === "";
}

function mostrarAviso(tipo, texto) {
  aviso.textContent = texto;
  aviso.className = "aviso " + (tipo === "ok" ? "aviso-ok" : "aviso-error");
  aviso.hidden = false;
  aviso.scrollIntoView({ behavior: "smooth", block: "center" });
}

function ocultarAviso() {
  aviso.hidden = true;
}

/* ---------------------------------------------------------------------
   EVENTOS
   --------------------------------------------------------------------- */
// Validación en vivo: al salir del campo (blur) y mientras escribe (input/change)
Object.keys(validadores).forEach((id) => {
  const campo = document.getElementById(id);
  const esLista = campo.tagName === "SELECT" || campo.type === "checkbox";

  if (!esLista) {
    campo.addEventListener("blur", () => {
      tocados.add(id);
      validarCampo(id);
    });
  }
  campo.addEventListener(esLista ? "change" : "input", () => {
    if (esLista) tocados.add(id);
    if (tocados.has(id)) validarCampo(id);

    // Reglas que dependen de otros campos
    if ((id === "cedula" || id === "correo") && tocados.has("clave")) validarCampo("clave");
    if (id === "clave" && tocados.has("confirmarClave")) validarCampo("confirmarClave");
  });
});

// Mostrar u ocultar los campos según el rol
function actualizarBloquesPorRol() {
  const esEstudiante = rolActual() === "estudiante";
  const esDocente    = rolActual() === "docente";
  document.getElementById("bloque-estudiante").hidden = !esEstudiante;
  document.getElementById("bloque-docente").hidden    = !esDocente;
  if (!esEstudiante) { limpiarEstado("carrera"); limpiarEstado("nivel"); }
  if (!esDocente)    { limpiarEstado("especialidad"); }
}
document.getElementById("rol").addEventListener("change", actualizarBloquesPorRol);

// Solo permite escribir números en cédula, celular y nivel
["cedula", "celular", "nivel"].forEach((id) => {
  document.getElementById(id).addEventListener("input", (e) => {
    e.target.value = e.target.value.replace(/\D/g, "");
  });
});

// ENVÍO del formulario: se bloquea si hay errores
form.addEventListener("submit", (e) => {
  e.preventDefault();
  ocultarAviso();

  let errores = 0;
  let primerError = null;
  camposActivos().forEach((id) => {
    tocados.add(id);
    if (!validarCampo(id)) {
      errores++;
      if (primerError === null) primerError = id;
    }
  });

  if (errores > 0) {
    mostrarAviso("error", "⚠️ El formulario tiene " + errores +
      (errores === 1 ? " campo incorrecto." : " campos incorrectos.") + " Corrígelos para continuar.");
    document.getElementById(primerError).focus();
    return;
  }
  guardarFormulario();
});

/* ---------------------------------------------------------------------
   Guardado (cuando todo es válido)
   --------------------------------------------------------------------- */
function guardarFormulario() {
  const usuarios = leerUsuarios();
  const esEstudiante = rolActual() === "estudiante";

  const datos = {
    nombres:         v("nombres").trim().replace(/\s+/g, " "),
    apellidos:       v("apellidos").trim().replace(/\s+/g, " "),
    cedula:          v("cedula").trim(),
    fechaNacimiento: v("fechaNacimiento"),
    correo:          v("correo").trim().toLowerCase(),
    celular:         v("celular").trim(),
    rol:             rolActual(),
    carrera:         esEstudiante ? v("carrera") : "",
    nivel:           esEstudiante ? Number(v("nivel")) : "",
    especialidad:    esEstudiante ? "" : v("especialidad").trim()
  };

  if (modoEdicion) {
    const indice = usuarios.findIndex((u) => u.id === idEdicion);
    datos.id = idEdicion;
    datos.clave = v("clave") !== "" ? v("clave") : usuarios[indice].clave;
    usuarios[indice] = datos;
    guardarUsuarios(usuarios);
    mostrarAviso("ok", "Usuario actualizado correctamente. Volviendo al listado...");
    setTimeout(() => { location.href = "index.html"; }, 1600);
    return;
  }

  datos.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  datos.clave = v("clave");
  usuarios.push(datos);
  guardarUsuarios(usuarios);

  mostrarAviso("ok", "Usuario registrado correctamente: " + datos.nombres + " " + datos.apellidos + ".");
  form.reset();
  Object.keys(validadores).forEach(limpiarEstado);
  actualizarBloquesPorRol();
}

/* ---------------------------------------------------------------------
   Modo edición: carga los datos del usuario en el formulario
   --------------------------------------------------------------------- */
function cargarUsuarioParaEditar() {
  const usuario = leerUsuarios().find((u) => u.id === idEdicion);
  if (!usuario) {
    mostrarAviso("error", "⚠️ No se encontró el usuario que intentas editar.");
    form.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
    return;
  }
  document.getElementById("titulo-formulario").textContent = "Editar usuario";
  ["nombres", "apellidos", "cedula", "fechaNacimiento", "correo", "celular",
   "rol", "carrera", "nivel", "especialidad"].forEach((id) => {
    document.getElementById(id).value = usuario[id] || "";
  });
  actualizarBloquesPorRol();
  document.getElementById("terminos").checked = true;
  document.getElementById("clave").placeholder = "Déjala en blanco para conservarla";
  document.getElementById("ayuda-clave").textContent =
    "Si no quieres cambiar la contraseña, deja ambos campos vacíos.";
}

if (modoEdicion) cargarUsuarioParaEditar();
