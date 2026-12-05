import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { RotateCcw, Undo2, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Sparkles, Trophy, Flame } from "lucide-react";
import confetti from "canvas-confetti";
import { haptic } from "../../lib/haptics";

interface Game2048Props {
    bestScore: number;
    onGameOver: (score: number, meta: string) => void;
}

type Dir = "up" | "down" | "left" | "right";

interface TileItem {
    id: number;
    row: number;
    col: number;
    value: number;
    isNew: boolean;
    mergeTick: number;
}

function tilesToGrid(tiles: TileItem[]): (TileItem | null)[][] {
    const grid: (TileItem | null)[][] = Array.from({ length: 4 }, () => Array(4).fill(null));
    for (const t of tiles) {
        if (t.row >= 0 && t.row < 4 && t.col >= 0 && t.col < 4) {
            grid[t.row][t.col] = t;
        }
    }
    return grid;
}

function spawnTile(tiles: TileItem[], nextIdRef: React.MutableRefObject<number>): TileItem[] {
    const occupied = new Set(tiles.map(t => `${t.row}-${t.col}`));
    const empty: [number, number][] = [];
    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
            if (!occupied.has(`${r}-${c}`)) empty.push([r, c]);
        }
    }
    if (empty.length === 0) return tiles;
    const [er, ec] = empty[Math.floor(Math.random() * empty.length)];
    nextIdRef.current += 1;
    return [
        ...tiles,
        {
            id: nextIdRef.current,
            row: er,
            col: ec,
            value: Math.random() < 0.9 ? 2 : 4,
            isNew: true,
            mergeTick: 0,
        },
    ];
}

function applyMove(
    tiles: TileItem[],
    dir: Dir,
    moveTick: number
): { next: TileItem[]; gained: number; moved: boolean } {
    const grid = tilesToGrid(tiles);
    const result: TileItem[] = [];
    let gained = 0;
    let moved = false;

    const getCoords = (line: number, step: number): [number, number] => {
        if (dir === "left") return [line, step];
        if (dir === "right") return [line, 3 - step];
        if (dir === "up") return [step, line];
        return [3 - step, line];
    };

    for (let line = 0; line < 4; line++) {
        const lineTiles: TileItem[] = [];
        for (let step = 0; step < 4; step++) {
            const [r, c] = getCoords(line, step);
            const item = grid[r][c];
            if (item) lineTiles.push(item);
        }

        let targetStep = 0;
        let idx = 0;
        while (idx < lineTiles.length) {
            const first = lineTiles[idx];
            const [tr, tc] = getCoords(line, targetStep);

            if (idx + 1 < lineTiles.length && first.value === lineTiles[idx + 1].value) {
                const mergedVal = first.value * 2;
                gained += mergedVal;
                moved = true;
                result.push({
                    id: first.id,
                    row: tr,
                    col: tc,
                    value: mergedVal,
                    isNew: false,
                    mergeTick: moveTick,
                });
                idx += 2;
                targetStep += 1;
            } else {
                if (tr !== first.row || tc !== first.col) {
                    moved = true;
                }
                result.push({
                    id: first.id,
                    row: tr,
                    col: tc,
                    value: first.value,
                    isNew: false,
                    mergeTick: 0,
                });
                idx += 1;
                targetStep += 1;
            }
        }
    }

    return { next: result, gained, moved };
}

function canMoveAny(tiles: TileItem[]): boolean {
    if (tiles.length < 16) return true;
    const grid = tilesToGrid(tiles);
    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
            const val = grid[r][c]?.value ?? 0;
            if (val === 0) return true;
            if (r < 3 && val === grid[r + 1][c]?.value) return true;
            if (c < 3 && val === grid[r][c + 1]?.value) return true;
        }
    }
    return false;
}

function getTileStyle(val: number): string {
    if (val === 2) return "bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-white/10 shadow-sm";
    if (val === 4) return "bg-amber-50 dark:bg-amber-900/45 text-amber-900 dark:text-amber-100 border border-amber-200 dark:border-amber-500/35 shadow-sm";
    if (val === 8) return "bg-gradient-to-br from-orange-400 to-orange-500 text-white shadow-md shadow-orange-500/20";
    if (val === 16) return "bg-gradient-to-br from-orange-500 to-rose-500 text-white shadow-md shadow-orange-500/25";
    if (val === 32) return "bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-md shadow-rose-500/25";
    if (val === 64) return "bg-gradient-to-br from-rose-600 to-red-600 text-white shadow-md shadow-rose-600/30";
    if (val === 128) return "bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-lg shadow-sky-500/30";
    if (val === 256) return "bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/30";
    if (val === 512) return "bg-gradient-to-br from-violet-500 to-purple-700 text-white shadow-lg shadow-purple-500/35";
    if (val === 1024) return "bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-lg shadow-emerald-500/35";
    return "bg-gradient-to-br from-amber-300 via-amber-500 to-orange-600 text-white shadow-xl shadow-amber-500/40 ring-2 ring-amber-200";
}

export const Game2048 = ({ bestScore, onGameOver }: Game2048Props) => {
    const nextIdRef = useRef(1);
    const moveTickRef = useRef(1);
    const touchStartRef = useRef<{ x: number; y: number } | null>(null);
    const submittedRef = useRef(false);

    const [tiles, setTiles] = useState<TileItem[]>([]);
    const [prevSnapshot, setPrevSnapshot] = useState<{ tiles: TileItem[]; score: number } | null>(null);
    const [score, setScore] = useState(0);
    const [lastGain, setLastGain] = useState<{ amount: number; tick: number } | null>(null);
    const [gameOver, setGameOver] = useState(false);
    const [reached2048, setReached2048] = useState(false);

    const restart = useCallback(() => {
        haptic.light();
        moveTickRef.current = 1;
        let initial: TileItem[] = [];
        initial = spawnTile(initial, nextIdRef);
        initial = spawnTile(initial, nextIdRef);
        setTiles(initial);
        setPrevSnapshot(null);
        setScore(0);
        setLastGain(null);
        setGameOver(false);
        setReached2048(false);
        submittedRef.current = false;
    }, []);

    useEffect(() => {
        restart();
    }, [restart]);

    const doMove = useCallback((dir: Dir) => {
        if (gameOver || tiles.length === 0) return;
        moveTickRef.current += 1;
        const currentTick = moveTickRef.current;
        const { next, gained, moved } = applyMove(tiles, dir, currentTick);
        if (!moved) return;

        haptic.light();
        setPrevSnapshot({
            tiles: tiles.map(t => ({ ...t })),
            score,
        });

        const withSpawn = spawnTile(next, nextIdRef);
        const nextScore = score + gained;
        setTiles(withSpawn);
        setScore(nextScore);

        if (gained > 0) {
            setLastGain({ amount: gained, tick: currentTick });
        }

        const maxTile = withSpawn.reduce((m, t) => Math.max(m, t.value), 0);
        if (maxTile >= 2048 && !reached2048) {
            setReached2048(true);
            haptic.success();
            confetti({ particleCount: 95, spread: 80, origin: { y: 0.6 } });
        }

        if (!canMoveAny(withSpawn)) {
            setGameOver(true);
            if (!submittedRef.current) {
                submittedRef.current = true;
                onGameOver(nextScore, `Max tile ${maxTile}`);
            }
        }
    }, [tiles, gameOver, score, reached2048, onGameOver]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") { e.preventDefault(); doMove("up"); }
            else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") { e.preventDefault(); doMove("down"); }
            else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") { e.preventDefault(); doMove("left"); }
            else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") { e.preventDefault(); doMove("right"); }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [doMove]);

    const maxTile = tiles.reduce((m, t) => Math.max(m, t.value), 0);

    return (
        <div className="space-y-4">
            {/* Top Controls & Animated Scoreboard */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10">
                <div className="flex items-center gap-2 sm:gap-2.5">
                    <div className="relative px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">Score</span>
                        <span className="text-lg font-black tabular-nums text-slate-950 dark:text-white leading-none">
                            {score}
                        </span>
                        <AnimatePresence>
                            {lastGain && (
                                <motion.span
                                    key={lastGain.tick}
                                    initial={{ opacity: 1, y: 0, scale: 0.85 }}
                                    animate={{ opacity: 0, y: -22, scale: 1.08 }}
                                    transition={{ duration: 0.5, ease: "easeOut" }}
                                    className="absolute -top-2 right-1 text-[11px] font-black text-emerald-500 pointer-events-none"
                                >
                                    +{lastGain.amount}
                                </motion.span>
                            )}
                        </AnimatePresence>
                    </div>

                    <div className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
                        <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                            <Trophy className="w-3 h-3 text-amber-500" /> Best
                        </span>
                        <span className="text-lg font-black tabular-nums text-sky-600 dark:text-sky-400 leading-none">
                            {Math.max(bestScore, score)}
                        </span>
                    </div>

                    <div className="hidden sm:block px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
                        <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                            <Flame className="w-3 h-3 text-orange-500" /> Peak Tile
                        </span>
                        <span className="text-lg font-black tabular-nums text-emerald-600 dark:text-emerald-400 leading-none">
                            {maxTile || 2}
                        </span>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        disabled={!prevSnapshot || gameOver}
                        onClick={() => {
                            if (!prevSnapshot) return;
                            haptic.light();
                            setTiles(prevSnapshot.tiles);
                            setScore(prevSnapshot.score);
                            setPrevSnapshot(null);
                        }}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer active:scale-95 transition-all"
                    >
                        <Undo2 className="w-3.5 h-3.5" /> Undo
                    </button>

                    {score > 0 && (
                        <button
                            type="button"
                            onClick={() => onGameOver(score, `Max tile ${maxTile}`)}
                            className="px-3 py-2 rounded-xl bg-emerald-500 text-white text-xs font-extrabold cursor-pointer hover:bg-emerald-600 active:scale-95 transition-all shadow-sm shadow-emerald-500/20"
                        >
                            Save Score
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={restart}
                        className="px-3 py-2 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer active:scale-95 transition-all"
                    >
                        <RotateCcw className="w-3.5 h-3.5" /> New
                    </button>
                </div>
            </div>

            {/* 4x4 GPU Sliding Tile Board */}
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
                className="max-w-[376px] mx-auto p-2.5 sm:p-3 rounded-[1.75rem] bg-slate-200/90 dark:bg-white/[0.06] border border-slate-300/80 dark:border-white/10 shadow-inner select-none touch-none"
            >
                <div className="relative aspect-square w-full">
                    {/* Empty Background Socket Grid */}
                    <div className="grid grid-cols-4 grid-rows-4 w-full h-full">
                        {Array.from({ length: 16 }).map((_, idx) => (
                            <div key={idx} className="p-1 sm:p-1.5">
                                <div className="w-full h-full rounded-xl sm:rounded-2xl bg-slate-300/55 dark:bg-white/[0.04]" />
                            </div>
                        ))}
                    </div>

                    {/* GPU Animated Sliding Tiles Layer */}
                    <div className="absolute inset-0 pointer-events-none">
                        <AnimatePresence>
                            {tiles.map((tile) => (
                                <motion.div
                                    key={tile.id}
                                    initial={false}
                                    animate={{
                                        x: `${tile.col * 100}%`,
                                        y: `${tile.row * 100}%`,
                                    }}
                                    transition={{
                                        duration: 0.14,
                                        ease: [0.22, 1, 0.36, 1],
                                    }}
                                    className="absolute top-0 left-0 w-1/4 h-1/4 p-1 sm:p-1.5"
                                >
                                    <motion.div
                                        key={`${tile.value}-${tile.mergeTick}`}
                                        initial={
                                            tile.isNew
                                                ? { scale: 0.25, opacity: 0 }
                                                : tile.mergeTick > 0
                                                ? { scale: 1 }
                                                : false
                                        }
                                        animate={
                                            tile.mergeTick > 0
                                                ? { scale: [1, 1.18, 1], opacity: 1 }
                                                : { scale: 1, opacity: 1 }
                                        }
                                        transition={
                                            tile.isNew
                                                ? { type: "spring", stiffness: 520, damping: 24 }
                                                : tile.mergeTick > 0
                                                ? { duration: 0.2 }
                                                : { duration: 0.1 }
                                        }
                                        className={`w-full h-full rounded-xl sm:rounded-2xl flex items-center justify-center font-heading font-black tracking-tight ${
                                            tile.value >= 1000 ? "text-base sm:text-lg" : tile.value >= 100 ? "text-xl sm:text-2xl" : "text-2xl sm:text-3xl"
                                        } ${getTileStyle(tile.value)}`}
                                    >
                                        {tile.value}
                                    </motion.div>
                                </motion.div>
                            ))}
                        </AnimatePresence>
                    </div>
                </div>
            </div>

            {/* Tactile D-Pad Controls */}
            <div className="flex flex-col items-center gap-1.5 pt-1">
                <button
                    type="button"
                    onClick={() => doMove("up")}
                    className="w-11 h-10 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 flex items-center justify-center cursor-pointer hover:border-sky-400/50 active:scale-90 transition-all"
                    aria-label="Move Up"
                >
                    <ArrowUp className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => doMove("left")}
                        className="w-11 h-10 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 flex items-center justify-center cursor-pointer hover:border-sky-400/50 active:scale-90 transition-all"
                        aria-label="Move Left"
                    >
                        <ArrowLeft className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => doMove("down")}
                        className="w-11 h-10 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 flex items-center justify-center cursor-pointer hover:border-sky-400/50 active:scale-90 transition-all"
                        aria-label="Move Down"
                    >
                        <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => doMove("right")}
                        className="w-11 h-10 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 flex items-center justify-center cursor-pointer hover:border-sky-400/50 active:scale-90 transition-all"
                        aria-label="Move Right"
                    >
                        <ArrowRight className="w-4 h-4" />
                    </button>
                </div>
                <p className="text-[11px] font-medium text-slate-400 mt-0.5">
                    Swipe board smoothly or press Arrow / WASD keys
                </p>
            </div>

            <AnimatePresence>
                {gameOver && (
                    <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0 }}
                        className="p-5 rounded-2xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 text-center space-y-2.5 max-w-[376px] mx-auto shadow-md"
                    >
                        <p className="text-base font-black text-slate-900 dark:text-white flex items-center justify-center gap-1.5">
                            <Sparkles className="w-4 h-4 text-amber-500" /> Game Over · {score} pts
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Peak tile reached: <strong>{maxTile}</strong>
                        </p>
                        <button
                            type="button"
                            onClick={restart}
                            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs font-black cursor-pointer hover:opacity-95 active:scale-95 transition-all shadow-sm"
                        >
                            Play Again
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};
