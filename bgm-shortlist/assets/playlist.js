const playlist = globalThis.bgmPlaylist;
const status = document.querySelector("#status");
const groups = document.querySelector("#groups");
const toast = document.querySelector("#toast");
const downloadBase = location.protocol === "file:" ? "http://127.0.0.1:8765" : "";
const groupId = (group, index) => group.id || `group-${index + 1}`;
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3500);
}

function renderTrack(track, id) {
  const card = document.querySelector("#track-template").content.firstElementChild.cloneNode(true);
  const audio = card.querySelector("audio");
  const error = card.querySelector(".error");
  const save = card.querySelector(".save");
  const license = card.querySelector(".license a");
  const choice = card.querySelector("input");

  choice.name = `choice-${id}`;
  choice.value = track.id;
  card.querySelector("h3").textContent = track.title;
  card.querySelector(".artist").textContent = [track.artist, track.source, track.duration]
    .filter(Boolean).join(" · ");
  card.querySelector(".reason").textContent = track.reason;
  const use = card.querySelector(".use");
  use.textContent = track.use || "";
  use.hidden = !track.use;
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

async function restoreSelection() {
  try {
    const response = await fetch("/selection", { cache: "no-store" });
    if (!response.ok) return;
    const saved = await response.json();
    for (const choice of saved.choices || []) {
      const input = [...document.querySelectorAll('input[type="radio"]')]
        .find((item) => item.name === `choice-${choice.groupId}` && item.value === (choice.trackId || "none"));
      if (input) input.checked = true;
    }
  } catch {
    // The page can still be used as a read-only playlist when the local server is unavailable.
  }
}

if (!Array.isArray(playlist?.groups)) {
  status.textContent = "曲目列表加载失败，请刷新页面。";
} else {
  const title = playlist.title || "声音方案试听单";
  const count = document.querySelector("#count");
  const total = playlist.groups.reduce((sum, group) => sum + group.tracks.length, 0);
  document.querySelector("#title").textContent = title;
  document.title = title;
  count.textContent = `${playlist.groups.length} 个位置 · ${total} 个候选`;
  count.hidden = false;
  status.textContent = total ? "" : "当前没有推荐曲目。";
  status.hidden = total > 0;

  for (const [index, group] of playlist.groups.entries()) {
    const id = groupId(group, index);
    const section = document.querySelector("#group-template").content.firstElementChild.cloneNode(true);
    section.dataset.groupId = id;
    section.querySelector(".group-title").textContent = group.title;
    section.querySelector(".group-count").textContent = `${group.tracks.length} 个候选`;
    const placement = [group.timeRange, group.role].filter(Boolean).join(" · ");
    section.querySelector(".placement").textContent = placement || "位置待定";
    const context = section.querySelector(".context");
    context.textContent = group.soundContext || "";
    context.hidden = !group.soundContext;
    const criteria = section.querySelector(".criteria");
    criteria.textContent = group.criteria || "";
    criteria.hidden = !group.criteria;

    const cards = section.querySelector(".cards");
    for (const track of group.tracks) cards.append(renderTrack(track, id));
    const none = section.querySelector(".none input");
    none.name = `choice-${id}`;
    none.value = "none";
    section.addEventListener("toggle", () => {
      if (!section.open) {
        for (const audio of cards.querySelectorAll("audio")) audio.pause();
      }
    });
    groups.append(section);
  }

  restoreSelection();
  document.querySelector("#submit-selection").addEventListener("click", async () => {
    const choices = playlist.groups.map((group, index) => {
      const id = groupId(group, index);
      const selected = document.querySelector(`input[name="choice-${id}"]:checked`);
      return { groupId: id, trackId: selected?.value === "none" ? null : selected?.value };
    });
    if (choices.some((choice) => choice.trackId === undefined)) {
      status.hidden = false;
      status.textContent = "请为每个位置选择一个候选，或选择“保留原声／不加”。";
      return;
    }
    try {
      const response = await fetch("/selection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choices }),
      });
      if (!response.ok) throw new Error(await response.text());
      status.hidden = true;
      status.textContent = "";
      showToast("选择已保存");
    } catch (error) {
      status.hidden = false;
      status.textContent = `保存失败：${error.message}。请确认本地试听服务仍在运行。`;
    }
  });
}
