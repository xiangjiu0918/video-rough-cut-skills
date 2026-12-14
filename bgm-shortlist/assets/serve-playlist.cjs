const http = require("node:http");
const { readFile, writeFile, rename } = require("node:fs/promises");
const { join } = require("node:path");
const { Readable } = require("node:stream");
const { pipeline } = require("node:stream/promises");

const assets = new Map([
  ["/", ["index.html", "text/html"]],
  ["/index.html", ["index.html", "text/html"]],
  ["/banner.jpg", ["banner.jpg", "image/jpeg"]],
  ["/tracks.js", ["tracks.js", "text/javascript"]],
  ["/playlist.js", ["playlist.js", "text/javascript"]],
]);
const catalogPath = join(__dirname, "tracks.js");
const selectionPath = join(__dirname, "selection.json");

function readCatalog() {
  delete require.cache[require.resolve(catalogPath)];
  require(catalogPath);
  return globalThis.bgmPlaylist.groups;
}

async function readSelection() {
  try {
    return JSON.parse(await readFile(selectionPath, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return { choices: [] };
    throw error;
  }
}

function reply(response, code, message) {
  response.writeHead(code, { "Content-Type": "text/plain; charset=utf-8" });
  response.end(message);
}

async function handle(request, response) {
  const path = new URL(request.url, "http://127.0.0.1").pathname;
  if (path === "/selection") {
    if (request.method === "GET") {
      response.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      return response.end(JSON.stringify(await readSelection()));
    }
    if (request.method !== "POST") return reply(response, 405, "仅支持 GET 或 POST。");
    if (request.headers.origin && request.headers.origin !== `http://${request.headers.host}`) {
      return reply(response, 403, "仅允许从本地试听页提交。");
    }
    if (!request.headers["content-type"]?.startsWith("application/json")) return reply(response, 415, "请提交 JSON。");
    let body = "";
    for await (const chunk of request) {
      body += chunk;
      if (body.length > 32768) return reply(response, 413, "选择数据过大。");
    }
    let submitted;
    try { submitted = JSON.parse(body); } catch { return reply(response, 400, "JSON 格式错误。"); }
    const catalog = readCatalog();
    const expected = new Map(catalog.map((group, index) => [group.id || `group-${index + 1}`, group]));
    const choices = submitted.choices;
    if (!Array.isArray(choices) || choices.length !== expected.size) return reply(response, 400, "请为每个位置提交一次选择。");
    const seen = new Set();
    for (const choice of choices) {
      const group = expected.get(choice.groupId);
      if (!group || seen.has(choice.groupId) ||
          (choice.trackId !== null && !group.tracks.some((track) => track.id === choice.trackId))) {
        return reply(response, 400, "选择与当前候选列表不匹配。");
      }
      seen.add(choice.groupId);
    }
    const saved = { choices, updatedAt: new Date().toISOString() };
    const tempPath = `${selectionPath}.${process.pid}.tmp`;
    await writeFile(tempPath, JSON.stringify(saved, null, 2) + "\n");
    await rename(tempPath, selectionPath);
    response.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    return response.end(JSON.stringify(saved));
  }

  if (request.method !== "GET") return reply(response, 405, "仅支持 GET。");
  const asset = assets.get(path);
  if (asset) {
    const [fileName, contentType] = asset;
    const body = await readFile(join(__dirname, fileName)).catch(error => {
      if (error.code !== "ENOENT") throw error;
    });
    if (!body) return reply(response, 404, "未找到文件。");
    response.writeHead(200, {
      "Content-Type": contentType.startsWith("text/") ? `${contentType}; charset=utf-8` : contentType,
      "Cache-Control": "no-store",
    });
    return response.end(body);
  }

  const match = path.match(/^\/download\/([a-z0-9-]+)$/);
  if (!match) return reply(response, 404, "未找到页面。");

  const groups = readCatalog();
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
