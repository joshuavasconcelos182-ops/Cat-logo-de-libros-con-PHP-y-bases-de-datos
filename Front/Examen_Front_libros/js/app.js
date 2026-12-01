$(document).ready(function () {
  const API_URL = 'api/libros.php';
  let librosCache = [];
  let timerBusqueda = null;
  // false: API PHP + MySQL. true: sin PHP (GitHub Pages), usa data/libros.json (js/almacen-json.js)
  let modoJson = false;

  function escaparHtml(texto) {
    return $('<div>').text(texto ?? '').html();
  }

  function obtenerFiltros() {
    return {
      q: $('#busqueda').val().trim(),
      categoria: $('#filtroCategoria').val(),
      disponible: $('#filtroDisponible').val(),
      orden: $('#ordenamiento').val()
    };
  }

  function mostrarResultado(res) {
    if (!res.ok) return;
    librosCache = res.data;
    poblarCategorias(res.categorias);
    renderizarCatalogo(res.data);
    const origen = modoJson ? ' · modo JSON (cambios guardados en este navegador)' : '';
    $('#contadorResultados').text(`Mostrando ${res.total} libro(s)${origen}`);
  }

  // Sin PHP en el servidor: se cambia a data/libros.json
  function activarModoJson() {
    modoJson = true;
    $('#btnRestablecer').removeClass('hidden');
    AlmacenJson.inicializar()
      .then(cargarLibros)
      .fail(function () {
        $('#contadorResultados').text('Error al consultar el catálogo.');
      });
  }

  function cargarLibros() {
    const params = obtenerFiltros();

    if (modoJson) {
      mostrarResultado(AlmacenJson.consultar(params));
      return;
    }

    $.ajax({
      url: API_URL,
      method: 'GET',
      data: params,
      dataType: 'json',
      success: mostrarResultado,
      error: function (xhr) {
        // Si la API respondió JSON, PHP funciona y el error es real (por ejemplo, MySQL apagado).
        // Si no (GitHub Pages devuelve el código PHP o un 404/405), no hay PHP: usar el JSON.
        if (xhr.responseJSON) {
          $('#contadorResultados').text('Error al consultar el catálogo.');
        } else {
          activarModoJson();
        }
      }
    });
  }

  function poblarCategorias(categorias) {
    const select = $('#filtroCategoria');
    const seleccionActual = select.val();
    select.find('option:not(:first)').remove();
    categorias.forEach(cat => {
      select.append(`<option value="${escaparHtml(cat)}">${escaparHtml(cat)}</option>`);
    });
    if (categorias.includes(seleccionActual)) {
      select.val(seleccionActual);
    }
  }

  function renderizarCatalogo(libros) {
    const grid = $('#catalogoGrid');
    grid.empty();

    if (libros.length === 0) {
      grid.html('<div class="empty-state">No se encontraron libros con los filtros aplicados.</div>');
      return;
    }

    libros.forEach(libro => {
      const disponible = Number(libro.disponible) === 1;
      const badgeClass = disponible ? 'ok' : 'off';
      const badgeText = disponible ? 'Disponible' : 'Prestado';
      const toggleText = disponible ? 'Marcar prestado' : 'Marcar disponible';

      const card = `
        <article class="book-card">
          <div>
            <div class="book-header">
              <span class="book-cat">${escaparHtml(libro.categoria)}</span>
              <span class="badge ${badgeClass}">${badgeText}</span>
            </div>
            <h3 class="book-title">${escaparHtml(libro.titulo)}</h3>
            <p class="book-author">${escaparHtml(libro.autor)} (${escaparHtml(libro.anio_publicacion)})</p>
            <p class="book-meta">Editorial: ${escaparHtml(libro.editorial)} · ISBN: ${escaparHtml(libro.isbn)}</p>
          </div>
          <div class="book-actions">
            <button class="btn btn-secondary btn-sm btn-detalle" data-id="${libro.id}">Sinopsis</button>
            <button class="btn btn-primary btn-sm btn-toggle" data-id="${libro.id}">${toggleText}</button>
            <button class="btn btn-danger btn-sm btn-eliminar" data-id="${libro.id}">Eliminar</button>
          </div>
        </article>`;
      grid.append(card);
    });
  }

  // Eventos de filtrado
  $('#busqueda').on('keyup', function () {
    clearTimeout(timerBusqueda);
    timerBusqueda = setTimeout(cargarLibros, 300);
  });
  $('#filtroCategoria, #filtroDisponible, #ordenamiento').on('change', cargarLibros);

  // Reto C: exportar a CSV los libros con los filtros actuales
  $('#btnExportarCsv').on('click', function () {
    if (modoJson) {
      AlmacenJson.exportarCsv(obtenerFiltros());
      return;
    }
    const params = $.param({ ...obtenerFiltros(), formato: 'csv' });
    window.location.href = `${API_URL}?${params}`;
  });

  // Modo JSON: volver a los datos originales de data/libros.json
  $('#btnRestablecer').on('click', function () {
    if (!confirm('¿Restablecer el catálogo a los datos originales? Se perderán los cambios hechos en este navegador.')) return;
    AlmacenJson.restablecer().then(cargarLibros);
  });

  // Modales
  $('#btnAbrirModal').on('click', () => $('#modalLibro').removeClass('hidden'));
  $('[data-close]').on('click', function () {
    $('#' + $(this).data('close')).addClass('hidden');
  });

  // Registrar nuevo libro
  $('#formLibro').on('submit', function (e) {
    e.preventDefault();
    const datos = {};
    $(this).serializeArray().forEach(item => { datos[item.name] = item.value; });

    if (modoJson) {
      const res = AlmacenJson.crear(datos);
      if (!res.ok) {
        alert(res.error);
        return;
      }
      $('#formLibro')[0].reset();
      $('#modalLibro').addClass('hidden');
      cargarLibros();
      return;
    }

    $.ajax({
      url: API_URL,
      method: 'POST',
      contentType: 'application/json',
      data: JSON.stringify(datos),
      dataType: 'json',
      success: function () {
        $('#formLibro')[0].reset();
        $('#modalLibro').addClass('hidden');
        cargarLibros();
      },
      error: function (xhr) {
        const msg = xhr.responseJSON?.error || 'No se pudo guardar el libro.';
        alert(msg);
      }
    });
  });

  // Ver sinopsis en modal
  $(document).on('click', '.btn-detalle', function () {
    const id = Number($(this).data('id'));
    const libro = librosCache.find(l => Number(l.id) === id);
    if (!libro) return;
    $('#detalleTitulo').text(libro.titulo);
    $('#detalleMeta').text(`${libro.autor} · ${libro.editorial} (${libro.anio_publicacion}) · ${libro.paginas} págs.`);
    $('#detalleSinopsis').text(libro.sinopsis);
    $('#modalDetalle').removeClass('hidden');
  });

  // Cambiar disponibilidad
  $(document).on('click', '.btn-toggle', function () {
    const id = $(this).data('id');
    if (modoJson) {
      AlmacenJson.alternarDisponible(id);
      cargarLibros();
      return;
    }
    $.ajax({
      url: API_URL,
      method: 'PUT',
      contentType: 'application/json',
      data: JSON.stringify({ id }),
      success: cargarLibros
    });
  });

  // Eliminar libro
  $(document).on('click', '.btn-eliminar', function () {
    const id = $(this).data('id');
    if (!confirm('¿Desea eliminar este libro del catálogo?')) return;
    if (modoJson) {
      AlmacenJson.eliminar(id);
      cargarLibros();
      return;
    }
    $.ajax({
      url: `${API_URL}?id=${id}`,
      method: 'DELETE',
      success: cargarLibros
    });
  });

  cargarLibros();
});
