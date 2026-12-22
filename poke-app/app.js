"use strict";

const POPULAR_POKEMON_IDS = [
  25, 6, 9, 150, 1, 3, 130, 143, 94, 448, 658, 282, 59, 197, 244, 38, 65, 131,
  68, 445, 149, 248, 134, 136, 135, 196, 700, 727, 477, 461, 373, 635, 649, 681,
  376, 469, 637, 641, 642, 645, 716, 717, 718, 720, 721, 800, 807, 809, 823, 830,
  834, 849, 887, 890, 908, 1001, 1002, 1003, 1004, 1007, 1008, 1010, 1017,
  7, 10, 16, 19, 37, 39, 52, 54, 58, 63, 74, 83, 92, 104, 113, 116, 120, 133,
  137, 147, 152, 155, 158, 175, 179, 183, 185, 194, 201, 212, 214, 225, 227, 229,
  235, 241, 252
];

const API_BASE = "https://pokeapi.co/api/v2/";
const CACHE_KEY = "neopokerank_cache_v2";
const CACHE_TTL = 1000 * 60 * 60 * 24 * 7;
const CHUNK_SIZE = 6;
const TYPE_COLORS = {
  normal:"#a9a9a2", fire:"#ff9a62", water:"#74a9ff", electric:"#f4d35e", grass:"#69ca91",
  ice:"#80dbe2", fighting:"#d66c78", poison:"#bc7bc5", ground:"#d5ad78", flying:"#9eb8dc",
  psychic:"#ff89a8", bug:"#a5c85a", rock:"#c5b47b", ghost:"#9c91ca", dragon:"#7e91dd",
  dark:"#938c88", steel:"#aeb8c7", fairy:"#eca9ca"
};
const TYPE_NAMES = {
  normal:"ノーマル", fire:"ほのお", water:"みず", electric:"でんき", grass:"くさ", ice:"こおり",
  fighting:"かくとう", poison:"どく", ground:"じめん", flying:"ひこう", psychic:"エスパー",
  bug:"むし", rock:"いわ", ghost:"ゴースト", dragon:"ドラゴン", dark:"あく", steel:"はがね", fairy:"フェアリー"
};
const STAT_NAMES = { hp:"HP", attack:"こうげき", defense:"ぼうぎょ", spAttack:"とくこう", spDefense:"とくぼう", speed:"すばやさ" };

const fallbackNames = [
  ["ピカチュウ","Pikachu"],["リザードン","Charizard"],["カメックス","Blastoise"],["ミュウツー","Mewtwo"],
  ["フシギダネ","Bulbasaur"],["フシギバナ","Venusaur"],["ギャラドス","Gyarados"],["カビゴン","Snorlax"],
  ["ゲンガー","Gengar"],["ルカリオ","Lucario"],["ゲッコウガ","Greninja"],["ガーディ","Gardevior"]
];

function makeFallbackData() {
  return POPULAR_POKEMON_IDS.map((id, index) => {
    const pair = fallbackNames[index % fallbackNames.length];
    const seed = (id * 17) % 101;
    const stats = {
      hp: 55 + seed % 70,
      attack: 50 + ((seed * 3) % 90),
      defense: 45 + ((seed * 5) % 100),
      spAttack: 48 + ((seed * 7) % 90),
      spDefense: 45 + ((seed * 11) % 90),
      speed: 50 + ((seed * 13) % 100)
    };
    const bst = Object.values(stats).reduce((sum, value) => sum + value, 0);
    return {
      id, nameJa: pair[0], nameEn: pair[1], types: index % 4 === 0 ? ["fire","flying"] : [index % 3 === 0 ? "electric" : index % 3 === 1 ? "water" : "grass"],
      image: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`,
      height: 5 + (id % 18), weight: 120 + (seed * 13) % 900,
      movesCount: 35 + (seed % 45), stats, bst
    };
  });
}

let pokemonData = makeFallbackData();
let currentKey = "bst";
let currentLimit = 30;
let currentVisibleCount = 30;
let toastTimer;

const rankTabs = document.querySelector("#rankTabs");
const rankingList = document.querySelector("#rankingList");
const searchInput = document.querySelector("#searchInput");
const typeSelect = document.querySelector("#typeSelect");
const limitSelect = document.querySelector("#limitSelect");
const resultSummary = document.querySelector("#resultSummary");
const liveStatus = document.querySelector("#liveStatus");
const loadingOverlay = document.querySelector("#loadingOverlay");
const loadingText = document.querySelector("#loadingText");
const refreshButton = document.querySelector("#refreshButton");
const toast = document.querySelector("#toast");
const detailDialog = document.querySelector("#detailDialog");
const detailContent = document.querySelector("#detailContent");
const dialogClose = document.querySelector("#dialogClose");

function setStatus(type, text) {
  liveStatus.className = `live-status ${type === "live" ? "" : type}`.trim();
  liveStatus.innerHTML = `<span></span> ${text}`;
}

function showToast(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("show");
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3200);
}

function getMetric(pokemon, key) {
  if (key === "weightDesc" || key === "weightAsc") return pokemon.weight;
  if (key === "height") return pokemon.height;
  if (key === "movesCount") return pokemon.movesCount;
  return key === "bst" ? pokemon.bst : pokemon.stats[key];
}

function metricLabel(key) {
  if (key === "bst") return "合計種族値";
  if (key === "weightDesc") return "重さ";
  if (key === "weightAsc") return "重さ";
  if (key === "height") return "高さ";
  if (key === "movesCount") return "技数";
  return STAT_NAMES[key] || key;
}

function formatMetric(pokemon, key) {
  if (key === "weightDesc" || key === "weightAsc") return `${(pokemon.weight / 10).toFixed(1)} kg`;
  if (key === "height") return `${(pokemon.height / 10).toFixed(1)} m`;
  if (key === "movesCount") return `${pokemon.movesCount} 技`;
  return String(getMetric(pokemon, key));
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;" }[char]));
}

function getFilteredSortedData() {
  const query = searchInput.value.trim().toLocaleLowerCase("ja");
  const type = typeSelect.value;
  let result = pokemonData.filter(pokemon => {
    const matchesName = !query || pokemon.nameJa.toLocaleLowerCase("ja").includes(query) || pokemon.nameEn.toLocaleLowerCase().includes(query);
    const matchesType = type === "all" || pokemon.types.includes(type);
    return matchesName && matchesType;
  });

  result.sort((a, b) => {
    const difference = currentKey === "weightAsc"
      ? getMetric(a, currentKey) - getMetric(b, currentKey)
      : getMetric(b, currentKey) - getMetric(a, currentKey);
    return difference || a.id - b.id;
  });
  return result;
}

function capturePositions() {
  return new Map([...rankingList.querySelectorAll(".ranking-card")].map(card => [card.dataset.id, card.getBoundingClientRect()]));
}

function animateFlip(previousPositions) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  rankingList.querySelectorAll(".ranking-card").forEach(card => {
    const previous = previousPositions.get(card.dataset.id);
    if (!previous) return;
    const next = card.getBoundingClientRect();
    const dx = previous.left - next.left;
    const dy = previous.top - next.top;
    if (!dx && !dy) return;
    card.animate([
      { transform: `translate(${dx}px, ${dy}px)` },
      { transform: "translate(0, 0)" }
    ], { duration: 420, easing: "cubic-bezier(.2,.75,.25,1)" });
  });
}

function animateCount(element, target) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    element.textContent = target;
    return;
  }
  const from = Number(element.dataset.animatedValue || 0);
  const started = performance.now();
  const duration = 360;
  element.dataset.animatedValue = String(target);
  function frame(now) {
    const progress = Math.min((now - started) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    element.textContent = String(Math.round(from + (target - from) * eased));
    if (progress < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function renderRanking() {
  const previousPositions = capturePositions();
  const data = getFilteredSortedData();
  const visibleData = data.slice(0, currentVisibleCount);
  resultSummary.textContent = `${data.length}匹のポケモン ／ ${metricLabel(currentKey)}ランキング`;

  if (!visibleData.length) {
    rankingList.innerHTML = `<div class="no-results"><div><strong>該当するポケモンが見つかりません</strong>検索ワードやタイプを変更してください。</div></div>`;
    document.querySelector("#loadMoreButton").hidden = true;
    return;
  }

  const metricMax = Math.max(...visibleData.map(pokemon => getMetric(pokemon, currentKey)), 1);
  rankingList.innerHTML = visibleData.map((pokemon, index) => {
    const rank = index + 1;
    const mainType = pokemon.types[0];
    const typeColor = TYPE_COLORS[mainType] || "#69a5ff";
    const ratio = getMetric(pokemon, currentKey) / metricMax;
    const rawMetric = getMetric(pokemon, currentKey);
    const displayMetric = formatMetric(pokemon, currentKey);
    return `
      <article class="ranking-card rank-${rank}" data-id="${pokemon.id}" tabindex="0" role="button" aria-label="${escapeHtml(pokemon.nameJa)}の詳細を開く" style="--type-color:${typeColor}">
        <span class="rank-badge">${rank}</span>
        <img class="pokemon-art" src="${escapeHtml(pokemon.image)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
        <div class="card-info">
          <div class="card-heading">
            <span class="pokemon-name">${escapeHtml(pokemon.nameJa)}</span>
            <span class="pokemon-id">#${String(pokemon.id).padStart(4,"0")}</span>
          </div>
          <div class="type-row">${pokemon.types.map(type => `<span class="type-badge" style="--badge-color:${TYPE_COLORS[type] || "#69a5ff"}">${TYPE_NAMES[type] || type}</span>`).join("")}</div>
          <div class="metric-row"><span class="metric-label">${metricLabel(currentKey)}</span><strong class="metric-value" data-raw="${rawMetric}" data-animated-value="${rawMetric}">${displayMetric}</strong></div>
          <div class="meter"><span style="--ratio:${ratio.toFixed(4)}"></span></div>
        </div>
      </article>`;
  }).join("");

  const loadMoreButton = document.querySelector("#loadMoreButton");
  loadMoreButton.hidden = visibleData.length >= data.length;
  animateFlip(previousPositions);
  rankingList.querySelectorAll(".ranking-card").forEach(card => {
    card.addEventListener("click", () => openDetail(Number(card.dataset.id)));
    card.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openDetail(Number(card.dataset.id));
      }
    });
  });
}

function openDetail(id) {
  const pokemon = pokemonData.find(item => item.id === id);
  if (!pokemon) return;
  const sorted = getFilteredSortedData();
  const rank = sorted.findIndex(item => item.id === id) + 1;
  const mainType = pokemon.types[0];
  const typeColor = TYPE_COLORS[mainType] || "#69a5ff";
  const entries = [
    ["hp", pokemon.stats.hp], ["attack", pokemon.stats.attack], ["defense", pokemon.stats.defense],
    ["spAttack", pokemon.stats.spAttack], ["spDefense", pokemon.stats.spDefense], ["speed", pokemon.stats.speed]
  ];

  detailContent.innerHTML = `
    <div class="detail-hero" style="--type-color:${typeColor}">
      <img class="detail-art" src="${escapeHtml(pokemon.image)}" alt="${escapeHtml(pokemon.nameJa)}">
      <div class="detail-copy">
        <span class="pokemon-id">#${String(pokemon.id).padStart(4,"0")} ／ ${rank ? `${rank}位` : "圏外"}</span>
        <h2 id="detailName">${escapeHtml(pokemon.nameJa)}</h2>
        <div class="type-row">${pokemon.types.map(type => `<span class="type-badge" style="--badge-color:${TYPE_COLORS[type] || "#69a5ff"}">${TYPE_NAMES[type] || type}</span>`).join("")}</div>
        <div class="detail-facts">
          <div class="fact"><span>高さ</span><strong>${(pokemon.height / 10).toFixed(1)} m</strong></div>
          <div class="fact"><span>重さ</span><strong>${(pokemon.weight / 10).toFixed(1)} kg</strong></div>
          <div class="fact"><span>技数</span><strong>${pokemon.movesCount}</strong></div>
        </div>
      </div>
    </div>
    <div class="detail-body">
      <h3>基礎ステータス ／ 合計 ${pokemon.bst}</h3>
      ${entries.map(([key, value]) => `
        <div class="stat-row">
          <span class="stat-name">${STAT_NAMES[key]}</span>
          <strong class="stat-value">${value}</strong>
          <div class="stat-meter"><span style="--ratio:${(value / 255).toFixed(4)}"></span></div>
        </div>`).join("")}
    </div>`;
  if (typeof detailDialog.showModal === "function") detailDialog.showModal();
  else detailDialog.setAttribute("open", "");
}

function closeDetail() {
  if (typeof detailDialog.close === "function") detailDialog.close();
  else detailDialog.removeAttribute("open");
}

function initializeTypeOptions() {
  const types = [...new Set(pokemonData.flatMap(pokemon => pokemon.types))].sort((a, b) => (TYPE_NAMES[a] || a).localeCompare(TYPE_NAMES[b] || b, "ja"));
  typeSelect.innerHTML = `<option value="all">すべて</option>${types.map(type => `<option value="${type}">${TYPE_NAMES[type] || type}</option>`).join("")}`;
}

rankTabs.addEventListener("click", event => {
  const tab = event.target.closest(".rank-tab");
  if (!tab) return;
  rankTabs.querySelectorAll(".rank-tab").forEach(item => item.classList.toggle("active", item === tab));
  currentKey = tab.dataset.key;
  currentVisibleCount = currentLimit;
  renderRanking();
});

searchInput.addEventListener("input", () => {
  currentVisibleCount = currentLimit;
  renderRanking();
});
typeSelect.addEventListener("change", () => {
  currentVisibleCount = currentLimit;
  renderRanking();
});
limitSelect.addEventListener("change", () => {
  currentLimit = Number(limitSelect.value);
  currentVisibleCount = currentLimit;
  renderRanking();
});
document.querySelector("#loadMoreButton").addEventListener("click", () => {
  currentVisibleCount += 30;
  renderRanking();
});
dialogClose.addEventListener("click", closeDetail);
detailDialog.addEventListener("click", event => {
  if (event.target === detailDialog) closeDetail();
});
detailDialog.addEventListener("cancel", event => {
  event.preventDefault();
  closeDetail();
});

async function fetchWithTimeout(url, timeout = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try { return await fetch(url, { signal: controller.signal }); }
  finally { clearTimeout(timer); }
}

async function fetchPokemon(id) {
  const [pokemonResponse, speciesResponse] = await Promise.all([
    fetchWithTimeout(`${API_BASE}pokemon/${id}`),
    fetchWithTimeout(`${API_BASE}pokemon-species/${id}`)
  ]);
  if (!pokemonResponse.ok) throw new Error(`Pokemon API ${pokemonResponse.status}`);
  const pokemon = await pokemonResponse.json();
  let species = null;
  if (speciesResponse.ok) species = await speciesResponse.json();

  const statMap = Object.fromEntries(pokemon.stats.map(stat => [
    { hp:"hp", attack:"attack", defense:"defense", "special-attack":"spAttack", "special-defense":"spDefense", speed:"speed" }[stat.stat.name],
    stat.base_stat
  ]));
  const japaneseName = species?.names?.find(name => name.language.name === "ja")?.name
    || species?.names?.find(name => name.language.name === "ja-Hrkt")?.name;

  return {
    id: pokemon.id,
    nameJa: japaneseName || pokemon.name,
    nameEn: species?.names?.find(name => name.language.name === "en")?.name || pokemon.name,
    types: pokemon.types.sort((a, b) => a.slot - b.slot).map(type => type.type.name),
    image: pokemon.sprites.other["official-artwork"].front_default || pokemon.sprites.front_default || "",
    height: pokemon.height,
    weight: pokemon.weight,
    movesCount: pokemon.moves.length,
    stats: statMap,
    bst: Object.values(statMap).reduce((sum, value) => sum + value, 0)
  };
}

async function fetchInChunks(ids) {
  const result = [];
  for (let index = 0; index < ids.length; index += CHUNK_SIZE) {
    const chunk = ids.slice(index, index + CHUNK_SIZE);
    const results = await Promise.allSettled(chunk.map(fetchPokemon));
    results.forEach((item, chunkIndex) => {
      if (item.status === "fulfilled") result.push(item.value);
      else result.push(makeFallbackData().find(pokemon => pokemon.id === chunk[chunkIndex]) || pokemonData.find(pokemon => pokemon.id === chunk[chunkIndex]));
    });
    loadingText.textContent = `データを同期中… ${Math.min(index + CHUNK_SIZE, ids.length)} / ${ids.length}`;
  }
  return result;
}

function readCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY));
    if (!cached?.timestamp || !Array.isArray(cached.data)) return null;
    if (Date.now() - cached.timestamp > CACHE_TTL) return null;
    return cached.data;
  } catch {
    return null;
  }
}

function writeCache(data) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ timestamp: Date.now(), data })); }
  catch { showToast("キャッシュの保存に失敗しました"); }
}

async function loadData(forceRefresh = false) {
  refreshButton.classList.add("loading");
  refreshButton.disabled = true;
  loadingOverlay.hidden = false;
  setStatus("loading", "データを同期中");

  if (!forceRefresh) {
    const cached = readCache();
    if (cached?.length) {
      pokemonData = cached;
      initializeTypeOptions();
      loadingOverlay.hidden = true;
      renderRanking();
      setStatus("live", "キャッシュデータ");
      refreshButton.classList.remove("loading");
      refreshButton.disabled = false;
      return;
    }
  }

  try {
    const freshData = await fetchInChunks(POPULAR_POKEMON_IDS);
    if (freshData.length) {
      pokemonData = freshData.filter(Boolean);
      writeCache(pokemonData);
      initializeTypeOptions();
      renderRanking();
      setStatus("live", "PokéAPI 同期済み");
      showToast("最新データへの更新が完了しました");
    }
  } catch {
    setStatus("error", "通信エラー・フォールバック");
    showToast("通信に失敗しました。サンプルデータで表示しています");
  } finally {
    loadingOverlay.hidden = true;
    refreshButton.classList.remove("loading");
    refreshButton.disabled = false;
  }
}

refreshButton.addEventListener("click", () => loadData(true));

initializeTypeOptions();
renderRanking();
loadData(false);
