import { Chess } from "https://esm.sh/chess.js@1.0.0";

const PIECES = {
  wK: "♔", wQ: "♕", wR: "♖", wB: "♗", wN: "♘", wP: "♙",
  bK: "♚", bQ: "♛", bR: "♜", bB: "♝", bN: "♞", bP: "♟",
};

const PIECE_NAMES = {
  p: "peón", n: "caballo", b: "alfil", r: "torre", q: "dama", k: "rey",
};

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
const RANKS = ["8", "7", "6", "5", "4", "3", "2", "1"];

const game = new Chess();
let selected = null;
let legalTargets = [];
let flipped = false;
let lastMove = null;
let pendingPromotion = null;

const boardEl = document.getElementById("board");
const turnPill = document.getElementById("turnPill");
const statusPill = document.getElementById("statusPill");
const movesEl = document.getElementById("moves");
const commentaryEl = document.getElementById("commentary");
const promoteDialog = document.getElementById("promoteDialog");

function squareEl(sq) {
  return boardEl.querySelector(`[data-square="${sq}"]`);
}

function buildBoard() {
  boardEl.innerHTML = "";
  const ranks = flipped ? [...RANKS].reverse() : RANKS;
  const files = flipped ? [...FILES].reverse() : FILES;
  for (const r of ranks) {
    for (const f of files) {
      const sq = f + r;
      const div = document.createElement("div");
      div.className = "square " + (isLight(f, r) ? "light" : "dark");
      div.dataset.square = sq;
      div.setAttribute("role", "gridcell");
      div.setAttribute("aria-label", sq);
      div.addEventListener("click", () => onSquareClick(sq));
      boardEl.appendChild(div);
    }
  }
  renderPieces();
}

function isLight(file, rank) {
  const fIdx = FILES.indexOf(file);
  const rIdx = parseInt(rank, 10);
  return (fIdx + rIdx) % 2 === 0;
}

function renderPieces() {
  for (const sq of document.querySelectorAll(".square")) {
    sq.innerHTML = "";
    sq.classList.remove("selected", "target", "has-piece", "last-move", "in-check");
  }
  const board = game.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const piece = board[r][f];
      if (!piece) continue;
      const sq = FILES[f] + RANKS[r];
      const key = (piece.color === "w" ? "w" : "b") + piece.type.toUpperCase();
      const span = document.createElement("span");
      span.className = "piece " + (piece.color === "w" ? "white" : "black");
      span.textContent = PIECES[key];
      squareEl(sq)?.appendChild(span);
    }
  }
  if (lastMove) {
    squareEl(lastMove.from)?.classList.add("last-move");
    squareEl(lastMove.to)?.classList.add("last-move");
  }
  if (game.inCheck()) {
    const turn = game.turn();
    const kingSq = findKing(turn);
    if (kingSq) squareEl(kingSq)?.classList.add("in-check");
  }
  if (selected) {
    squareEl(selected)?.classList.add("selected");
    for (const t of legalTargets) {
      const el = squareEl(t.to);
      if (!el) continue;
      el.classList.add("target");
      if (t.captured) el.classList.add("has-piece");
    }
  }
  updateTurnPill();
}

function findKing(color) {
  const board = game.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f];
      if (p && p.type === "k" && p.color === color) return FILES[f] + RANKS[r];
    }
  }
  return null;
}

function updateTurnPill() {
  const turn = game.turn() === "w" ? "las blancas" : "las negras";
  turnPill.innerHTML = `Le toca a <b>${turn}</b>`;
  if (game.isGameOver()) {
    let msg = "";
    if (game.isCheckmate()) msg = "♚ Jaque mate";
    else if (game.isStalemate()) msg = "Tablas por ahogado";
    else if (game.isInsufficientMaterial()) msg = "Tablas por material";
    else if (game.isThreefoldRepetition()) msg = "Tablas por repetición";
    else if (game.isDraw()) msg = "Tablas";
    statusPill.textContent = msg;
    statusPill.hidden = false;
  } else {
    statusPill.hidden = true;
  }
}

function onSquareClick(sq) {
  if (game.isGameOver()) return;
  const piece = game.get(sq);

  if (selected === sq) {
    selected = null;
    legalTargets = [];
    renderPieces();
    return;
  }

  if (selected) {
    const move = legalTargets.find(m => m.to === sq);
    if (move) {
      attemptMove(selected, sq, move);
      return;
    }
  }

  if (piece && piece.color === game.turn()) {
    selected = sq;
    legalTargets = game.moves({ square: sq, verbose: true });
    renderPieces();
    return;
  }

  selected = null;
  legalTargets = [];
  renderPieces();
}

function attemptMove(from, to, moveDescriptor) {
  const needsPromotion = moveDescriptor.flags.includes("p");
  if (needsPromotion) {
    pendingPromotion = { from, to };
    promoteDialog.showModal();
    return;
  }
  doMove(from, to);
}

function doMove(from, to, promotion) {
  const move = game.move({ from, to, promotion });
  if (!move) return;
  lastMove = move;
  selected = null;
  legalTargets = [];
  renderPieces();
  renderMoves();
  addComment(buildCommentary(move));
}

promoteDialog.addEventListener("close", () => {
  const choice = promoteDialog.returnValue;
  if (pendingPromotion && choice) {
    doMove(pendingPromotion.from, pendingPromotion.to, choice);
  }
  pendingPromotion = null;
});

function renderMoves() {
  const history = game.history();
  movesEl.innerHTML = "";
  for (let i = 0; i < history.length; i += 2) {
    const li = document.createElement("li");
    const w = history[i];
    const b = history[i + 1] || "";
    li.textContent = `${w}${b ? "   " + b : ""}`;
    movesEl.appendChild(li);
  }
  movesEl.scrollTop = movesEl.scrollHeight;
}

function addComment(text, kind = "") {
  const li = document.createElement("li");
  li.className = "comment " + kind;
  li.textContent = text;
  commentaryEl.prepend(li);
  while (commentaryEl.children.length > 40) commentaryEl.lastChild.remove();
  try { speak(text); } catch {}
}

function speak(text) {
  if (!("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "es-AR";
  u.rate = 1.02;
  u.pitch = 1.05;
  const voices = window.speechSynthesis.getVoices();
  const arVoice = voices.find(v => v.lang && v.lang.toLowerCase().startsWith("es-ar"))
                || voices.find(v => v.lang && v.lang.toLowerCase().startsWith("es"));
  if (arVoice) u.voice = arVoice;
  window.speechSynthesis.speak(u);
}

const OPENINGS = {
  e4: "Peón rey pa'delante. ¡Clásico argentino!",
  d4: "Peón dama. Estrategia sólida, como mate amargo.",
  c4: "Apertura inglesa, qué piola.",
  Nf3: "El caballito sale a trotar. Bien, che.",
  Nc3: "Caballo al centro, dominando el baile.",
  g3: "Fianchetto en camino. ¡Qué finura!",
  b3: "Fianchetto del otro lado, me gusta el estilo.",
  f4: "Apertura Bird. Arrancaste raro, ¿eh?",
};

const EXCLAMS = ["¡Ahí va!", "¡Dale!", "¡Qué jugada, loco!", "¡Epa!", "¡Mirá esto!", "Eeh, salió bien.", "Qué flor de movida.", "Buenísimo, crack."];
const SCOLD = ["Ojo con eso, che.", "Tranqui, pensalo dos veces.", "Miralo bien, boludito.", "Ehh, cuidate.", "Hmm, arriesgado."];

function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

function buildCommentary(move) {
  const history = game.history();
  const plyNum = history.length;
  const moveNum = Math.ceil(plyNum / 2);
  const who = move.color === "w" ? "Las blancas" : "Las negras";
  const pieceName = PIECE_NAMES[move.piece];
  const san = move.san;

  if (game.isCheckmate()) {
    const winner = move.color === "w" ? "blancas" : "negras";
    addCommentLater(`¡JAQUE MATE! Ganaron las ${winner}. Sos un fenómeno, andá a festejar con un asadito.`, "mate");
    return `${who} cierran la partida con ${san}. ¡Qué final, hermano!`;
  }

  if (game.isStalemate()) {
    addCommentLater("Ahogado. Tablas. Qué bajón, estaba bueno el quilombo.", "check");
    return `${who} juegan ${san} y se arma tablas por ahogado.`;
  }

  if (game.isDraw()) {
    addCommentLater("Tablas, che. Empate y a casa.", "check");
    return `${who} juegan ${san}. Empate.`;
  }

  if (game.inCheck()) {
    addCommentLater(`¡JAQUE con ${san}! Ojo al rey, que se viene la mala.`, "check");
  }

  if (plyNum === 1 && OPENINGS[san]) {
    return `${OPENINGS[san]} (${san})`;
  }
  if (plyNum === 2 && OPENINGS[san]) {
    return `Las negras contestan con ${san}. ${OPENINGS[san]}`;
  }

  if (move.flags.includes("k") || move.flags.includes("q")) {
    const side = move.flags.includes("k") ? "corto" : "largo";
    return `${who} enrocan ${side}. ¡Rey a la pieza, jugada de maestro!`;
  }

  if (move.flags.includes("e")) {
    return `${who} hacen al paso con el peón. ¡Qué truquito, eh!`;
  }

  if (move.promotion) {
    const newPiece = PIECE_NAMES[move.promotion];
    return `¡Coronamos! El peón se transforma en ${newPiece}. ${pick(EXCLAMS)}`;
  }

  if (move.captured) {
    const eaten = PIECE_NAMES[move.captured];
    const cls = "capture";
    const phrases = [
      `${who} se morfan ${eaten} con ${san}. ¡Zápate!`,
      `Capturaron ${eaten}. ${pick(EXCLAMS)}`,
      `¡${pick(EXCLAMS)} Cayó ${eaten} en ${move.to}!`,
      `${who} le meten ñaca al ${eaten}. Jugada ${moveNum}.`,
    ];
    setTimeout(() => {}, 0);
    return attachKind(pick(phrases), cls);
  }

  if (plyNum <= 8) {
    return `${who} desarrollan ${pieceName} a ${move.to}. ${pick(EXCLAMS)}`;
  }

  const generic = [
    `${who} juegan ${san}. ${pick(EXCLAMS)}`,
    `${pieceName.charAt(0).toUpperCase() + pieceName.slice(1)} a ${move.to}. ${pick(EXCLAMS)}`,
    `Movida ${moveNum}: ${san}. ${pick(EXCLAMS)}`,
    `${who} sacan el ${pieceName} a ${move.to}. ${pick(SCOLD)}`,
  ];
  return pick(generic);
}

function attachKind(text, kind) {
  queueMicrotask(() => {
    const first = commentaryEl.firstElementChild;
    if (first) first.classList.add(kind);
  });
  return text;
}

function addCommentLater(text, kind) {
  setTimeout(() => addComment(text, kind), 250);
}

document.getElementById("btnUndo").addEventListener("click", () => {
  const undone = game.undo();
  if (!undone) return;
  lastMove = null;
  const history = game.history({ verbose: true });
  if (history.length) lastMove = history[history.length - 1];
  renderPieces();
  renderMoves();
  addComment("Deshicimos la última. Pensalo mejor esta vez, ¿sí?");
});

document.getElementById("btnNew").addEventListener("click", () => {
  if (game.history().length && !confirm("¿Arrancamos de cero? Se va a borrar la partida.")) return;
  game.reset();
  lastMove = null;
  selected = null;
  legalTargets = [];
  renderPieces();
  renderMoves();
  commentaryEl.innerHTML = "";
  addComment("Nueva partida, que empiece el espectáculo. Dale.", "welcome");
});

document.getElementById("btnFlipBoard").addEventListener("click", () => {
  flipped = !flipped;
  buildBoard();
});

document.getElementById("btnExport").addEventListener("click", () => {
  const pgn = game.pgn({ maxWidth: 72, newline: "\n" });
  const blob = new Blob([pgn || "(sin jugadas)"], { type: "application/x-chess-pgn" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "partida.pgn";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  addComment("Exporté el PGN. Mostralo a tus amigos y que aprendan.");
});

let mediaStream = null;
let recorder = null;
let recordedChunks = [];
let usingFront = false;

const video = document.getElementById("preview");
const btnStartCam = document.getElementById("btnStartCam");
const btnRecord = document.getElementById("btnRecord");
const btnFlip = document.getElementById("btnFlip");
const recBadge = document.getElementById("recBadge");
const placeholder = document.getElementById("cameraPlaceholder");
const videoDownload = document.getElementById("videoDownload");

async function startCamera(facingMode = "environment") {
  try {
    stopStream();
    mediaStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: true,
    });
    video.srcObject = mediaStream;
    video.classList.add("active");
    placeholder.classList.add("hidden");
    btnRecord.disabled = false;
    btnFlip.disabled = false;
    btnStartCam.textContent = "Apagar cámara";
    btnStartCam.dataset.on = "1";
    usingFront = facingMode === "user";
  } catch (err) {
    addComment("No pude prender la cámara: " + (err?.message || err) + ". Permitile acceso al navegador, che.");
  }
}

function stopStream() {
  if (recorder && recorder.state !== "inactive") try { recorder.stop(); } catch {}
  if (mediaStream) mediaStream.getTracks().forEach(t => t.stop());
  mediaStream = null;
  video.srcObject = null;
  video.classList.remove("active");
  placeholder.classList.remove("hidden");
  btnRecord.disabled = true;
  btnFlip.disabled = true;
  btnStartCam.textContent = "Prender cámara";
  delete btnStartCam.dataset.on;
}

btnStartCam.addEventListener("click", () => {
  if (btnStartCam.dataset.on) {
    stopStream();
    if (recorder) { btnRecord.textContent = "Grabar partida"; btnRecord.classList.remove("recording"); recBadge.hidden = true; }
  } else {
    startCamera("environment");
  }
});

btnFlip.addEventListener("click", () => {
  startCamera(usingFront ? "environment" : "user");
});

btnRecord.addEventListener("click", () => {
  if (!mediaStream) return;
  if (recorder && recorder.state === "recording") {
    recorder.stop();
    return;
  }
  recordedChunks = [];
  const mime = pickMime();
  try {
    recorder = new MediaRecorder(mediaStream, mime ? { mimeType: mime } : undefined);
  } catch (err) {
    addComment("Este navegador no me deja grabar: " + err.message);
    return;
  }
  recorder.ondataavailable = e => { if (e.data.size) recordedChunks.push(e.data); };
  recorder.onstart = () => {
    btnRecord.textContent = "Detener grabación";
    btnRecord.classList.add("recording");
    recBadge.hidden = false;
    videoDownload.hidden = true;
    addComment("¡Grabando la partida! Dale que rompemos.", "welcome");
  };
  recorder.onstop = () => {
    btnRecord.textContent = "Grabar partida";
    btnRecord.classList.remove("recording");
    recBadge.hidden = true;
    const blob = new Blob(recordedChunks, { type: mime || "video/webm" });
    const url = URL.createObjectURL(blob);
    videoDownload.href = url;
    videoDownload.hidden = false;
    addComment("Listo el video. Bajalo con el botoncito de abajo.");
  };
  recorder.start(1000);
});

function pickMime() {
  const candidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
    "video/mp4",
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(c)) return c;
  }
  return "";
}

if ("speechSynthesis" in window) {
  window.speechSynthesis.onvoiceschanged = () => {};
}

buildBoard();
renderMoves();
