import test from "node:test";
import assert from "node:assert/strict";
import { normal, nuevoCodigo, perfilTikTok, perfilTwitch, perfilKick } from "../src/lib/perfiles.mjs";

test("normal limpia usuarios y enlaces", () => {
  assert.equal(normal("@WhyHunter_"), "whyhunter_");
  assert.equal(normal("https://www.tiktok.com/@Luna.Gamer?lang=es"), "luna.gamer");
  assert.equal(normal("https://kick.com/WhyHunter"), "whyhunter");
});

test("código de verificación", () => {
  assert.match(nuevoCodigo(), /^XF-[A-Z2-9]{6}$/);
});

test("lee la biografía de TikTok del HTML", async () => {
  const html = '<script>{"uniqueId":"luna","signature":"Hola \\u2728 XF-AB23CD fans"}</script>';
  const p = await perfilTikTok(async () => html, "luna");
  assert.equal(p.existe, true);
  assert.ok(p.bio.includes("XF-AB23CD"));
});

test("Twitch: bio y live desde GQL", async () => {
  const p = await perfilTwitch(async () => ({ data: { user: { login: "x", description: "XF-AAAAAA", stream: null } } }), "x");
  assert.deepEqual([p.existe, p.live, p.bio], [true, false, "XF-AAAAAA"]);
  const q = await perfilTwitch(async () => ({ data: { user: null } }), "x");
  assert.equal(q.existe, false);
});

test("Kick: bio, live y chat", async () => {
  const p = await perfilKick(async () => ({ id: 5, chatroom: { id: 9 }, user: { bio: "hola XF-BBBBBB" }, livestream: { viewer_count: 3 } }), "x");
  assert.deepEqual([p.live, p.chatroomId, p.channelId], [true, 9, 5]);
});
