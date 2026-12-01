/**
 * Modo JSON: se usa cuando no hay servidor PHP (por ejemplo, GitHub Pages).
 *
 * Los datos iniciales salen de data/libros.json, que se genera desde
 * sql/schema.sql con:  php sql/exportar_json.php
 *
 * Un sitio estático no puede escribir archivos en el servidor, así que los
 * cambios (altas, préstamos y bajas) se guardan en el localStorage del navegador.
 * Cada función devuelve lo mismo que api/libros.php para que app.js trate
 * igual los dos modos.
 */
const AlmacenJson = (function () {
  const JSON_URL = 'data/libros.json';
  const STORAGE_KEY = 'catalogo_libros_datos';

  function leer() {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  }

  function guardar(libros) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(libros));
  }

  // Carga data/libros.json la primera vez; después usa lo guardado en el navegador.
  function inicializar() {
    if (localStorage.getItem(STORAGE_KEY) !== null) {
      return $.Deferred().resolve().promise();
    }
    return $.getJSON(JSON_URL).then(guardar);
  }

  // Vuelve a los datos originales de data/libros.json.
  function restablecer() {
    localStorage.removeItem(STORAGE_KEY);
    return inicializar();
  }

  // Igual que MySQL con utf8mb4_unicode_ci: sin distinguir mayúsculas ni acentos.
  function normalizar(texto) {
    return String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }

  function compararTexto(a, b) {
    return String(a).localeCompare(String(b), 'es', { sensitivity: 'base' });
  }

  // Equivale a GET api/libros.php
  function consultar(filtros) {
    const todos = leer();
    let libros = todos.slice();
    const q = normalizar(filtros.q);

    if (q !== '') {
      libros = libros.filter(l => [l.titulo, l.autor, l.isbn].some(c => normalizar(c).includes(q)));
    }
    if (filtros.categoria && filtros.categoria !== 'Todas') {
      libros = libros.filter(l => l.categoria === filtros.categoria);
    }
    if (filtros.disponible === '1' || filtros.disponible === '0') {
      libros = libros.filter(l => Number(l.disponible) === Number(filtros.disponible));
    }

    // Reto A: mismas opciones de orden que la API
    const ordenes = {
      recientes: (a, b) => b.id - a.id,
      anio_desc: (a, b) => b.anio_publicacion - a.anio_publicacion || compararTexto(a.titulo, b.titulo),
      titulo_asc: (a, b) => compararTexto(a.titulo, b.titulo)
    };
    libros.sort(ordenes[filtros.orden] || ordenes.recientes);

    const categorias = [...new Set(todos.map(l => l.categoria))].sort(compararTexto);
    return { ok: true, total: libros.length, categorias, data: libros };
  }

  function fechaActual() {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }

  // Equivale a POST api/libros.php
  function crear(datos) {
    const requeridos = ['titulo', 'autor', 'categoria', 'anio_publicacion', 'isbn', 'editorial', 'sinopsis'];
    for (const campo of requeridos) {
      if (String(datos[campo] ?? '').trim() === '') {
        return { status: 400, ok: false, error: `El campo '${campo}' es obligatorio.` };
      }
    }

    const libros = leer();
    const isbn = datos.isbn.trim();

    // Reto B: ISBN duplicado
    if (libros.some(l => normalizar(l.isbn) === normalizar(isbn))) {
      return { status: 409, ok: false, error: `Ya existe un libro registrado con el ISBN ${isbn}.` };
    }

    const id = libros.reduce((max, l) => Math.max(max, Number(l.id)), 0) + 1;
    libros.push({
      id,
      titulo: datos.titulo.trim(),
      autor: datos.autor.trim(),
      categoria: datos.categoria.trim(),
      anio_publicacion: parseInt(datos.anio_publicacion, 10) || 0,
      isbn,
      editorial: datos.editorial.trim(),
      paginas: Math.max(1, parseInt(datos.paginas ?? 100, 10) || 0),
      sinopsis: datos.sinopsis.trim(),
      disponible: 1,
      fecha_registro: fechaActual()
    });
    guardar(libros);
    return { status: 201, ok: true, id, mensaje: 'Libro registrado.' };
  }

  // Equivale a PUT api/libros.php
  function alternarDisponible(id) {
    const libros = leer();
    const libro = libros.find(l => Number(l.id) === Number(id));
    if (libro) {
      libro.disponible = Number(libro.disponible) === 1 ? 0 : 1;
      guardar(libros);
    }
    return { ok: true, mensaje: 'Disponibilidad actualizada.' };
  }

  // Equivale a DELETE api/libros.php
  function eliminar(id) {
    guardar(leer().filter(l => Number(l.id) !== Number(id)));
    return { ok: true, mensaje: 'Libro eliminado.' };
  }

  // Reto C: mismo CSV que GET api/libros.php?formato=csv, generado en el navegador
  function exportarCsv(filtros) {
    const celda = valor => {
      const texto = String(valor ?? '');
      return /[",\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
    };
    const filas = [['ID', 'Título', 'Autor', 'Categoría', 'Año', 'ISBN', 'Editorial', 'Páginas', 'Sinopsis', 'Estado', 'Fecha de registro']];
    consultar(filtros).data.forEach(l => {
      filas.push([
        l.id, l.titulo, l.autor, l.categoria, l.anio_publicacion, l.isbn, l.editorial, l.paginas,
        l.sinopsis, Number(l.disponible) === 1 ? 'Disponible' : 'Prestado', l.fecha_registro
      ]);
    });

    const csv = '﻿' + filas.map(f => f.map(celda).join(',')).join('\n') + '\n';
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `catalogo_libros_${fechaActual().slice(0, 10)}.csv`;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(url);
  }

  return { inicializar, restablecer, consultar, crear, alternarDisponible, eliminar, exportarCsv };
})();
