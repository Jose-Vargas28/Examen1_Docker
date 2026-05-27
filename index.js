import mysql from 'mysql2/promise';
import express from 'express';

const app = express();
const port = 8085;
const db = await mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: 'root',
  database: 'cine',
  waitForConnections: true,
  connectionLimit: 5,
});

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

const tpl = (peliculas, query, message) => `
  <!DOCTYPE html>
  <html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Películas</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 16px; color: #111; }
      main { max-width: 900px; margin: auto; }
      input, button { padding: 8px; margin: 4px 0; border: 1px solid #999; border-radius: 4px; }
      button { cursor: pointer; }
      table { width: 100%; border-collapse: collapse; margin-top: 16px; }
      th, td { border: 1px solid #ccc; padding: 8px; }
      th { background: #eee; }
      form.inline { display: inline; }
    </style>
  </head>
  <body>
    <main>
      <h1>Películas</h1>
      ${message ? `<p>${message}</p>` : ''}

      <form action="/" method="get">
        <input name="q" placeholder="Buscar por título, director o género" value="${query}" />
        <button>Buscar</button>
      </form>

      <form action="/peliculas" method="post">
        <input name="titulo" placeholder="Título" required />
        <input name="director" placeholder="Director" required />
        <input name="anio" type="number" min="1800" max="2100" placeholder="Año" required />
        <input name="genero" placeholder="Género" required />
        <button>Crear</button>
      </form>

      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Título</th>
            <th>Director</th>
            <th>Año</th>
            <th>Género</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${peliculas
            .map(
              (p) => `
            <tr>
              <td>${p.id}</td>
              <td>
                <form id="u${p.id}" action="/peliculas/${p.id}/actualizar" method="post">
                  <input name="titulo" value="${p.titulo ?? ''}" required />
              </td>
              <td><input name="director" value="${p.director ?? ''}" required /></td>
              <td><input name="anio" type="number" min="1800" max="2100" value="${p.anio ?? ''}" required /></td>
              <td><input name="genero" value="${p.genero ?? ''}" required /></td>
              <td>
                  <button type="submit" form="u${p.id}">Guardar</button>
                </form>
                <form class="inline" id="d${p.id}" action="/peliculas/${p.id}/eliminar" method="post" onsubmit="return confirm('Eliminar esta película?');"></form>
                <button type="submit" form="d${p.id}">Borrar</button>
              </td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </main>
  </body>
  </html>
`;

app.get('/', async (req, res) => {
  const q = (req.query.q || '').trim();
  const sql = q
    ? 'SELECT * FROM peliculas WHERE titulo LIKE ? OR director LIKE ? OR genero LIKE ? ORDER BY id'
    : 'SELECT * FROM peliculas ORDER BY id';
  const params = q ? [`%${q}%`, `%${q}%`, `%${q}%`] : [];

  try {
    const [peliculas] = await db.query(sql, params);
    res.send(tpl(peliculas, q, req.query.msg || ''));
  } catch (error) {
    console.error(error);
    res.status(500).send('Error al obtener las películas.');
  }
});

app.post('/peliculas', async (req, res) => {
  const { titulo, director, anio, genero } = req.body;
  await db.execute('INSERT INTO peliculas (titulo, director, anio, genero) VALUES (?, ?, ?, ?)', [titulo, director, anio, genero]);
  res.redirect('/?msg=' + encodeURIComponent('Película creada'));
});

app.post('/peliculas/:id/:accion', async (req, res) => {
  const { id, accion } = req.params;
  const operaciones = {
    actualizar: async () => {
      const { titulo, director, anio, genero } = req.body;
      await db.execute('UPDATE peliculas SET titulo = ?, director = ?, anio = ?, genero = ? WHERE id = ?', [titulo, director, anio, genero, id]);
      res.redirect('/?msg=' + encodeURIComponent('Película actualizada')); 
    },
    eliminar: async () => {
      await db.execute('DELETE FROM peliculas WHERE id = ?', [id]);
      res.redirect('/?msg=' + encodeURIComponent('Película eliminada'));
    },
  };

  try {
    if (!operaciones[accion]) return res.status(400).send('Acción inválida');
    await operaciones[accion]();
  } catch (error) {
    console.error(error);
    res.status(500).send('Error en la operación.');
  }
});

app.listen(port, () => {
  console.log(`Servidor corriendo en http://localhost:${port}`);
});