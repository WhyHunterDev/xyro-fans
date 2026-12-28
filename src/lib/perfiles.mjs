// Perfiles públicos de cada plataforma: biografía (para verificar que el canal es del
// creador) y si está en vivo de verdad. `leer(url, opciones)` lo da main.mjs: usa la red de
// Electron y, si una web pide navegador real (Cloudflare), una ventana oculta.

export const normal = (s) =>
  String(s || "")
    .trim()
    .replace(/^@/, "")
    .replace(/^https?:\/\/[^/]+\/@?/, "")
    .split(/[/?#\s]/)[0]
    .toLowerCase();

/** Código que el creador pone un rato en su biografía: XF-7K2Q9M */
export function nuevoCodigo() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "XF-";
  for (let i = 0; i < 6; i++) s += abc[Math.floor(Math.random() * abc.length)];
  return s;
}

const TWITCH_GQL = "https://gql.twitch.tv/gql";
const TWITCH_WEB_CLIENT = "kimne78kx3ncx6brgo4mv6wki5h1ko"; // cliente público de twitch.tv

export async function perfilTwitch(leer, login) {
  const j = await leer(TWITCH_GQL, {
    method: "POST",
    json: true,
    headers: { "client-id": TWITCH_WEB_CLIENT, "content-type": "text/plain;charset=UTF-8" },
    body: JSON.stringify({ query: `query{user(login:${JSON.stringify(normal(login))}){login description stream{id viewersCount}}}` }),
  });
  const u = j?.data?.user;
  if (!u) return { existe: false };
  return { existe: true, bio: u.description || "", live: !!u.stream, espectadores: u.stream?.viewersCount ?? 0 };
}

export async function perfilKick(leer, slug) {
  const j = await leer(`https://kick.com/api/v2/channels/${encodeURIComponent(normal(slug))}`, { json: true, navegador: true });
  if (!j?.id) return { existe: false };
  return {
    existe: true,
    bio: j.user?.bio || "",
    live: !!j.livestream,
    chatroomId: j.chatroom?.id,
    channelId: j.id,
    espectadores: j.livestream?.viewer_count ?? 0,
  };
}

export async function perfilTikTok(leer, usuario) {
  const html = await leer(`https://www.tiktok.com/@${encodeURIComponent(normal(usuario))}?lang=es`, { navegador: true });
  const m = String(html || "").match(/"signature":"((?:[^"\\]|\\.)*)"/);
  if (!m) return { existe: /"uniqueId":"/.test(String(html || "")), bio: "" };
  let bio = "";
  try {
    bio = JSON.parse(`"${m[1]}"`);
  } catch {
    bio = m[1];
  }
  return { existe: true, bio };
}

export const PERFIL = { twitch: perfilTwitch, kick: perfilKick, tiktok: perfilTikTok };
export const URL_PERFIL = {
  tiktok: (u) => `https://www.tiktok.com/@${normal(u)}`,
  twitch: (u) => `https://dashboard.twitch.tv/u/${normal(u)}/settings/channel`,
  kick: (u) => `https://kick.com/settings/profile`,
};
