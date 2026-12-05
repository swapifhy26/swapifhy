import React, { useState, useEffect, useCallback } from "react";
import { RotateCcw, Lightbulb, Pencil, Undo2, Sparkles, Timer } from "lucide-react";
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

    // Shuffle bands & rows within bands
    const bandOrder = shuffleArray([0, 1, 2]);
    const rows: number[][] = [];
    for (const b of bandOrder) {
        for (const r of shuffleArray([0, 1, 2])) {
            rows.push([...grid[b * 3 + r]]);
        }
    }
    grid = rows;

    // Shuffle stacks & cols within stacks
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

    const startNewPuzzle = useCallback((diff: Difficulty) => {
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
    }, []);

    useEffect(() => {
        startNewPuzzle("easy");
    }, [startNewPuzzle]);

    useEffect(() => {
        if (won || board.length === 0) return;
        const t = setInterval(() => setSeconds(s => s + 1), 1000);
        return () => clearInterval(t);
    }, [won, board.length]);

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
        setNotes(prev => ({ ...prev, [`${r}-${c}`]: [] }));

        if (num !== 0 && solution[r][c] !== num) {
            setMistakes(m => m + 1);
            return;
        }

        // Check completion
        let complete = true;
        for (let rr = 0; rr < 9; rr++) {
            for (let cc = 0; cc < 9; cc++) {
                if (nextBoard[rr][cc] !== solution[rr][cc]) {
                    complete = false;
                    break;
                }
            }
            if (!complete) break;
        }

        if (complete) {
            setWon(true);
            confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
            const base = difficulty === "easy" ? 650 : difficulty === "medium" ? 1100 : 1650;
            const computed = Math.max(250, base - seconds - mistakes * 40 - hintsUsed * 80);
            const mins = Math.floor(seconds / 60);
            const secs = String(seconds % 60).padStart(2, "0");
            onGameOver(computed, `${difficulty.toUpperCase()} · ${mins}:${secs}`);
        }
    }, [won, selected, initialGrid, notesMode, board, solution, difficulty, seconds, mistakes, hintsUsed, onGameOver]);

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
        setHintsUsed(h => h + 1);
        setSelected([tr, tc]);
        const nextBoard = board.map((row, ri) => (ri === tr ? row.map((v, ci) => (ci === tc ? solution[tr][tc] : v)) : row));
        setBoard(nextBoard);
    };

    const handleUndo = () => {
        if (history.length === 0 || won) return;
        const prev = history[history.length - 1];
        setBoard(prev);
        setHistory(h => h.slice(0, -1));
    };

    const selectedVal = selected ? board[selected[0]]?.[selected[1]] : 0;
    const mins = Math.floor(seconds / 60);
    const secs = String(seconds % 60).padStart(2, "0");

    return (
        <div className="space-y-4">
            {/* Header Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10">
                <div className="flex items-center gap-1.5">
                    {(["easy", "medium", "hard"] as Difficulty[]).map(d => (
                        <button
                            key={d}
                            type="button"
                            onClick={() => startNewPuzzle(d)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-all cursor-pointer ${
                                difficulty === d
                                    ? "bg-slate-950 dark:bg-white text-white dark:text-slate-950 shadow-2xs"
                                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10"
                            }`}
                        >
                            {d}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-3 text-xs font-bold text-slate-600 dark:text-slate-300">
                    <span>Mistakes: <strong className={mistakes > 0 ? "text-rose-500" : ""}>{mistakes}</strong></span>
                    <span className="inline-flex items-center gap-1">
                        <Timer className="w-3.5 h-3.5 text-sky-500" /> {mins}:{secs}
                    </span>
                    <span className="hidden sm:inline text-slate-400">Best: {bestScore}</span>
                </div>
            </div>

            {/* 9x9 Interactive Sudoku Grid */}
            <div className="max-w-[420px] mx-auto">
                <div className="grid grid-cols-9 border-2 border-slate-800 dark:border-slate-300 rounded-xl overflow-hidden bg-white dark:bg-slate-950 shadow-sm aspect-square select-none">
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
                            const cellNotes = notes[`${r}-${c}`] || [];

                            return (
                                <button
                                    key={`${r}-${c}`}
                                    type="button"
                                    onClick={() => setSelected([r, c])}
                                    className={`relative flex items-center justify-center text-sm sm:text-base font-bold transition-colors cursor-pointer border-r border-b border-slate-200 dark:border-white/10 ${
                                        c % 3 === 2 && c !== 8 ? "border-r-2 border-r-slate-700 dark:border-r-slate-400" : ""
                                    } ${
                                        r % 3 === 2 && r !== 8 ? "border-b-2 border-b-slate-700 dark:border-b-slate-400" : ""
                                    } ${
                                        isSel
                                            ? "bg-sky-500/25 dark:bg-sky-500/35"
                                            : sameDigit
                                                ? "bg-sky-500/12 dark:bg-sky-500/20"
                                                : isRelated
                                                    ? "bg-slate-100/85 dark:bg-white/[0.04]"
                                                    : "bg-white dark:bg-slate-950"
                                    }`}
                                >
                                    {val !== 0 ? (
                                        <span
                                            className={
                                                isFixed
                                                    ? "text-slate-900 dark:text-white font-extrabold"
                                                    : isWrong
                                                        ? "text-rose-500 font-bold"
                                                        : "text-sky-600 dark:text-sky-400 font-bold"
                                            }
                                        >
                                            {val}
                                        </span>
                                    ) : cellNotes.length > 0 ? (
                                        <span className="grid grid-cols-3 gap-px text-[8px] leading-none text-slate-400 dark:text-slate-500 font-semibold p-0.5">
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

                {/* Action Tools & Number Pad */}
                <div className="mt-4 space-y-3">
                    <div className="grid grid-cols-4 gap-2">
                        <button
                            type="button"
                            onClick={handleUndo}
                            className="py-2 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer hover:bg-slate-200 dark:hover:bg-white/10"
                        >
                            <Undo2 className="w-3.5 h-3.5" /> Undo
                        </button>
                        <button
                            type="button"
                            onClick={() => setNotesMode(n => !n)}
                            className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                                notesMode
                                    ? "bg-indigo-600 text-white"
                                    : "bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200"
                            }`}
                        >
                            <Pencil className="w-3.5 h-3.5" /> Notes
                        </button>
                        <button
                            type="button"
                            onClick={handleHint}
                            className="py-2 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-amber-100 dark:hover:bg-amber-500/25"
                        >
                            <Lightbulb className="w-3.5 h-3.5" /> Hint
                        </button>
                        <button
                            type="button"
                            onClick={() => startNewPuzzle(difficulty)}
                            className="py-2 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer hover:bg-slate-200 dark:hover:bg-white/10"
                        >
                            <RotateCcw className="w-3.5 h-3.5" /> New
                        </button>
                    </div>

                    <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
                            <button
                                key={num}
                                type="button"
                                onClick={() => placeNumber(num)}
                                className="h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-sm font-extrabold text-slate-900 dark:text-white hover:border-sky-500 active:scale-95 transition-all cursor-pointer shadow-2xs"
                            >
                                {num}
                            </button>
                        ))}
                        <button
                            type="button"
                            onClick={() => placeNumber(0)}
                            className="h-10 rounded-xl bg-rose-50 dark:bg-rose-500/12 border border-rose-200 dark:border-rose-500/25 text-xs font-bold text-rose-600 dark:text-rose-300 active:scale-95 transition-all cursor-pointer"
                        >
                            Clear
                        </button>
                    </div>
                </div>

                {won && (
                    <div className="mt-4 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/25 text-center space-y-2">
                        <p className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-1.5">
                            <Sparkles className="w-4 h-4" /> Puzzle Solved in {mins}:{secs}!
                        </p>
                        <button
                            type="button"
                            onClick={() => startNewPuzzle(difficulty)}
                            className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                        >
                            Play Next Puzzle
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};
