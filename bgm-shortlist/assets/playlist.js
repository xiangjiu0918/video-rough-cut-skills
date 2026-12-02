const playlist = globalThis.bgmPlaylist;
const status = document.querySelector("#status");
const groups = document.querySelector("#groups");
const downloadBase = location.protocol === "file:" ? "http://127.0.0.1:8765" : "";

function renderTrack(track) {
  const card = document.querySelector("#track-template").content.cloneNode(true);
  const audio = card.querySelector("audio");
  const error = card.querySelector(".error");
  const save = card.querySelector(".save");
  const license = card.querySelector(".license a");

  card.querySelector("h3").textContent = track.title;
  card.querySelector(".artist").textContent = [track.artist, track.source, track.duration]
    .filter(Boolean).join(" · ");
  card.querySelector(".reason").textContent = track.reason;
  card.querySelector(".origin").href = track.sourceUrl;
  license.textContent = track.license;
  license.href = track.licenseUrl;
  save.href = `${downloadBase}/download/${encodeURIComponent(track.id)}`;
  save.textContent = `下载 ${track.fileName.split(".").pop().toUpperCase()}`;

  audio.setAttribute("aria-label", `试听 ${track.title}`);
  audio.addEventListener("error", () => {
    error.textContent = "暂时无法在线播放，可以试试下载或打开曲库来源。";
    error.hidden = false;
  });
  audio.addEventListener("play", () => {
    for (const player of groups.querySelectorAll("audio")) {
      if (player !== audio) player.pause();
    }
  });
  audio.src = track.audioUrl;
  return card;
}

if (!Array.isArray(playlist?.groups)) {
  status.textContent = "曲目列表加载失败，请刷新页面。";
} else {
  const title = playlist.title || "BGM 试听单";
  const count = document.querySelector("#count");
  const total = playlist.groups.reduce((sum, group) => sum + group.tracks.length, 0);
  document.querySelector("#title").textContent = title;
  document.title = title;
  count.textContent = `${total} 首曲目`;
  count.hidden = false;
  status.textContent = total ? "" : "当前没有推荐曲目。";
  status.hidden = total > 0;

  for (const group of playlist.groups) {
    if (!group.tracks.length) continue;
    const section = document.querySelector("#group-template").content.firstElementChild.cloneNode(true);
    const criteria = section.querySelector(".criteria");
    section.querySelector(".group-title").textContent = group.title;
    section.querySelector(".group-count").textContent = `${group.tracks.length} 首`;
    criteria.textContent = group.criteria || "";
    criteria.hidden = !group.criteria;

    const cards = section.querySelector(".cards");
    for (const track of group.tracks) cards.append(renderTrack(track));
    section.addEventListener("toggle", () => {
      if (!section.open) {
        for (const audio of cards.querySelectorAll("audio")) audio.pause();
      }
    });
    groups.append(section);
  }
}
