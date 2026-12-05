import Head from "next/head";
import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
    Award,
    CheckCircle2,
    Crown,
    Flame,
    Gamepad2,
    Hammer,
    LayoutGrid,
    Medal,
    RefreshCw,
    Sparkles,
    Target,
    Trophy,
    X,
    Zap,
} from "lucide-react";
import { API_URL, parseApiResponse } from "../lib/api";
import { haptic } from "../lib/haptics";
import { resolveMediaUrl } from "../lib/profileThemes";
import { Loader } from "../components/ui/Loader";
import { SquirrelHammerGame } from "../components/games/SquirrelHammerGame";
import { SudokuGame } from "../components/games/SudokuGame";
import { ConnectFourGame } from "../components/games/ConnectFourGame";
import { Game2048 } from "../components/games/Game2048";

type GameId = "squirrel" | "sudoku" | "connect4" | "game2048";
type LeaderboardTab = "overall" | GameId;

interface LeaderboardEntry {
    rank: number;
    userId: string;
    name: string;
    avatarUrl: string | null;
    headline: string | null;
    xp: number;
    score: number;
    meta: string | null;
    updatedAt: string;
}

interface LeaderboardResponse {
    game: string;
    entries: LeaderboardEntry[];
    myRank: number | null;
    myBest: number;
}

interface ScoreSubmissionResponse {
    game: string;
    score: number;
    personalBest: number;
    isNewBest: boolean;
    rank: number;
}

interface GameDef {
    id: GameId;
    title: string;
    shortTitle: string;
    tagline: string;
    badge: string;
    scoringHint: string;
    gradient: string;
    icon: React.ReactNode;
}

const STORAGE_BESTS_KEY = "swapifhy_game_bests";

const DEFAULT_BESTS: Record<GameId, number> = {
    squirrel: 0,
    sudoku: 0,
    connect4: 0,
    game2048: 0,
};

const GAMES: GameDef[] = [
    {
        id: "squirrel",
        title: "Squirrel Smash",
        shortTitle: "Squirrel",
        tagline: "Whack popping squirrels, snag golden bonus bursts & dodge pinecones.",
        badge: "45s Arcade",
        scoringHint: "Chain hits fast for 2x/3x combo streaks and extra time from Golden Squirrels.",
        gradient: "from-amber-500 via-orange-500 to-rose-500",
        icon: <Hammer className="w-4 h-4 sm:w-5 sm:h-5" />,
    },
    {
        id: "sudoku",
        title: "Sudoku 9×9",
        shortTitle: "Sudoku",
        tagline: "Fresh generated 9×9 puzzles with Pencil Notes, Undo, Hints & streaks.",
        badge: "Logic Puzzle",
        scoringHint: "Higher difficulties, fewer mistakes, fewer hints, and faster clears boost your score.",
        gradient: "from-sky-500 via-cyan-500 to-indigo-600",
        icon: <LayoutGrid className="w-4 h-4 sm:w-5 sm:h-5" />,
    },
    {
        id: "connect4",
        title: "Connect Four",
        shortTitle: "Connect 4",
        tagline: "Drop tokens to connect four in a row against Smart AI or a friend.",
        badge: "Board Duel",
        scoringHint: "Beat the Smart AI in fewer moves to rack up maximum bonus points.",
        gradient: "from-indigo-500 via-violet-500 to-fuchsia-500",
        icon: <Target className="w-4 h-4 sm:w-5 sm:h-5" />,
    },
    {
        id: "game2048",
        title: "2048 Slide",
        shortTitle: "2048",
        tagline: "Swipe or press arrows to merge matching powers of two toward 2048+.",
        badge: "Tile Classic",
        scoringHint: "Every merged tile adds to your score — submit anytime or on game end.",
        gradient: "from-emerald-500 via-teal-500 to-cyan-600",
        icon: <Zap className="w-4 h-4 sm:w-5 sm:h-5" />,
    },
];

const LEADERBOARD_TABS: Array<{ id: LeaderboardTab; label: string }> = [
    { id: "overall", label: "Overall" },
    { id: "squirrel", label: "Squirrel" },
    { id: "sudoku", label: "Sudoku" },
    { id: "connect4", label: "Connect 4" },
    { id: "game2048", label: "2048" },
];

export default function GamesArcadePage() {
    const [activeGame, setActiveGame] = useState<GameId>("squirrel");
    const [leaderboardTab, setLeaderboardTab] = useState<LeaderboardTab>("squirrel");
    const [bestScores, setBestScores] = useState<Record<GameId, number>>(DEFAULT_BESTS);

    const [currentUserId, setCurrentUserId] = useState<string | null>(null);
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
    const [myRank, setMyRank] = useState<number | null>(null);
    const [myBest, setMyBest] = useState<number>(0);
    const [loadingLeaderboard, setLoadingLeaderboard] = useState(true);
    const [leaderboardError, setLeaderboardError] = useState<string | null>(null);

    const [submittingScore, setSubmittingScore] = useState(false);
    const [statusBanner, setStatusBanner] = useState<{
        type: "success" | "info" | "error";
        message: string;
    } | null>(null);

    // Load local personal bests and auth state safely on client mount
    useEffect(() => {
        if (typeof window === "undefined") return;

        try {
            const rawBests = localStorage.getItem(STORAGE_BESTS_KEY);
            if (rawBests) {
                const parsed = JSON.parse(rawBests);
                setBestScores({
                    squirrel: Number(parsed?.squirrel) || 0,
                    sudoku: Number(parsed?.sudoku) || 0,
                    connect4: Number(parsed?.connect4) || 0,
                    game2048: Number(parsed?.game2048) || 0,
                });
            }
        } catch {
            // Ignore malformed local bests cache
        }

        const token = localStorage.getItem("swapifhy_token");
        setIsAuthenticated(Boolean(token));

        try {
            const rawUser = localStorage.getItem("swapifhy_user");
            if (rawUser) {
                const parsedUser = JSON.parse(rawUser);
                if (parsedUser?.id) setCurrentUserId(String(parsedUser.id));
            }
        } catch {
            // Ignore malformed user cache
        }
    }, []);

    const fetchLeaderboard = useCallback(async (tab: LeaderboardTab, silent = false) => {
        if (!silent) {
            setLoadingLeaderboard(true);
        }
        setLeaderboardError(null);

        try {
            const token = typeof window !== "undefined" ? localStorage.getItem("swapifhy_token") : null;
            const headers: Record<string, string> = {};
            if (token) {
                headers.Authorization = `Bearer ${token}`;
            }

            const res = await fetch(`${API_URL}/api/games/leaderboard?game=${encodeURIComponent(tab)}`, {
                headers,
            });
            const data = await parseApiResponse<LeaderboardResponse>(res);

            if (!res.ok) {
                throw new Error("Could not load arcade leaderboard.");
            }

            setEntries(Array.isArray(data.entries) ? data.entries : []);
            setMyRank(typeof data.myRank === "number" ? data.myRank : null);
            setMyBest(typeof data.myBest === "number" ? data.myBest : 0);

            if (tab !== "overall" && typeof data.myBest === "number" && data.myBest > 0) {
                setBestScores((prev) => {
                    const updatedBest = Math.max(prev[tab], data.myBest);
                    if (updatedBest === prev[tab]) return prev;
                    const next = { ...prev, [tab]: updatedBest };
                    try {
                        localStorage.setItem(STORAGE_BESTS_KEY, JSON.stringify(next));
                    } catch {
                        // Ignore storage quota errors
                    }
                    return next;
                });
            }
        } catch (err) {
            setLeaderboardError(err instanceof Error ? err.message : "Failed to load leaderboard.");
        } finally {
            setLoadingLeaderboard(false);
        }
    }, []);

    useEffect(() => {
        fetchLeaderboard(leaderboardTab);
    }, [leaderboardTab, fetchLeaderboard]);

    const handleSelectGame = (gameId: GameId) => {
        haptic.light();
        setActiveGame(gameId);
        if (leaderboardTab !== "overall") {
            setLeaderboardTab(gameId);
        }
    };

    const handleGameOver = useCallback(
        async (gameId: GameId, score: number, meta: string) => {
            const cleanScore = Math.max(0, Math.round(score));
            const gameMeta = GAMES.find((g) => g.id === gameId);
            const gameTitle = gameMeta?.title ?? gameId;

            setBestScores((prev) => {
                const next = { ...prev, [gameId]: Math.max(prev[gameId], cleanScore) };
                try {
                    localStorage.setItem(STORAGE_BESTS_KEY, JSON.stringify(next));
                } catch {
                    // Ignore storage errors
                }
                return next;
            });

            if (cleanScore <= 0) {
                return;
            }

            const token = typeof window !== "undefined" ? localStorage.getItem("swapifhy_token") : null;
            if (!token) {
                setStatusBanner({
                    type: "info",
                    message: `${gameTitle} score (${cleanScore} pts) saved locally. Sign in to claim a global rank!`,
                });
                return;
            }

            setSubmittingScore(true);
            try {
                const res = await fetch(`${API_URL}/api/games/score`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        game: gameId,
                        score: cleanScore,
                        meta,
                    }),
                });

                const result = await parseApiResponse<ScoreSubmissionResponse & { error?: string }>(res);
                if (!res.ok) {
                    throw new Error(result?.error || "Could not submit score to leaderboard.");
                }

                setBestScores((prev) => {
                    const next = { ...prev, [gameId]: Math.max(prev[gameId], result.personalBest) };
                    try {
                        localStorage.setItem(STORAGE_BESTS_KEY, JSON.stringify(next));
                    } catch {
                        // Ignore storage errors
                    }
                    return next;
                });

                if (result.isNewBest) {
                    haptic.success();
                    setStatusBanner({
                        type: "success",
                        message: `New Personal Best in ${gameTitle}: ${result.personalBest} pts · Rank #${result.rank}!`,
                    });
                } else {
                    setStatusBanner({
                        type: "info",
                        message: `${gameTitle} round logged (${cleanScore} pts). Personal best stays ${result.personalBest} pts · Rank #${result.rank}.`,
                    });
                }

                const targetTab: LeaderboardTab =
                    leaderboardTab === "overall" ? "overall" : gameId;
                if (leaderboardTab !== targetTab) {
                    setLeaderboardTab(targetTab);
                } else {
                    await fetchLeaderboard(targetTab, true);
                }
            } catch (err) {
                setStatusBanner({
                    type: "error",
                    message: err instanceof Error ? err.message : "Could not reach leaderboard server.",
                });
            } finally {
                setSubmittingScore(false);
            }
        },
        [fetchLeaderboard, leaderboardTab]
    );

    const activeGameDef = useMemo(
        () => GAMES.find((g) => g.id === activeGame) ?? GAMES[0],
        [activeGame]
    );

    const podiumEntries = useMemo(() => entries.slice(0, 3), [entries]);
    const localOverallTotal = useMemo(
        () =>
            bestScores.squirrel +
            bestScores.sudoku +
            bestScores.connect4 +
            bestScores.game2048,
        [bestScores]
    );

    return (
        <>
            <Head>
                <title>Arcade &amp; Mini-Games | Swapifhy</title>
                <meta
                    name="description"
                    content="Play Squirrel Smash, Sudoku 9x9, Connect Four, and 2048 on Swapifhy and compete on the live community leaderboard."
                />
            </Head>

            <div className="relative min-h-screen overflow-x-clip bg-[#f6f9ff] dark:bg-[#070b14] text-slate-900 dark:text-slate-100 pt-[calc(4.75rem+env(safe-area-inset-top,0px))] sm:pt-24 pb-[calc(6.25rem+env(safe-area-inset-bottom,0px))] md:pb-24 px-3 sm:px-6 transition-colors duration-300">
                {/* Subtle lightweight ambient glows */}
                <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
                    <div
                        className="absolute -top-28 -left-24 w-[420px] h-[420px] rounded-full opacity-40 dark:opacity-20"
                        style={{
                            background:
                                "radial-gradient(circle, rgba(56,189,248,0.28) 0%, rgba(56,189,248,0) 70%)",
                        }}
                    />
                    <div
                        className="absolute top-1/3 -right-24 w-[420px] h-[420px] rounded-full opacity-35 dark:opacity-20"
                        style={{
                            background:
                                "radial-gradient(circle, rgba(168,85,247,0.24) 0%, rgba(168,85,247,0) 70%)",
                        }}
                    />
                </div>

                <main className="relative z-10 max-w-7xl mx-auto space-y-5 sm:space-y-6">
                    {/* Hero & Quick Stats */}
                    <section className="rounded-[1.75rem] bg-white/90 dark:bg-[#0f172a]/85 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-[0_18px_45px_-20px_rgba(15,23,42,0.12)] dark:shadow-[0_20px_50px_-18px_rgba(0,0,0,0.65)] p-4 sm:p-6">
                        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                            <div className="space-y-2 max-w-2xl">
                                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-sky-500/10 via-indigo-500/10 to-amber-500/10 border border-sky-500/25 text-xs font-extrabold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                                    <Gamepad2 className="w-3.5 h-3.5 text-sky-500" />
                                    <span>Swapifhy Arcade</span>
                                    <Sparkles className="w-3 h-3 text-amber-500" />
                                </div>
                                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                                    Mini-Games &amp; Champions Leaderboard
                                </h1>
                                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                                    Recharge between skill swaps with Squirrel Smash, Sudoku, Connect Four, and 2048. Beat your personal bests to climb Swapifhy&apos;s live community ranks.
                                </p>
                            </div>

                            {/* Quick Stat Pills */}
                            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 sm:gap-3 shrink-0">
                                <div className="rounded-2xl px-3.5 py-2.5 bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                        {activeGameDef.shortTitle} Best
                                    </p>
                                    <div className="flex items-center gap-1.5 mt-0.5">
                                        <Trophy className="w-4 h-4 text-amber-500" />
                                        <span className="text-base sm:text-lg font-black tabular-nums text-slate-900 dark:text-white">
                                            {bestScores[activeGame].toLocaleString()}
                                        </span>
                                    </div>
                                </div>

                                <div className="rounded-2xl px-3.5 py-2.5 bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                        {isAuthenticated ? "Global Sync" : "Guest Mode"}
                                    </p>
                                    {isAuthenticated ? (
                                        <div className="flex items-center gap-1.5 mt-0.5">
                                            <Flame className="w-4 h-4 text-emerald-500" />
                                            <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                                                {myRank ? `Rank #${myRank}` : `${localOverallTotal.toLocaleString()} pts`}
                                            </span>
                                        </div>
                                    ) : (
                                        <Link
                                            href="/auth"
                                            className="inline-flex items-center gap-1 mt-0.5 text-xs sm:text-sm font-extrabold text-sky-600 dark:text-sky-400 hover:underline"
                                        >
                                            <span>Sign in to Rank</span>
                                        </Link>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Game Selector Cards */}
                        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                            {GAMES.map((game) => {
                                const isSelected = activeGame === game.id;
                                return (
                                    <button
                                        key={game.id}
                                        type="button"
                                        onClick={() => handleSelectGame(game.id)}
                                        className={`group relative overflow-hidden text-left rounded-2xl p-3 sm:p-3.5 border transition-all duration-200 active:scale-[0.985] ${
                                            isSelected
                                                ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-lg shadow-slate-900/15 dark:shadow-black/40"
                                                : "bg-slate-50/90 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/10 hover:border-sky-400/50 dark:hover:border-sky-400/40"
                                        }`}
                                    >
                                        {isSelected && (
                                            <motion.span
                                                layoutId="activeGameAccentBar"
                                                transition={{ type: "spring", stiffness: 500, damping: 36 }}
                                                className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${game.gradient}`}
                                            />
                                        )}
                                        <div className="flex items-center justify-between gap-2">
                                            <div
                                                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br ${game.gradient} text-white flex items-center justify-center shadow-sm shrink-0 group-hover:scale-105 transition-transform duration-200`}
                                            >
                                                {game.icon}
                                            </div>
                                            <span
                                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${
                                                    isSelected
                                                        ? "bg-white/15 dark:bg-slate-900/10 text-white dark:text-slate-800"
                                                        : "bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                                                }`}
                                            >
                                                {game.badge}
                                            </span>
                                        </div>
                                        <div className="mt-2.5">
                                            <p className="text-xs sm:text-sm font-black tracking-tight truncate">
                                                {game.title}
                                            </p>
                                            <p
                                                className={`text-[11px] mt-0.5 line-clamp-1 ${
                                                    isSelected
                                                        ? "text-slate-300 dark:text-slate-600"
                                                        : "text-slate-500 dark:text-slate-400"
                                                }`}
                                            >
                                                Best: {bestScores[game.id].toLocaleString()} pts
                                            </p>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    {/* Submission Status Banner */}
                    <AnimatePresence>
                        {statusBanner && (
                            <motion.div
                                initial={{ opacity: 0, y: -8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -8 }}
                                transition={{ duration: 0.2 }}
                                className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-xs sm:text-sm font-semibold ${
                                    statusBanner.type === "success"
                                        ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200"
                                        : statusBanner.type === "error"
                                        ? "bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200"
                                        : "bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/30 text-sky-800 dark:text-sky-200"
                                }`}
                            >
                                <div className="flex items-center gap-2 min-w-0">
                                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                                    <span className="truncate sm:whitespace-normal">{statusBanner.message}</span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setStatusBanner(null)}
                                    className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                                    aria-label="Dismiss message"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Main Split Grid: Game Stage + Live Leaderboard */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
                        {/* Game Canvas Column */}
                        <section className="lg:col-span-7 xl:col-span-8 rounded-[1.75rem] bg-white/95 dark:bg-[#0f172a]/90 border border-slate-200/80 dark:border-white/10 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.08)] dark:shadow-[0_20px_50px_-15px_rgba(0,0,0,0.6)] p-4 sm:p-6 space-y-4">
                            {/* Active Game Sub-Header */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-white/10">
                                <div className="flex items-center gap-2.5">
                                    <div
                                        className={`w-9 h-9 rounded-xl bg-gradient-to-br ${activeGameDef.gradient} text-white flex items-center justify-center shadow-sm`}
                                    >
                                        {activeGameDef.icon}
                                    </div>
                                    <div>
                                        <h2 className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-white">
                                            {activeGameDef.title}
                                        </h2>
                                        <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                                            {activeGameDef.tagline}
                                        </p>
                                    </div>
                                </div>

                                {submittingScore && (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-300 text-xs font-bold">
                                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                        Syncing score...
                                    </span>
                                )}
                            </div>

                            {/* Game Component Stage */}
                            <AnimatePresence mode="wait">
                                <motion.div
                                    key={activeGame}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -8 }}
                                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                                >
                                    {activeGame === "squirrel" && (
                                        <SquirrelHammerGame
                                            bestScore={bestScores.squirrel}
                                            onGameOver={(score, meta) =>
                                                handleGameOver("squirrel", score, meta)
                                            }
                                        />
                                    )}
                                    {activeGame === "sudoku" && (
                                        <SudokuGame
                                            bestScore={bestScores.sudoku}
                                            onGameOver={(score, meta) =>
                                                handleGameOver("sudoku", score, meta)
                                            }
                                        />
                                    )}
                                    {activeGame === "connect4" && (
                                        <ConnectFourGame
                                            bestScore={bestScores.connect4}
                                            onGameOver={(score, meta) =>
                                                handleGameOver("connect4", score, meta)
                                            }
                                        />
                                    )}
                                    {activeGame === "game2048" && (
                                        <Game2048
                                            bestScore={bestScores.game2048}
                                            onGameOver={(score, meta) =>
                                                handleGameOver("game2048", score, meta)
                                            }
                                        />
                                    )}
                                </motion.div>
                            </AnimatePresence>

                            {/* Scoring Hint Footer */}
                            <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                                <div className="flex items-center gap-1.5">
                                    <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                    <span>{activeGameDef.scoringHint}</span>
                                </div>
                                <span className="font-semibold text-slate-600 dark:text-slate-300">
                                    PB counts toward Overall Ranks
                                </span>
                            </div>
                        </section>

                        {/* Live Leaderboard Column */}
                        <aside className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24 rounded-[1.75rem] bg-white/95 dark:bg-[#0f172a]/90 border border-slate-200/80 dark:border-white/10 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.08)] dark:shadow-[0_20px_50px_-15px_rgba(0,0,0,0.6)] p-4 sm:p-5 space-y-4">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-sm">
                                        <Trophy className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <h2 className="text-base font-black tracking-tight text-slate-900 dark:text-white">
                                            Leaderboard
                                        </h2>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                            Top 25 Swapifhy Players
                                        </p>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        haptic.light();
                                        fetchLeaderboard(leaderboardTab);
                                    }}
                                    disabled={loadingLeaderboard}
                                    className="p-2 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 transition-colors disabled:opacity-50"
                                    title="Refresh leaderboard"
                                >
                                    <RefreshCw
                                        className={`w-4 h-4 ${loadingLeaderboard ? "animate-spin" : ""}`}
                                    />
                                </button>
                            </div>

                            {/* Leaderboard Filter Pills */}
                            <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-slate-100/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10">
                                {LEADERBOARD_TABS.map((tab) => {
                                    const active = leaderboardTab === tab.id;
                                    return (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => {
                                                haptic.light();
                                                setLeaderboardTab(tab.id);
                                            }}
                                            className={`flex-1 min-w-[68px] py-1.5 px-2.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all whitespace-nowrap ${
                                                active
                                                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                                                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                            }`}
                                        >
                                            {tab.label}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Personal Standing Highlight */}
                            {isAuthenticated && (
                                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500/10 via-indigo-500/10 to-purple-500/10 border border-sky-500/20">
                                    <div>
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                                            Your Standing ({leaderboardTab === "overall" ? "Overall" : LEADERBOARD_TABS.find((t) => t.id === leaderboardTab)?.label})
                                        </p>
                                        <p className="text-sm font-black text-slate-900 dark:text-white mt-0.5 tabular-nums">
                                            {myBest.toLocaleString()} pts
                                        </p>
                                    </div>
                                    <div className="px-3 py-1 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-white/10 text-xs font-black text-sky-600 dark:text-sky-400 tabular-nums">
                                        {myRank ? `Rank #${myRank}` : "Unranked"}
                                    </div>
                                </div>
                            )}

                            {/* Leaderboard Body */}
                            {loadingLeaderboard && entries.length === 0 ? (
                                <Loader
                                    inline
                                    message="Loading Arcade Rankings..."
                                    subtitle="Fetching top Swapifhy scores"
                                />
                            ) : leaderboardError ? (
                                <div className="rounded-2xl p-5 text-center bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 space-y-2">
                                    <p className="text-xs font-bold text-rose-700 dark:text-rose-300">
                                        {leaderboardError}
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => fetchLeaderboard(leaderboardTab)}
                                        className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition-colors"
                                    >
                                        Try Again
                                    </button>
                                </div>
                            ) : entries.length === 0 ? (
                                <div className="rounded-2xl p-6 text-center bg-slate-50/80 dark:bg-white/[0.03] border border-dashed border-slate-200 dark:border-white/10 space-y-2">
                                    <Trophy className="w-8 h-8 text-amber-400 mx-auto" />
                                    <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                                        Be the first champion!
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        No scores logged yet for this mode. Finish a round to claim #1.
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {/* Top 3 Champions Strip */}
                                    <div className="grid grid-cols-3 gap-2">
                                        {podiumEntries.map((entry, idx) => {
                                            const badgeStyles =
                                                idx === 0
                                                    ? "from-amber-400 to-yellow-500 text-amber-950"
                                                    : idx === 1
                                                    ? "from-slate-300 to-slate-400 text-slate-900"
                                                    : "from-orange-400 to-amber-600 text-white";
                                            const avatarSrc = resolveMediaUrl(entry.avatarUrl);
                                            return (
                                                <Link
                                                    key={entry.userId}
                                                    href={`/profile?id=${entry.userId}`}
                                                    className={`group rounded-2xl p-2.5 text-center border transition-all hover:-translate-y-0.5 ${
                                                        idx === 0
                                                            ? "bg-amber-50/70 dark:bg-amber-500/10 border-amber-300/70 dark:border-amber-400/30"
                                                            : "bg-slate-50/80 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/10"
                                                    }`}
                                                >
                                                    <div className="relative w-10 h-10 mx-auto">
                                                        {avatarSrc ? (
                                                            <img
                                                                src={avatarSrc}
                                                                alt={entry.name}
                                                                className="w-10 h-10 rounded-full object-cover border-2 border-white dark:border-slate-800 shadow-sm"
                                                            />
                                                        ) : (
                                                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-white font-black text-sm flex items-center justify-center border-2 border-white dark:border-slate-800 shadow-sm">
                                                                {entry.name?.charAt(0)?.toUpperCase() || "?"}
                                                            </div>
                                                        )}
                                                        <span
                                                            className={`absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-gradient-to-br ${badgeStyles} text-[10px] font-black flex items-center justify-center shadow`}
                                                        >
                                                            {idx === 0 ? (
                                                                <Crown className="w-3 h-3" />
                                                            ) : (
                                                                idx + 1
                                                            )}
                                                        </span>
                                                    </div>
                                                    <p className="mt-1.5 text-[11px] font-extrabold text-slate-900 dark:text-white truncate">
                                                        {entry.name}
                                                    </p>
                                                    <p className="text-[11px] font-black text-sky-600 dark:text-sky-400 tabular-nums">
                                                        {entry.score.toLocaleString()}
                                                    </p>
                                                </Link>
                                            );
                                        })}
                                    </div>

                                    {/* Ranked List */}
                                    <div className="max-h-[440px] overflow-y-auto pr-1 space-y-1.5">
                                        {entries.map((entry) => {
                                            const isMe = currentUserId === entry.userId;
                                            const avatarSrc = resolveMediaUrl(entry.avatarUrl);
                                            return (
                                                <Link
                                                    key={entry.userId}
                                                    href={`/profile?id=${entry.userId}`}
                                                    className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl border transition-colors ${
                                                        isMe
                                                            ? "bg-sky-50/90 dark:bg-sky-500/12 border-sky-400/50"
                                                            : "bg-slate-50/60 dark:bg-white/[0.02] border-slate-200/70 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/15"
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <span
                                                            className={`w-6 text-center text-xs font-black tabular-nums shrink-0 ${
                                                                entry.rank === 1
                                                                    ? "text-amber-500"
                                                                    : entry.rank === 2
                                                                    ? "text-slate-400"
                                                                    : entry.rank === 3
                                                                    ? "text-orange-500"
                                                                    : "text-slate-400 dark:text-slate-500"
                                                            }`}
                                                        >
                                                            {entry.rank <= 3 ? (
                                                                <Medal className="w-4 h-4 mx-auto" />
                                                            ) : (
                                                                `#${entry.rank}`
                                                            )}
                                                        </span>

                                                        {avatarSrc ? (
                                                            <img
                                                                src={avatarSrc}
                                                                alt={entry.name}
                                                                className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-white/15"
                                                            />
                                                        ) : (
                                                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                                                                {entry.name?.charAt(0)?.toUpperCase() || "?"}
                                                            </div>
                                                        )}

                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-1.5">
                                                                <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                                                                    {entry.name}
                                                                </p>
                                                                {isMe && (
                                                                    <span className="px-1.5 py-0.5 rounded-md bg-sky-500 text-white text-[9px] font-black uppercase">
                                                                        You
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                                                {entry.meta || entry.headline || `${entry.xp || 0} XP`}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <div className="text-right shrink-0">
                                                        <p className="text-xs sm:text-sm font-black tabular-nums text-slate-900 dark:text-white">
                                                            {entry.score.toLocaleString()}
                                                        </p>
                                                        <p className="text-[10px] font-semibold text-slate-400">
                                                            pts
                                                        </p>
                                                    </div>
                                                </Link>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </aside>
                    </div>
                </main>
            </div>
        </>
    );
}
