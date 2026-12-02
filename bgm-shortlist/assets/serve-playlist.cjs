const http = require("node:http");
const { readFile } = require("node:fs/promises");
const { join } = require("node:path");
const { Readable } = require("node:stream");
const { pipeline } = require("node:stream/promises");

const assets = new Map([
  ["/", ["index.html", "text/html"]],
  ["/index.html", ["index.html", "text/html"]],
  ["/tracks.js", ["tracks.js", "text/javascript"]],
  ["/playlist.js", ["playlist.js", "text/javascript"]],
]);
const catalogPath = join(__dirname, "tracks.js");

function reply(response, code, message) {
  response.writeHead(code, { "Content-Type": "text/plain; charset=utf-8" });
  response.end(message);
}

async function handle(request, response) {
  if (request.method !== "GET") return reply(response, 405, "仅支持 GET。");

  const path = new URL(request.url, "http://127.0.0.1").pathname;
  const asset = assets.get(path);
  if (asset) {
    const [fileName, contentType] = asset;
    const body = await readFile(join(__dirname, fileName));
    response.writeHead(200, {
      "Content-Type": `${contentType}; charset=utf-8`,
      "Cache-Control": "no-store",
    });
    return response.end(body);
  }

  const match = path.match(/^\/download\/([a-z0-9-]+)$/);
  if (!match) return reply(response, 404, "未找到页面。");

  delete require.cache[require.resolve(catalogPath)];
  require(catalogPath);
  const { groups } = globalThis.bgmPlaylist;
  const track = groups.flatMap((group) => group.tracks).find((item) => item.id === match[1]);
  if (!track) return reply(response, 404, "未找到这首曲目。");

  const url = new URL(track.audioUrl);
  if (url.protocol !== "https:") return reply(response, 502, "曲目没有可用的 HTTPS 音频地址。");

  const cancellation = new AbortController();
  response.once("close", () => cancellation.abort());
  const upstream = await fetch(url, {
    redirect: "error",
    headers: { "User-Agent": "LocalBgmPlaylist/1.0" },
    signal: AbortSignal.any([cancellation.signal, AbortSignal.timeout(120_000)]),
  });

  const contentType = upstream.headers.get("content-type")?.split(";")[0];
  if (!upstream.ok || !upstream.body || !/^(audio\/|application\/ogg$)/i.test(contentType || "")) {
    await upstream.body?.cancel();
    return reply(response, 502, "曲库暂时没有返回有效音频。请稍后重试，或从曲库来源下载。");
  }

  const encodedName = encodeURIComponent(track.fileName).replace(/[!'()*]/g, (character) =>
    "%" + character.charCodeAt(0).toString(16).toUpperCase()
  );
  response.writeHead(200, {
    "Content-Type": contentType,
    "Content-Disposition": `attachment; filename*=UTF-8''${encodedName}`,
    "Cache-Control": "no-store",
  });
  await pipeline(Readable.fromWeb(upstream.body), response);
}

http.createServer((request, response) => {
  handle(request, response).catch((error) => {
    console.error(error.message);
    if (response.destroyed) return;
    if (response.headersSent) return response.destroy();
    reply(response, 502, "暂时无法下载，请稍后重试或从曲库来源下载。");
  });
}).listen(Number(process.env.BGM_PORT || 8765), "127.0.0.1", function () {
  console.log(`http://127.0.0.1:${this.address().port}/`);
});
