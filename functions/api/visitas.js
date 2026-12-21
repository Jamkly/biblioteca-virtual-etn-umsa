// Contador de visitas. Necesita una base D1 enlazada con el nombre DB en Cloudflare Pages.
// GET lee el total; POST suma una visita. Solo guarda un número, ningún dato de la persona.
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
export async function onRequest({ request, env }) {
  if (!env.DB) return reply({ error: 'Falta enlazar la base DB' }, 503);
  if (!['GET', 'POST'].includes(request.method)) return reply({ error: 'Método no admitido' }, 405);
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS visitas (id INTEGER PRIMARY KEY, total INTEGER NOT NULL)').run();
  const row = request.method === 'POST'
    ? await env.DB.prepare('INSERT INTO visitas (id, total) VALUES (1, 1) ON CONFLICT(id) DO UPDATE SET total = total + 1 RETURNING total').first()
    : await env.DB.prepare('SELECT total FROM visitas WHERE id = 1').first();
  return reply({ total: row?.total ?? 0 });
}
