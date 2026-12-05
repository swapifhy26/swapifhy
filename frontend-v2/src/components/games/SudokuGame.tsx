import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { RotateCcw, Lightbulb, Pencil, Undo2, Sparkles, Timer, Trophy, CheckCircle2 } from "lucide-react";
import confetti from "canvas-confetti";
import { haptic } from "../../lib/haptics";

type Difficulty = "easy" | "medium" | "hard";

interface SudokuGameProps {
    bestScore: number;
    onGameOver: (score: number, meta: string) => void;
}

const BASE_SOLUTION = [
    [5, 3, 4, 6, 7, 8, 9, 1, 2],
    [6, 7, 2, 1, 9, 5, 3, 4, 8],
    [1, 9, 8, 3, 4, 2, 5, 6, 7],
    [8, 5, 9, 7, 6, 1, 4, 2, 3],
    [4, 2, 6, 8, 5, 3, 7, 9, 1],
    [7, 1, 3, 9, 2, 4, 8, 5, 6],
    [9, 6, 1, 5, 3, 7, 2, 8, 4],
    [2, 8, 7, 4, 1, 9, 6, 3, 5],
    [3, 4, 5, 2, 8, 6, 1, 7, 9]
];

function shuffleArray<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function generateSudoku(difficulty: Difficulty): { puzzle: number[][]; solution: number[][] } {
    const digitPerm = shuffleArray([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    let grid = BASE_SOLUTION.map(row => row.map(v => digitPerm[v - 1]));

    const bandOrder = shuffleArray([0, 1, 2]);
    const rows: number[][] = [];
    for (const b of bandOrder) {
        for (const r of shuffleArray([0, 1, 2])) {
            rows.push([...grid[b * 3 + r]]);
        }
    }
    grid = rows;

    const stackOrder = shuffleArray([0, 1, 2]);
    const colIndices: number[] = [];
    for (const s of stackOrder) {
        for (const c of shuffleArray([0, 1, 2])) {
            colIndices.push(s * 3 + c);
        }
    }
    const solution = grid.map(row => colIndices.map(c => row[c]));

    const clues = difficulty === "easy" ? 44 : difficulty === "medium" ? 35 : 27;
    const cellsToRemove = 81 - clues;
    const allPos = shuffleArray(Array.from({ length: 81 }, (_, i) => i));
    const puzzle = solution.map(r => [...r]);

    for (let k = 0; k < cellsToRemove; k++) {
        const idx = allPos[k];
        puzzle[Math.floor(idx / 9)][idx % 9] = 0;
    }

    return { puzzle, solution };
}

export const SudokuGame = ({ bestScore, onGameOver }: SudokuGameProps) => {
    const [difficulty, setDifficulty] = useState<Difficulty>("easy");
    const [initialGrid, setInitialGrid] = useState<number[][]>([]);
    const [solution, setSolution] = useState<number[][]>([]);
    const [board, setBoard] = useState<number[][]>([]);
    const [notes, setNotes] = useState<Record<string, number[]>>({});
    const [history, setHistory] = useState<number[][][]>([]);
    const [selected, setSelected] = useState<[number, number] | null>(null);
    const [notesMode, setNotesMode] = useState(false);
    const [mistakes, setMistakes] = useState(0);
    const [hintsUsed, setHintsUsed] = useState(0);
    const [seconds, setSeconds] = useState(0);
    const [won, setWon] = useState(false);
    const [lastScoreEarned, setLastScoreEarned] = useState<number | null>(null);
    const [pulseCells, setPulseCells] = useState<Record<string, boolean>>({});
    const [lastEnteredCell, setLastEnteredCell] = useState<string | null>(null);

    const pulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
        };
    }, []);

    const startNewPuzzle = useCallback((diff: Difficulty) => {
        haptic.light();
        const { puzzle, solution: sol } = generateSudoku(diff);
        setDifficulty(diff);
        setInitialGrid(puzzle);
        setSolution(sol);
        setBoard(puzzle.map(r => [...r]));
        setNotes({});
        setHistory([]);
        setSelected(null);
        setMistakes(0);
        setHintsUsed(0);
        setSeconds(0);
        setWon(false);
        setLastScoreEarned(null);
        setPulseCells({});
        setLastEnteredCell(null);
    }, []);

    useEffect(() => {
        startNewPuzzle("easy");
    }, [startNewPuzzle]);

    useEffect(() => {
        if (won || board.length === 0) return;
        const t = setInterval(() => setSeconds(s => s + 1), 1000);
        return () => clearInterval(t);
    }, [won, board.length]);

    const triggerCompletedUnitRipple = useCallback((nextBoard: number[][], sol: number[][], r: number, c: number) => {
        const lit: Record<string, boolean> = {};
        if (nextBoard[r].every((v, ci) => v === sol[r][ci])) {
            for (let cc = 0; cc < 9; cc++) lit[`${r}-${cc}`] = true;
        }
        if (nextBoard.every((row, ri) => row[c] === sol[ri][c])) {
            for (let rr = 0; rr < 9; rr++) lit[`${rr}-${c}`] = true;
        }
        const br = Math.floor(r / 3) * 3;
        const bc = Math.floor(c / 3) * 3;
        let boxOk = true;
        for (let rr = br; rr < br + 3; rr++) {
            for (let cc = bc; cc < bc + 3; cc++) {
                if (nextBoard[rr][cc] !== sol[rr][cc]) {
                    boxOk = false;
                    break;
                }
            }
            if (!boxOk) break;
        }
        if (boxOk) {
            for (let rr = br; rr < br + 3; rr++) {
                for (let cc = bc; cc < bc + 3; cc++) lit[`${rr}-${cc}`] = true;
            }
        }

        if (Object.keys(lit).length > 0) {
            haptic.success();
            if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
            setPulseCells(lit);
            pulseTimerRef.current = setTimeout(() => setPulseCells({}), 650);
        }
    }, []);

    const checkVictory = useCallback(
        (nextBoard: number[][], sol: number[][], nextMistakes: number, nextHints: number) => {
            for (let rr = 0; rr < 9; rr++) {
                for (let cc = 0; cc < 9; cc++) {
                    if (nextBoard[rr][cc] !== sol[rr][cc]) return false;
                }
            }
            setWon(true);
            confetti({ particleCount: 95, spread: 80, origin: { y: 0.6 } });
            const base = difficulty === "easy" ? 650 : difficulty === "medium" ? 1100 : 1650;
            const computed = Math.max(250, base - seconds - nextMistakes * 40 - nextHints * 80);
            setLastScoreEarned(computed);
            const mins = Math.floor(seconds / 60);
            const secs = String(seconds % 60).padStart(2, "0");
            onGameOver(computed, `${difficulty.toUpperCase()} · ${mins}:${secs}`);
            return true;
        },
        [difficulty, seconds, onGameOver]
    );

    const placeNumber = useCallback((num: number) => {
        if (won || !selected) return;
        const [r, c] = selected;
        if (initialGrid[r]?.[c] !== 0) return;

        if (notesMode && num !== 0) {
            haptic.light();
            const key = `${r}-${c}`;
            setNotes(prev => {
                const cur = prev[key] || [];
                const next = cur.includes(num) ? cur.filter(n => n !== num) : [...cur, num].sort((a, b) => a - b);
                return { ...prev, [key]: next };
            });
            return;
        }

        haptic.light();
        setHistory(prev => [...prev.slice(-19), board.map(row => [...row])]);
        const nextBoard = board.map((row, ri) => (ri === r ? row.map((v, ci) => (ci === c ? num : v)) : row));
        setBoard(nextBoard);
        setLastEnteredCell(`${r}-${c}-${Date.now()}`);
        setNotes(prev => ({ ...prev, [`${r}-${c}`]: [] }));

        if (num !== 0 && solution[r][c] !== num) {
            haptic.medium();
            setMistakes(m => m + 1);
            return;
        }

        if (num !== 0) {
            triggerCompletedUnitRipple(nextBoard, solution, r, c);
        }

        checkVictory(nextBoard, solution, mistakes, hintsUsed);
    }, [won, selected, initialGrid, notesMode, board, solution, mistakes, hintsUsed, triggerCompletedUnitRipple, checkVictory]);

    useEffect(() => {
        const handleKey = (e: KeyboardEvent) => {
            if (!selected || won) return;
            if (e.key >= "1" && e.key <= "9") {
                e.preventDefault();
                placeNumber(Number(e.key));
            } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
                e.preventDefault();
                placeNumber(0);
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelected((prev) => (prev ? [Math.max(0, prev[0] - 1), prev[1]] : prev));
            } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelected((prev) => (prev ? [Math.min(8, prev[0] + 1), prev[1]] : prev));
            } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                setSelected((prev) => (prev ? [prev[0], Math.max(0, prev[1] - 1)] : prev));
            } else if (e.key === "ArrowRight") {
                e.preventDefault();
                setSelected((prev) => (prev ? [prev[0], Math.min(8, prev[1] + 1)] : prev));
            }
        };
        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey);
    }, [selected, won, placeNumber]);

    const handleHint = () => {
        if (won) return;
        let target = selected && board[selected[0]][selected[1]] !== solution[selected[0]][selected[1]] ? selected : null;
        if (!target) {
            for (let r = 0; r < 9 && !target; r++) {
                for (let c = 0; c < 9; c++) {
                    if (board[r][c] !== solution[r][c]) {
                        target = [r, c];
                        break;
                    }
                }
            }
        }
        if (!target) return;
        const [tr, tc] = target;
        const nextHints = hintsUsed + 1;
        setHintsUsed(nextHints);
        setSelected([tr, tc]);
        setLastEnteredCell(`${tr}-${tc}-${Date.now()}`);
        const nextBoard = board.map((row, ri) => (ri === tr ? row.map((v, ci) => (ci === tc ? solution[tr][tc] : v)) : row));
        setBoard(nextBoard);
        triggerCompletedUnitRipple(nextBoard, solution, tr, tc);
        checkVictory(nextBoard, solution, mistakes, nextHints);
    };

    const handleUndo = () => {
        if (history.length === 0 || won) return;
        haptic.light();
        const prev = history[history.length - 1];
        setBoard(prev);
        setHistory(h => h.slice(0, -1));
    };

    const { remainingByDigit, solvedCount } = useMemo(() => {
        const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };
        let solved = 0;
        for (let r = 0; r < 9; r++) {
            for (let c = 0; c < 9; c++) {
                const v = board[r]?.[c] ?? 0;
                if (v !== 0 && v === solution[r]?.[c]) {
                    counts[v] = (counts[v] || 0) + 1;
                    solved += 1;
                }
            }
        }
        const rem: Record<number, number> = {};
        for (let d = 1; d <= 9; d++) rem[d] = Math.max(0, 9 - counts[d]);
        return { remainingByDigit: rem, solvedCount: solved };
    }, [board, solution]);

    const selectedVal = selected ? board[selected[0]]?.[selected[1]] : 0;
    const mins = Math.floor(seconds / 60);
    const secs = String(seconds % 60).padStart(2, "0");
    const progressPct = Math.round((solvedCount / 81) * 100);

    return (
        <div className="space-y-4">
            {/* Header & Difficulty Switcher */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-1.5">
                        {(["easy", "medium", "hard"] as Difficulty[]).map(d => (
                            <button
                                key={d}
                                type="button"
                                onClick={() => startNewPuzzle(d)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold capitalize transition-all cursor-pointer active:scale-95 ${
                                    difficulty === d
                                        ? "bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-sm shadow-sky-500/25"
                                        : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-sky-400/50"
                                }`}
                            >
                                {d}
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-3 text-xs font-bold text-slate-600 dark:text-slate-300">
                        <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-white/10">
                            Mistakes: <strong className={mistakes > 0 ? "text-rose-500" : ""}>{mistakes}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 tabular-nums">
                            <Timer className="w-3.5 h-3.5 text-sky-500" /> {mins}:{secs}
                        </span>
                        <span className="hidden sm:inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                            <Trophy className="w-3.5 h-3.5 text-amber-500" /> {bestScore}
                        </span>
                    </div>
                </div>

                {/* Live Completion Progress Bar */}
                <div className="flex items-center gap-2.5">
                    <div className="flex-1 h-1.5 rounded-full bg-slate-200/90 dark:bg-white/10 overflow-hidden">
                        <div
                            className="h-full rounded-full bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 origin-left transition-transform duration-300"
                            style={{ transform: `scaleX(${solvedCount / 81})` }}
                        />
                    </div>
                    <span className="text-[10px] font-black tabular-nums text-slate-500 dark:text-slate-400">
                        {progressPct}%
                    </span>
                </div>
            </div>

            {/* 9x9 Interactive Sudoku Grid */}
            <div className="max-w-[430px] mx-auto">
                <div className="grid grid-cols-9 border-2 border-slate-800 dark:border-slate-300 rounded-2xl overflow-hidden bg-white dark:bg-slate-950 shadow-lg shadow-slate-900/5 aspect-square select-none">
                    {board.map((row, r) =>
                        row.map((val, c) => {
                            const isFixed = initialGrid[r]?.[c] !== 0;
                            const isSel = selected?.[0] === r && selected?.[1] === c;
                            const isRelated =
                                selected &&
                                (selected[0] === r ||
                                    selected[1] === c ||
                                    (Math.floor(selected[0] / 3) === Math.floor(r / 3) && Math.floor(selected[1] / 3) === Math.floor(c / 3)));
                            const sameDigit = selectedVal && val === selectedVal && val !== 0;
                            const isWrong = !isFixed && val !== 0 && val !== solution[r]?.[c];
                            const isPulsing = pulseCells[`${r}-${c}`];
                            const wasJustEntered = lastEnteredCell?.startsWith(`${r}-${c}-`);
                            const cellNotes = notes[`${r}-${c}`] || [];

                            return (
                                <button
                                    key={`${r}-${c}`}
                                    type="button"
                                    onClick={() => {
                                        haptic.light();
                                        setSelected([r, c]);
                                    }}
                                    className={`relative flex items-center justify-center text-sm sm:text-base font-bold transition-colors duration-150 cursor-pointer border-r border-b border-slate-200 dark:border-white/10 ${
                                        c % 3 === 2 && c !== 8 ? "border-r-2 border-r-slate-700 dark:border-r-slate-400" : ""
                                    } ${
                                        r % 3 === 2 && r !== 8 ? "border-b-2 border-b-slate-700 dark:border-b-slate-400" : ""
                                    } ${
                                        won
                                            ? "bg-emerald-500/15 dark:bg-emerald-500/20"
                                            : isPulsing
                                            ? "bg-amber-400/25 dark:bg-amber-400/25"
                                            : isWrong
                                            ? "bg-rose-500/12 dark:bg-rose-500/20"
                                            : isSel
                                            ? "bg-sky-500/25 dark:bg-sky-500/35 ring-2 ring-inset ring-sky-500"
                                            : sameDigit
                                            ? "bg-sky-500/15 dark:bg-sky-500/22"
                                            : isRelated
                                            ? "bg-slate-100/90 dark:bg-white/[0.045]"
                                            : "bg-white dark:bg-slate-950"
                                    }`}
                                >
                                    {val !== 0 ? (
                                        <motion.span
                                            key={wasJustEntered ? lastEnteredCell : `${r}-${c}-static-${val}`}
                                            initial={
                                                won
                                                    ? { scale: 1 }
                                                    : wasJustEntered && isWrong
                                                    ? { x: 0 }
                                                    : wasJustEntered
                                                    ? { scale: 0.6, opacity: 0.4 }
                                                    : false
                                            }
                                            animate={
                                                won
                                                    ? { scale: [1, 1.18, 1] }
                                                    : wasJustEntered && isWrong
                                                    ? { x: [0, -5, 5, -3, 3, 0] }
                                                    : { scale: 1, opacity: 1 }
                                            }
                                            transition={
                                                won
                                                    ? { duration: 0.35, delay: (r + c) * 0.028 }
                                                    : wasJustEntered && isWrong
                                                    ? { duration: 0.28 }
                                                    : { type: "spring", stiffness: 520, damping: 24 }
                                            }
                                            className={
                                                isFixed
                                                    ? "text-slate-900 dark:text-white font-black"
                                                    : isWrong
                                                    ? "text-rose-500 font-black"
                                                    : "text-sky-600 dark:text-sky-400 font-extrabold"
                                            }
                                        >
                                            {val}
                                        </motion.span>
                                    ) : cellNotes.length > 0 ? (
                                        <span className="grid grid-cols-3 gap-px text-[8px] leading-none text-slate-400 dark:text-slate-500 font-bold p-0.5">
                                            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => (
                                                <span key={n} className="w-2 text-center">
                                                    {cellNotes.includes(n) ? n : ""}
                                                </span>
                                            ))}
                                        </span>
                                    ) : null}
                                </button>
                            );
                        })
                    )}
                </div>

                {/* Action Tools & Smart Remaining-Count Number Pad */}
                <div className="mt-4 space-y-3">
                    <div className="grid grid-cols-4 gap-2">
                        <button
                            type="button"
                            disabled={history.length === 0 || won}
                            onClick={handleUndo}
                            className="py-2 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-40 active:scale-95 transition-all"
                        >
                            <Undo2 className="w-3.5 h-3.5" /> Undo
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                haptic.light();
                                setNotesMode(n => !n);
                            }}
                            className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95 ${
                                notesMode
                                    ? "bg-indigo-600 text-white shadow-sm shadow-indigo-500/30"
                                    : "bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200"
                            }`}
                        >
                            <Pencil className="w-3.5 h-3.5" /> Notes {notesMode ? "On" : ""}
                        </button>
                        <button
                            type="button"
                            onClick={handleHint}
                            className="py-2 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-amber-100 dark:hover:bg-amber-500/25 active:scale-95 transition-all"
                        >
                            <Lightbulb className="w-3.5 h-3.5" /> Hint
                        </button>
                        <button
                            type="button"
                            onClick={() => startNewPuzzle(difficulty)}
                            className="py-2 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer hover:bg-slate-200 dark:hover:bg-white/10 active:scale-95 transition-all"
                        >
                            <RotateCcw className="w-3.5 h-3.5" /> New
                        </button>
                    </div>

                    <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => {
                            const rem = remainingByDigit[num] ?? 9;
                            const done = rem === 0;
                            const isActiveNum = selectedVal === num;
                            return (
                                <button
                                    key={num}
                                    type="button"
                                    onClick={() => placeNumber(num)}
                                    className={`relative h-11 rounded-xl border text-sm font-black active:scale-90 transition-all cursor-pointer shadow-2xs flex flex-col items-center justify-center ${
                                        isActiveNum
                                            ? "bg-sky-500 text-white border-sky-500 shadow-sm"
                                            : done
                                            ? "bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200/80 dark:border-emerald-500/25 text-emerald-700 dark:text-emerald-300 opacity-75"
                                            : "bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white hover:border-sky-500"
                                    }`}
                                >
                                    <span className="leading-none">{num}</span>
                                    <span
                                        className={`text-[9px] font-bold leading-none mt-0.5 ${
                                            isActiveNum
                                                ? "text-sky-100"
                                                : done
                                                ? "text-emerald-500"
                                                : "text-slate-400"
                                        }`}
                                    >
                                        {done ? <CheckCircle2 className="w-2.5 h-2.5 inline" /> : rem}
                                    </span>
                                </button>
                            );
                        })}
                        <button
                            type="button"
                            onClick={() => placeNumber(0)}
                            className="h-11 rounded-xl bg-rose-50 dark:bg-rose-500/12 border border-rose-200 dark:border-rose-500/25 text-xs font-extrabold text-rose-600 dark:text-rose-300 active:scale-90 transition-all cursor-pointer"
                        >
                            Clear
                        </button>
                    </div>
                </div>

                {/* Victory Banner */}
                <AnimatePresence>
                    {won && (
                        <motion.div
                            initial={{ opacity: 0, y: 12, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0 }}
                            className="mt-4 p-5 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-500/15 dark:to-teal-500/10 border border-emerald-200 dark:border-emerald-500/30 text-center space-y-2.5 shadow-lg"
                        >
                            <p className="text-base font-black text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-1.5">
                                <Sparkles className="w-4 h-4" /> Puzzle Solved in {mins}:{secs}!
                            </p>
                            {lastScoreEarned !== null && (
                                <p className="text-xs font-bold text-emerald-800/80 dark:text-emerald-200/80">
                                    Earned {lastScoreEarned.toLocaleString()} pts ({difficulty.toUpperCase()})
                                </p>
                            )}
                            <button
                                type="button"
                                onClick={() => startNewPuzzle(difficulty)}
                                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer transition-colors shadow-sm"
                            >
                                Play Next Puzzle
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};
