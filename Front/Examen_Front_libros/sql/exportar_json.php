<?php
/**
 * Genera data/libros.json a partir de sql/schema.sql.
 *
 * Carga schema.sql en una base temporal, exporta la tabla libros a JSON
 * y borra la base temporal. No modifica biblioteca_db.
 *
 * Uso (desde la raíz del proyecto):  php sql/exportar_json.php
 */
require_once __DIR__ . '/../config/conexion.php';

$tmpDb = 'biblioteca_json_tmp';
$schema = file_get_contents(__DIR__ . '/schema.sql');
$schema = str_replace('biblioteca_db', $tmpDb, $schema);

try {
    $pdo->exec("DROP DATABASE IF EXISTS $tmpDb");
    foreach (preg_split('/;\s*\n/', $schema) as $sentencia) {
        if (trim($sentencia) !== '') {
            $pdo->exec($sentencia);
        }
    }

    $libros = $pdo->query("SELECT * FROM $tmpDb.libros ORDER BY id ASC")->fetchAll();
    $pdo->exec("DROP DATABASE $tmpDb");

    $destino = __DIR__ . '/../data/libros.json';
    if (!is_dir(dirname($destino))) {
        mkdir(dirname($destino), 0755, true);
    }
    file_put_contents(
        $destino,
        json_encode($libros, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n"
    );

    echo 'Generado data/libros.json con ' . count($libros) . " libros.\n";
} catch (PDOException $e) {
    $pdo->exec("DROP DATABASE IF EXISTS $tmpDb");
    fwrite(STDERR, 'Error: ' . $e->getMessage() . "\n");
    exit(1);
}
