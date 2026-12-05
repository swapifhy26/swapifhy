import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Hammer, Play, RotateCcw, Sparkles, Timer, Flame, Volume2, Trophy, Zap } from "lucide-react";
import confetti from "canvas-confetti";
import { haptic } from "../../lib/haptics";

type HoleTarget = "squirrel" | "golden" | "pinecone" | null;

interface HoleState {
    id: number;
    target: HoleTarget;
    whacked: boolean;
    popText: string | null;
    fxWord: string | null;
}

interface SquirrelHammerGameProps {
    bestScore: number;
    onGameOver: (score: number, meta: string) => void;
}

const ROUND_SECONDS = 45;
const HOLE_COUNT = 9;

function SquirrelArt({ golden = false, dizzy = false }: { golden?: boolean; dizzy?: boolean }) {
    const furMain = golden ? "#F59E0B" : "#B45309";
    const furDark = golden ? "#D97706" : "#78350F";
    const furBelly = golden ? "#FEF3C7" : "#FDE68A";
    const cheek = golden ? "#FB7185" : "#F97316";

    return (
        <svg viewBox="0 0 96 92" className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-[0_6px_10px_rgba(0,0,0,0.28)]" fill="none">
            {/* Fluffy Tail */}
            <path
                d="M68 74C86 68 92 42 82 28C75 18 61 24 64 38C66 47 59 54 60 66Z"
                fill={furDark}
            />
            <path
                d="M70 67C82 61 85 43 79 34C74 28 66 33 67 42"
                stroke={furBelly}
                strokeWidth="3.5"
                strokeLinecap="round"
                opacity="0.7"
            />
            {/* Ears */}
            <ellipse cx="32" cy="24" rx="8" ry="13" transform="rotate(-12 32 24)" fill={furDark} />
            <ellipse cx="33" cy="25" rx="4.5" ry="7.5" transform="rotate(-12 33 25)" fill="#FDBA74" />
            <ellipse cx="58" cy="24" rx="8" ry="13" transform="rotate(12 58 24)" fill={furDark} />
            <ellipse cx="57" cy="25" rx="4.5" ry="7.5" transform="rotate(12 57 25)" fill="#FDBA74" />

            {/* Golden Crown */}
            {golden && (
                <path
                    d="M34 19L38 8L45 15L52 8L56 19Z"
                    fill="#FACC15"
                    stroke="#FFFBEB"
                    strokeWidth="2"
                    strokeLinejoin="round"
                />
            )}

            {/* Torso */}
            <ellipse cx="45" cy="66" rx="23" ry="20" fill={furMain} />
            <ellipse cx="45" cy="69" rx="14" ry="14" fill={furBelly} />

            {/* Head */}
            <ellipse cx="45" cy="43" rx="22" ry="19" fill={furMain} />

            {/* Puffy Cheeks */}
            <circle cx="31" cy="47" r="6.5" fill={furBelly} />
            <circle cx="59" cy="47" r="6.5" fill={furBelly} />
            <circle cx="29" cy="48" r="3" fill={cheek} opacity="0.55" />
            <circle cx="61" cy="48" r="3" fill={cheek} opacity="0.55" />

            {/* Eyes */}
            {dizzy ? (
                <g stroke="#1E293B" strokeWidth="2.8" strokeLinecap="round">
                    <path d="M32 35L39 42M39 35L32 42" />
                    <path d="M51 35L58 42M58 35L51 42" />
                </g>
            ) : (
                <g>
                    <circle cx="36" cy="39" r="4.5" fill="#0F172A" />
                    <circle cx="54" cy="39" r="4.5" fill="#0F172A" />
                    <circle cx="34.5" cy="37.4" r="1.6" fill="#FFFFFF" />
                    <circle cx="52.5" cy="37.4" r="1.6" fill="#FFFFFF" />
                </g>
            )}

            {/* Cute Nose & Buck Teeth */}
            <ellipse cx="45" cy="45" rx="4" ry="2.8" fill="#1E293B" />
            <rect x="41.5" y="49" width="3.2" height="5" rx="1" fill="#FFFFFF" />
            <rect x="45.3" y="49" width="3.2" height="5" rx="1" fill="#FFFFFF" />

            {/* Paws holding an acorn on golden */}
            <ellipse cx="32" cy="66" rx="5" ry="3.8" fill={furDark} />
            <ellipse cx="58" cy="66" rx="5" ry="3.8" fill={furDark} />
        </svg>
    );
}

function PineconeBombArt({ exploded = false }: { exploded?: boolean }) {
    return (
        <svg viewBox="0 0 92 92" className="w-15 h-15 sm:w-18 sm:h-18 drop-shadow-[0_6px_12px_rgba(225,29,72,0.35)]" fill="none">
            {/* Fuse Cord */}
            <path d="M46 25C47 16 55 13 61 16" stroke="#78350F" strokeWidth="3.5" strokeLinecap="round" />
            {/* Flame Spark */}
            <circle cx="63" cy="16" r={exploded ? 10 : 6} fill="#F97316" className="animate-pulse" />
            <circle cx="63" cy="16" r="3.5" fill="#FEF08A" />

            {/* Bomb Body / Spiky Coat */}
            <circle cx="46" cy="52" r="24" fill="#1E293B" stroke="#475569" strokeWidth="2.5" />
            <path d="M24 44L17 48L24 54M68 44L75 48L68 54M34 30L30 23L40 27M58 30L62 23L52 27" fill="#334155" />
            <circle cx="37" cy="42" r="5" fill="#475569" opacity="0.55" />

            {/* Grumpy Eyes + Warning Skull Mark */}
            <path d="M32 45L41 49" stroke="#F43F5E" strokeWidth="3" strokeLinecap="round" />
            <path d="M60 45L51 49" stroke="#F43F5E" strokeWidth="3" strokeLinecap="round" />
            <circle cx="37" cy="52" r="3" fill="#FDA4AF" />
            <circle cx="55" cy="52" r="3" fill="#FDA4AF" />
            <path d="M39 62C43 59 49 59 53 62" stroke="#F43F5E" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
    );
}

function MalletArt() {
    return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 sm:w-14 sm:h-14 drop-shadow-[0_8px_12px_rgba(0,0,0,0.35)]" fill="none">
            {/* Wooden Handle */}
            <rect x="44" y="34" width="11" height="40" rx="5" transform="rotate(-32 44 34)" fill="#D97706" stroke="#78350F" strokeWidth="2.5" />
            {/* Oak Mallet Head */}
            <rect x="14" y="14" width="44" height="25" rx="8" transform="rotate(-32 14 14)" fill="#F59E0B" stroke="#78350F" strokeWidth="3" />
            {/* Brass Impact Rim */}
            <rect x="13" y="16" width="9" height="21" rx="3" transform="rotate(-32 13 16)" fill="#FDE047" />
        </svg>
    );
}

export const SquirrelHammerGame = ({ bestScore, onGameOver }: SquirrelHammerGameProps) => {
    const [holes, setHoles] = useState<HoleState[]>(() =>
        Array.from({ length: HOLE_COUNT }, (_, id) => ({ id, target: null, whacked: false, popText: null, fxWord: null }))
    );
    const [score, setScore] = useState(0);
    const [combo, setCombo] = useState(0);
    const [maxCombo, setMaxCombo] = useState(0);
    const [hits, setHits] = useState(0);
    const [attempts, setAttempts] = useState(0);
    const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
    const [isPlaying, setIsPlaying] = useState(false);
    const [roundEnded, setRoundEnded] = useState(false);
    const [swingHole, setSwingHole] = useState<number | null>(null);
    const [shakeKey, setShakeKey] = useState(0);
    const [soundEnabled, setSoundEnabled] = useState(true);

    const scoreRef = useRef(0);
    const maxComboRef = useRef(0);
    const hitsRef = useRef(0);
    const holesRef = useRef(holes);
    const spawnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const holeTimersRef = useRef<Record<number, ReturnType<typeof setTimeout>>>({});
    const audioCtxRef = useRef<AudioContext | null>(null);

    holesRef.current = holes;

    const clearAllTimers = useCallback(() => {
        if (spawnTimerRef.current) {
            clearTimeout(spawnTimerRef.current);
            spawnTimerRef.current = null;
        }
        Object.values(holeTimersRef.current).forEach(clearTimeout);
        holeTimersRef.current = {};
    }, []);

    useEffect(() => {
        return () => clearAllTimers();
    }, [clearAllTimers]);

    const playBonkSound = useCallback((kind: "hit" | "gold" | "bad") => {
        if (!soundEnabled || typeof window === "undefined") return;
        try {
            const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
                osc.frequency.setValueAtTime(560, now);
                osc.frequency.setValueAtTime(740, now + 0.06);
                osc.frequency.exponentialRampToValueAtTime(1120, now + 0.18);
            } else if (kind === "bad") {
                osc.type = "sawtooth";
                osc.frequency.setValueAtTime(160, now);
                osc.frequency.exponentialRampToValueAtTime(65, now + 0.2);
            } else {
                osc.type = "sine";
                osc.frequency.setValueAtTime(410, now);
                osc.frequency.exponentialRampToValueAtTime(150, now + 0.1);
            }

            gain.gain.setValueAtTime(0.15, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
            osc.start(now);
            osc.stop(now + 0.22);
        } catch {
            // Audio optional
        }
    }, [soundEnabled]);

    const startGame = () => {
        haptic.medium();
        clearAllTimers();
        scoreRef.current = 0;
        maxComboRef.current = 0;
        hitsRef.current = 0;
        setScore(0);
        setCombo(0);
        setMaxCombo(0);
        setHits(0);
        setAttempts(0);
        setTimeLeft(ROUND_SECONDS);
        setRoundEnded(false);
        setIsPlaying(true);
        setHoles(Array.from({ length: HOLE_COUNT }, (_, id) => ({ id, target: null, whacked: false, popText: null, fxWord: null })));
    };

    useEffect(() => {
        if (!isPlaying) return;
        const timer = setInterval(() => {
            setTimeLeft(prev => {
                if (prev <= 1) {
                    clearInterval(timer);
                    clearAllTimers();
                    setIsPlaying(false);
                    setRoundEnded(true);
                    setHoles(Array.from({ length: HOLE_COUNT }, (_, id) => ({ id, target: null, whacked: false, popText: null, fxWord: null })));
                    const finalScore = scoreRef.current;
                    if (finalScore >= 120) {
                        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
                    }
                    onGameOver(finalScore, `${hitsRef.current} hits · ${maxComboRef.current}x combo`);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [isPlaying, clearAllTimers, onGameOver]);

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
                const target: HoleTarget = roll < 0.16 ? "golden" : roll < 0.29 ? "pinecone" : "squirrel";
                const stayMs = target === "golden" ? 960 : Math.max(760, 1280 - Math.floor(scoreRef.current * 0.42));

                if (holeTimersRef.current[chosen]) clearTimeout(holeTimersRef.current[chosen]);

                setHoles(prev =>
                    prev.map((h, i) => (i === chosen ? { ...h, target, whacked: false, popText: null, fxWord: null } : h))
                );

                holeTimersRef.current[chosen] = setTimeout(() => {
                    if (cancelled) return;
                    setHoles(prev =>
                        prev.map((h, i) => (i === chosen && !h.whacked ? { ...h, target: null, whacked: false, popText: null, fxWord: null } : h))
                    );
                }, stayMs);
            }

            const nextDelay = Math.max(350, 660 - Math.floor(scoreRef.current * 0.28));
            spawnTimerRef.current = setTimeout(tick, nextDelay);
        };

        spawnTimerRef.current = setTimeout(tick, 200);
        return () => {
            cancelled = true;
            clearAllTimers();
        };
    }, [isPlaying, clearAllTimers]);

    const handleWhack = (idx: number) => {
        if (!isPlaying) return;
        setSwingHole(idx);
        setTimeout(() => setSwingHole(cur => (cur === idx ? null : cur)), 175);
        setAttempts(a => a + 1);

        const hole = holes[idx];
        if (!hole.target || hole.whacked) {
            setCombo(0);
            return;
        }

        if (holeTimersRef.current[idx]) clearTimeout(holeTimersRef.current[idx]);

        if (hole.target === "pinecone") {
            haptic.medium();
            playBonkSound("bad");
            setShakeKey(k => k + 1);
            const nextScore = Math.max(0, scoreRef.current - 20);
            scoreRef.current = nextScore;
            setScore(nextScore);
            setCombo(0);
            setHoles(prev =>
                prev.map((h, i) => (i === idx ? { ...h, target: "pinecone", whacked: true, popText: "-20", fxWord: "BOOM!" } : h))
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
                setShakeKey(k => k + 1);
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
                              ...h,
                              whacked: true,
                              popText: hole.target === "golden" ? `+${earned} & +2s!` : `+${earned}`,
                              fxWord: hole.target === "golden" ? "JACKPOT!" : nextCombo >= 8 ? "HYPER!" : nextCombo >= 4 ? "SMASH!" : "BONK!",
                          }
                        : h
                )
            );
        }

        holeTimersRef.current[idx] = setTimeout(() => {
            setHoles(prev =>
                prev.map((h, i) => (i === idx ? { ...h, target: null, whacked: false, popText: null, fxWord: null } : h))
            );
        }, 300);
    };

    const multiplier = combo >= 8 ? 3 : combo >= 4 ? 2 : 1;
    const accuracy = attempts > 0 ? Math.min(100, Math.round((hits / attempts) * 100)) : 100;
    const timePct = Math.max(0, Math.min(1, timeLeft / ROUND_SECONDS));

    return (
        <div className="space-y-4">
            {/* Arcade Telemetry HUD */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10">
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <div className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Score</span>
                        <motion.span
                            key={score}
                            initial={{ scale: 1.18 }}
                            animate={{ scale: 1 }}
                            transition={{ duration: 0.16 }}
                            className="inline-block text-lg font-black tabular-nums text-slate-950 dark:text-white leading-none"
                        >
                            {score}
                        </motion.span>
                    </div>

                    <div className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                            <Timer className="w-3 h-3 text-sky-500" /> Time
                        </span>
                        <span className={`text-lg font-black tabular-nums leading-none ${timeLeft <= 8 && isPlaying ? "text-rose-500 animate-pulse" : "text-slate-950 dark:text-white"}`}>
                            {timeLeft}s
                        </span>
                    </div>

                    <motion.div
                        animate={multiplier > 1 ? { scale: [1, 1.06, 1] } : {}}
                        transition={{ duration: 0.35 }}
                        className={`px-3.5 py-1.5 rounded-xl border transition-colors ${
                            multiplier === 3
                                ? "bg-gradient-to-r from-amber-500/20 to-rose-500/20 border-amber-400"
                                : multiplier === 2
                                ? "bg-amber-500/12 border-amber-300 dark:border-amber-500/40"
                                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10"
                        }`}
                    >
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                            <Flame className={`w-3 h-3 ${multiplier > 1 ? "text-orange-500" : "text-amber-500"}`} />
                            Combo
                        </span>
                        <span className="text-lg font-black text-amber-600 dark:text-amber-400 leading-none tabular-nums">
                            {multiplier}x <span className="text-xs opacity-75">({combo})</span>
                        </span>
                    </motion.div>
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
                        className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white text-xs sm:text-sm font-black shadow-md shadow-amber-500/25 hover:opacity-95 active:scale-95 transition-all inline-flex items-center gap-1.5 cursor-pointer"
                    >
                        {isPlaying ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                        <span>{isPlaying ? "Restart" : roundEnded ? "Play Again" : "Start Hunt"}</span>
                    </button>
                </div>
            </div>

            {/* Meadow Game Stage */}
            <motion.div
                key={shakeKey}
                animate={shakeKey > 0 ? { x: [0, -4, 4, -2, 0], y: [0, 2, -2, 0] } : {}}
                transition={{ duration: 0.24 }}
                className={`relative rounded-[1.75rem] p-4 sm:p-6 bg-gradient-to-b from-emerald-100/90 via-teal-50/90 to-emerald-200/80 dark:from-[#0f241c] dark:via-[#102822] dark:to-[#091815] border select-none overflow-hidden transition-colors duration-300 ${
                    multiplier === 3 && isPlaying
                        ? "border-amber-400 shadow-[0_0_28px_rgba(245,158,11,0.35)]"
                        : "border-emerald-300/80 dark:border-emerald-500/25"
                }`}
            >
                {/* Live Time Progress Rail */}
                <div className="w-full h-1.5 rounded-full bg-emerald-950/10 dark:bg-white/10 overflow-hidden mb-3">
                    <div
                        className={`h-full rounded-full origin-left transition-transform duration-300 ${
                            timeLeft <= 8 ? "bg-rose-500" : timeLeft <= 18 ? "bg-amber-500" : "bg-emerald-500"
                        }`}
                        style={{ transform: `scaleX(${timePct})` }}
                    />
                </div>

                {/* Rule Legend & Fever Badge */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs font-bold text-emerald-900/80 dark:text-emerald-200/85 mb-4 px-1">
                    <span className="inline-flex items-center gap-1.5">
                        <Hammer className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        Whack Squirrels (+15) · Golden (+40 / +2s) · Avoid Bombs (-20)
                    </span>
                    <div className="flex items-center gap-2">
                        {multiplier > 1 && isPlaying && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black animate-pulse">
                                <Zap className="w-3 h-3" /> {multiplier}x FEVER
                            </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-emerald-800 dark:text-emerald-300">
                            <Trophy className="w-3.5 h-3.5 text-amber-500" /> {Math.max(bestScore, score)}
                        </span>
                    </div>
                </div>

                {/* 3x3 Layered Earth Burrows */}
                <div className="grid grid-cols-3 gap-3 sm:gap-4 max-w-[440px] mx-auto py-1">
                    {holes.map((hole, idx) => (
                        <button
                            key={hole.id}
                            type="button"
                            onPointerDown={() => handleWhack(idx)}
                            className="relative h-28 sm:h-32 rounded-3xl bg-gradient-to-b from-emerald-200/75 via-emerald-300/60 to-amber-900/20 dark:from-emerald-950/75 dark:via-emerald-900/50 dark:to-black/70 border border-emerald-300/90 dark:border-emerald-500/25 flex flex-col items-center justify-end pb-2 overflow-hidden cursor-pointer active:scale-[0.96] transition-transform group"
                        >
                            {/* Subtle ambient light behind golden spawn */}
                            {hole.target === "golden" && !hole.whacked && (
                                <motion.div
                                    animate={{ rotate: 360 }}
                                    transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
                                    className="absolute inset-x-3 bottom-4 h-20 rounded-full opacity-55 pointer-events-none"
                                    style={{
                                        background: "radial-gradient(circle, rgba(251,191,36,0.55) 0%, rgba(251,191,36,0) 70%)"
                                    }}
                                />
                            )}

                            {/* Burrow Interior Pit */}
                            <div className="w-[82%] h-6 rounded-full bg-gradient-to-b from-amber-950 to-black shadow-[inset_0_5px_10px_rgba(0,0,0,0.85)] z-[2]" />

                            {/* Popping Vector Character */}
                            <AnimatePresence>
                                {hole.target && (
                                    <motion.div
                                        initial={{ y: 58, scale: 0.7, opacity: 0 }}
                                        animate={
                                            hole.whacked
                                                ? { y: 20, scaleX: 1.22, scaleY: 0.68, opacity: 1 }
                                                : { y: 0, scaleX: 1, scaleY: 1, opacity: 1 }
                                        }
                                        exit={{ y: 54, scale: 0.7, opacity: 0 }}
                                        transition={{ type: "spring", stiffness: 520, damping: 26 }}
                                        className="absolute bottom-3.5 z-[5] flex flex-col items-center pointer-events-none"
                                    >
                                        {hole.target === "pinecone" ? (
                                            <PineconeBombArt exploded={hole.whacked} />
                                        ) : (
                                            <SquirrelArt
                                                golden={hole.target === "golden"}
                                                dizzy={hole.whacked}
                                            />
                                        )}
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Foreground Earthen Berm & Grass Blades (overlaps creature base so it rises cleanly out of hole) */}
                            <div className="absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-amber-900/80 via-amber-800/55 to-transparent dark:from-black/90 dark:via-amber-950/60 pointer-events-none z-[8]" />
                            <div className="absolute bottom-1 left-2.5 w-3 h-2 rounded-t-full bg-emerald-600/80 dark:bg-emerald-500/45 -rotate-12 pointer-events-none z-[9]" />
                            <div className="absolute bottom-1 right-2.5 w-3 h-2 rounded-t-full bg-emerald-600/80 dark:bg-emerald-500/45 rotate-12 pointer-events-none z-[9]" />

                            {/* Impact Shockwave Ring */}
                            <AnimatePresence>
                                {hole.whacked && (
                                    <motion.div
                                        initial={{ scale: 0.35, opacity: 0.9 }}
                                        animate={{ scale: 1.55, opacity: 0 }}
                                        transition={{ duration: 0.28, ease: "easeOut" }}
                                        className={`absolute bottom-8 w-14 h-14 rounded-full border-4 pointer-events-none z-[18] ${
                                            hole.target === "pinecone"
                                                ? "border-rose-500"
                                                : hole.target === "golden"
                                                ? "border-amber-300"
                                                : "border-white"
                                        }`}
                                    />
                                )}
                            </AnimatePresence>

                            {/* Realistic Oak Mallet Swing */}
                            <AnimatePresence>
                                {swingHole === idx && (
                                    <motion.div
                                        initial={{ rotate: 42, scale: 0.9, opacity: 1, x: 10, y: -14 }}
                                        animate={{ rotate: -38, scale: 1.08, opacity: 1, x: -4, y: 8 }}
                                        exit={{ opacity: 0, scale: 0.85 }}
                                        transition={{ duration: 0.13, ease: [0.22, 1, 0.36, 1] }}
                                        style={{ transformOrigin: "80% 80%" }}
                                        className="absolute top-1.5 right-2 pointer-events-none z-[25]"
                                    >
                                        <MalletArt />
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Comic Burst + Floating Score */}
                            <AnimatePresence>
                                {hole.popText && (
                                    <motion.div
                                        initial={{ y: 4, opacity: 1, scale: 0.75 }}
                                        animate={{ y: -24, opacity: 0, scale: 1.12 }}
                                        transition={{ duration: 0.38, ease: "easeOut" }}
                                        className="absolute top-1.5 z-[30] pointer-events-none flex flex-col items-center gap-0.5"
                                    >
                                        {hole.fxWord && (
                                            <span
                                                className={`text-[9px] font-black tracking-wider px-1.5 py-0.5 rounded-md shadow-sm ${
                                                    hole.popText.startsWith("-")
                                                        ? "bg-rose-600 text-white"
                                                        : hole.target === "golden"
                                                        ? "bg-amber-400 text-slate-950"
                                                        : "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                                                }`}
                                            >
                                                {hole.fxWord}
                                            </span>
                                        )}
                                        <span
                                            className={`font-black text-xs px-2 py-0.5 rounded-full shadow-sm ${
                                                hole.popText.startsWith("-")
                                                    ? "bg-rose-500 text-white"
                                                    : "bg-amber-300 text-slate-950"
                                            }`}
                                        >
                                            {hole.popText}
                                        </span>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </button>
                    ))}
                </div>

                {/* Sleek Start / Summary Card */}
                <AnimatePresence>
                    {!isPlaying && (
                        <motion.div
                            initial={{ opacity: 0, y: 12, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -8, scale: 0.96 }}
                            transition={{ duration: 0.22 }}
                            className="mt-4 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-white/10 p-5 text-center max-w-md mx-auto shadow-xl space-y-3"
                        >
                            {roundEnded ? (
                                <>
                                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 text-xs font-extrabold">
                                        <Sparkles className="w-3.5 h-3.5" /> Time&apos;s Up!
                                    </div>
                                    <h4 className="text-2xl font-black text-slate-950 dark:text-white tabular-nums">
                                        {score} pts
                                    </h4>
                                    <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                                        <div className="p-2 rounded-xl bg-slate-50 dark:bg-white/[0.04]">
                                            <p className="text-[10px] font-bold uppercase text-slate-400">Hits</p>
                                            <p className="text-sm font-black text-slate-900 dark:text-white">{hits}</p>
                                        </div>
                                        <div className="p-2 rounded-xl bg-slate-50 dark:bg-white/[0.04]">
                                            <p className="text-[10px] font-bold uppercase text-slate-400">Max Combo</p>
                                            <p className="text-sm font-black text-amber-500">{maxCombo}x</p>
                                        </div>
                                        <div className="p-2 rounded-xl bg-slate-50 dark:bg-white/[0.04]">
                                            <p className="text-[10px] font-bold uppercase text-slate-400">Accuracy</p>
                                            <p className="text-sm font-black text-emerald-500">{accuracy}%</p>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white mx-auto flex items-center justify-center shadow-md">
                                        <Hammer className="w-6 h-6" />
                                    </div>
                                    <h4 className="text-lg font-black text-slate-950 dark:text-white">
                                        Squirrel Smash Arcade
                                    </h4>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        Chain clean hits for 2x &amp; 3x combo bursts inside 45 seconds. Golden squirrels add +2 seconds!
                                    </p>
                                </>
                            )}
                            <button
                                type="button"
                                onClick={startGame}
                                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white text-xs sm:text-sm font-black shadow-md shadow-amber-500/25 cursor-pointer hover:opacity-95 active:scale-[0.98] transition-all"
                            >
                                {roundEnded ? "Smash Again!" : "Grab Mallet & Start"}
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.div>
        </div>
    );
};
