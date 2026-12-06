(() => {
  const BOARD_SIZE = 3;

  // 初期盤面と目標盤面（null は空きマス）
  const INITIAL_BOARD = [
    ["金", "金", "金"],
    ["銀", null, "銀"],
    ["歩", "歩", "歩"]
  ];

  const GOAL_BOARD = [
    ["歩", "歩", "歩"],
    ["銀", null, "銀"],
    ["金", "金", "金"]
  ];

  // 各駒の移動可能方向 [rowDelta, colDelta]（すべて上向き基準）
  const MOVE_RULES = {
    "歩": [
      [-1, 0]
    ],
    "銀": [
      [-1, -1], [-1, 0], [-1, 1],
      [1, -1],           [1, 1]
    ],
    "金": [
      [-1, -1], [-1, 0], [-1, 1],
      [0, -1],           [0, 1],
                [1, 0]
    ]
  };

  // ゲーム状態
  let board = [];
  let selectedCell = null; // { row, col } | null
  let movableCells = [];   // [{ row, col }, ...]
  let history = [];        // 過去の盤面スナップショット配列
  let moveCount = 0;
  let undoCount = 0;
  let isCleared = false;

  // DOM要素
  const boardEl = document.getElementById("board");
  const moveCountEl = document.getElementById("move-count");
  const undoCountEl = document.getElementById("undo-count");
  const messageAreaEl = document.getElementById("message-area");
  const undoBtn = document.getElementById("undo-btn");
  const resetBtn = document.getElementById("reset-btn");

  const clearModalEl = document.getElementById("clear-modal");
  const finalMovesEl = document.getElementById("final-moves");
  const finalUndosEl = document.getElementById("final-undos");
  const modalReplayBtn = document.getElementById("modal-replay-btn");
  const modalCloseBtn = document.getElementById("modal-close-btn");
  const shareXBtn = document.getElementById("share-x-btn");

  // 2次元配列のディープコピー
  function cloneBoard(src) {
    return src.map(row => [...row]);
  }

  // 初期化・リセット処理
  function initGame() {
    board = cloneBoard(INITIAL_BOARD);
    selectedCell = null;
    movableCells = [];
    history = [];
    moveCount = 0;
    undoCount = 0;
    isCleared = false;

    clearModalEl.classList.add("hidden");
    messageAreaEl.textContent = "";
    render();
  }

  // 指定マスの駒が移動できる空きマス一覧を取得
  function getMovableCells(row, col) {
    const piece = board[row][col];
    if (!piece || !MOVE_RULES[piece]) return [];

    const moves = [];
    for (const [dr, dc] of MOVE_RULES[piece]) {
      const nr = row + dr;
      const nc = col + dc;
      if (
        nr >= 0 && nr < BOARD_SIZE &&
        nc >= 0 && nc < BOARD_SIZE &&
        board[nr][nc] === null
      ) {
        moves.push({ row: nr, col: nc });
      }
    }
    return moves;
  }

  // クリア判定
  function checkClear() {
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        if (board[r][c] !== GOAL_BOARD[r][c]) {
          return false;
        }
      }
    }
    return true;
  }

  // 手詰まり判定（盤面上のどの駒にも合法手がない状態）
  function checkStalemate() {
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        if (board[r][c] !== null && getMovableCells(r, c).length > 0) {
          return false;
        }
      }
    }
    return true;
  }

  function updateShareLink() {
    const pageUrl = window.location.href;
    const text = `3×3将棋パズルをクリアしました！（手数: ${moveCount}手 / Undo: ${undoCount}回）`;
    const params = new URLSearchParams({
      text: text,
      url: pageUrl,
      hashtags: "将棋パズル,個人開発"
    });
    shareXBtn.href = `https://x.com/intent/tweet?${params.toString()}`;
  }

  // マスクリック時の処理
  function handleCellClick(row, col) {
    if (isCleared) return;

    const clickedPiece = board[row][col];
    const isMovableTarget = movableCells.some(m => m.row === row && m.col === col);

    // 1. 移動可能マスをクリックした場合 -> 駒を移動
    if (selectedCell && isMovableTarget) {
      history.push(cloneBoard(board));
      board[row][col] = board[selectedCell.row][selectedCell.col];
      board[selectedCell.row][selectedCell.col] = null;

      moveCount++;
      selectedCell = null;
      movableCells = [];

      evaluateBoardState();
      render();
      return;
    }

    // 2. すでに選択中の駒を再度クリックした場合 -> 選択解除
    if (selectedCell && selectedCell.row === row && selectedCell.col === col) {
      selectedCell = null;
      movableCells = [];
      render();
      return;
    }

    // 3. 駒があるマスをクリックした場合 -> 駒を選択して移動先を計算
    if (clickedPiece !== null) {
      selectedCell = { row, col };
      movableCells = getMovableCells(row, col);
      render();
      return;
    }

    // 4. 移動不可の空きマスをクリックした場合 -> 選択解除
    selectedCell = null;
    movableCells = [];
    render();
  }

  // 移動後・Undo後の盤面状態評価（クリア・手詰まり）
  function evaluateBoardState() {
    messageAreaEl.textContent = "";

    if (checkClear()) {
      isCleared = true;
      finalMovesEl.textContent = moveCount;
      finalUndosEl.textContent = undoCount;
      clearModalEl.classList.remove("hidden");
      updateShareLink();
      return;
    }

    if (checkStalemate()) {
      messageAreaEl.textContent = "手詰まりです！「1手戻す」か「リセット」してください。";
    }
  }

  // 1手戻す（Undo）
  function handleUndo() {
    if (history.length === 0) return;

    board = history.pop();
    moveCount = Math.max(0, moveCount - 1);
    undoCount++;
    isCleared = false;
    selectedCell = null;
    movableCells = [];

    evaluateBoardState();
    render();
  }

  // 画面再描画
  function render() {
    moveCountEl.textContent = moveCount;
    undoCountEl.textContent = undoCount;
    undoBtn.disabled = history.length === 0;

    boardEl.innerHTML = "";

    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const cellEl = document.createElement("div");
        cellEl.className = "cell";
        cellEl.setAttribute("role", "gridcell");

        const piece = board[r][c];
        if (piece !== null) {
          cellEl.classList.add("has-piece");
          const pieceEl = document.createElement("div");
          pieceEl.className = "piece";
          pieceEl.textContent = piece;
          cellEl.appendChild(pieceEl);
        }

        if (selectedCell && selectedCell.row === r && selectedCell.col === c) {
          cellEl.classList.add("selected");
        }

        if (movableCells.some(m => m.row === r && m.col === c)) {
          cellEl.classList.add("movable");
        }

        cellEl.addEventListener("click", () => handleCellClick(r, c));
        boardEl.appendChild(cellEl);
      }
    }
  }

  // イベントリスナー登録
  undoBtn.addEventListener("click", handleUndo);
  resetBtn.addEventListener("click", initGame);
  modalReplayBtn.addEventListener("click", initGame);
  modalCloseBtn.addEventListener("click", () => {
    clearModalEl.classList.add("hidden");
  });

  // ゲーム開始
  initGame();
})();