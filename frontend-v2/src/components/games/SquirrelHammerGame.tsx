import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Hammer, Play, RotateCcw, Sparkles, Timer, Flame, Volume2 } from "lucide-react";
import confetti from "canvas-confetti";
import { haptic } from "../../lib/haptics";

type HoleTarget = "squirrel" | "golden" | "pinecone" | null;

interface HoleState {
    target: HoleTarget;
    whacked: boolean;
    popText: string | null;
}

interface SquirrelHammerGameProps {
    bestScore: number;
    onGameOver: (score: number, meta: string) => void;
}

const ROUND_SECONDS = 45;
const HOLE_COUNT = 9;

export const SquirrelHammerGame = ({ bestScore, onGameOver }: SquirrelHammerGameProps) => {
    const [holes, setHoles] = useState<HoleState[]>(() =>
        Array.from({ length: HOLE_COUNT }, () => ({ target: null, whacked: false, popText: null }))
    );
    const [score, setScore] = useState(0);
    const [combo, setCombo] = useState(0);
    const [maxCombo, setMaxCombo] = useState(0);
    const [hits, setHits] = useState(0);
    const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
    const [isPlaying, setIsPlaying] = useState(false);
    const [roundEnded, setRoundEnded] = useState(false);
    const [swingHole, setSwingHole] = useState<number | null>(null);
    const [soundEnabled, setSoundEnabled] = useState(true);

    const scoreRef = useRef(0);
    const maxComboRef = useRef(0);
    const hitsRef = useRef(0);
    const holesRef = useRef(holes);
    const spawnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const audioCtxRef = useRef<AudioContext | null>(null);

    holesRef.current = holes;

    const playBonkSound = useCallback((kind: "hit" | "gold" | "bad") => {
        if (!soundEnabled || typeof window === "undefined") return;
        try {
            const Ctx = window.AudioContext || (window as any).webkitAudioContext;
            if (!Ctx) return;
            if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
            const ctx = audioCtxRef.current;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            const now = ctx.currentTime;

            if (kind === "gold") {
                osc.type = "triangle";
                osc.frequency.setValueAtTime(520, now);
                osc.frequency.exponentialRampToValueAtTime(980, now + 0.14);
            } else if (kind === "bad") {
                osc.type = "sawtooth";
                osc.frequency.setValueAtTime(170, now);
                osc.frequency.exponentialRampToValueAtTime(85, now + 0.16);
            } else {
                osc.type = "sine";
                osc.frequency.setValueAtTime(360, now);
                osc.frequency.exponentialRampToValueAtTime(160, now + 0.09);
            }

            gain.gain.setValueAtTime(0.14, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
            osc.start(now);
            osc.stop(now + 0.17);
        } catch {
            // Audio optional
        }
    }, [soundEnabled]);

    const clearSpawnLoop = () => {
        if (spawnTimerRef.current) {
            clearTimeout(spawnTimerRef.current);
            spawnTimerRef.current = null;
        }
    };

    const startGame = () => {
        haptic.medium();
        clearSpawnLoop();
        scoreRef.current = 0;
        maxComboRef.current = 0;
        hitsRef.current = 0;
        setScore(0);
        setCombo(0);
        setMaxCombo(0);
        setHits(0);
        setTimeLeft(ROUND_SECONDS);
        setRoundEnded(false);
        setIsPlaying(true);
        setHoles(Array.from({ length: HOLE_COUNT }, () => ({ target: null, whacked: false, popText: null })));
    };

    // Countdown timer
    useEffect(() => {
        if (!isPlaying) return;
        const timer = setInterval(() => {
            setTimeLeft(prev => {
                if (prev <= 1) {
                    clearInterval(timer);
                    clearSpawnLoop();
                    setIsPlaying(false);
                    setRoundEnded(true);
                    setHoles(Array.from({ length: HOLE_COUNT }, () => ({ target: null, whacked: false, popText: null })));
                    const finalScore = scoreRef.current;
                    if (finalScore >= 120) {
                        confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
                    }
                    onGameOver(finalScore, `${hitsRef.current} hits · ${maxComboRef.current}x combo`);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [isPlaying, onGameOver]);

    // Dynamic Squirrel Pop Loop (gets slightly faster cleanly as timer decreases)
    useEffect(() => {
        if (!isPlaying) return;

        let cancelled = false;
        const tick = () => {
            if (cancelled) return;
            const current = holesRef.current;
            const emptyIndices = current
                .map((h, i) => (h.target === null ? i : -1))
                .filter(i => i !== -1);

            if (emptyIndices.length > 0) {
                const chosen = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
                const roll = Math.random();
                const target: HoleTarget = roll < 0.14 ? "golden" : roll < 0.27 ? "pinecone" : "squirrel";
                const stayMs = target === "golden" ? 950 : Math.max(760, 1250 - Math.floor(scoreRef.current * 0.45));

                setHoles(prev =>
                    prev.map((h, i) => (i === chosen ? { target, whacked: false, popText: null } : h))
                );

                setTimeout(() => {
                    if (cancelled) return;
                    setHoles(prev =>
                        prev.map((h, i) => (i === chosen && !h.whacked ? { target: null, whacked: false, popText: null } : h))
                    );
                }, stayMs);
            }

            const nextDelay = Math.max(360, 680 - Math.floor(scoreRef.current * 0.3));
            spawnTimerRef.current = setTimeout(tick, nextDelay);
        };

        spawnTimerRef.current = setTimeout(tick, 220);
        return () => {
            cancelled = true;
            clearSpawnLoop();
        };
    }, [isPlaying]);

    const handleWhack = (idx: number) => {
        if (!isPlaying) return;
        setSwingHole(idx);
        setTimeout(() => setSwingHole(cur => (cur === idx ? null : cur)), 170);

        const hole = holes[idx];
        if (!hole.target || hole.whacked) {
            setCombo(0);
            return;
        }

        if (hole.target === "pinecone") {
            haptic.medium();
            playBonkSound("bad");
            const nextScore = Math.max(0, scoreRef.current - 20);
            scoreRef.current = nextScore;
            setScore(nextScore);
            setCombo(0);
            setHoles(prev =>
                prev.map((h, i) => (i === idx ? { target: "pinecone", whacked: true, popText: "-20 💣" } : h))
            );
        } else {
            haptic.light();
            const nextCombo = combo + 1;
            const mult = nextCombo >= 8 ? 3 : nextCombo >= 4 ? 2 : 1;
            const base = hole.target === "golden" ? 40 : 15;
            const earned = base * mult;
            const nextScore = scoreRef.current + earned;

            scoreRef.current = nextScore;
            hitsRef.current += 1;
            if (nextCombo > maxComboRef.current) {
                maxComboRef.current = nextCombo;
                setMaxCombo(nextCombo);
            }
            if (hole.target === "golden") {
                setTimeLeft(t => Math.min(ROUND_SECONDS, t + 2));
                playBonkSound("gold");
            } else {
                playBonkSound("hit");
            }

            setScore(nextScore);
            setCombo(nextCombo);
            setHits(hitsRef.current);

            setHoles(prev =>
                prev.map((h, i) =>
                    i === idx
                        ? {
                              target: h.target,
                              whacked: true,
                              popText: hole.target === "golden" ? `+${earned} & +2s!` : `+${earned}`
                          }
                        : h
                )
            );
        }

        setTimeout(() => {
            setHoles(prev =>
                prev.map((h, i) => (i === idx ? { target: null, whacked: false, popText: null } : h))
            );
        }, 280);
    };

    return (
        <div className="space-y-5">
            {/* HUD Top Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10">
                <div className="flex flex-wrap items-center gap-2.5 sm:gap-4">
                    <div className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Score</span>
                        <span className="text-lg font-extrabold text-slate-950 dark:text-white leading-none">{score}</span>
                    </div>

                    <div className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                            <Timer className="w-3 h-3 text-sky-500" /> Time
                        </span>
                        <span className={`text-lg font-extrabold leading-none ${timeLeft <= 8 && isPlaying ? "text-rose-500" : "text-slate-950 dark:text-white"}`}>
                            {timeLeft}s
                        </span>
                    </div>

                    <div className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                            <Flame className="w-3 h-3 text-amber-500" /> Combo
                        </span>
                        <span className="text-lg font-extrabold text-amber-600 dark:text-amber-400 leading-none">
                            {combo >= 8 ? "3x" : combo >= 4 ? "2x" : "1x"} <span className="text-xs opacity-70">({combo})</span>
                        </span>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setSoundEnabled(s => !s)}
                        className={`p-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                            soundEnabled
                                ? "bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200"
                                : "bg-slate-200/70 dark:bg-white/5 border-transparent text-slate-400 line-through"
                        }`}
                        title={soundEnabled ? "Sound On" : "Muted"}
                    >
                        <Volume2 className="w-4 h-4" />
                    </button>

                    <button
                        type="button"
                        onClick={startGame}
                        className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-white text-xs sm:text-sm font-bold shadow-md shadow-amber-500/25 hover:opacity-95 active:scale-95 transition-all inline-flex items-center gap-1.5 cursor-pointer"
                    >
                        {isPlaying ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                        <span>{isPlaying ? "Restart" : roundEnded ? "Play Again" : "Start Hunt"}</span>
                    </button>
                </div>
            </div>

            {/* Meadow Game Grid */}
            <div className="relative rounded-3xl p-4 sm:p-6 bg-gradient-to-b from-emerald-50 via-teal-50/70 to-emerald-100/80 dark:from-[#0f221b] dark:via-[#112420] dark:to-[#0d1917] border border-emerald-200/90 dark:border-emerald-500/20 select-none overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200/80 mb-4 px-1">
                    <span className="inline-flex items-center gap-1.5">
                        <Hammer className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        Smash 🐿️ (+15) &amp; 🌟 Golden (+40/+2s) · Dodge 💣 Pinecone (-20)
                    </span>
                    <span>Best: {Math.max(bestScore, score)}</span>
                </div>

                <div className="grid grid-cols-3 gap-3 sm:gap-4 max-w-md mx-auto py-2">
                    {holes.map((hole, idx) => (
                        <button
                            key={idx}
                            type="button"
                            onPointerDown={() => handleWhack(idx)}
                            className="relative h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-emerald-200/70 to-emerald-300/70 dark:from-emerald-950/80 dark:to-black/50 border border-emerald-300/90 dark:border-emerald-500/25 flex flex-col items-center justify-end pb-2.5 overflow-hidden cursor-pointer active:scale-[0.97] transition-transform group"
                        >
                            {/* Dark Burrow Pit */}
                            <div className="w-4/5 h-5 rounded-full bg-amber-950/75 dark:bg-black/80 shadow-inner" />

                            {/* Popping Squirrel / Pinecone */}
                            <AnimatePresence>
                                {hole.target && (
                                    <motion.div
                                        initial={{ y: 42, scale: 0.75, opacity: 0 }}
                                        animate={{
                                            y: hole.whacked ? 16 : 0,
                                            scale: hole.whacked ? 0.9 : 1,
                                            opacity: 1
                                        }}
                                        exit={{ y: 40, scale: 0.75, opacity: 0 }}
                                        transition={{ type: "spring", stiffness: 450, damping: 26 }}
                                        className="absolute bottom-4 flex flex-col items-center pointer-events-none"
                                    >
                                        <span className="text-4xl sm:text-5xl drop-shadow-md leading-none">
                                            {hole.target === "golden" ? "🌟" : hole.target === "pinecone" ? "💣" : "🐿️"}
                                        </span>
                                        {hole.target === "golden" && (
                                            <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black -mt-1 shadow-xs">
                                                GOLD!
                                            </span>
                                        )}
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Swinging Wooden Hammer Animation */}
                            <AnimatePresence>
                                {swingHole === idx && (
                                    <motion.div
                                        initial={{ rotate: 35, scale: 0.9, opacity: 1, y: -12 }}
                                        animate={{ rotate: -55, scale: 1.15, opacity: 1, y: 4 }}
                                        exit={{ opacity: 0 }}
                                        transition={{ duration: 0.14, ease: "easeOut" }}
                                        className="absolute top-2 right-3 pointer-events-none z-20"
                                    >
                                        <div className="w-10 h-10 rounded-full bg-amber-500 text-white shadow-lg flex items-center justify-center border-2 border-white">
                                            <Hammer className="w-5 h-5" />
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Floating Pop Score */}
                            <AnimatePresence>
                                {hole.popText && (
                                    <motion.span
                                        initial={{ y: 0, opacity: 1, scale: 0.9 }}
                                        animate={{ y: -26, opacity: 0, scale: 1.1 }}
                                        transition={{ duration: 0.35 }}
                                        className={`absolute top-2 font-black text-xs px-2 py-0.5 rounded-full shadow-sm z-30 pointer-events-none ${
                                            hole.popText.startsWith("-")
                                                ? "bg-rose-500 text-white"
                                                : "bg-amber-400 text-slate-950"
                                        }`}
                                    >
                                        {hole.popText}
                                    </motion.span>
                                )}
                            </AnimatePresence>
                        </button>
                    ))}
                </div>

                {/* Start / Game Over Overlay Inside Arena */}
                {!isPlaying && (
                    <div className="mt-4 rounded-2xl bg-white/92 dark:bg-slate-900/92 border border-slate-200 dark:border-white/10 p-5 text-center max-w-md mx-auto shadow-md space-y-3">
                        {roundEnded ? (
                            <>
                                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 text-xs font-bold">
                                    <Sparkles className="w-3.5 h-3.5" /> Time&apos;s Up!
                                </div>
                                <h4 className="text-xl font-heading font-extrabold text-slate-950 dark:text-white">
                                    Final Score: {score} pts
                                </h4>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    {hits} squirrels smashed · Max combo {maxCombo}x · Score synced to leaderboard!
                                </p>
                            </>
                        ) : (
                            <>
                                <h4 className="text-lg font-heading font-extrabold text-slate-950 dark:text-white">
                                    Hit the Squirrel Arcade
                                </h4>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Build streaks to unlock 2x &amp; 3x hammer combos inside 45 seconds!
                                </p>
                            </>
                        )}
                        <button
                            type="button"
                            onClick={startGame}
                            className="w-full py-3 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 text-xs sm:text-sm font-bold cursor-pointer hover:opacity-90 transition-opacity"
                        >
                            {roundEnded ? "Smash Again!" : "Grab Hammer & Start"}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};
