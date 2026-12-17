// /l/:id serves the player; the player fetches the card from /api/card/:id.
export function onRequestGet({ request, env }) {
  return env.ASSETS.fetch(new URL('/play', request.url));
}
