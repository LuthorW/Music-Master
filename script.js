"use strict";

/**
 * Remove sufixos de versão ("- Ao Vivo", "- Remastered 2011", "(feat. X)") para
 * que o jogador possa responder só com o nome principal da música.
 */
function tituloBase(titulo = "") {
  const semSufixo = titulo.split(/\s+[-–—]\s+/)[0];
  const semParenteses = semSufixo.replace(/\s*[([][^)\]]*[)\]]\s*/g, " ").trim();
  return semParenteses || titulo.trim();
}

function criarFaixa(
  faixa,
  { exclusiva = false, artistaModo = null, playlistSpotifyId = null } = {},
) {
  const artistas =
    Array.isArray(faixa.artistas) && faixa.artistas.length
      ? faixa.artistas
      : ["Artista desconhecido"];
  const base = tituloBase(faixa.titulo);
  const previaItunes = PREVIAS_ITUNES[faixa.spotifyId] || {};
  const previaSpotify = PREVIAS_SPOTIFY[faixa.spotifyId] || {};
  const previa = {
    audio: previaSpotify.audio || previaItunes.audio || "",
    capa: previaSpotify.capa || previaItunes.capa || "",
    ano: previaSpotify.ano || previaItunes.ano || "",
  };
  return {
    titulo: faixa.titulo,
    tituloBase: base,
    aliases: base !== faixa.titulo ? [base] : [],
    artistas,
    artista: artistas.join(", "),
    album: faixa.album || "",
    ano: faixa.ano || previa.ano || "",
    busca: `${faixa.titulo} ${artistas[0] || ""}`.trim(),
    spotifyId: faixa.spotifyId || "",
    playlistIndex: faixa.index,
    exclusiva,
    artistaModo,
    playlistSpotifyId,
    capaSpotify: faixa.capa || "",
    previewSpotify: faixa.preview || "",
    audioLocal: "",
    capaLocal: "",
    audioRemoto: previa.audio || "",
    capaRemota: previa.capa || "",
  };
}

function mesclarPlaylistsSemDuplicar(...playlists) {
  const vistas = new Set();
  return playlists.flat().filter((faixa) => {
    const chave = faixa.spotifyId || `${normalizar(faixa.titulo)}:${normalizar(faixa.artistas[0] || "")}`;
    if (vistas.has(chave)) return false;
    vistas.add(chave);
    return true;
  });
}

const MUSICAS_ALEATORIAS = mesclarPlaylistsSemDuplicar(
  PLAYLIST_SPOTIFY,
  PLAYLIST_LATINAS,
  PLAYLIST_ITALIANAS,
  PLAYLIST_DAMIANO_DAVID,
).map((faixa) => criarFaixa(faixa));
const MUSICAS = [
  ...MUSICAS_ALEATORIAS,
  ...PLAYLIST_ANA_CAROLINA.map((faixa) =>
    criarFaixa(faixa, { exclusiva: true, artistaModo: "Ana Carolina" }),
  ),
  ...PLAYLIST_DESCENDENTES.map((faixa) =>
    criarFaixa(faixa, { exclusiva: true, artistaModo: "Descendentes" }),
  ),
  ...PLAYLIST_LUDMILLA.map((faixa) =>
    criarFaixa(faixa, { exclusiva: true, artistaModo: "Ludmilla" }),
  ),
  ...PLAYLIST_LATINAS.map((faixa) =>
    criarFaixa(faixa, { exclusiva: true, artistaModo: "Latinas" }),
  ),
  ...PLAYLIST_ITALIANAS.map((faixa) =>
    criarFaixa(faixa, { exclusiva: true, artistaModo: "Italianas" }),
  ),
  ...PLAYLIST_CHIARA_CIVELLO.map((faixa) =>
    criarFaixa(faixa, { exclusiva: true, artistaModo: "Chiara Civello" }),
  ),
  ...PLAYLIST_DAMIANO_DAVID.map((faixa) =>
    criarFaixa(faixa, { exclusiva: true, artistaModo: "Damiano David" }),
  ),
];

function chaveUnicaFaixa(faixa) {
  if (faixa.spotifyId) return `spotify:${faixa.spotifyId}`;
  return `titulo:${normalizar(faixa.titulo)}:${normalizar(faixa.artista)}`;
}

function indicesDoArtista(artista) {
  const artistaNormalizado = normalizar(artista);
  const vistos = new Set();
  return MUSICAS.reduce((indices, faixa, index) => {
    const pertenceAoModo =
      normalizar(faixa.artistaModo || "") === artistaNormalizado ||
      (!faixa.exclusiva &&
        faixa.artistas.some((nome) => normalizar(nome) === artistaNormalizado));
    const chave = chaveUnicaFaixa(faixa);
    if (pertenceAoModo && !vistos.has(chave)) {
      vistos.add(chave);
      indices.push(index);
    }
    return indices;
  }, []);
}

const ARTISTAS_FIXOS = [
  "Ana Carolina",
  "Descendentes",
  "Ludmilla",
  "Latinas",
  "Italianas",
  "Chiara Civello",
  "Damiano David",
];
const mapaArtistas = new Map(ARTISTAS_FIXOS.map((artista) => [normalizar(artista), artista]));
MUSICAS_ALEATORIAS.flatMap((faixa) => faixa.artistas).forEach((artista) => {
  const chave = normalizar(artista);
  if (!mapaArtistas.has(chave)) mapaArtistas.set(chave, artista);
});
const ARTISTAS = [...mapaArtistas.values()]
  .filter((artista) => indicesDoArtista(artista).length >= 5)
  .sort((a, b) => a.localeCompare(b, "pt-BR", { sensitivity: "base" }));

const ESTAGIOS = [
  { segundos: 0.5, tipo: "audio", rotulo: "0,5 segundo" },
  { segundos: 1, tipo: "audio", rotulo: "1 segundo" },
  { segundos: 2, tipo: "audio", rotulo: "2 segundos" },
  { segundos: 3, tipo: "audio", rotulo: "3 segundos" },
  { segundos: 4, tipo: "audio", rotulo: "4 segundos" },
  { segundos: 5, tipo: "audio", rotulo: "5 segundos" },
  { segundos: 5, tipo: "artista", rotulo: "artista" },
  { segundos: 5, tipo: "inicial", rotulo: "primeira letra" },
];

const INICIO_TRECHO = 0;
const LIMITE_PULOS_SEGUIDOS = 8;
const EH_IOS =
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const STORAGE_KEY = "ouvido-relampago:winstreak";
const BEST_STREAK_STORAGE_KEY = "ouvido-relampago:recorde";
const SPOTIFY_PLAYLIST_STORAGE_KEY = "music-master:spotify-playlist";
const MODE_STORAGE_KEY = "music-master:modo";
const faixasPorPlaylistSpotify = new Map();
const START_DURATION_STORAGE_KEY = "ouvido-relampago:duracao-inicial";
const LIMITE_DICAS_STREAK = 3;
const ERROS_PARA_DICA_AUTOMATICA = 3;
const DURACAO_INICIAL_SALVA = lerDuracaoInicial();

const refs = {
  audio: document.querySelector("#audioPlayer"),
  audioTime: document.querySelector("#audioTime"),
  bestStreakValue: document.querySelector("#bestStreakValue"),
  changePlaylistButton: document.querySelector("#changePlaylistButton"),
  closePlaylistDialog: document.querySelector("#closePlaylistDialog"),
  playlistCount: document.querySelector("#playlistCount"),
  playlistDialog: document.querySelector("#playlistDialog"),
  playlistGrid: document.querySelector("#playlistGrid"),
  playlistSearch: document.querySelector("#playlistSearch"),
  spotifyControls: document.querySelector("#spotifyControls"),
  spotifyPlaylistCover: document.querySelector("#spotifyPlaylistCover"),
  spotifyPlaylistName: document.querySelector("#spotifyPlaylistName"),
  spotifyTab: document.querySelector("#spotifyTab"),
  artistSelect: document.querySelector("#artistSelect"),
  artistTrackCount: document.querySelector("#artistTrackCount"),
  catalogStatus: document.querySelector("#catalogStatus"),
  challengeDuration: document.querySelector("#challengeDuration"),
  clipLabel: document.querySelector("#clipLabel"),
  coverFrame: document.querySelector("#coverFrame"),
  coverImage: document.querySelector("#coverImage"),
  durationFill: document.querySelector("#durationFill"),
  durationProgress: document.querySelector("#durationProgress"),
  fileNumber: document.querySelector("#fileNumber"),
  filePreview: document.querySelector("#filePreview"),
  fileState: document.querySelector("#fileState"),
  formFeedback: document.querySelector("#formFeedback"),
  giveUpButton: document.querySelector("#giveUpButton"),
  guessForm: document.querySelector("#guessForm"),
  guessInput: document.querySelector("#guessInput"),
  heardMarker: document.querySelector("#heardMarker"),
  hintButton: document.querySelector("#hintButton"),
  hintCount: document.querySelector("#hintCount"),
  hintItems: [...document.querySelectorAll("#hintTrack li")],
  metaAlbum: document.querySelector("#metaAlbum"),
  metaArtist: document.querySelector("#metaArtist"),
  metaTitle: document.querySelector("#metaTitle"),
  metaYear: document.querySelector("#metaYear"),
  modeSummary: document.querySelector("#modeSummary"),
  nextButton: document.querySelector("#nextButton"),
  playButton: document.querySelector("#playButton"),
  playDuration: document.querySelector("#playDuration"),
  previewButton: document.querySelector("#previewButton"),
  resultAlbum: document.querySelector("#resultAlbum"),
  resultArtist: document.querySelector("#resultArtist"),
  resultCover: document.querySelector("#resultCover"),
  resultDialog: document.querySelector("#resultDialog"),
  resultKicker: document.querySelector("#resultKicker"),
  resultMessage: document.querySelector("#resultMessage"),
  resultSong: document.querySelector("#resultSong"),
  resultTitle: document.querySelector("#resultTitle"),
  revealedHints: document.querySelector("#revealedHints"),
  randomTab: document.querySelector("#randomTab"),
  roundCounter: document.querySelector("#roundCounter"),
  songSuggestions: document.querySelector("#songSuggestions"),
  specificControls: document.querySelector("#specificControls"),
  specificTab: document.querySelector("#specificTab"),
  startHalfButton: document.querySelector("#startHalfButton"),
  startOneButton: document.querySelector("#startOneButton"),
  streakValue: document.querySelector("#streakValue"),
  submitButton: document.querySelector("#submitButton"),
  toast: document.querySelector("#toast"),
  waveform: document.querySelector("#waveform"),
};

const state = {
  ordem: embaralhar(
    MUSICAS.reduce((indices, faixa, index) => {
      if (!faixa.exclusiva) indices.push(index);
      return indices;
    }, []),
  ),
  posicao: 0,
  modo: "random",
  artistaSelecionado: ARTISTAS.includes("ABBA") ? "ABBA" : ARTISTAS[0],
  duracaoInicial: DURACAO_INICIAL_SALVA,
  estagio: DURACAO_INICIAL_SALVA === 1 ? 1 : 0,
  faixa: null,
  resolvida: null,
  audioPronto: false,
  audioObjectUrl: null,
  rodadaEncerrada: false,
  tocandoTrecho: false,
  tocandoPrevia: false,
  timerTrecho: null,
  timerToast: null,
  pedidoAtual: 0,
  streak: lerStreak(),
  recorde: lerNumeroSalvo(BEST_STREAK_STORAGE_KEY),
  playlistSpotify: null,
  pulosSeguidos: 0,
  timerPulo: null,
  errosRodada: 0,
  sequenciaPerdidaPorDicas: false,
  cache: new Map(),
  palpitesErrados: new Set(),
  sugestoesAtuais: [],
  sugestaoAtiva: 0,
};

function embaralhar(itens) {
  const copia = [...itens];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function indicesDoModo() {
  let indices;
  if (state.modo === "specific") {
    indices = indicesDoArtista(state.artistaSelecionado);
  } else if (state.modo === "spotify") {
    indices = faixasPorPlaylistSpotify.get(state.playlistSpotify?.id) || [];
  } else {
    indices = MUSICAS.reduce((lista, faixa, index) => {
      if (!faixa.exclusiva) lista.push(index);
      return lista;
    }, []);
  }

  if (!EH_IOS) return indices;
  const prontas = indices.filter((index) => {
    const faixa = MUSICAS[index];
    return Boolean(faixa.audioLocal || faixa.audioRemoto || faixa.previewSpotify);
  });
  return prontas.length ? prontas : indices;
}

function normalizar(texto = "") {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function normalizarTituloDistinto(texto = "") {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function escaparXml(texto = "") {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function coresDaFaixa(faixa) {
  const texto = `${faixa.titulo}|${faixa.artista}`;
  let hash = 0;
  for (let i = 0; i < texto.length; i += 1) hash = (hash * 31 + texto.charCodeAt(i)) | 0;
  const matiz = Math.abs(hash) % 360;
  return [`hsl(${matiz} 48% 13%)`, `hsl(${(matiz + 54) % 360} 68% 43%)`];
}

function criarCapaFallback(faixa) {
  const iniciais = faixa.titulo
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => Array.from(parte)[0])
    .join("")
    .toUpperCase();
  const titulo = escaparXml(faixa.titulo.toUpperCase());
  const artista = escaparXml(faixa.artista.toUpperCase());
  const [corA, corB] = coresDaFaixa(faixa);
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop stop-color="${faixa.corA || corA}"/>
          <stop offset="1" stop-color="${faixa.corB || corB}"/>
        </linearGradient>
        <pattern id="p" width="32" height="32" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="32" stroke="white" stroke-opacity=".055" stroke-width="2"/>
        </pattern>
      </defs>
      <rect width="600" height="600" fill="url(#g)"/>
      <rect width="600" height="600" fill="url(#p)"/>
      <circle cx="300" cy="270" r="165" fill="none" stroke="white" stroke-opacity=".16" stroke-width="2"/>
      <circle cx="300" cy="270" r="120" fill="none" stroke="white" stroke-opacity=".11" stroke-width="2"/>
      <text x="300" y="310" text-anchor="middle" fill="white" font-family="Arial, sans-serif" font-size="118" font-weight="800">${iniciais}</text>
      <text x="42" y="522" fill="white" font-family="Arial, sans-serif" font-size="22" font-weight="700">${Array.from(titulo).slice(0, 34).join("")}</text>
      <text x="42" y="557" fill="white" fill-opacity=".68" font-family="Arial, sans-serif" font-size="16" letter-spacing="3">${Array.from(artista).slice(0, 42).join("")}</text>
    </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function lerNumeroSalvo(chave) {
  try {
    const valor = Number.parseInt(localStorage.getItem(chave) || "0", 10);
    return Number.isFinite(valor) && valor > 0 ? valor : 0;
  } catch {
    return 0;
  }
}

function lerStreak() {
  return lerNumeroSalvo(STORAGE_KEY);
}

function salvarStreak() {
  state.recorde = Math.max(state.recorde, state.streak);
  try {
    localStorage.setItem(STORAGE_KEY, String(state.streak));
    localStorage.setItem(BEST_STREAK_STORAGE_KEY, String(state.recorde));
  } catch {
    // O jogo continua normalmente quando o navegador bloqueia o armazenamento.
  }
  refs.streakValue.textContent = String(state.streak);
  refs.bestStreakValue.textContent = String(state.recorde);
}

function lerDuracaoInicial() {
  try {
    return localStorage.getItem(START_DURATION_STORAGE_KEY) === "1" ? 1 : 0.5;
  } catch {
    return 0.5;
  }
}

function salvarDuracaoInicial() {
  try {
    localStorage.setItem(START_DURATION_STORAGE_KEY, String(state.duracaoInicial));
  } catch {
    // A escolha ainda vale durante a sessão quando o armazenamento está bloqueado.
  }
}

function indiceEstagioInicial() {
  return state.duracaoInicial === 1 ? 1 : 0;
}

function atualizarControleDuracao() {
  const comecaEmUm = state.duracaoInicial === 1;
  refs.startHalfButton.classList.toggle("is-active", !comecaEmUm);
  refs.startHalfButton.setAttribute("aria-pressed", String(!comecaEmUm));
  refs.startOneButton.classList.toggle("is-active", comecaEmUm);
  refs.startOneButton.setAttribute("aria-pressed", String(comecaEmUm));
}

function definirDuracaoInicial(valor) {
  const novaDuracao = Number(valor) === 1 ? 1 : 0.5;
  if (novaDuracao === state.duracaoInicial) return;
  state.duracaoInicial = novaDuracao;
  salvarDuracaoInicial();
  atualizarControleDuracao();
  mostrarToast(`Padrão alterado para ${formatarDuracaoFrase(novaDuracao)}.`);

  if (state.faixa && !state.rodadaEncerrada) {
    pararAudio();
    void iniciarRodada();
  }
}

function formatarSegundos(valor) {
  return Number.isInteger(valor) ? `${valor} S` : `${String(valor).replace(".", ",")} S`;
}

function formatarDuracaoFrase(valor) {
  if (valor === 0.5) return "0,5 segundo";
  if (valor === 1) return "1 segundo";
  return `${valor} segundos`;
}

function gerarWaveform() {
  refs.waveform.replaceChildren();
  const total = 58;
  for (let i = 0; i < total; i += 1) {
    const barra = document.createElement("span");
    const onda = Math.sin(i * 1.73) * 14 + Math.cos(i * 0.61) * 10;
    const altura = Math.max(8, Math.min(68, 31 + onda + ((i * 17) % 13)));
    barra.style.height = `${altura}px`;
    barra.style.setProperty("--bar-index", String(i));
    refs.waveform.append(barra);
  }
}

function faixasAtivas() {
  return indicesDoModo().map((index) => MUSICAS[index]);
}

function obterSugestoes(termo) {
  const busca = normalizar(termo);
  if (!busca) return [];
  const vistas = new Set();

  return faixasAtivas()
    .filter((faixa) => !state.palpitesErrados.has(normalizarTituloDistinto(faixa.titulo)))
    .map((faixa) => {
      const titulo = normalizar(faixa.titulo);
      const artista = normalizar(faixa.artista);
      let pontos = Number.POSITIVE_INFINITY;
      if (titulo === busca) pontos = 0;
      else if (titulo.startsWith(busca)) pontos = 1;
      else if (titulo.split(" ").some((palavra) => palavra.startsWith(busca))) pontos = 2;
      else if (titulo.includes(busca)) pontos = 3;
      else if (artista.includes(busca)) pontos = 4;
      return { faixa, pontos };
    })
    .filter(({ faixa, pontos }) => {
      const chave = normalizarTituloDistinto(faixa.titulo);
      if (!Number.isFinite(pontos) || vistas.has(chave)) return false;
      vistas.add(chave);
      return true;
    })
    .sort((a, b) =>
      a.pontos - b.pontos ||
      a.faixa.titulo.length - b.faixa.titulo.length ||
      a.faixa.titulo.localeCompare(b.faixa.titulo, "pt-BR"),
    )
    .slice(0, 7)
    .map(({ faixa }) => faixa);
}

function fecharSugestoes() {
  state.sugestoesAtuais = [];
  state.sugestaoAtiva = 0;
  refs.songSuggestions.hidden = true;
  refs.songSuggestions.replaceChildren();
  refs.guessInput.setAttribute("aria-expanded", "false");
  refs.guessInput.removeAttribute("aria-activedescendant");
}

function marcarSugestaoAtiva(indice) {
  if (!state.sugestoesAtuais.length) return;
  state.sugestaoAtiva = (indice + state.sugestoesAtuais.length) % state.sugestoesAtuais.length;
  [...refs.songSuggestions.children].forEach((item, itemIndex) => {
    const ativa = itemIndex === state.sugestaoAtiva;
    item.classList.toggle("is-active", ativa);
    item.setAttribute("aria-selected", String(ativa));
  });
  refs.guessInput.setAttribute(
    "aria-activedescendant",
    `song-suggestion-${state.sugestaoAtiva}`,
  );
}

function selecionarSugestao(indice, enviar = false) {
  const faixa = state.sugestoesAtuais[indice];
  if (!faixa) return;
  refs.guessInput.value = faixa.titulo;
  fecharSugestoes();
  if (enviar) refs.guessForm.requestSubmit();
}

function renderizarSugestoes() {
  if (state.rodadaEncerrada || refs.guessInput.disabled) {
    fecharSugestoes();
    return;
  }
  const sugestoes = obterSugestoes(refs.guessInput.value);
  state.sugestoesAtuais = sugestoes;
  state.sugestaoAtiva = 0;
  refs.songSuggestions.replaceChildren();

  if (!sugestoes.length) {
    refs.songSuggestions.hidden = true;
    refs.guessInput.setAttribute("aria-expanded", "false");
    refs.guessInput.removeAttribute("aria-activedescendant");
    return;
  }

  const fragment = document.createDocumentFragment();
  sugestoes.forEach((faixa, index) => {
    const item = document.createElement("li");
    const botao = document.createElement("button");
    const titulo = document.createElement("strong");
    const artista = document.createElement("span");
    item.id = `song-suggestion-${index}`;
    item.setAttribute("role", "option");
    item.setAttribute("aria-selected", String(index === 0));
    item.classList.toggle("is-active", index === 0);
    botao.type = "button";
    botao.tabIndex = -1;
    titulo.textContent = faixa.titulo;
    artista.textContent = faixa.artista;
    botao.append(titulo, artista);
    botao.addEventListener("click", () => selecionarSugestao(index));
    item.append(botao);
    fragment.append(item);
  });
  refs.songSuggestions.append(fragment);
  refs.songSuggestions.hidden = false;
  refs.guessInput.setAttribute("aria-expanded", "true");
  marcarSugestaoAtiva(0);
}

function popularOpcoes() {
  fecharSugestoes();
}

function popularArtistas() {
  const fragment = document.createDocumentFragment();
  ARTISTAS.forEach((artista) => {
    const option = document.createElement("option");
    option.value = artista;
    option.textContent = artista;
    fragment.append(option);
  });
  refs.artistSelect.replaceChildren(fragment);
  refs.artistSelect.value = state.artistaSelecionado;
}

function atualizarModoInterface() {
  [
    [refs.randomTab, "random"],
    [refs.specificTab, "specific"],
    [refs.spotifyTab, "spotify"],
  ].forEach(([aba, modo]) => {
    aba.classList.toggle("is-active", state.modo === modo);
    aba.setAttribute("aria-selected", String(state.modo === modo));
  });
  refs.specificControls.hidden = state.modo !== "specific";
  refs.spotifyControls.hidden = state.modo !== "spotify";
  refs.artistSelect.value = state.artistaSelecionado;

  const total = indicesDoModo().length;
  const rotulo = `${total} ${total === 1 ? "faixa" : "faixas"}`;
  refs.artistTrackCount.textContent = rotulo;

  if (state.modo === "specific") {
    refs.modeSummary.textContent = `${rotulo} de ${state.artistaSelecionado}`;
  } else if (state.modo === "spotify" && state.playlistSpotify) {
    const { nome, imagem } = state.playlistSpotify;
    refs.spotifyPlaylistName.textContent = nome;
    refs.spotifyPlaylistName.title = nome;
    refs.spotifyPlaylistCover.src = imagem || criarCapaFallback({ titulo: nome, artista: "Spotify" });
    refs.modeSummary.textContent = `${rotulo} · ordem aleatória`;
  } else {
    refs.modeSummary.textContent = `${MUSICAS_ALEATORIAS.length} faixas da playlist · ordem aleatória`;
  }
  atualizarControleDuracao();
}

function prepararFila() {
  state.ordem = embaralhar(indicesDoModo());
  state.posicao = 0;
  popularOpcoes();
  atualizarModoInterface();
}

function ativarModo(modo, artista = state.artistaSelecionado) {
  if (!["random", "specific", "spotify"].includes(modo)) return false;
  if (modo === "spotify" && !state.playlistSpotify) {
    abrirSeletorPlaylists();
    return false;
  }
  const modoAnterior = state.modo;
  const artistaAnterior = state.artistaSelecionado;
  if (modo === "specific") {
    const artistaValido = ARTISTAS.find((item) => normalizar(item) === normalizar(artista));
    if (!artistaValido) return false;
    state.artistaSelecionado = artistaValido;
  }

  const nadaMudou = modoAnterior === modo &&
    (modo === "random" || artistaAnterior === state.artistaSelecionado);
  if (nadaMudou) return true;

  state.modo = modo;
  salvarModo();
  pararAudio();
  if (refs.resultDialog.open) refs.resultDialog.close();
  prepararFila();
  void iniciarRodada();
  return true;
}

function salvarModo() {
  try {
    localStorage.setItem(MODE_STORAGE_KEY, state.modo);
  } catch {
    // Sem armazenamento o jogo apenas volta ao modo padrão na próxima visita.
  }
}

function definirStatus(tipo, texto) {
  refs.catalogStatus.classList.toggle("is-ready", tipo === "ready");
  refs.catalogStatus.classList.toggle("is-error", tipo === "error");
  refs.catalogStatus.lastChild.textContent = ` ${texto}`;
}

function mostrarToast(mensagem) {
  window.clearTimeout(state.timerToast);
  refs.toast.textContent = mensagem;
  refs.toast.classList.add("is-visible");
  state.timerToast = window.setTimeout(() => {
    refs.toast.classList.remove("is-visible");
  }, 3000);
}

function buscarJsonp(url, timeoutMs = 9000) {
  return new Promise((resolve, reject) => {
    const callback = `__ouvidoRelampago_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const script = document.createElement("script");
    const timer = window.setTimeout(() => finalizar(new Error("Tempo de resposta esgotado")), timeoutMs);

    const limpar = () => {
      window.clearTimeout(timer);
      script.remove();
      try {
        delete window[callback];
      } catch {
        window[callback] = undefined;
      }
    };

    const finalizar = (erro, dados) => {
      limpar();
      if (erro) reject(erro);
      else resolve(dados);
    };

    window[callback] = (dados) => finalizar(null, dados);
    script.async = true;
    script.onerror = () => finalizar(new Error("Catálogo indisponível"));
    const separador = url.includes("?") ? "&" : "?";
    script.src = `${url}${separador}callback=${encodeURIComponent(callback)}`;
    document.head.append(script);
  });
}

async function buscarCatalogo(url, timeoutMs = 9000) {
  const controle = new AbortController();
  const timer = window.setTimeout(() => controle.abort(), timeoutMs);

  try {
    const resposta = await fetch(url, {
      cache: "force-cache",
      mode: "cors",
      signal: controle.signal,
    });
    if (!resposta.ok) throw new Error(`Catálogo respondeu ${resposta.status}`);
    return await resposta.json();
  } catch (erroFetch) {
    console.warn("Busca direta do catálogo falhou; tentando JSONP.", erroFetch);
    return buscarJsonp(url, timeoutMs);
  } finally {
    window.clearTimeout(timer);
  }
}

async function buscarNoItunes(faixa) {
  const chaveCache = faixa.spotifyId || faixa.busca;
  if (state.cache.has(chaveCache)) return state.cache.get(chaveCache);

  const tituloEsperado = normalizar(faixa.titulo);
  const baseEsperada = normalizar(faixa.tituloBase || faixa.titulo);
  const artistaEsperado = normalizar(faixa.artistas[0] || faixa.artista);
  const termoComAlbum = `${faixa.titulo} ${faixa.album || ""}`.trim();
  const buscaBase = `${faixa.tituloBase || faixa.titulo} ${faixa.artistas[0] || ""}`.trim();
  const consultas = [
    { termo: faixa.busca, pais: "BR" },
    ...(buscaBase !== faixa.busca ? [{ termo: buscaBase, pais: "BR" }] : []),
    { termo: termoComAlbum, pais: "BR" },
    { termo: faixa.titulo, pais: "BR" },
    { termo: termoComAlbum, pais: "US" },
  ];

  for (const consulta of consultas) {
    const params = new URLSearchParams({
      term: consulta.termo,
      country: consulta.pais,
      media: "music",
      entity: "song",
      limit: "25",
    });
    const dados = await buscarCatalogo(`https://itunes.apple.com/search?${params}`);
    const resultados = Array.isArray(dados.results) ? dados.results : [];
    const candidatos = resultados
      .filter((item) => typeof item.previewUrl === "string" && item.previewUrl.startsWith("https://"))
      .map((item) => {
        const titulo = normalizar(item.trackName);
        const artista = normalizar(item.artistName);
        const tituloCompativel =
          titulo.includes(tituloEsperado) ||
          tituloEsperado.includes(titulo) ||
          normalizar(tituloBase(item.trackName)) === baseEsperada;
        const pontosTitulo = titulo === tituloEsperado ? 0 : tituloCompativel ? 8 : 100;
        const pontosArtista =
          artista.includes(artistaEsperado) || artistaEsperado.includes(artista) ? 0 : 20;
        return { item, pontos: pontosTitulo + pontosArtista };
      })
      .filter(({ pontos }) => pontos < 100)
      .sort((a, b) => a.pontos - b.pontos);

    const melhor = candidatos[0]?.item;
    if (!melhor) continue;

    const resolvida = {
      ...faixa,
      titulo: faixa.titulo,
      artista: faixa.artista,
      album: faixa.album || melhor.collectionName,
      ano:
        faixa.ano ||
        (melhor.releaseDate ? String(new Date(melhor.releaseDate).getUTCFullYear()) : ""),
      audio: melhor.previewUrl,
      capa:
        faixa.capaSpotify ||
        (melhor.artworkUrl100 || "")
          .replace("100x100bb", "600x600bb")
          .replace("100x100-75", "600x600-75") ||
        criarCapaFallback(faixa),
    };
    state.cache.set(chaveCache, resolvida);
    return resolvida;
  }

  const erro = new Error("Prévia não encontrada");
  erro.codigo = "SEM_PREVIA";
  throw erro;
}

async function resolverFaixa(faixa, pedido) {
  const fallback = {
    ...faixa,
    audio: faixa.audioLocal || faixa.audioRemoto || faixa.previewSpotify,
    capa: faixa.capaLocal || faixa.capaSpotify || faixa.capaRemota || criarCapaFallback(faixa),
  };

  if (faixa.audioLocal || faixa.audioRemoto) return fallback;

  try {
    const doItunes = await buscarNoItunes(faixa);
    if (!faixa.previewSpotify) return doItunes;
    // A prévia do próprio Spotify é exatamente a versão da playlist.
    return { ...doItunes, audio: faixa.previewSpotify, audioReserva: doItunes.audio };
  } catch (erro) {
    if (pedido === state.pedidoAtual && !faixa.previewSpotify) {
      console.warn("Não foi possível carregar a prévia:", erro);
    }
    return {
      ...fallback,
      indisponibilidade: erro?.codigo === "SEM_PREVIA" ? "sem_previa" : "catalogo",
    };
  }
}

function aguardarAudioCarregar() {
  return new Promise((resolve, reject) => {
    if (refs.audio.readyState >= 1) {
      resolve("carregado");
      return;
    }
    const timer = window.setTimeout(() => finalizar(null, "adiado"), 4500);
    const limpar = () => {
      window.clearTimeout(timer);
      refs.audio.removeEventListener("loadedmetadata", sucesso);
      refs.audio.removeEventListener("loadeddata", sucesso);
      refs.audio.removeEventListener("canplay", sucesso);
      refs.audio.removeEventListener("error", falha);
    };
    const finalizar = (erro, estado) => {
      limpar();
      if (erro) reject(erro);
      else resolve(estado);
    };
    const sucesso = () => {
      finalizar(null, "carregado");
    };
    const falha = () => {
      finalizar(new Error("Falha ao carregar o áudio"));
    };
    refs.audio.addEventListener("loadedmetadata", sucesso, { once: true });
    refs.audio.addEventListener("loadeddata", sucesso, { once: true });
    refs.audio.addEventListener("canplay", sucesso, { once: true });
    refs.audio.addEventListener("error", falha, { once: true });
  });
}

function liberarAudioObjectUrl() {
  if (!state.audioObjectUrl) return;
  URL.revokeObjectURL(state.audioObjectUrl);
  state.audioObjectUrl = null;
}

async function criarFonteCompativelIOS(url, pedido) {
  const resposta = await fetch(url, {
    cache: "force-cache",
    mode: "cors",
  });
  if (!resposta.ok) throw new Error(`Prévia respondeu ${resposta.status}`);

  const dados = await resposta.arrayBuffer();
  if (pedido !== state.pedidoAtual) return null;

  const tipoRecebido = resposta.headers.get("content-type") || "";
  const tipoCompativel = tipoRecebido.includes("mpeg") ? "audio/mpeg" : "audio/mp4";
  // O servidor da Apple pode rotular um AAC/M4A como audio/x-m4p. As prévias
  // do Spotify já são MP3. Em ambos os casos recriamos o Blob com o MIME que
  // o Safari do iPhone reconhece de forma confiável.
  return URL.createObjectURL(new Blob([dados], { type: tipoCompativel }));
}

async function prepararAudio(resolvida, pedido) {
  state.audioPronto = false;
  refs.playButton.disabled = true;
  refs.previewButton.disabled = true;
  pararAudio();
  liberarAudioObjectUrl();
  refs.audio.removeAttribute("src");
  if (!EH_IOS) refs.audio.load();

  if (!resolvida.audio) {
    pularFaixaSemPrevia(pedido);
    return;
  }

  try {
    let fonteAudio = resolvida.audio;

    if (EH_IOS && /^https:\/\//i.test(resolvida.audio)) {
      definirStatus("loading", "PREPARANDO ÁUDIO");
      try {
        const fonteCompativel = await criarFonteCompativelIOS(resolvida.audio, pedido);
        if (pedido !== state.pedidoAtual) {
          if (fonteCompativel) URL.revokeObjectURL(fonteCompativel);
          return { pronto: false, motivo: "cancelado" };
        }
        if (fonteCompativel) {
          state.audioObjectUrl = fonteCompativel;
          fonteAudio = fonteCompativel;
        }
      } catch (erro) {
        // Se o download via fetch falhar, ainda tentamos a URL original.
        console.warn("Conversão da prévia para iPhone falhou; usando a URL original.", erro);
      }
    }

    refs.audio.src = fonteAudio;

    // No Safari do iPhone, load() pode permanecer bloqueado até um toque do
    // usuário. A URL já está pronta; o próprio play() do botão fará a carga.
    if (EH_IOS) {
      if (pedido !== state.pedidoAtual) return { pronto: false, motivo: "cancelado" };
      state.audioPronto = true;
      state.pulosSeguidos = 0;
      refs.playButton.disabled = false;
      refs.previewButton.disabled = false;
      definirStatus("ready", state.audioObjectUrl ? "ÁUDIO PRONTO" : "TOQUE PARA CARREGAR");
      return { pronto: true, motivo: null };
    }

    refs.audio.load();
    const carregamento = await aguardarAudioCarregar();
    if (pedido !== state.pedidoAtual) return { pronto: false, motivo: "cancelado" };
    state.audioPronto = true;
    state.pulosSeguidos = 0;
    refs.playButton.disabled = false;
    refs.previewButton.disabled = false;
    definirStatus(
      "ready",
      resolvida.audio === state.faixa.audioLocal
        ? "ARQUIVO LOCAL"
        : carregamento === "adiado"
          ? "TOQUE PARA CARREGAR"
          : "PRÉVIA CONECTADA",
    );
    preCarregarProxima();
  } catch (erro) {
    console.warn("Falha ao preparar a prévia.", erro);
    if (pedido !== state.pedidoAtual) return;
    if (resolvida.audioReserva && resolvida.audioReserva !== resolvida.audio) {
      state.resolvida = { ...resolvida, audio: resolvida.audioReserva, audioReserva: "" };
      await prepararAudio(state.resolvida, pedido);
      return;
    }
    state.audioPronto = false;
    refs.playButton.disabled = true;
    refs.previewButton.disabled = true;
    pularFaixaSemPrevia(pedido);
  }
}

function pularFaixaSemPrevia(pedido) {
  if (pedido !== state.pedidoAtual || state.rodadaEncerrada) return;
  state.pulosSeguidos += 1;
  if (state.pulosSeguidos > LIMITE_PULOS_SEGUIDOS) {
    definirStatus("error", "PRÉVIAS INDISPONÍVEIS");
    refs.fileState.textContent = "SEM CONEXÃO COM O CATÁLOGO";
    refs.formFeedback.textContent =
      "Várias faixas seguidas sem prévia. Verifique a internet e clique em “Não sei” para tentar outra (sua sequência não é afetada).";
    refs.formFeedback.className = "form-feedback is-error";
    return;
  }
  definirStatus("error", "SEM PRÉVIA · PULANDO");
  refs.fileState.textContent = "PRÉVIA NÃO ENCONTRADA";
  window.clearTimeout(state.timerPulo);
  state.timerPulo = window.setTimeout(() => {
    if (pedido !== state.pedidoAtual || state.rodadaEncerrada) return;
    mostrarToast("Faixa sem prévia disponível — pulada sem afetar a sequência.");
    proximaRodada();
  }, 1100);
}

function preCarregarProxima() {
  const indice = state.ordem[state.posicao + 1];
  const faixa = MUSICAS[indice];
  if (!faixa || faixa.audioLocal) return;
  void buscarNoItunes(faixa)
    .then((resolvida) => {
      const audio = faixa.previewSpotify || resolvida.audio;
      if (!audio) return;
      const link = document.createElement("link");
      link.rel = "prefetch";
      link.as = "audio";
      link.href = audio;
      document.head.append(link);
      window.setTimeout(() => link.remove(), 60_000);
    })
    .catch(() => {});
}

function pararAudio() {
  window.clearTimeout(state.timerTrecho);
  state.timerTrecho = null;
  state.tocandoTrecho = false;
  state.tocandoPrevia = false;
  refs.audio.pause();
  refs.playButton.classList.remove("is-playing");
  refs.waveform.classList.remove("is-playing");
  refs.heardMarker.classList.remove("is-playing");
  refs.previewButton.innerHTML = '<span aria-hidden="true">▶</span> OUVIR PRÉVIA';
  if (refs.waveform.children.length) atualizarWaveform();
}

function atualizarProgressoReproducao(decorrido, total) {
  const proporcaoNoTrecho = total > 0 ? Math.min(1, Math.max(0, decorrido / total)) : 0;
  const posicaoNaEscala = Math.min(1, decorrido / 5);
  const barras = [...refs.waveform.children];
  const totalLiberado = Math.ceil(barras.length * Math.min(1, total / 5));
  const totalTocado = Math.ceil(totalLiberado * proporcaoNoTrecho);

  barras.forEach((barra, index) => {
    barra.classList.toggle("is-played", index < totalTocado);
  });
  refs.heardMarker.style.left = `${posicaoNaEscala * 100}%`;
  refs.durationFill.style.width = `${posicaoNaEscala * 100}%`;
}

async function tocarTrecho() {
  if (!state.audioPronto || state.rodadaEncerrada) {
    if (!state.audioPronto) mostrarToast("A prévia ainda não está disponível para esta faixa.");
    return false;
  }

  pararAudio();
  const segundos = ESTAGIOS[state.estagio].segundos;
  try {
    if (refs.audio.readyState > 0) refs.audio.currentTime = INICIO_TRECHO;
    await refs.audio.play();
    state.tocandoTrecho = true;
    refs.playButton.classList.add("is-playing");
    refs.waveform.classList.add("is-playing");
    refs.heardMarker.classList.add("is-playing");
    atualizarProgressoReproducao(0, segundos);
    const atualizarRelogio = () => {
      if (!state.tocandoTrecho) return;
      const decorrido = Math.min(
        segundos,
        Math.max(0, refs.audio.currentTime - INICIO_TRECHO),
      );
      refs.audioTime.textContent = `00:${decorrido.toFixed(1).padStart(4, "0")}`;
      atualizarProgressoReproducao(decorrido, segundos);
      if (decorrido < segundos) requestAnimationFrame(atualizarRelogio);
    };
    requestAnimationFrame(atualizarRelogio);

    state.timerTrecho = window.setTimeout(() => {
      refs.audio.pause();
      if (refs.audio.readyState > 0) refs.audio.currentTime = INICIO_TRECHO;
      state.tocandoTrecho = false;
      refs.playButton.classList.remove("is-playing");
      refs.waveform.classList.remove("is-playing");
      refs.heardMarker.classList.remove("is-playing");
      refs.audioTime.textContent = "00:00.0";
      atualizarWaveform();
    }, segundos * 1000);
    return true;
  } catch (erro) {
    console.warn("Falha de reprodução.", erro, refs.audio.error);
    state.audioPronto = EH_IOS;
    refs.playButton.disabled = !EH_IOS;
    definirStatus("error", EH_IOS ? "TOQUE NOVAMENTE" : "ÁUDIO BLOQUEADO");
    const detalhe = erro?.name && erro.name !== "Error" ? ` (${erro.name})` : "";
    mostrarToast(`O navegador não conseguiu reproduzir esta prévia${detalhe}.`);
    return false;
  }
}

async function alternarPreviaCompleta() {
  if (!state.audioPronto) return;
  if (state.tocandoPrevia) {
    pararAudio();
    return;
  }
  pararAudio();
  try {
    if (refs.audio.readyState > 0) refs.audio.currentTime = INICIO_TRECHO;
    await refs.audio.play();
    state.tocandoPrevia = true;
    refs.previewButton.innerHTML = '<span aria-hidden="true">Ⅱ</span> PAUSAR PRÉVIA';
  } catch {
    mostrarToast("Não foi possível tocar a prévia completa.");
  }
}

function atualizarWaveform() {
  const segundos = ESTAGIOS[state.estagio].segundos;
  const proporcao = segundos / 5;
  const barras = [...refs.waveform.children];
  barras.forEach((barra, index) => {
    barra.classList.toggle("is-heard", index < Math.ceil(barras.length * proporcao));
    barra.classList.remove("is-played");
  });
  refs.heardMarker.style.left = `${Math.min(100, proporcao * 100)}%`;
  refs.durationFill.style.width = `${proporcao * 100}%`;
  refs.durationProgress.setAttribute("aria-valuenow", String(segundos));
}

function atualizarEstagio() {
  const atual = ESTAGIOS[state.estagio];
  const estagioInicial = indiceEstagioInicial();
  const dicasUsadas = Math.max(0, state.estagio - estagioInicial);
  const totalDicas = ESTAGIOS.length - 1 - estagioInicial;
  refs.challengeDuration.textContent = `${formatarDuracaoFrase(atual.segundos)}?`;
  refs.clipLabel.textContent = `TRECHO LIBERADO · ${formatarSegundos(atual.segundos)}`;
  refs.playDuration.textContent = formatarSegundos(atual.segundos);
  refs.playButton.setAttribute("aria-label", `Tocar trecho de ${atual.rotulo} desde o início`);
  refs.hintCount.textContent = `${dicasUsadas} DE ${totalDicas} USADAS · LIMITE ${LIMITE_DICAS_STREAK}`;

  refs.hintItems.forEach((item, index) => {
    item.classList.toggle("is-skipped", index < estagioInicial);
    item.classList.toggle("is-unlocked", index >= estagioInicial && index < state.estagio);
    item.classList.toggle("is-current", index === state.estagio);
  });

  refs.hintButton.disabled = state.estagio >= ESTAGIOS.length - 1 || state.rodadaEncerrada;
  refs.hintButton.lastChild.textContent =
    state.estagio >= ESTAGIOS.length - 1 ? " TODAS AS DICAS ABERTAS" : " PRECISO DE UMA DICA";
  atualizarWaveform();
  atualizarPistasReveladas();
}

function atualizarPistasReveladas() {
  refs.revealedHints.replaceChildren();
  const fragment = document.createDocumentFragment();

  if (state.estagio >= 6) {
    const chipArtista = document.createElement("span");
    chipArtista.className = "hint-chip";
    chipArtista.innerHTML = `ARTISTA: <strong>${escaparXml(state.resolvida?.artista || state.faixa.artista)}</strong>`;
    fragment.append(chipArtista);
    refs.metaArtist.textContent = state.resolvida?.artista || state.faixa.artista;
    refs.metaArtist.classList.add("is-revealed");
  }

  if (state.estagio >= 7) {
    const primeiraLetra = state.faixa.titulo.match(/[A-Za-zÀ-ÖØ-öø-ÿ0-9]/)?.[0]?.toUpperCase() || "?";
    const chipInicial = document.createElement("span");
    chipInicial.className = "hint-chip";
    chipInicial.innerHTML = `PRIMEIRA LETRA: <strong>${primeiraLetra}</strong>`;
    fragment.append(chipInicial);
  }

  if (!fragment.childNodes.length) {
    const vazio = document.createElement("span");
    vazio.textContent = "Nenhuma pista extra revelada.";
    fragment.append(vazio);
  }

  refs.revealedHints.append(fragment);
}

function dicasUsadasNaRodada() {
  return Math.max(0, state.estagio - indiceEstagioInicial());
}

function verificarLimiteDeDicas() {
  if (
    state.sequenciaPerdidaPorDicas ||
    dicasUsadasNaRodada() <= LIMITE_DICAS_STREAK
  ) {
    return false;
  }

  state.sequenciaPerdidaPorDicas = true;
  state.streak = 0;
  salvarStreak();
  return true;
}

function usarDica({ automatica = false } = {}) {
  if (state.rodadaEncerrada || state.estagio >= ESTAGIOS.length - 1) return null;
  state.estagio += 1;
  atualizarEstagio();
  const atual = ESTAGIOS[state.estagio];
  const perdeuSequencia = verificarLimiteDeDicas();
  const prefixo = automatica ? `Após ${state.errosRodada} erros, dica automática: ` : "";

  if (atual.tipo === "audio") {
    refs.formFeedback.textContent = `${prefixo}agora você pode ouvir ${atual.rotulo}.`;
    refs.formFeedback.className = "form-feedback";
    mostrarToast(
      perdeuSequencia
        ? `Limite de ${LIMITE_DICAS_STREAK} dicas ultrapassado: sequência zerada.`
        : `${automatica ? "Dica automática" : "Dica liberada"}: ${atual.rotulo} de áudio.`,
    );
  } else if (atual.tipo === "artista") {
    refs.formFeedback.textContent = `${prefixo}artista revelado: ${state.resolvida?.artista || state.faixa.artista}.`;
    refs.formFeedback.className = "form-feedback";
    mostrarToast(
      perdeuSequencia
        ? `Limite de ${LIMITE_DICAS_STREAK} dicas ultrapassado: sequência zerada.`
        : `${automatica ? "Dica automática" : "Dica liberada"}: artista da faixa.`,
    );
  } else {
    const letra = state.faixa.titulo.match(/[A-Za-zÀ-ÖØ-öø-ÿ0-9]/)?.[0]?.toUpperCase() || "?";
    refs.formFeedback.textContent = `${prefixo}o título começa com “${letra}”.`;
    refs.formFeedback.className = "form-feedback";
    mostrarToast(
      perdeuSequencia
        ? `Limite de ${LIMITE_DICAS_STREAK} dicas ultrapassado: sequência zerada.`
        : `${automatica ? "Dica automática" : "Última dica liberada"}: primeira letra.`,
    );
  }

  return {
    estagio: state.estagio,
    tipo: atual.tipo,
    rotulo: atual.rotulo,
    automatica,
    perdeuSequencia,
  };
}

function respostaCorreta(palpite) {
  const aceitas = [state.faixa.titulo, ...(state.faixa.aliases || [])].map(normalizar);
  if (aceitas.includes(normalizar(palpite))) return true;
  // Outra versão da mesma música ("Rhiannon - Live 1977" × "Rhiannon - Live at…") também vale.
  const baseResposta = normalizar(state.faixa.tituloBase || tituloBase(state.faixa.titulo));
  return Boolean(baseResposta) && normalizar(tituloBase(palpite)) === baseResposta;
}

function validarPalpite(valor) {
  const palpite = String(valor || "").trim();
  if (state.rodadaEncerrada) return { ok: false, motivo: "rodada_encerrada" };
  if (!palpite) {
    refs.formFeedback.textContent = "Digite um título antes de confirmar.";
    refs.formFeedback.className = "form-feedback is-error";
    refs.guessInput.focus();
    return { ok: false, motivo: "vazio" };
  }
  if (palpite.length > 120) return { ok: false, motivo: "muito_longo" };

  if (respostaCorreta(palpite)) {
    state.streak += 1;
    salvarStreak();
    encerrarRodada(true);
    return {
      ok: true,
      correto: true,
      streak: state.streak,
      faixa: { titulo: state.faixa.titulo, artista: state.resolvida.artista },
    };
  }

  refs.guessInput.classList.remove("is-wrong");
  void refs.guessInput.offsetWidth;
  refs.guessInput.classList.add("is-wrong");
  const palpiteNormalizado = normalizar(palpite);
  const palpiteDistinto = normalizarTituloDistinto(palpite);
  const faixasDisponiveis = faixasAtivas();
  const faixaTentada =
    faixasDisponiveis.find((faixa) =>
      [faixa.titulo, ...(faixa.aliases || [])].some(
        (titulo) => normalizarTituloDistinto(titulo) === palpiteDistinto,
      ),
    ) ||
    faixasDisponiveis.find((faixa) =>
      [faixa.titulo, ...(faixa.aliases || [])].some(
        (titulo) => normalizar(titulo) === palpiteNormalizado,
      ),
    );
  if (faixaTentada) {
    state.palpitesErrados.add(normalizarTituloDistinto(faixaTentada.titulo));
  }
  state.errosRodada += 1;
  refs.guessInput.value = "";
  fecharSugestoes();
  const mensagemErro = faixaTentada
    ? `“${faixaTentada.titulo}” não é a resposta e saiu da lista desta rodada.`
    : "Ainda não. Tente uma das sugestões ou peça uma dica.";
  const dicaAutomatica =
    state.errosRodada >= ERROS_PARA_DICA_AUTOMATICA
      ? usarDica({ automatica: true })
      : null;
  refs.formFeedback.textContent = dicaAutomatica
    ? `${mensagemErro} Dica automática: ${dicaAutomatica.rotulo}.${
      dicaAutomatica.perdeuSequencia
        ? ` O limite de ${LIMITE_DICAS_STREAK} dicas foi ultrapassado e a sequência voltou a zero.`
        : ""
    }`
    : state.errosRodada >= ERROS_PARA_DICA_AUTOMATICA
      ? `${mensagemErro} Todas as dicas já estão abertas.`
      : `${mensagemErro} ${state.errosRodada}/${ERROS_PARA_DICA_AUTOMATICA} erros para liberar uma dica automática.`;
  refs.formFeedback.className = "form-feedback is-error";
  return {
    ok: true,
    correto: false,
    streak: state.streak,
    erros: state.errosRodada,
    dicaAutomatica,
  };
}

function revelarMetadados() {
  const faixa = state.resolvida;
  refs.coverFrame.classList.remove("is-concealed");
  refs.coverImage.alt = `Capa de ${faixa.album}, de ${faixa.artista}`;

  [
    [refs.metaTitle, faixa.titulo],
    [refs.metaArtist, faixa.artista],
    [refs.metaAlbum, faixa.album],
    [refs.metaYear, faixa.ano],
  ].forEach(([elemento, valor]) => {
    elemento.textContent = valor || "Não informado";
    elemento.classList.add("is-revealed");
  });

  refs.filePreview.classList.add("is-revealed");
  refs.fileState.textContent = "ARQUIVO IDENTIFICADO";
}

function encerrarRodada(acertou) {
  if (state.rodadaEncerrada) return;
  state.rodadaEncerrada = true;
  pararAudio();
  fecharSugestoes();
  revelarMetadados();

  refs.guessInput.disabled = true;
  refs.submitButton.disabled = true;
  refs.hintButton.disabled = true;
  refs.giveUpButton.disabled = true;

  const faixa = state.resolvida;
  refs.resultDialog.classList.toggle("is-loss", !acertou);
  refs.resultKicker.textContent = acertou ? "VOCÊ ACERTOU" : "RESPOSTA REVELADA";
  refs.resultTitle.textContent = acertou ? "Ouvido afiado." : "Fica para a próxima.";
  refs.resultSong.textContent = faixa.titulo;
  refs.resultArtist.textContent = faixa.artista;
  refs.resultAlbum.textContent = `${faixa.album}${faixa.ano ? ` · ${faixa.ano}` : ""}`;
  refs.resultCover.src = faixa.capa;
  refs.resultCover.alt = `Capa de ${faixa.album}`;
  refs.resultMessage.textContent = acertou
    ? state.sequenciaPerdidaPorDicas
      ? `Você acertou, mas ultrapassou o limite de ${LIMITE_DICAS_STREAK} dicas. A sequência foi reiniciada e agora está em ${state.streak}.`
      : `Acerto com ${ESTAGIOS[state.estagio].rotulo}. Sua sequência agora é de ${state.streak} ${state.streak === 1 ? "acerto" : "acertos"}.`
    : "A sequência voltou a zero, mas a próxima faixa já está pronta para uma nova tentativa.";

  window.setTimeout(() => refs.resultDialog.showModal(), 360);
}

function desistir() {
  if (state.rodadaEncerrada) return null;
  if (!state.audioPronto) {
    mostrarToast("Faixa pulada sem afetar a sequência.");
    proximaRodada();
    return { desistiu: false, pulou: true, streak: state.streak };
  }
  state.streak = 0;
  salvarStreak();
  encerrarRodada(false);
  return {
    desistiu: true,
    streak: state.streak,
    faixa: {
      titulo: state.resolvida.titulo,
      artista: state.resolvida.artista,
      album: state.resolvida.album,
    },
  };
}

function resetarInterface() {
  state.estagio = indiceEstagioInicial();
  state.rodadaEncerrada = false;
  state.audioPronto = false;
  state.errosRodada = 0;
  state.sequenciaPerdidaPorDicas = false;
  state.palpitesErrados.clear();
  fecharSugestoes();
  refs.audioTime.textContent = "00:00.0";
  refs.coverFrame.classList.add("is-concealed");
  refs.filePreview.classList.remove("is-revealed");
  refs.fileState.textContent = "IDENTIDADE OCULTA";
  refs.guessInput.disabled = false;
  refs.guessInput.value = "";
  refs.guessInput.classList.remove("is-wrong");
  refs.submitButton.disabled = false;
  refs.giveUpButton.disabled = false;
  refs.formFeedback.textContent = "Pressione Enter para usar a primeira sugestão.";
  refs.formFeedback.className = "form-feedback";
  refs.previewButton.disabled = true;

  [
    [refs.metaTitle, "••••••••••••"],
    [refs.metaArtist, "••••••••••••"],
    [refs.metaAlbum, "••••••••••••"],
    [refs.metaYear, "••••"],
  ].forEach(([elemento, texto]) => {
    elemento.textContent = texto;
    elemento.classList.remove("is-revealed");
  });
  atualizarEstagio();
}

async function iniciarRodada() {
  pararAudio();
  window.clearTimeout(state.timerPulo);

  if (!MUSICAS[state.ordem[state.posicao]]) {
    // Fila vazia ou inválida: volta ao catálogo padrão em vez de travar.
    if (state.modo !== "random") state.modo = "random";
    prepararFila();
  }
  const indice = state.ordem[state.posicao];
  resetarInterface();
  state.faixa = MUSICAS[indice];
  state.resolvida = {
    ...state.faixa,
    audio: state.faixa.audioLocal,
    capa: state.faixa.capaLocal || state.faixa.capaSpotify || criarCapaFallback(state.faixa),
  };

  const numero = state.posicao + 1;
  const total = state.ordem.length;
  const largura = Math.max(2, String(total).length);
  refs.roundCounter.textContent = `FAIXA ${String(numero).padStart(largura, "0")} / ${String(total).padStart(largura, "0")}`;
  refs.fileNumber.textContent = `#${String(state.faixa.playlistIndex || indice + 1).padStart(3, "0")}`;
  refs.coverImage.src = state.resolvida.capa;
  refs.coverImage.alt = "Capa do álbum oculta";
  definirStatus("loading", "CARREGANDO PRÉVIA");
  refs.playButton.disabled = true;

  const pedido = ++state.pedidoAtual;
  const resolvida = await resolverFaixa(state.faixa, pedido);
  if (pedido !== state.pedidoAtual) return;

  state.resolvida = resolvida;
  refs.coverImage.src = resolvida.capa;
  // Se não houver prévia, prepararAudio pula a faixa sozinho (sem afetar a sequência).
  await prepararAudio(resolvida, pedido);
}

function proximaRodada() {
  pararAudio();
  if (refs.resultDialog.open) refs.resultDialog.close();
  state.posicao += 1;
  if (state.posicao >= state.ordem.length) {
    state.ordem = embaralhar(indicesDoModo());
    state.posicao = 0;
  }
  void iniciarRodada();
}

function registrarEventos() {
  refs.randomTab.addEventListener("click", () => ativarModo("random"));
  refs.specificTab.addEventListener("click", () => ativarModo("specific"));
  refs.spotifyTab.addEventListener("click", () => ativarModo("spotify"));
  refs.changePlaylistButton.addEventListener("click", abrirSeletorPlaylists);
  registrarEventosSpotify();
  refs.startHalfButton.addEventListener("click", () => definirDuracaoInicial(0.5));
  refs.startOneButton.addEventListener("click", () => definirDuracaoInicial(1));
  refs.artistSelect.addEventListener("change", () => {
    ativarModo("specific", refs.artistSelect.value);
  });
  refs.playButton.addEventListener("click", () => void tocarTrecho());
  refs.hintButton.addEventListener("click", () => usarDica());
  refs.giveUpButton.addEventListener("click", desistir);
  refs.previewButton.addEventListener("click", () => void alternarPreviaCompleta());
  refs.nextButton.addEventListener("click", proximaRodada);

  refs.guessForm.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const resultado = validarPalpite(refs.guessInput.value);
    if (resultado.correto) {
      refs.formFeedback.textContent = "Resposta correta!";
      refs.formFeedback.className = "form-feedback is-success";
    }
  });

  refs.guessInput.addEventListener("keydown", (evento) => {
    if (evento.key === "ArrowDown" && state.sugestoesAtuais.length) {
      evento.preventDefault();
      marcarSugestaoAtiva(state.sugestaoAtiva + 1);
      return;
    }
    if (evento.key === "ArrowUp" && state.sugestoesAtuais.length) {
      evento.preventDefault();
      marcarSugestaoAtiva(state.sugestaoAtiva - 1);
      return;
    }
    if (evento.key === "Escape") {
      fecharSugestoes();
      return;
    }
    if (evento.key === "Enter" && state.sugestoesAtuais.length) {
      evento.preventDefault();
      selecionarSugestao(state.sugestaoAtiva, true);
    }
  });

  refs.guessInput.addEventListener("input", () => {
    refs.guessInput.classList.remove("is-wrong");
    renderizarSugestoes();
    if (refs.formFeedback.classList.contains("is-error")) {
      refs.formFeedback.textContent = "Pressione Enter para usar a primeira sugestão.";
      refs.formFeedback.className = "form-feedback";
    }
  });

  refs.guessInput.addEventListener("focus", renderizarSugestoes);
  refs.guessInput.addEventListener("blur", () => {
    window.setTimeout(fecharSugestoes, 120);
  });

  refs.audio.addEventListener("ended", pararAudio);
  refs.resultDialog.addEventListener("cancel", (evento) => evento.preventDefault());

  document.addEventListener("keydown", (evento) => {
    if (evento.code !== "Space" || evento.repeat) return;
    if (evento.ctrlKey || evento.altKey || evento.metaKey) return;
    if (refs.resultDialog.open || refs.playlistDialog.open) return;
    const alvo = evento.target;
    const interativo = "input, textarea, select, button, a, [contenteditable]";
    if (alvo instanceof Element && alvo.closest(interativo)) return;
    evento.preventDefault();
    void tocarTrecho();
  });
}

/* ------------------------------------------------------------------ */
/* MEU SPOTIFY                                                          */
/* As playlists vêm de minhas-playlists.js, extraídas da biblioteca.    */
/* ------------------------------------------------------------------ */

const PREFIXO_PREVIA_SPOTIFY = "https://p.scdn.co/mp3-preview/";

function resumoDaPlaylist(playlist) {
  return {
    id: playlist.id,
    nome: playlist.nome,
    dono: playlist.dono,
    imagem: playlist.imagem,
    total: playlist.faixas.length,
    propria: playlist.dono === "LuthorW",
  };
}

function faixasDaPlaylist(playlist) {
  return playlist.faixas.map(([titulo, artistas, spotifyId, previa = "", album = ""], posicao) => ({
    titulo,
    artistas,
    spotifyId,
    preview: previa ? `${PREFIXO_PREVIA_SPOTIFY}${previa}` : "",
    album,
    index: posicao + 1,
  }));
}

function buscarPlaylist(id) {
  return (typeof MINHAS_PLAYLISTS !== "undefined" ? MINHAS_PLAYLISTS : []).find(
    (playlist) => playlist.id === id,
  );
}

function registrarPlaylistNoCatalogo(playlist) {
  if (faixasPorPlaylistSpotify.has(playlist.id)) return;
  const indices = faixasDaPlaylist(playlist).map((faixa) => {
    MUSICAS.push(
      criarFaixa(faixa, {
        exclusiva: true,
        artistaModo: `spotify:${playlist.id}`,
        playlistSpotifyId: playlist.id,
      }),
    );
    return MUSICAS.length - 1;
  });
  faixasPorPlaylistSpotify.set(playlist.id, indices);
}

function restaurarPlaylistSpotify() {
  try {
    const salvo = JSON.parse(localStorage.getItem(SPOTIFY_PLAYLIST_STORAGE_KEY) || "null");
    const playlist = buscarPlaylist(salvo?.id || salvo?.playlist?.id);
    if (!playlist) return;
    registrarPlaylistNoCatalogo(playlist);
    state.playlistSpotify = resumoDaPlaylist(playlist);
    if (localStorage.getItem(MODE_STORAGE_KEY) === "spotify") state.modo = "spotify";
  } catch {
    // Dados antigos ou corrompidos: começa sem playlist escolhida.
  }
}

function escolherPlaylist(id) {
  const playlist = buscarPlaylist(id);
  if (!playlist) return false;
  registrarPlaylistNoCatalogo(playlist);
  state.playlistSpotify = resumoDaPlaylist(playlist);
  state.modo = "spotify";
  salvarModo();
  try {
    localStorage.setItem(SPOTIFY_PLAYLIST_STORAGE_KEY, JSON.stringify({ id }));
  } catch {
    // Sem armazenamento, a escolha vale só nesta visita.
  }
  pararAudio();
  if (refs.resultDialog.open) refs.resultDialog.close();
  if (refs.playlistDialog.open) refs.playlistDialog.close();
  prepararFila();
  void iniciarRodada();
  mostrarToast(`“${playlist.nome}”: ${playlist.faixas.length} faixas embaralhadas.`);
  return true;
}

function abrirSeletorPlaylists() {
  refs.playlistSearch.value = "";
  renderizarPlaylists();
  if (!refs.playlistDialog.open) refs.playlistDialog.showModal();
  refs.playlistSearch.focus();
}

function criarCapaPlaylist(playlist) {
  const img = document.createElement("img");
  img.className = "playlist-cover";
  img.alt = "";
  img.loading = "lazy";
  img.src = playlist.imagem || criarCapaFallback({ titulo: playlist.nome, artista: playlist.dono });
  img.addEventListener(
    "error",
    () => {
      img.src = criarCapaFallback({ titulo: playlist.nome, artista: playlist.dono });
    },
    { once: true },
  );
  return img;
}

function renderizarPlaylists() {
  const lista = (typeof MINHAS_PLAYLISTS !== "undefined" ? MINHAS_PLAYLISTS : []).map(resumoDaPlaylist);
  const termo = normalizar(refs.playlistSearch.value);
  const filtradas = lista
    .filter((playlist) => !termo || normalizar(`${playlist.nome} ${playlist.dono}`).includes(termo))
    .sort((a, b) => Number(b.propria) - Number(a.propria));

  refs.playlistCount.textContent = `${filtradas.length} de ${lista.length}`;
  const fragment = document.createDocumentFragment();

  if (!filtradas.length) {
    const vazio = document.createElement("li");
    vazio.className = "playlist-empty";
    vazio.textContent = "Nenhuma playlist com esse nome.";
    fragment.append(vazio);
  }

  filtradas.forEach((playlist) => {
    const item = document.createElement("li");
    const botao = document.createElement("button");
    const texto = document.createElement("span");
    const nome = document.createElement("strong");
    const detalhe = document.createElement("small");
    const selecionada = state.playlistSpotify?.id === playlist.id;
    botao.type = "button";
    botao.className = "playlist-option";
    botao.classList.toggle("is-selected", selecionada);
    nome.textContent = playlist.nome;
    detalhe.textContent = `${playlist.total} ${playlist.total === 1 ? "faixa" : "faixas"} · ${
      playlist.propria ? "sua" : `de ${playlist.dono}`
    }`;
    texto.className = "playlist-option__copy";
    texto.append(nome, detalhe);
    botao.append(criarCapaPlaylist(playlist), texto);
    if (selecionada) {
      const marca = document.createElement("span");
      marca.className = "playlist-option__tag";
      marca.textContent = "TOCANDO";
      botao.append(marca);
    }
    botao.addEventListener("click", () => escolherPlaylist(playlist.id));
    item.append(botao);
    fragment.append(item);
  });

  refs.playlistGrid.replaceChildren(fragment);
}

function registrarEventosSpotify() {
  refs.closePlaylistDialog.addEventListener("click", () => refs.playlistDialog.close());
  refs.playlistDialog.addEventListener("click", (evento) => {
    if (evento.target === refs.playlistDialog) refs.playlistDialog.close();
  });
  refs.playlistSearch.addEventListener("input", renderizarPlaylists);
}

function registrarWebMcp() {
  const context = document.modelContext;
  if (!context?.registerTool) return;
  const lifecycle = new AbortController();
  const registrar = (tool) => {
    try {
      void Promise.resolve(context.registerTool(tool, { signal: lifecycle.signal })).catch(() => {});
    } catch {
      // Navegadores sem suporte completo simplesmente ignoram as ferramentas.
    }
  };

  registrar({
    name: "get_music_game_state",
    title: "Consultar rodada musical",
    description: "Consulta o progresso visível da rodada sem revelar a resposta.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, untrustedContentHint: false },
    execute() {
      return {
        round: state.posicao + 1,
        totalRounds: state.ordem.length,
        mode: state.modo,
        selectedArtist: state.modo === "specific" ? state.artistaSelecionado : null,
        spotifyPlaylist: state.modo === "spotify" ? state.playlistSpotify?.nome || null : null,
        clipSeconds: ESTAGIOS[state.estagio].segundos,
        hintStage: state.estagio,
        artistHint: state.estagio >= 6 ? state.resolvida.artista : null,
        firstLetterHint:
          state.estagio >= 7
            ? state.faixa.titulo.match(/[A-Za-zÀ-ÖØ-öø-ÿ0-9]/)?.[0]?.toUpperCase() || "?"
            : null,
        streak: state.streak,
        audioReady: state.audioPronto,
        roundOver: state.rodadaEncerrada,
      };
    },
  });

  registrar({
    name: "play_current_music_snippet",
    title: "Tocar trecho atual",
    description: "Toca o trecho de áudio atualmente liberado na interface.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: false, untrustedContentHint: false },
    async execute() {
      const played = await tocarTrecho();
      if (!played) throw new Error("A prévia não está pronta para reprodução.");
      return { played: true, seconds: ESTAGIOS[state.estagio].segundos };
    },
  });

  registrar({
    name: "use_music_hint",
    title: "Usar próxima dica",
    description: "Libera a próxima dica da rodada seguindo a ordem do jogo.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: false, untrustedContentHint: false },
    execute() {
      const dica = usarDica();
      if (!dica) throw new Error("Não há outra dica disponível nesta rodada.");
      return dica;
    },
  });

  registrar({
    name: "submit_music_guess",
    title: "Responder título da música",
    description: "Envia um palpite de título para a rodada musical atual.",
    inputSchema: {
      type: "object",
      properties: { title: { type: "string", minLength: 1, maxLength: 120 } },
      required: ["title"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, untrustedContentHint: true },
    execute(input) {
      if (!input || typeof input.title !== "string") throw new TypeError("title deve ser um texto.");
      const resultado = validarPalpite(input.title);
      if (!resultado.ok) throw new Error(`Palpite rejeitado: ${resultado.motivo}.`);
      return resultado;
    },
  });

  registrar({
    name: "select_music_artist",
    title: "Selecionar artista",
    description: "Ativa o modo de músicas específicas e seleciona um artista da playlist.",
    inputSchema: {
      type: "object",
      properties: { artist: { type: "string", minLength: 1, maxLength: 120 } },
      required: ["artist"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, untrustedContentHint: true },
    execute(input) {
      if (!input || typeof input.artist !== "string") {
        throw new TypeError("artist deve ser um texto.");
      }
      if (!ativarModo("specific", input.artist)) {
        throw new Error("Artista não encontrado nesta playlist.");
      }
      return {
        mode: state.modo,
        artist: state.artistaSelecionado,
        tracks: state.ordem.length,
      };
    },
  });

  registrar({
    name: "give_up_music_round",
    title: "Desistir da rodada",
    description: "Encerra a rodada, revela a faixa e zera a sequência de acertos.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: false, untrustedContentHint: false },
    execute() {
      const resultado = desistir();
      if (!resultado) throw new Error("A rodada já foi encerrada.");
      return resultado;
    },
  });

  window.addEventListener("pagehide", () => lifecycle.abort(), { once: true });
}

function iniciar() {
  state.recorde = Math.max(state.recorde, state.streak);
  refs.audio.preload = EH_IOS ? "none" : "metadata";
  refs.audio.setAttribute("playsinline", "");
  refs.audio.setAttribute("webkit-playsinline", "");
  refs.streakValue.textContent = String(state.streak);
  refs.bestStreakValue.textContent = String(state.recorde);
  gerarWaveform();
  popularArtistas();
  restaurarPlaylistSpotify();
  prepararFila();
  registrarEventos();
  registrarWebMcp();
  void iniciarRodada();
}

iniciar();
