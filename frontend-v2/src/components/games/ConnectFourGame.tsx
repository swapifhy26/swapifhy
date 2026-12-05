import React, { useState } from "react";
import { RotateCcw, Sparkles, Users, Cpu } from "lucide-react";
import confetti from "canvas-confetti";
import { haptic } from "../../lib/haptics";

const ROWS = 6;
const COLS = 7;

type CellVal = 0 | 1 | 2;
type Mode = "ai" | "pvp";

interface ConnectFourGameProps {
    bestScore: number;
    onGameOver: (score: number, meta: string) => void;
}

function findDropRow(grid: CellVal[][], col: number): number {
    for (let r = ROWS - 1; r >= 0; r--) {
        if (grid[r][col] === 0) return r;
    }
    return -1;
}

function checkWinner(grid: CellVal[][]): { winner: CellVal; line: [number, number][] } | null {
    const dirs = [
        [0, 1],
        [1, 0],
        [1, 1],
        [1, -1]
    ];
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const p = grid[r][c];
            if (!p) continue;
            for (const [dr, dc] of dirs) {
                const cells: [number, number][] = [[r, c]];
                for (let k = 1; k < 4; k++) {
                    const nr = r + dr * k;
                    const nc = c + dc * k;
                    if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || grid[nr][nc] !== p) break;
                    cells.push([nr, nc]);
                }
                if (cells.length === 4) return { winner: p, line: cells };
            }
        }
    }
    return null;
}

function pickAiColumn(grid: CellVal[][]): number {
    const validCols = Array.from({ length: COLS }, (_, c) => c).filter(c => findDropRow(grid, c) !== -1);
    if (validCols.length === 0) return -1;

    // 1. Win immediately
    for (const c of validCols) {
        const r = findDropRow(grid, c);
        const test = grid.map(row => [...row]);
        test[r][c] = 2;
        if (checkWinner(test)?.winner === 2) return c;
    }

    // 2. Block player immediate win
    for (const c of validCols) {
        const r = findDropRow(grid, c);
        const test = grid.map(row => [...row]);
        test[r][c] = 1;
        if (checkWinner(test)?.winner === 1) return c;
    }

    // 3. Avoid gifting player win directly above our move, prefer center
    const safeCols = validCols.filter(c => {
        const r = findDropRow(grid, c);
        if (r === 0) return true;
        const test = grid.map(row => [...row]);
        test[r][c] = 2;
        test[r - 1][c] = 1;
        return checkWinner(test)?.winner !== 1;
    });

    const pool = safeCols.length > 0 ? safeCols : validCols;
    const centerOrder = [3, 2, 4, 1, 5, 0, 6];
    for (const c of centerOrder) {
        if (pool.includes(c)) return c;
    }
    return pool[0];
}

export const ConnectFourGame = ({ bestScore, onGameOver }: ConnectFourGameProps) => {
    const [mode, setMode] = useState<Mode>("ai");
    const [grid, setGrid] = useState<CellVal[][]>(() => Array.from({ length: ROWS }, () => Array(COLS).fill(0)));
    const [turn, setTurn] = useState<1 | 2>(1);
    const [winner, setWinner] = useState<CellVal | "draw" | null>(null);
    const [winLine, setWinLine] = useState<[number, number][]>([]);
    const [moves, setMoves] = useState(0);
    const [aiThinking, setAiThinking] = useState(false);

    const resetGame = (nextMode = mode) => {
        setMode(nextMode);
        setGrid(Array.from({ length: ROWS }, () => Array(COLS).fill(0)));
        setTurn(1);
        setWinner(null);
        setWinLine([]);
        setMoves(0);
        setAiThinking(false);
    };

    const dropDisc = (col: number) => {
        if (winner || aiThinking) return;
        const row = findDropRow(grid, col);
        if (row === -1) return;

        haptic.light();
        const nextGrid = grid.map((r, ri) => (ri === row ? r.map((v, ci) => (ci === col ? turn : v)) : r));
        const nextMoves = moves + 1;
        setGrid(nextGrid);
        setMoves(nextMoves);

        const win = checkWinner(nextGrid);
        if (win) {
            setWinner(win.winner);
            setWinLine(win.line);
            if (win.winner === 1) {
                confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
                if (mode === "ai") {
                    const earned = Math.max(300, 1000 - nextMoves * 15);
                    onGameOver(earned, `Beat AI in ${nextMoves} moves`);
                }
            }
            return;
        }

        if (nextGrid[0].every(v => v !== 0)) {
            setWinner("draw");
            return;
        }

        if (mode === "pvp") {
            setTurn(turn === 1 ? 2 : 1);
            return;
        }

        // Trigger smooth AI move
        setTurn(2);
        setAiThinking(true);
        setTimeout(() => {
            const aiCol = pickAiColumn(nextGrid);
            if (aiCol === -1) {
                setAiThinking(false);
                return;
            }
            const aiRow = findDropRow(nextGrid, aiCol);
            const afterAi = nextGrid.map((r, ri) => (ri === aiRow ? r.map((v, ci) => (ci === aiCol ? 2 : v)) : r));
            setGrid(afterAi);
            setMoves(m => m + 1);
            setAiThinking(false);

            const aiWin = checkWinner(afterAi);
            if (aiWin) {
                setWinner(aiWin.winner);
                setWinLine(aiWin.line);
            } else if (afterAi[0].every(v => v !== 0)) {
                setWinner("draw");
            } else {
                setTurn(1);
            }
        }, 320);
    };

    const isWinningCell = (r: number, c: number) => winLine.some(([wr, wc]) => wr === r && wc === c);

    return (
        <div className="space-y-4">
            {/* Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10">
                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => resetGame("ai")}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                            mode === "ai"
                                ? "bg-slate-950 dark:bg-white text-white dark:text-slate-950"
                                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10"
                        }`}
                    >
                        <Cpu className="w-3.5 h-3.5" /> vs AI
                    </button>
                    <button
                        type="button"
                        onClick={() => resetGame("pvp")}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                            mode === "pvp"
                                ? "bg-slate-950 dark:bg-white text-white dark:text-slate-950"
                                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10"
                        }`}
                    >
                        <Users className="w-3.5 h-3.5" /> 2 Players
                    </button>
                </div>

                <div className="flex items-center gap-3 text-xs font-bold">
                    <span className="text-slate-500 dark:text-slate-400">Best: {bestScore}</span>
                    <button
                        type="button"
                        onClick={() => resetGame()}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                        <RotateCcw className="w-3.5 h-3.5" /> Reset
                    </button>
                </div>
            </div>

            {/* Status Strip */}
            <div className="text-center text-xs sm:text-sm font-bold">
                {winner === 1 ? (
                    <span className="text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4" />
                        {mode === "ai" ? "You beat the Swapifhy AI!" : "Player 1 (Red) Wins!"}
                    </span>
                ) : winner === 2 ? (
                    <span className="text-amber-600 dark:text-amber-400">
                        {mode === "ai" ? "AI wins this round — try again!" : "Player 2 (Gold) Wins!"}
                    </span>
                ) : winner === "draw" ? (
                    <span className="text-slate-500">It&apos;s a draw!</span>
                ) : aiThinking ? (
                    <span className="text-amber-600 dark:text-amber-400">AI is thinking...</span>
                ) : (
                    <span className="text-slate-700 dark:text-slate-200">
                        {turn === 1 ? "🔴 Your turn — tap any column" : "🟡 Player 2 turn"}
                    </span>
                )}
            </div>

            {/* Classic 7x6 Cobalt Board */}
            <div className="max-w-[420px] mx-auto p-3 sm:p-4 rounded-3xl bg-gradient-to-b from-sky-600 to-indigo-700 dark:from-sky-800 dark:to-indigo-950 shadow-xl border border-sky-400/40">
                <div className="grid grid-cols-7 gap-2">
                    {grid.map((row, r) =>
                        row.map((cell, c) => (
                            <button
                                key={`${r}-${c}`}
                                type="button"
                                onClick={() => dropDisc(c)}
                                className={`aspect-square rounded-full transition-all duration-200 flex items-center justify-center cursor-pointer ${
                                    cell === 1
                                        ? "bg-gradient-to-br from-rose-400 to-rose-600 shadow-inner"
                                        : cell === 2
                                            ? "bg-gradient-to-br from-amber-300 to-amber-500 shadow-inner"
                                            : "bg-slate-100/90 dark:bg-slate-950/90 hover:bg-white dark:hover:bg-slate-900"
                                } ${isWinningCell(r, c) ? "ring-4 ring-white scale-105" : ""}`}
                                aria-label={`Drop disc in column ${c + 1}`}
                            />
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};
