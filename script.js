const SIZE = 4;
const gridEl = document.getElementById("grid");
const tilesLayer = document.getElementById("tilesLayer");
const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const overlayBtn = document.getElementById("overlayBtn");
const newGameBtn = document.getElementById("newGameBtn");
const undoBtn = document.getElementById("undoBtn");
const boardEl = document.getElementById("board");

let board = createEmptyBoard();
let score = 0;
let best = Number(localStorage.getItem("cartoon2048-best") || 0);
let won = false;
let previousState = null;
let touchStartX = 0;
let touchStartY = 0;

function createEmptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function cloneBoard(b) {
  return b.map((row) => [...row]);
}

function saveState() {
  previousState = {
    board: cloneBoard(board),
    score,
    won,
  };
}

function undo() {
  if (!previousState) return;
  board = cloneBoard(previousState.board);
  score = previousState.score;
  won = previousState.won;
  hideOverlay();
  updateBest();
  render();
  previousState = null;
}

function setupGrid() {
  gridEl.innerHTML = "";
  for (let i = 0; i < SIZE * SIZE; i++) {
    const cell = document.createElement("div");
    cell.className = "cell";
    gridEl.appendChild(cell);
  }
}

function randomEmptyCell() {
  const empties = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (board[r][c] === 0) empties.push({ r, c });
    }
  }
  if (!empties.length) return null;
  return empties[Math.floor(Math.random() * empties.length)];
}

function addRandomTile() {
  const spot = randomEmptyCell();
  if (!spot) return;
  board[spot.r][spot.c] = Math.random() < 0.9 ? 2 : 4;
}

function startGame() {
  board = createEmptyBoard();
  score = 0;
  won = false;
  previousState = null;
  hideOverlay();
  addRandomTile();
  addRandomTile();
  render();
}

function updateBest() {
  if (score > best) {
    best = score;
    localStorage.setItem("cartoon2048-best", String(best));
  }
  scoreEl.textContent = score;
  bestEl.textContent = best;
}

function getTileClass(value) {
  if (value > 2048) return "super";
  return `v${value}`;
}

function getFontSize(value) {
  const digits = String(value).length;
  if (digits <= 2) return "2.2rem";
  if (digits === 3) return "1.8rem";
  if (digits === 4) return "1.45rem";
  return "1.1rem";
}

function render(mergedMap = new Set()) {
  tilesLayer.innerHTML = "";
  const cellSize = document.querySelector(".cell")?.offsetWidth || 80;
  const gap =
    parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--board-gap",
      ),
    ) || 12;

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const value = board[r][c];
      if (!value) continue;

      const tile = document.createElement("div");
      tile.className = `tile ${getTileClass(value)}`;
      if (mergedMap.has(`${r}-${c}`)) tile.classList.add("merged");
      tile.style.left = `${c * (cellSize + gap)}px`;
      tile.style.top = `${r * (cellSize + gap)}px`;
      tile.style.fontSize = getFontSize(value);
      tile.textContent = value;
      tilesLayer.appendChild(tile);
    }
  }

  updateBest();
}

function slideAndMerge(row) {
  const filtered = row.filter((v) => v !== 0);
  const merged = [];
  let gained = 0;
  const mergeIndexes = [];

  for (let i = 0; i < filtered.length; i++) {
    if (filtered[i] === filtered[i + 1]) {
      const mergedValue = filtered[i] * 2;
      merged.push(mergedValue);
      gained += mergedValue;
      mergeIndexes.push(merged.length - 1);
      i++;
    } else {
      merged.push(filtered[i]);
    }
  }

  while (merged.length < SIZE) merged.push(0);
  return { row: merged, gained, mergeIndexes };
}

function transpose(matrix) {
  return matrix[0].map((_, c) => matrix.map((row) => row[c]));
}

function reverseRows(matrix) {
  return matrix.map((row) => [...row].reverse());
}

function boardsEqual(a, b) {
  return a.every((row, r) => row.every((v, c) => v === b[r][c]));
}

function processMove(direction) {
  saveState();
  let working = cloneBoard(board);
  let transformed = working;

  if (direction === "up" || direction === "down")
    transformed = transpose(transformed);
  if (direction === "right" || direction === "down")
    transformed = reverseRows(transformed);

  const mergedSet = new Set();
  let gainedTotal = 0;
  transformed = transformed.map((row, rowIndex) => {
    const { row: newRow, gained, mergeIndexes } = slideAndMerge(row);
    gainedTotal += gained;
    mergeIndexes.forEach((idx) => {
      const originalCol =
        direction === "right" || direction === "down" ? SIZE - 1 - idx : idx;
      const pos =
        direction === "up" || direction === "down"
          ? `${originalCol}-${rowIndex}`
          : `${rowIndex}-${originalCol}`;
      mergedSet.add(pos);
    });
    return newRow;
  });

  if (direction === "right" || direction === "down")
    transformed = reverseRows(transformed);
  if (direction === "up" || direction === "down")
    transformed = transpose(transformed);

  if (boardsEqual(board, transformed)) {
    previousState = null;
    return;
  }

  board = transformed;
  score += gainedTotal;
  addRandomTile();
  render(mergedSet);

  if (!won && board.some((row) => row.includes(2048))) {
    won = true;
    showOverlay(
      "Você venceu!",
      "Parabéns! Você alcançou 2048. Pode continuar jogando se quiser.",
    );
  } else if (!hasMoves()) {
    showOverlay(
      "Fim de jogo",
      "Não há mais movimentos disponíveis. Tente novamente.",
    );
  }
}

function hasMoves() {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const current = board[r][c];
      if (current === 0) return true;
      if (c < SIZE - 1 && current === board[r][c + 1]) return true;
      if (r < SIZE - 1 && current === board[r + 1][c]) return true;
    }
  }
  return false;
}

function showOverlay(title, text) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  overlay.classList.add("show");
}

function hideOverlay() {
  overlay.classList.remove("show");
}

window.addEventListener("keydown", (e) => {
  const keyMap = {
    ArrowLeft: "left",
    ArrowRight: "right",
    ArrowUp: "up",
    ArrowDown: "down",
  };

  if (keyMap[e.key]) {
    e.preventDefault();
    hideOverlay();
    processMove(keyMap[e.key]);
  }
});

boardEl.addEventListener(
  "touchstart",
  (e) => {
    const touch = e.changedTouches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
  },
  { passive: true },
);

boardEl.addEventListener(
  "touchend",
  (e) => {
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartX;
    const dy = touch.clientY - touchStartY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const threshold = 24;

    if (Math.max(absX, absY) < threshold) return;

    hideOverlay();
    if (absX > absY) {
      processMove(dx > 0 ? "right" : "left");
    } else {
      processMove(dy > 0 ? "down" : "up");
    }
  },
  { passive: true },
);

newGameBtn.addEventListener("click", startGame);
overlayBtn.addEventListener("click", startGame);
undoBtn.addEventListener("click", undo);
window.addEventListener("resize", () => render());

setupGrid();
bestEl.textContent = best;
startGame();
setTimeout(() => {
  const loading = document.getElementById("loading");
  loading.style.opacity = "0";
  setTimeout(() => {
    loading.style.display = "none";
  }, 500);
}, 2000);
