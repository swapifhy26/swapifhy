import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { RotateCcw, Sparkles, Users, Cpu, Trophy } from "lucide-react";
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

    // 3. Avoid gifting opponent winning square right above move, bias center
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
    const [hoverCol, setHoverCol] = useState<number | null>(3);
    const [lastDrop, setLastDrop] = useState<[number, number] | null>(null);
    const [sessionWins, setSessionWins] = useState({ p1: 0, p2: 0 });

    const aiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
        };
    }, []);

    const resetGame = (nextMode = mode) => {
        haptic.light();
        if (aiTimerRef.current) {
            clearTimeout(aiTimerRef.current);
            aiTimerRef.current = null;
        }
        setMode(nextMode);
        setGrid(Array.from({ length: ROWS }, () => Array(COLS).fill(0)));
        setTurn(1);
        setWinner(null);
        setWinLine([]);
        setMoves(0);
        setAiThinking(false);
        setLastDrop(null);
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
        setLastDrop([row, col]);

        const win = checkWinner(nextGrid);
        if (win) {
            haptic.success();
            setWinner(win.winner);
            setWinLine(win.line);
            if (win.winner === 1) {
                setSessionWins(w => ({ ...w, p1: w.p1 + 1 }));
                confetti({ particleCount: 80, spread: 75, origin: { y: 0.6 } });
                if (mode === "ai") {
                    const earned = Math.max(300, 1000 - nextMoves * 15);
                    onGameOver(earned, `Beat AI in ${nextMoves} moves`);
                }
            } else {
                setSessionWins(w => ({ ...w, p2: w.p2 + 1 }));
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

        setTurn(2);
        setAiThinking(true);
        aiTimerRef.current = setTimeout(() => {
            const aiCol = pickAiColumn(nextGrid);
            if (aiCol === -1) {
                setAiThinking(false);
                return;
            }
            const aiRow = findDropRow(nextGrid, aiCol);
            const afterAi = nextGrid.map((r, ri) => (ri === aiRow ? r.map((v, ci) => (ci === aiCol ? 2 : v)) : r));
            setGrid(afterAi);
            setMoves(m => m + 1);
            setLastDrop([aiRow, aiCol]);
            setAiThinking(false);
            haptic.light();

            const aiWin = checkWinner(afterAi);
            if (aiWin) {
                setWinner(aiWin.winner);
                setWinLine(aiWin.line);
                setSessionWins(w => ({ ...w, p2: w.p2 + 1 }));
            } else if (afterAi[0].every(v => v !== 0)) {
                setWinner("draw");
            } else {
                setTurn(1);
            }
        }, 300);
    };

    const isWinningCell = (r: number, c: number) => winLine.some(([wr, wc]) => wr === r && wc === c);
    const previewRow = hoverCol !== null && !winner && !aiThinking ? findDropRow(grid, hoverCol) : -1;

    return (
        <div className="space-y-4">
            {/* Top Mode & Score Header */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10">
                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => resetGame("ai")}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 ${
                            mode === "ai"
                                ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/25"
                                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10"
                        }`}
                    >
                        <Cpu className="w-3.5 h-3.5" /> vs AI
                    </button>
                    <button
                        type="button"
                        onClick={() => resetGame("pvp")}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 ${
                            mode === "pvp"
                                ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/25"
                                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10"
                        }`}
                    >
                        <Users className="w-3.5 h-3.5" /> 2 Players
                    </button>
                </div>

                <div className="flex items-center gap-2.5 text-xs font-bold">
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                        <span className="tabular-nums">{sessionWins.p1}</span>
                        <span className="text-slate-300 dark:text-slate-600">:</span>
                        <span className="tabular-nums">{sessionWins.p2}</span>
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    </div>

                    <span className="hidden sm:inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                        <Trophy className="w-3.5 h-3.5 text-amber-500" /> {bestScore}
                    </span>

                    <button
                        type="button"
                        onClick={() => resetGame()}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer hover:border-sky-400/50 active:scale-95 transition-all"
                    >
                        <RotateCcw className="w-3.5 h-3.5" /> Reset
                    </button>
                </div>
            </div>

            {/* Live Status Pill */}
            <div className="flex justify-center">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 text-xs sm:text-sm font-extrabold">
                    {winner === 1 ? (
                        <span className="text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5">
                            <Sparkles className="w-4 h-4" />
                            {mode === "ai" ? `Victory in ${moves} moves!` : "Player 1 (Ruby) Wins!"}
                        </span>
                    ) : winner === 2 ? (
                        <span className="text-amber-600 dark:text-amber-400">
                            {mode === "ai" ? "AI took this round — rematch?" : "Player 2 (Gold) Wins!"}
                        </span>
                    ) : winner === "draw" ? (
                        <span className="text-slate-500">Deadlock — Draw Game!</span>
                    ) : aiThinking ? (
                        <span className="text-amber-600 dark:text-amber-400 inline-flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
                            Swapifhy AI is dropping...
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-2 text-slate-800 dark:text-slate-100">
                            <span
                                className={`w-3 h-3 rounded-full shadow-xs ${
                                    turn === 1 ? "bg-gradient-to-br from-rose-400 to-rose-600" : "bg-gradient-to-br from-amber-300 to-amber-500"
                                }`}
                            />
                            {turn === 1 ? "Your Turn · Tap column to drop" : "Player 2 Turn"}
                        </span>
                    )}
                </div>
            </div>

            {/* Floating Hover Preview Track */}
            <div className="max-w-[430px] mx-auto px-3 sm:px-4">
                <div className="grid grid-cols-7 gap-2 h-8 sm:h-9 items-center">
                    {Array.from({ length: COLS }).map((_, c) => {
                        const showGhost = !winner && !aiThinking && hoverCol === c && findDropRow(grid, c) !== -1;
                        return (
                            <div key={c} className="flex items-center justify-center h-full">
                                <AnimatePresence>
                                    {showGhost && (
                                        <motion.div
                                            initial={{ opacity: 0, y: -6, scale: 0.7 }}
                                            animate={{ opacity: 0.95, y: [0, -3, 0], scale: 1 }}
                                            exit={{ opacity: 0, scale: 0.6 }}
                                            transition={{ y: { repeat: Infinity, duration: 1.1, ease: "easeInOut" }, duration: 0.15 }}
                                            className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full shadow-md border-2 border-white/70 ${
                                                turn === 1
                                                    ? "bg-gradient-to-br from-rose-400 to-rose-600"
                                                    : "bg-gradient-to-br from-amber-300 to-amber-500"
                                            }`}
                                        />
                                    )}
                                </AnimatePresence>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Sculpted Tabletop Cobalt Board */}
            <div
                onMouseLeave={() => setHoverCol(null)}
                className="max-w-[430px] mx-auto p-3 sm:p-4 rounded-[1.75rem] bg-gradient-to-b from-sky-600 via-blue-700 to-indigo-800 dark:from-sky-800 dark:via-blue-900 dark:to-indigo-950 shadow-[0_18px_40px_-10px_rgba(37,99,235,0.45)] border-2 border-sky-400/50 select-none overflow-hidden"
            >
                <div className="grid grid-cols-7 gap-2">
                    {grid.map((row, r) =>
                        row.map((cell, c) => {
                            const winning = isWinningCell(r, c);
                            const isLandingPreview = cell === 0 && hoverCol === c && previewRow === r;
                            const isColHighlight = hoverCol === c && !winner && !aiThinking;
                            const isLatest = lastDrop?.[0] === r && lastDrop?.[1] === c;

                            return (
                                <button
                                    key={`${r}-${c}`}
                                    type="button"
                                    onMouseEnter={() => setHoverCol(c)}
                                    onFocus={() => setHoverCol(c)}
                                    onClick={() => dropDisc(c)}
                                    className={`relative aspect-square rounded-full flex items-center justify-center cursor-pointer transition-colors duration-150 ${
                                        isColHighlight
                                            ? "bg-slate-200/95 dark:bg-slate-900 shadow-[inset_0_4px_10px_rgba(15,23,42,0.35)]"
                                            : "bg-slate-100/90 dark:bg-slate-950/90 shadow-[inset_0_5px_12px_rgba(15,23,42,0.4)]"
                                    }`}
                                    aria-label={`Drop disc in column ${c + 1}`}
                                >
                                    {/* Landing Socket Ghost Hint */}
                                    {isLandingPreview && (
                                        <span
                                            className={`w-[72%] h-[72%] rounded-full border-2 border-dashed animate-pulse ${
                                                turn === 1 ? "border-rose-400/75" : "border-amber-400/75"
                                            }`}
                                        />
                                    )}

                                    {/* Dropped Sculpted Token with True Gravity Fall */}
                                    {cell !== 0 && (
                                        <motion.div
                                            key={`disc-${r}-${c}-${cell}`}
                                            initial={{ y: -((r + 1.4) * 54), opacity: 0.9 }}
                                            animate={
                                                winning
                                                    ? { y: 0, scale: [1, 1.09, 1], opacity: 1 }
                                                    : { y: 0, scale: 1, opacity: 1 }
                                            }
                                            transition={
                                                winning
                                                    ? { scale: { repeat: Infinity, duration: 0.95, ease: "easeInOut" }, duration: 0.3 }
                                                    : { type: "spring", stiffness: 440, damping: 23, mass: 0.85 }
                                            }
                                            className={`relative w-[92%] h-[92%] rounded-full shadow-[inset_0_-3px_6px_rgba(0,0,0,0.28),0_3px_6px_rgba(0,0,0,0.35)] ${
                                                cell === 1
                                                    ? "bg-gradient-to-br from-rose-400 via-rose-500 to-rose-700"
                                                    : "bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500"
                                            } ${
                                                winning
                                                    ? "ring-4 ring-white shadow-[0_0_20px_rgba(255,255,255,0.9)] z-10"
                                                    : isLatest
                                                    ? "ring-2 ring-white/50"
                                                    : ""
                                            }`}
                                        >
                                            {/* Recessed inner coin rim */}
                                            <span className="absolute inset-[18%] rounded-full border border-white/30 bg-black/[0.06] pointer-events-none" />
                                            {/* Gloss highlight */}
                                            <span className="absolute top-[14%] left-[22%] w-[28%] h-[16%] rounded-full bg-white/35 -rotate-12 pointer-events-none" />
                                        </motion.div>
                                    )}
                                </button>
                            );
                        })
                    )}
                </div>
            </div>

            {winner && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex justify-center pt-1"
                >
                    <button
                        type="button"
                        onClick={() => resetGame()}
                        className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white text-xs sm:text-sm font-black shadow-md shadow-sky-500/25 cursor-pointer hover:opacity-95 active:scale-95 transition-all"
                    >
                        Play Another Match
                    </button>
                </motion.div>
            )}
        </div>
    );
};
