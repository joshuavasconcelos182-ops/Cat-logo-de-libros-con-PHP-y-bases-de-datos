# Cat-logo-de-libros-con-PHP-y-bases-de-datos
# Catálogo de Libros

Aplicación web full-stack para consultar, filtrar, registrar, cambiar la disponibilidad y eliminar libros sin recargar la página. Corresponde al **Laboratorio Práctico: Catálogo de Libros con HTML, CSS, jQuery, PHP y MySQL**.

## Stack tecnológico

| Capa | Tecnología |
|------|------------|
| Frontend | HTML5, CSS3 (variables y CSS Grid), jQuery 3.7.1 |
| Backend | PHP 8.x con PDO |
| Base de datos | MySQL / MariaDB (`utf8mb4`) |
| Comunicación | AJAX + API REST en JSON |

## Estructura del proyecto

```
./  (raíz del proyecto)
├── README.md           # Esta documentación
├── index.html          # Interfaz: barra superior, filtros, grid y modales
├── css/
│   └── styles.css      # Estilos responsivos
├── js/
│   ├── app.js          # Lógica del cliente con jQuery y AJAX
│   └── almacen-json.js # Modo JSON para hosting sin PHP (GitHub Pages)
├── data/
│   └── libros.json     # Datos iniciales generados desde sql/schema.sql
├── config/
│   └── conexion.php    # Conexión PDO a MySQL
├── api/
│   └── libros.php      # API REST (GET, POST, PUT, DELETE)
└── sql/
    ├── schema.sql        # Base de datos, tabla y 8 registros iniciales
    └── exportar_json.php # Genera data/libros.json desde schema.sql
```

## Instalación y ejecución

### 1. Crear la base de datos

Ejecute el script en phpMyAdmin o desde la consola:

```bash
mysql -u root -p --default-character-set=utf8mb4 < sql/schema.sql
```

Esto crea la base `biblioteca_db`, la tabla `libros` y 8 libros de prueba.

### 2. Configurar la conexión

Revise las credenciales en `config/conexion.php`:

```php
$host = '127.0.0.1';
$db   = 'biblioteca_db';
$user = 'root';
$pass = ''; // 'root' en MAMP
```

### 3. Levantar el servidor

**Opción A: XAMPP / MAMP / Laragon.** Copie el contenido del proyecto a `htdocs/catalogo_libros/` y abra:

```
http://localhost/catalogo_libros/
```

**Opción B: servidor integrado de PHP.** Desde la carpeta del proyecto:

```bash
php -S localhost:8000
```

Luego abra `http://localhost:8000/`.

## Publicación en GitHub Pages (modo JSON)

GitHub Pages solo sirve archivos estáticos: no ejecuta PHP ni tiene MySQL. Por eso la app tiene dos modos y elige uno sola al cargar:

| Dónde se abre | Modo | Origen de los datos | Dónde se guardan los cambios |
|---------------|------|---------------------|------------------------------|
| XAMPP o `php -S` | API PHP | MySQL (`biblioteca_db`) | MySQL |
| GitHub Pages | JSON | `data/libros.json` | `localStorage` del navegador |

- **Cómo decide:** `app.js` intenta primero la API. Si la respuesta no es JSON (GitHub Pages devuelve el código PHP como texto), cambia al modo JSON. Si la API sí responde JSON con un error, por ejemplo con MySQL apagado, muestra el error y no cambia de modo.
- **Funciones:** en modo JSON todo funciona igual: filtros, orden (Reto A), ISBN duplicado (Reto B), CSV (Reto C), alta, préstamo y borrado. La lógica está en `js/almacen-json.js` y devuelve las mismas respuestas que `api/libros.php`.
- **Límites:** un sitio estático no puede escribir archivos, así que los cambios quedan solo en el navegador de cada persona. El contador muestra "modo JSON" y aparece el botón **Restablecer datos** para volver a los 8 libros originales.

### Relación entre `data/libros.json` y `schema.sql`

`data/libros.json` no se edita a mano: se genera desde `sql/schema.sql`. Si cambia el SQL, vuelva a generarlo:

```bash
php sql/exportar_json.php
```

El script carga `schema.sql` en una base temporal (`biblioteca_json_tmp`), exporta la tabla `libros` a JSON y borra la base temporal. No modifica `biblioteca_db`.

## Base de datos

**Base:** `biblioteca_db` · **Tabla:** `libros`

| Campo | Tipo | Restricciones |
|-------|------|---------------|
| `id` | INT | PK, AUTO_INCREMENT |
| `titulo` | VARCHAR(180) | NOT NULL |
| `autor` | VARCHAR(120) | NOT NULL |
| `categoria` | VARCHAR(60) | NOT NULL |
| `anio_publicacion` | SMALLINT | NOT NULL |
| `isbn` | VARCHAR(20) | NOT NULL, UNIQUE |
| `editorial` | VARCHAR(100) | NOT NULL |
| `paginas` | SMALLINT | NOT NULL, DEFAULT 100 |
| `sinopsis` | TEXT | NOT NULL |
| `disponible` | TINYINT(1) | NOT NULL, DEFAULT 1 (1 = disponible, 0 = prestado) |
| `fecha_registro` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |

## API REST: `api/libros.php`

Todas las respuestas son JSON con un campo `ok` (`true` o `false`). En caso de error incluyen `error` con el mensaje.

### GET: listar y filtrar

```
GET api/libros.php?q=martin&categoria=Algoritmos&disponible=1
```

| Parámetro | Descripción |
|-----------|-------------|
| `q` | Busca en título, autor o ISBN (coincidencia parcial) |
| `categoria` | Categoría exacta (`Todas` o vacío no filtra) |
| `disponible` | `1` disponibles, `0` prestados, vacío todos |
| `orden` | `recientes` (por defecto), `anio_desc` o `titulo_asc` (Reto A) |
| `formato` | `csv` descarga el resultado como archivo CSV (Reto C) |

Respuesta:

```json
{
  "ok": true,
  "total": 8,
  "categorias": ["Algoritmos", "Bases de Datos", "..."],
  "data": [ { "id": 8, "titulo": "Cien años de soledad", "...": "..." } ]
}
```

### POST: registrar un libro

```
POST api/libros.php
Content-Type: application/json
```

```json
{
  "titulo": "Clean Architecture",
  "autor": "Robert C. Martin",
  "categoria": "Ingeniería de Software",
  "anio_publicacion": 2017,
  "isbn": "978-0134494166",
  "editorial": "Prentice Hall",
  "paginas": 432,
  "sinopsis": "Principios de arquitectura de software."
}
```

- Campos obligatorios: todos excepto `paginas` (por defecto 100).
- Éxito: **201** `{"ok": true, "id": "9", "mensaje": "Libro registrado."}`
- Campo vacío: **400** `{"ok": false, "error": "El campo 'titulo' es obligatorio."}`
- ISBN repetido: **409** `{"ok": false, "error": "Ya existe un libro registrado con el ISBN 978-0132350884."}` (Reto B)

### PUT: cambiar disponibilidad

```
PUT api/libros.php
Content-Type: application/json

{ "id": 3 }
```

Alterna `disponible` entre 1 y 0. Respuesta: `{"ok": true, "mensaje": "Disponibilidad actualizada."}`

### DELETE: eliminar un libro

```
DELETE api/libros.php?id=3
```

Respuesta: `{"ok": true, "mensaje": "Libro eliminado."}`

### Códigos de estado

| Código | Significado |
|--------|-------------|
| 200 | Operación correcta |
| 201 | Libro creado |
| 400 | Datos faltantes o ID inválido |
| 405 | Método HTTP no permitido |
| 409 | ISBN ya registrado |
| 500 | Error de conexión o de base de datos |

## Funcionalidades del frontend (`js/app.js`)

- **Carga inicial por AJAX:** muestra todos los libros y llena el selector de categorías con lo que devuelve la API.
- **Búsqueda en tiempo real con debounce:** espera 300 ms después de la última tecla antes de consultar.
- **Filtros combinados:** búsqueda, categoría, estado y orden se aplican juntos.
- **Exportar CSV:** descarga los libros que se están mostrando, con los filtros y el orden actuales.
- **Registro:** modal con formulario que envía JSON por POST y refresca el catálogo.
- **Sinopsis:** modal de detalle que usa los datos ya cargados (sin nueva petición).
- **Cambio de estado y borrado:** botones en cada tarjeta, con confirmación antes de eliminar.
- **Delegación de eventos:** `$(document).on(...)` para los botones creados dinámicamente.

## Retos de extensión

### Reto A: ordenamiento dinámico

- **Interfaz:** selector "Ordenar por" en la barra de filtros (Más recientes, Año descendente, Título A–Z).
- **API:** el parámetro `orden` se busca en una lista blanca de cláusulas `ORDER BY`. Un valor desconocido usa el orden por defecto, así que nunca se concatena texto del usuario en el SQL.

### Reto B: control de duplicados

- Antes de insertar, `POST` consulta si el ISBN ya existe con una sentencia preparada.
- Si existe, responde **HTTP 409** con un mensaje amigable, que el formulario muestra en un `alert`.

### Reto C: exportación CSV

- **Interfaz:** botón "Exportar CSV" junto al contador de resultados.
- **API:** `GET api/libros.php?formato=csv` reutiliza los mismos filtros y orden del listado y devuelve un archivo `catalogo_libros_AAAA-MM-DD.csv`.
- El archivo empieza con BOM UTF-8 para que Excel muestre bien los acentos, y el estado se escribe como "Disponible" o "Prestado".

## Seguridad

- **Inyección SQL:** todas las consultas con datos del usuario usan sentencias preparadas PDO, con `ATTR_EMULATE_PREPARES` desactivado.
- **XSS:** los datos se escapan con `escaparHtml()` antes de insertarlos en el HTML, y los modales usan `.text()`.
- **Errores:** las fallas de conexión devuelven JSON con código 500 sin mostrar credenciales.

## Notas sobre el código de la guía

1. **Búsqueda (`api/libros.php`):** la guía usa el marcador `:q` tres veces en la misma consulta. Con `ATTR_EMULATE_PREPARES => false`, MySQL lo rechaza (`SQLSTATE[HY093]: Invalid parameter number`) y el buscador no funciona. Se cambió a `:q1`, `:q2` y `:q3` con el mismo valor.
2. **`sql/schema.sql`:** en el PDF algunos textos del `INSERT` aparecen partidos en dos renglones por el ancho de la página. Se escribió cada registro en una sola línea para que las categorías no queden con saltos de línea (por ejemplo, "Bases de Datos").

## Checklist de verificación

- [x] Carga AJAX: muestra los 8 libros y llena el selector de categorías.
- [x] Búsqueda y filtros: por título, autor o ISBN, en tiempo real y sin recargar.
- [x] Alta de registros: valida campos vacíos, guarda en MySQL y aparece al instante.
- [x] Actualización: el botón cambia entre Disponible y Prestado en la base de datos.
- [ ] Diseño responsivo: revisar manualmente en 375 px (móvil) y 1200 px (escritorio).
- [x] Reto A: ordenamiento por año descendente y título A–Z.
- [x] Reto B: ISBN duplicado rechazado con HTTP 409.
- [x] Reto C: exportación CSV de los libros filtrados.
