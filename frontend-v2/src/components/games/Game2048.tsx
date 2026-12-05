import React, { useState, useEffect, useCallback, useRef } from "react";
import { RotateCcw, Undo2, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import confetti from "canvas-confetti";
import { haptic } from "../../lib/haptics";

interface Game2048Props {
    bestScore: number;
    onGameOver: (score: number, meta: string) => void;
}

type Board = number[][];
type Dir = "up" | "down" | "left" | "right";

function spawnTile(b: Board): Board {
    const empty: [number, number][] = [];
    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
            if (b[r][c] === 0) empty.push([r, c]);
        }
    }
    if (empty.length === 0) return b;
    const [er, ec] = empty[Math.floor(Math.random() * empty.length)];
    const copy = b.map(row => [...row]);
    copy[er][ec] = Math.random() < 0.9 ? 2 : 4;
    return copy;
}

function createInitialBoard(): Board {
    let b = Array.from({ length: 4 }, () => Array(4).fill(0));
    b = spawnTile(b);
    b = spawnTile(b);
    return b;
}

function slideRowLeft(row: number[]): { row: number[]; gained: number; moved: boolean } {
    const nonZero = row.filter(v => v !== 0);
    const merged: number[] = [];
    let gained = 0;
    for (let i = 0; i < nonZero.length; i++) {
        if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
            const val = nonZero[i] * 2;
            merged.push(val);
            gained += val;
            i++;
        } else {
            merged.push(nonZero[i]);
        }
    }
    while (merged.length < 4) merged.push(0);
    const moved = merged.some((v, idx) => v !== row[idx]);
    return { row: merged, gained, moved };
}

function transpose(b: Board): Board {
    return b[0].map((_, c) => b.map(r => r[c]));
}

function moveBoard(b: Board, dir: Dir): { next: Board; gained: number; moved: boolean } {
    let working = b.map(r => [...r]);
    if (dir === "up" || dir === "down") working = transpose(working);
    if (dir === "right" || dir === "down") working = working.map(r => [...r].reverse());

    let gained = 0;
    let moved = false;
    working = working.map(row => {
        const res = slideRowLeft(row);
        gained += res.gained;
        if (res.moved) moved = true;
        return res.row;
    });

    if (dir === "right" || dir === "down") working = working.map(r => [...r].reverse());
    if (dir === "up" || dir === "down") working = transpose(working);

    return { next: working, gained, moved };
}

function canMoveAny(b: Board): boolean {
    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
            if (b[r][c] === 0) return true;
            if (r < 3 && b[r][c] === b[r + 1][c]) return true;
            if (c < 3 && b[r][c] === b[r][c + 1]) return true;
        }
    }
    return false;
}

function getTileStyle(val: number): string {
    if (val === 0) return "bg-slate-200/70 dark:bg-white/[0.06] text-transparent";
    if (val === 2) return "bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-white/10";
    if (val === 4) return "bg-amber-50 dark:bg-amber-900/40 text-amber-900 dark:text-amber-100 border border-amber-200 dark:border-amber-500/30";
    if (val === 8) return "bg-orange-400 text-white";
    if (val === 16) return "bg-orange-500 text-white";
    if (val === 32) return "bg-rose-500 text-white";
    if (val === 64) return "bg-rose-600 text-white";
    if (val === 128) return "bg-sky-500 text-white";
    if (val === 256) return "bg-indigo-500 text-white";
    if (val === 512) return "bg-violet-600 text-white";
    if (val === 1024) return "bg-emerald-500 text-white";
    return "bg-gradient-to-br from-amber-400 to-orange-600 text-white shadow-lg";
}

export const Game2048 = ({ bestScore, onGameOver }: Game2048Props) => {
    const [board, setBoard] = useState<Board>(() => createInitialBoard());
    const [prevSnapshot, setPrevSnapshot] = useState<{ board: Board; score: number } | null>(null);
    const [score, setScore] = useState(0);
    const [gameOver, setGameOver] = useState(false);
    const [reached2048, setReached2048] = useState(false);
    const touchStartRef = useRef<{ x: number; y: number } | null>(null);
    const submittedRef = useRef(false);

    const restart = () => {
        setBoard(createInitialBoard());
        setPrevSnapshot(null);
        setScore(0);
        setGameOver(false);
        setReached2048(false);
        submittedRef.current = false;
    };

    const doMove = useCallback((dir: Dir) => {
        if (gameOver) return;
        const { next, gained, moved } = moveBoard(board, dir);
        if (!moved) return;

        haptic.light();
        setPrevSnapshot({ board: board.map(r => [...r]), score });
        const withSpawn = spawnTile(next);
        const nextScore = score + gained;
        setBoard(withSpawn);
        setScore(nextScore);

        const maxTile = Math.max(...withSpawn.flat());
        if (maxTile >= 2048 && !reached2048) {
            setReached2048(true);
            confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
        }

        if (!canMoveAny(withSpawn)) {
            setGameOver(true);
            if (!submittedRef.current) {
                submittedRef.current = true;
                onGameOver(nextScore, `Max tile ${maxTile}`);
            }
        }
    }, [board, gameOver, score, reached2048, onGameOver]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "ArrowUp" || e.key === "w") { e.preventDefault(); doMove("up"); }
            else if (e.key === "ArrowDown" || e.key === "s") { e.preventDefault(); doMove("down"); }
            else if (e.key === "ArrowLeft" || e.key === "a") { e.preventDefault(); doMove("left"); }
            else if (e.key === "ArrowRight" || e.key === "d") { e.preventDefault(); doMove("right"); }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [doMove]);

    const maxTile = Math.max(...board.flat());

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10">
                <div className="flex items-center gap-3">
                    <div className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">Score</span>
                        <span className="text-lg font-extrabold text-slate-950 dark:text-white leading-none">{score}</span>
                    </div>
                    <div className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">Best</span>
                        <span className="text-lg font-extrabold text-sky-600 dark:text-sky-400 leading-none">{Math.max(bestScore, score)}</span>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        disabled={!prevSnapshot || gameOver}
                        onClick={() => {
                            if (!prevSnapshot) return;
                            setBoard(prevSnapshot.board);
                            setScore(prevSnapshot.score);
                            setPrevSnapshot(null);
                        }}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                    >
                        <Undo2 className="w-3.5 h-3.5" /> Undo
                    </button>
                    {score > 0 && (
                        <button
                            type="button"
                            onClick={() => onGameOver(score, `Max tile ${maxTile}`)}
                            className="px-3 py-2 rounded-xl bg-emerald-500 text-white text-xs font-bold cursor-pointer hover:bg-emerald-600 transition-colors"
                        >
                            Save Score
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={restart}
                        className="px-3 py-2 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                        <RotateCcw className="w-3.5 h-3.5" /> New
                    </button>
                </div>
            </div>

            {/* 4x4 Tile Grid (Supports Touch Swipes & Arrow Keys) */}
            <div
                onTouchStart={e => {
                    const t = e.touches[0];
                    touchStartRef.current = { x: t.clientX, y: t.clientY };
                }}
                onTouchEnd={e => {
                    if (!touchStartRef.current) return;
                    const t = e.changedTouches[0];
                    const dx = t.clientX - touchStartRef.current.x;
                    const dy = t.clientY - touchStartRef.current.y;
                    touchStartRef.current = null;
                    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
                    if (Math.abs(dx) > Math.abs(dy)) {
                        doMove(dx > 0 ? "right" : "left");
                    } else {
                        doMove(dy > 0 ? "down" : "up");
                    }
                }}
                className="max-w-[360px] mx-auto p-3 rounded-3xl bg-slate-200/80 dark:bg-white/[0.06] border border-slate-300/70 dark:border-white/10 select-none touch-none"
            >
                <div className="grid grid-cols-4 gap-2.5 aspect-square">
                    {board.map((row, r) =>
                        row.map((val, c) => (
                            <div
                                key={`${r}-${c}`}
                                className={`rounded-2xl flex items-center justify-center font-heading font-extrabold transition-all duration-100 ${
                                    val >= 1000 ? "text-base sm:text-lg" : val >= 100 ? "text-xl sm:text-2xl" : "text-2xl"
                                } ${getTileStyle(val)}`}
                            >
                                {val > 0 ? val : ""}
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Mobile / Click D-Pad Controls */}
            <div className="flex flex-col items-center gap-1.5 pt-1">
                <button
                    type="button"
                    onClick={() => doMove("up")}
                    className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 flex items-center justify-center cursor-pointer active:scale-90"
                    aria-label="Move Up"
                >
                    <ArrowUp className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => doMove("left")}
                        className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 flex items-center justify-center cursor-pointer active:scale-90"
                        aria-label="Move Left"
                    >
                        <ArrowLeft className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => doMove("down")}
                        className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 flex items-center justify-center cursor-pointer active:scale-90"
                        aria-label="Move Down"
                    >
                        <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => doMove("right")}
                        className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 flex items-center justify-center cursor-pointer active:scale-90"
                        aria-label="Move Right"
                    >
                        <ArrowRight className="w-4 h-4" />
                    </button>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Swipe board or use Arrow / WASD keys</p>
            </div>

            {gameOver && (
                <div className="p-4 rounded-2xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 text-center space-y-2 max-w-[360px] mx-auto">
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center justify-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-amber-500" /> Game Over · Score: {score}
                    </p>
                    <button
                        type="button"
                        onClick={restart}
                        className="px-4 py-2 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 text-xs font-bold cursor-pointer"
                    >
                        Play Again
                    </button>
                </div>
            )}
        </div>
    );
};
