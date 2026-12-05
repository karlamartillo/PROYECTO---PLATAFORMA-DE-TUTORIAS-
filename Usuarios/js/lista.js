/* =====================================================================
   MÓDULO USUARIOS - Listado (Leer / Eliminar)
   ===================================================================== */
"use strict";

const CLAVE_ALMACEN = "usuarios";
const cuerpoTabla = document.getElementById("tabla-usuarios");
const cajaBuscar  = document.getElementById("buscar");
const contador    = document.getElementById("contador");
const avisoLista  = document.getElementById("aviso-lista");

function leerUsuarios() {
  let lista;
  try {
    lista = JSON.parse(localStorage.getItem(CLAVE_ALMACEN)) || [];
  } catch (error) {
    return [];
  }

  // Las cuentas creadas desde registro.html no traían id: se les asigna uno
  let huboCambios = false;
  lista.forEach((u) => {
    if (!u.id) {
      u.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      huboCambios = true;
    }
  });
  if (huboCambios) localStorage.setItem(CLAVE_ALMACEN, JSON.stringify(lista));

  return lista;
}

function mostrarAvisoLista(tipo, texto) {
  avisoLista.textContent = texto;
  avisoLista.className = "aviso " + (tipo === "ok" ? "aviso-ok" : "aviso-error");
  avisoLista.hidden = false;
}

function crearCelda(texto) {
  const td = document.createElement("td");
  td.textContent = texto;
  return td;
}

function dibujarTabla() {
  const filtro = cajaBuscar.value.trim().toLowerCase();
  const todos = leerUsuarios();
  contador.textContent = todos.length;

  const usuarios = todos.filter((u) =>
    (u.nombres + " " + u.apellidos + " " + u.cedula + " " + u.correo).toLowerCase().includes(filtro)
  );

  cuerpoTabla.innerHTML = "";

  if (usuarios.length === 0) {
    const fila = document.createElement("tr");
    const celda = crearCelda(todos.length === 0
      ? "Aún no hay usuarios registrados. Usa el botón «Nuevo usuario»."
      : "No se encontraron usuarios con esa búsqueda.");
    celda.colSpan = 6;
    celda.className = "vacio";
    fila.appendChild(celda);
    cuerpoTabla.appendChild(fila);
    return;
  }

  usuarios.forEach((u, i) => {
    const fila = document.createElement("tr");
    fila.appendChild(crearCelda(i + 1));
    fila.appendChild(crearCelda(u.nombres + " " + u.apellidos));
    fila.appendChild(crearCelda(u.cedula || "—"));
    fila.appendChild(crearCelda(u.correo));

    const celdaRol = document.createElement("td");
    const etiqueta = document.createElement("span");
    etiqueta.className = "rol-etiqueta";
    etiqueta.textContent = u.rol === "docente" ? "Docente" : "Estudiante";
    celdaRol.appendChild(etiqueta);
    fila.appendChild(celdaRol);

    const celdaAcciones = document.createElement("td");
    const contenedor = document.createElement("div");
    contenedor.className = "acciones";

    const editar = document.createElement("a");
    editar.className = "btn btn-pequeno btn-editar";
    editar.textContent = "Editar";
    editar.href = "formulario.html?id=" + encodeURIComponent(u.id);

    const eliminar = document.createElement("button");
    eliminar.type = "button";
    eliminar.className = "btn btn-pequeno btn-eliminar";
    eliminar.textContent = "Eliminar";
    eliminar.addEventListener("click", () => eliminarUsuario(u));

    contenedor.appendChild(editar);
    contenedor.appendChild(eliminar);
    celdaAcciones.appendChild(contenedor);
    fila.appendChild(celdaAcciones);
    cuerpoTabla.appendChild(fila);
  });
}

function eliminarUsuario(usuario) {
  const mensaje = "¿Seguro que deseas eliminar a " + usuario.nombres + " " + usuario.apellidos + "?\nEsta acción no se puede deshacer.";
  if (!confirm(mensaje)) return;

  const restantes = leerUsuarios().filter((u) => u.id !== usuario.id);
  localStorage.setItem(CLAVE_ALMACEN, JSON.stringify(restantes));
  mostrarAvisoLista("ok", "✅ Usuario eliminado correctamente.");
  dibujarTabla();
}

cajaBuscar.addEventListener("input", dibujarTabla);
dibujarTabla();
