import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    Flame, TrendingUp, BookOpen, Users, Star, Award, Clock,
    ArrowUpRight, CheckCircle2, Zap, MessageSquare, Lock,
    Link as LinkIcon, Calendar, FileText, Check, X, AlertTriangle,
    Sparkles, Trophy, Compass, Target, Gift, ExternalLink,
    ChevronDown, ChevronUp, ShieldCheck, BarChart3
} from "lucide-react";
import { API_URL } from "../lib/api";
import { haptic } from "../lib/haptics";
import { resolveMediaUrl } from "../lib/profileThemes";

interface ProgressStats {
    totalSwaps: number;
    completedSwaps: number;
    hoursLearned: number;
    hoursTaught: number;
    avgRating: number;
    studentsTaught: number;
    currentStreak: number;
    highestStreak: number;
    xp: number;
    reputation: number;
    lastStreakDate: string;
}

interface WeeklyActionDay {
    key: string;
    label: string;
    actions: number;
}

interface BadgeDef {
    id: string;
    name: string;
    description: string;
    category: "streak" | "milestone";
    gradient: string;
    glow: string;
    icon: React.ReactNode;
    check: (s: ProgressStats) => boolean;
    progress: (s: ProgressStats) => { current: number; target: number; unit: string };
}

const BADGE_DEFINITIONS: BadgeDef[] = [
    {
        id: "early_bird",
        name: "Early Bird",
        description: "Complete or launch your first skill swap",
        category: "milestone",
        gradient: "from-amber-400 to-orange-500",
        glow: "shadow-amber-500/30",
        icon: <Zap className="w-5 h-5" />,
        check: s => s.totalSwaps >= 1,
        progress: s => ({ current: Math.min(s.totalSwaps, 1), target: 1, unit: "swap" })
    },
    {
        id: "dedicated_learner",
        name: "Dedicated Learner",
        description: "Log 10+ hours learning new crafts",
        category: "milestone",
        gradient: "from-cyan-500 to-indigo-600",
        glow: "shadow-cyan-500/30",
        icon: <BookOpen className="w-5 h-5" />,
        check: s => s.hoursLearned >= 10,
        progress: s => ({ current: Math.min(Math.round(s.hoursLearned * 10) / 10, 10), target: 10, unit: "hrs" })
    },
    {
        id: "master_mentor",
        name: "Master Mentor",
        description: "Teach 5+ active learners on Swapifhy",
        category: "milestone",
        gradient: "from-rose-500 to-pink-600",
        glow: "shadow-rose-500/30",
        icon: <Award className="w-5 h-5" />,
        check: s => s.studentsTaught >= 5,
        progress: s => ({ current: Math.min(s.studentsTaught, 5), target: 5, unit: "learners" })
    },
    {
        id: "top_rated",
        name: "Top Rated",
        description: "Maintain a 4.8+ mentor rating",
        category: "milestone",
        gradient: "from-emerald-400 to-teal-600",
        glow: "shadow-emerald-500/30",
        icon: <Star className="w-5 h-5" />,
        check: s => s.avgRating >= 4.8,
        progress: s => ({ current: Math.min(Number(s.avgRating?.toFixed(1) || 0), 4.8), target: 4.8, unit: "★" })
    },
    {
        id: "streak_1",
        name: "First Spark",
        description: "Ignite a 1-day check-in streak",
        category: "streak",
        gradient: "from-orange-400 to-amber-500",
        glow: "shadow-orange-400/30",
        icon: <Flame className="w-5 h-5" />,
        check: s => s.highestStreak >= 1,
        progress: s => ({ current: Math.min(s.highestStreak, 1), target: 1, unit: "day" })
    },
    {
        id: "streak_7",
        name: "Weekly Warrior",
        description: "Keep your learning flame lit for 7 days",
        category: "streak",
        gradient: "from-orange-500 to-rose-500",
        glow: "shadow-orange-500/30",
        icon: <Flame className="w-5 h-5" />,
        check: s => s.highestStreak >= 7,
        progress: s => ({ current: Math.min(s.highestStreak, 7), target: 7, unit: "days" })
    },
    {
        id: "streak_30",
        name: "Monthly Master",
        description: "Reach an unbroken 30-day streak",
        category: "streak",
        gradient: "from-red-500 to-rose-600",
        glow: "shadow-red-500/30",
        icon: <Flame className="w-5 h-5" />,
        check: s => s.highestStreak >= 30,
        progress: s => ({ current: Math.min(s.highestStreak, 30), target: 30, unit: "days" })
    },
    {
        id: "streak_60",
        name: "Sixty-Day Sage",
        description: "60 consecutive days of growth",
        category: "streak",
        gradient: "from-rose-500 to-purple-600",
        glow: "shadow-rose-500/30",
        icon: <Flame className="w-5 h-5" />,
        check: s => s.highestStreak >= 60,
        progress: s => ({ current: Math.min(s.highestStreak, 60), target: 60, unit: "days" })
    },
    {
        id: "streak_90",
        name: "Quarterly Quest",
        description: "90-day streak milestone",
        category: "streak",
        gradient: "from-pink-500 to-indigo-600",
        glow: "shadow-pink-500/30",
        icon: <Flame className="w-5 h-5" />,
        check: s => s.highestStreak >= 90,
        progress: s => ({ current: Math.min(s.highestStreak, 90), target: 90, unit: "days" })
    },
    {
        id: "streak_100",
        name: "Century Club",
        description: "Hit the legendary 100-day streak",
        category: "streak",
        gradient: "from-purple-500 to-indigo-700",
        glow: "shadow-purple-500/30",
        icon: <Trophy className="w-5 h-5" />,
        check: s => s.highestStreak >= 100,
        progress: s => ({ current: Math.min(s.highestStreak, 100), target: 100, unit: "days" })
    },
    {
        id: "streak_120",
        name: "Relentless",
        description: "120-day streak dedication",
        category: "streak",
        gradient: "from-violet-500 to-fuchsia-600",
        glow: "shadow-violet-500/30",
        icon: <Flame className="w-5 h-5" />,
        check: s => s.highestStreak >= 120,
        progress: s => ({ current: Math.min(s.highestStreak, 120), target: 120, unit: "days" })
    },
    {
        id: "streak_160",
        name: "Unstoppable",
        description: "160-day unstoppable streak",
        category: "streak",
        gradient: "from-indigo-500 to-cyan-600",
        glow: "shadow-indigo-500/30",
        icon: <Flame className="w-5 h-5" />,
        check: s => s.highestStreak >= 160,
        progress: s => ({ current: Math.min(s.highestStreak, 160), target: 160, unit: "days" })
    },
    {
        id: "streak_200",
        name: "Legendary Flame",
        description: "200-day ultimate streak mastery",
        category: "streak",
        gradient: "from-slate-800 to-amber-500",
        glow: "shadow-amber-500/30",
        icon: <Trophy className="w-5 h-5" />,
        check: s => s.highestStreak >= 200,
        progress: s => ({ current: Math.min(s.highestStreak, 200), target: 200, unit: "days" })
    }
];

const STREAK_MILESTONES = [
    { days: 7, label: "Weekly Warrior Badge" },
    { days: 30, label: "Monthly Master Badge" },
    { days: 60, label: "Sixty-Day Sage Badge" },
    { days: 90, label: "Quarterly Quest Badge" },
    { days: 100, label: "Century Club Trophy" },
    { days: 120, label: "Relentless Badge" },
    { days: 160, label: "Unstoppable Badge" },
    { days: 200, label: "Legendary Flame Trophy" }
];

const LEVEL_TITLES = [
    "Skill Apprentice",
    "Curious Explorer",
    "Craft Builder",
    "Knowledge Catalyst",
    "Peer Mentor",
    "Master Swapper",
    "Grandmaster"
];

const safeExternalHref = (raw?: string | null) => {
    if (!raw) return "#";
    const s = raw.trim();
    if (s.startsWith("http://") || s.startsWith("https://")) return s;
    return `https://${s}`;
};

const CONFETTI_PIECES = Array.from({ length: 16 }, (_, idx) => {
    const angle = (idx / 16) * Math.PI * 2;
    const distance = 65 + (idx % 3) * 28;
    return {
        id: idx,
        x: Math.round(Math.cos(angle) * distance),
        y: Math.round(Math.sin(angle) * distance - 15),
        rotate: (idx % 2 === 0 ? 1 : -1) * (90 + idx * 18),
        color: ["#f59e0b", "#10b981", "#06b6d4", "#ec4899", "#8b5cf6", "#f97316"][idx % 6]
    };
});

export default function Progress() {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<"overview" | "learning" | "teaching">("overview");
    const [badgeFilter, setBadgeFilter] = useState<"all" | "unlocked" | "streak" | "milestone">("all");
    const [stats, setStats] = useState<ProgressStats>({
        totalSwaps: 0,
        completedSwaps: 0,
        hoursLearned: 0,
        hoursTaught: 0,
        avgRating: 0,
        studentsTaught: 0,
        currentStreak: 0,
        highestStreak: 0,
        xp: 0,
        reputation: 0,
        lastStreakDate: ""
    });
    const [weeklyActivity, setWeeklyActivity] = useState<WeeklyActionDay[]>([]);
    const [totalPostsCount, setTotalPostsCount] = useState(0);
    const [incomingSwaps, setIncomingSwaps] = useState<any[]>([]);
    const [outgoingSwaps, setOutgoingSwaps] = useState<any[]>([]);
    const [learning, setLearning] = useState<any[]>([]);
    const [teaching, setTeaching] = useState<any[]>([]);
    const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
    const [loaded, setLoaded] = useState(false);
    const [token, setToken] = useState<string>("");

    // Celebration & Modals
    const [celebrating, setCelebrating] = useState(false);
    const [streakBusy, setStreakBusy] = useState(false);
    const [activeModal, setActiveModal] = useState<string | null>(null);
    const [selectedBadge, setSelectedBadge] = useState<BadgeDef | null>(null);
    const [xpToast, setXpToast] = useState<{ show: boolean; amount: number; text: string }>({
        show: false,
        amount: 0,
        text: ""
    });
    const [statusBanner, setStatusBanner] = useState<string | null>(null);
    const [activeMentorship, setActiveMentorship] = useState<any>(null);
    const [formData, setFormData] = useState<any>({});

    const triggerXpCelebration = useCallback((amount: number, text: string, withConfetti = true) => {
        if (withConfetti) {
            setCelebrating(true);
            setTimeout(() => setCelebrating(false), 1400);
        }
        setXpToast({ show: true, amount, text });
        haptic.success();
        setTimeout(() => setXpToast(prev => ({ ...prev, show: false })), 3500);
    }, []);

    const showFeedback = useCallback((msg: string) => {
        setStatusBanner(msg);
        setTimeout(() => setStatusBanner(prev => (prev === msg ? null : prev)), 3200);
    }, []);

    const isStreakMarkedToday = useCallback(() => {
        if (!stats.lastStreakDate) return false;
        const now = new Date();
        const last = new Date(stats.lastStreakDate);
        return (
            now.getFullYear() === last.getFullYear() &&
            now.getMonth() === last.getMonth() &&
            now.getDate() === last.getDate()
        );
    }, [stats.lastStreakDate]);

    const fetchData = useCallback(async () => {
        const t = typeof window !== "undefined" ? localStorage.getItem("swapifhy_token") : null;
        if (!t) {
            router.push("/auth");
            return;
        }
        setToken(t);

        try {
            const headers = { Authorization: `Bearer ${t}` };
            const [profRes, reqRes, mentRes, analyticsRes] = await Promise.all([
                fetch(`${API_URL}/api/user/profile`, { headers, cache: "no-store" }),
                fetch(`${API_URL}/api/mentorships/requests`, { headers, cache: "no-store" }),
                fetch(`${API_URL}/api/mentorships`, { headers, cache: "no-store" }),
                fetch(`${API_URL}/api/user/analytics`, { headers, cache: "no-store" })
            ]);

            if (profRes.status === 401) {
                router.push("/auth");
                return;
            }

            const [profData, reqData, mentData, analyticsData] = await Promise.all([
                profRes.json(),
                reqRes.json().catch(() => ({})),
                mentRes.json().catch(() => ({})),
                analyticsRes.json().catch(() => ({}))
            ]);

            if (profData.user) {
                setStats({
                    totalSwaps: profData.user.totalSwaps ?? 0,
                    completedSwaps: profData.user.completedSwaps ?? 0,
                    hoursLearned: profData.user.hoursLearned ?? 0,
                    hoursTaught: profData.user.hoursTaught ?? 0,
                    avgRating: profData.user.avgRating ?? 0,
                    studentsTaught: mentData.teaching?.length || 0,
                    currentStreak: profData.user.currentStreak ?? 0,
                    highestStreak: profData.user.highestStreak ?? 0,
                    xp: profData.user.xp ?? 0,
                    reputation: profData.user.reputation ?? 0,
                    lastStreakDate: profData.user.lastStreakDate || ""
                });
            }
            if (reqData.incoming) setIncomingSwaps(reqData.incoming);
            if (reqData.outgoing) setOutgoingSwaps(reqData.outgoing);
            if (mentData.learning) setLearning(mentData.learning);
            if (mentData.teaching) setTeaching(mentData.teaching);
            if (analyticsData.analytics?.weeklyActivity) {
                setWeeklyActivity(analyticsData.analytics.weeklyActivity);
                setTotalPostsCount(analyticsData.analytics.totalPosts || 0);
            }
        } catch (e) {
            console.error("Failed to load progress hub data", e);
        } finally {
            setLoaded(true);
        }
    }, [router]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const handleMarkStreak = async () => {
        if (streakBusy || isStreakMarkedToday()) return;
        setStreakBusy(true);
        haptic.medium();
        try {
            const t = localStorage.getItem("swapifhy_token");
            const res = await fetch(`${API_URL}/api/user/streak/mark`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${t}`
                },
                body: JSON.stringify({ timezoneOffset: new Date().getTimezoneOffset() })
            });
            const d = await res.json();
            if (res.ok) {
                setStats(s => ({
                    ...s,
                    currentStreak: d.currentStreak ?? s.currentStreak,
                    highestStreak: d.highestStreak ?? s.highestStreak,
                    lastStreakDate: d.lastStreakDate ?? s.lastStreakDate,
                    xp: typeof d.xp === "number" ? d.xp : s.xp + (d.xpAwarded || 0)
                }));
                triggerXpCelebration(d.xpAwarded || 25, `${d.currentStreak}-Day Flame Ignited!`, true);
            } else {
                showFeedback(d.error || "Already checked in today!");
            }
        } catch {
            showFeedback("Could not mark today's streak");
        } finally {
            setStreakBusy(false);
        }
    };

    const handleRevokeSwap = async (swapId: string) => {
        haptic.medium();
        const prevOutgoing = [...outgoingSwaps];
        // 0ms instant optimistic removal
        setOutgoingSwaps(prev => prev.filter(r => r.id !== swapId));
        showFeedback("Swap request removed");

        try {
            const t = localStorage.getItem("swapifhy_token");
            const res = await fetch(`${API_URL}/api/chat/swap/${swapId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${t}` }
            });
            if (res.ok) {
                window.dispatchEvent(new CustomEvent("swapifhy-sync-changed"));
            } else {
                setOutgoingSwaps(prevOutgoing);
                const d = await res.json().catch(() => ({}));
                showFeedback(d.error || "Failed to remove swap");
            }
        } catch (err) {
            console.error(err);
            setOutgoingSwaps(prevOutgoing);
        }
    };

    const acceptSwap = async (id: string) => {
        haptic.medium();
        const prevIncoming = [...incomingSwaps];
        setIncomingSwaps(prev => prev.filter(r => r.id !== id));
        triggerXpCelebration(50, "Swap Request Accepted!", true);

        const res = await fetch(`${API_URL}/api/mentorships/${id}/accept`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
            window.dispatchEvent(new CustomEvent("swapifhy-sync-changed"));
            fetchData();
        } else {
            setIncomingSwaps(prevIncoming);
            const d = await res.json().catch(() => ({}));
            showFeedback(d.error || "Failed to accept swap");
        }
    };

    const actionMentorship = async (url: string, method: string, body?: any, successMsg = "Updated!", xpBonus = 0) => {
        const res = await fetch(`${API_URL}${url}`, {
            method,
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: body ? JSON.stringify(body) : undefined
        });
        if (res.ok) {
            setActiveModal(null);
            setFormData({});
            await fetchData();
            if (xpBonus > 0) {
                triggerXpCelebration(xpBonus, successMsg, true);
            } else {
                haptic.success();
                showFeedback(successMsg);
            }
        } else {
            const d = await res.json();
            showFeedback(d.error || "Action failed");
        }
    };

    const calculateProgress = (m: any) => {
        if (!m) return 0;
        const totalAssignments = m.assignments?.length || 0;
        const completedAssignments = m.assignments?.filter((a: any) => a.isCompleted).length || 0;
        const assignFactor = totalAssignments > 0 ? (completedAssignments / totalAssignments) * 50 : 0;

        const completedClasses = m.classes?.filter((c: any) => c.isCompleted) || [];
        const completedHours = completedClasses.reduce((acc: number, c: any) => acc + c.durationMinutes / 60, 0);
        const hoursFactor = m.targetDurationHours > 0 ? Math.min((completedHours / m.targetDurationHours) * 50, 50) : 0;

        return Math.round(assignFactor + hoursFactor);
    };

    const toggleExpand = (id: string) => {
        haptic.light();
        setExpandedCards(prev => ({ ...prev, [id]: !prev[id] }));
    };

    if (!loaded) {
        return (
            <div className="min-h-screen w-full bg-slate-50/70 dark:bg-transparent pt-28 pb-20 px-4 sm:px-6">
                <div className="max-w-6xl mx-auto space-y-6">
                    <div className="h-12 w-64 rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 animate-pulse" />
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                        <div className="h-52 rounded-3xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 animate-pulse" />
                        <div className="h-52 rounded-3xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 animate-pulse" />
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        {[1, 2, 3, 4].map(i => (
                            <div key={i} className="h-28 rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 animate-pulse" />
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    const level = Math.floor(stats.xp / 1000) + 1;
    const levelXp = stats.xp % 1000;
    const xpPct = Math.max(3, Math.round((levelXp / 1000) * 100));
    const levelTitle = LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];

    const nextMilestone =
        STREAK_MILESTONES.find(m => stats.currentStreak < m.days) || STREAK_MILESTONES[STREAK_MILESTONES.length - 1];
    const streakProgressPct = Math.min(100, Math.round((stats.currentStreak / nextMilestone.days) * 100));

    const unlockedBadgesCount = BADGE_DEFINITIONS.filter(b => b.check(stats)).length;
    const filteredBadges = BADGE_DEFINITIONS.filter(b => {
        if (badgeFilter === "unlocked") return b.check(stats);
        if (badgeFilter === "streak") return b.category === "streak";
        if (badgeFilter === "milestone") return b.category === "milestone";
        return true;
    });

    const maxWeeklyActions = Math.max(1, ...weeklyActivity.map(d => d.actions));
    const totalWeeklyActions = weeklyActivity.reduce((acc, d) => acc + d.actions, 0);

    const questItems = [
        {
            id: "daily_flame",
            title: "Claim Today's Daily Flame",
            reward: "+25 XP",
            done: isStreakMarkedToday(),
            actionLabel: "Claim Flame",
            onAction: handleMarkStreak
        },
        {
            id: "first_swap",
            title: "Launch Your First Skill Swap",
            reward: "+50 XP",
            done: stats.totalSwaps >= 1,
            href: "/explore",
            actionLabel: "Find Partner"
        },
        {
            id: "share_post",
            title: "Share a Skill Note on Feed",
            reward: "Reach Boost",
            done: totalPostsCount >= 1,
            href: "/feed",
            actionLabel: "Open Feed"
        },
        {
            id: "three_badges",
            title: `Unlock 3 Trophy Badges (${Math.min(unlockedBadgesCount, 3)}/3)`,
            reward: "Mastery",
            done: unlockedBadgesCount >= 3,
            href: "#trophy-vault",
            actionLabel: "View Vault"
        }
    ];

    const completedQuestsCount = questItems.filter(q => q.done).length;

    return (
        <div className="w-full min-h-screen bg-slate-50/70 dark:bg-background relative overflow-x-clip pt-[calc(4.75rem+env(safe-area-inset-top,0px))] sm:pt-28 pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] md:pb-24 selection:bg-cyan-500/20">
            <Head>
                <title>Progress & Quest Hub - Swapifhy</title>
            </Head>

            {/* Floating XP Celebration Toast */}
            <AnimatePresence>
                {xpToast.show && (
                    <motion.div
                        initial={{ opacity: 0, y: -24, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -20, scale: 0.95 }}
                        className="fixed top-[calc(4.5rem+env(safe-area-inset-top,0px))] sm:top-24 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,380px)] sm:w-auto px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white shadow-2xl shadow-orange-500/30 flex items-center gap-3 border border-white/25"
                    >
                        <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center font-black text-sm shrink-0">
                            +{xpToast.amount}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-xs font-extrabold uppercase tracking-wider">XP Earned!</p>
                            <p className="text-sm font-bold leading-tight">{xpToast.text}</p>
                        </div>
                        <Sparkles className="w-5 h-5 text-yellow-200 animate-spin shrink-0" />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Non-XP Feedback Toast */}
            <AnimatePresence>
                {statusBanner && (
                    <motion.div
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:bottom-8 left-4 right-4 sm:left-auto sm:right-8 z-50 px-4 py-3 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs sm:text-sm font-bold shadow-xl flex items-center gap-2"
                    >
                        <Sparkles className="w-4 h-4 text-cyan-400 dark:text-cyan-600" />
                        <span>{statusBanner}</span>
                    </motion.div>
                )}
            </AnimatePresence>

            <div className="max-w-6xl mx-auto px-3 sm:px-6 relative z-10 w-full space-y-6">
                {/* COMPACT HERO HEADER */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold mb-2.5">
                            <Trophy className="w-3.5 h-3.5" />
                            <span>Level {level} · {levelTitle}</span>
                        </div>
                        <h1 className="text-3xl sm:text-4xl font-heading font-black text-slate-900 dark:text-white tracking-tight">
                            Your <span className="bg-gradient-to-r from-cyan-500 via-teal-500 to-indigo-500 bg-clip-text text-transparent">Progress Hub</span>
                        </h1>
                        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-1">
                            Level up your crafts, light your daily streak, and unlock collectible badges.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href="/profile"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-cyan-400 transition-colors shadow-xs"
                        >
                            <Award className="w-3.5 h-3.5 text-amber-500" /> Profile & Analytics
                        </Link>
                        <Link
                            href="/explore"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-xs font-bold shadow-md shadow-cyan-500/20 hover:opacity-95 transition-opacity"
                        >
                            <Compass className="w-3.5 h-3.5" /> Find New Swap
                        </Link>
                    </div>
                </div>

                {/* DUAL GAME HERO BENTO (COMPACT SIDE-BY-SIDE CARDS) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 relative">
                    {/* Confetti Burst Overlay when celebrating */}
                    <AnimatePresence>
                        {celebrating && (
                            <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center">
                                {CONFETTI_PIECES.map(p => (
                                    <motion.span
                                        key={p.id}
                                        initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                                        animate={{ x: p.x * 2, y: p.y * 2, scale: [0, 1.3, 0.8], opacity: [1, 1, 0], rotate: p.rotate }}
                                        transition={{ duration: 1.1, ease: "easeOut" }}
                                        className="absolute w-3 h-3 rounded-sm"
                                        style={{ backgroundColor: p.color }}
                                    />
                                ))}
                            </div>
                        )}
                    </AnimatePresence>

                    {/* LEFT CARD: LEVEL & XP MASTERY */}
                    <motion.div
                        whileHover={{ y: -2 }}
                        className="lg:col-span-6 rounded-3xl bg-white dark:bg-slate-900/85 border border-amber-200/80 dark:border-amber-500/25 p-5 sm:p-6 shadow-sm relative overflow-hidden flex flex-col justify-between gap-4"
                    >
                        <div className="absolute -top-12 -right-12 w-44 h-44 rounded-full bg-gradient-to-br from-amber-300/25 to-orange-400/15 blur-2xl pointer-events-none" />

                        <div className="flex items-center justify-between gap-4 relative">
                            <div className="flex items-center gap-4">
                                <button
                                    type="button"
                                    onClick={() => triggerXpCelebration(0, `Level ${level} · ${levelTitle}!`, true)}
                                    title="Tap to celebrate your rank!"
                                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-amber-400 via-yellow-400 to-orange-500 flex flex-col items-center justify-center shadow-lg shadow-amber-500/25 border-2 border-yellow-200 text-amber-950 shrink-0 hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                                >
                                    <span className="text-[9px] font-black uppercase tracking-widest opacity-80 leading-none">Level</span>
                                    <span className="text-3xl sm:text-4xl font-black leading-none mt-0.5">{level}</span>
                                </button>
                                <div>
                                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                                        <Sparkles className="w-3.5 h-3.5" /> {levelTitle}
                                    </span>
                                    <h2 className="text-xl sm:text-2xl font-heading font-black text-slate-900 dark:text-white tracking-tight">
                                        {stats.xp >= 1000 ? "Momentum Unstoppable!" : "Keep Leveling Up!"}
                                    </h2>
                                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                                        {1000 - levelXp} XP needed to reach Level {level + 1}
                                    </p>
                                </div>
                            </div>

                            <div className="hidden sm:flex flex-col items-end shrink-0">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total XP</span>
                                <span className="text-2xl font-black text-amber-600 dark:text-amber-400">{stats.xp}</span>
                            </div>
                        </div>

                        {/* XP Progress Meter */}
                        <div className="rounded-2xl bg-amber-50/70 dark:bg-white/[0.04] border border-amber-200/70 dark:border-white/10 p-3.5 space-y-2 relative">
                            <div className="flex items-center justify-between text-xs font-bold">
                                <span className="text-slate-600 dark:text-slate-300">Level {level} Progress</span>
                                <span className="text-amber-700 dark:text-amber-300">{stats.xp} / {level * 1000} XP</span>
                            </div>
                            <div className="relative h-3 rounded-full bg-amber-100 dark:bg-white/10 overflow-hidden">
                                <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${xpPct}%` }}
                                    transition={{ duration: 1.1, ease: "easeOut" }}
                                    className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-rose-500 shadow-sm"
                                />
                            </div>
                            <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] font-bold">
                                <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-amber-200/70 dark:border-white/10 text-slate-700 dark:text-slate-300">
                                    Daily Streak +25 XP
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-amber-200/70 dark:border-white/10 text-slate-700 dark:text-slate-300">
                                    Accept Swap +50 XP
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-amber-200/70 dark:border-white/10 text-slate-700 dark:text-slate-300">
                                    Complete Swap +500 XP
                                </span>
                            </div>
                        </div>
                    </motion.div>

                    {/* RIGHT CARD: DAILY STREAK & 7-DAY FLAME STRIP */}
                    <motion.div
                        whileHover={{ y: -2 }}
                        className="lg:col-span-6 rounded-3xl bg-white dark:bg-slate-900/85 border border-rose-200/80 dark:border-rose-500/25 p-5 sm:p-6 shadow-sm relative overflow-hidden flex flex-col justify-between gap-4"
                    >
                        <div className="absolute -top-12 -right-12 w-44 h-44 rounded-full bg-gradient-to-br from-orange-400/25 to-rose-500/15 blur-2xl pointer-events-none" />

                        <div className="flex flex-wrap items-center justify-between gap-3 relative">
                            <div className="flex items-center gap-4">
                                <motion.div
                                    id="streak-flame"
                                    animate={isStreakMarkedToday() ? { scale: [1, 1.06, 1] } : {}}
                                    transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-orange-500 via-rose-500 to-pink-500 flex items-center justify-center shadow-lg shadow-rose-500/25 text-white shrink-0"
                                >
                                    <Flame className="w-9 h-9 sm:w-10 sm:h-10 fill-amber-200 text-amber-100" />
                                </motion.div>
                                <div>
                                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                                        Best Streak: {stats.highestStreak} Days
                                    </span>
                                    <h2 className="text-xl sm:text-2xl font-heading font-black text-slate-900 dark:text-white tracking-tight">
                                        {stats.currentStreak}-Day Streak!
                                    </h2>
                                    {!isStreakMarkedToday() ? (
                                        <button
                                            type="button"
                                            disabled={streakBusy}
                                            onClick={handleMarkStreak}
                                            className="mt-1.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 text-white text-xs font-extrabold shadow-md shadow-orange-500/25 hover:opacity-95 active:scale-95 transition-all cursor-pointer"
                                        >
                                            <Flame className="w-3.5 h-3.5" />
                                            {streakBusy ? "Lighting Flame..." : "Claim Today's Flame (+25 XP)"}
                                        </button>
                                    ) : (
                                        <p className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 mt-0.5">
                                            <CheckCircle2 className="w-4 h-4" /> Today&apos;s flame lit! See you tomorrow.
                                        </p>
                                    )}
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    haptic.light();
                                    setActiveModal("streakCalendar");
                                }}
                                className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 text-xs font-bold hover:bg-rose-100 transition-colors cursor-pointer"
                            >
                                Calendar →
                            </button>
                        </div>

                        {/* Inline 7-Day Real Weekday Flame Strip + Dynamic Milestone Bar */}
                        <div className="rounded-2xl bg-rose-50/60 dark:bg-white/[0.04] border border-rose-200/70 dark:border-white/10 p-3.5 space-y-3 relative">
                            <div className="grid grid-cols-7 gap-1.5 text-center">
                                {[...Array(7)].map((_, i) => {
                                    const d = new Date();
                                    d.setDate(d.getDate() - (6 - i));
                                    const weekdayLetter = d.toLocaleDateString("en-US", { weekday: "narrow" });
                                    const isLit = isStreakMarkedToday()
                                        ? 6 - i < stats.currentStreak
                                        : i !== 6 && 5 - i < stats.currentStreak;
                                    const isToday = i === 6;

                                    return (
                                        <div key={i} className="flex flex-col items-center gap-1">
                                            <span className={`text-[10px] font-bold uppercase ${isToday ? "text-rose-600 dark:text-rose-400" : "text-slate-400"}`}>
                                                {isToday ? "Today" : weekdayLetter}
                                            </span>
                                            <div
                                                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                                                    isLit
                                                        ? "bg-gradient-to-br from-orange-500 to-rose-500 text-white shadow-sm shadow-orange-500/30"
                                                        : isToday
                                                            ? "bg-white dark:bg-slate-800 border-2 border-dashed border-rose-400 text-rose-500"
                                                            : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-slate-400"
                                                }`}
                                            >
                                                {isLit ? <Flame className="w-4 h-4 fill-amber-200" /> : d.getDate()}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="space-y-1">
                                <div className="flex items-center justify-between text-[11px] font-bold">
                                    <span className="text-slate-600 dark:text-slate-300">Next Reward: {nextMilestone.label}</span>
                                    <span className="text-rose-600 dark:text-rose-400">{stats.currentStreak} / {nextMilestone.days} Days</span>
                                </div>
                                <div className="h-2 w-full rounded-full bg-rose-100 dark:bg-white/10 overflow-hidden">
                                    <motion.div
                                        initial={{ width: 0 }}
                                        animate={{ width: `${streakProgressPct}%` }}
                                        transition={{ duration: 1, ease: "easeOut" }}
                                        className="h-full rounded-full bg-gradient-to-r from-orange-500 to-rose-500"
                                    />
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </div>

                {/* SEGMENTED TAB BAR WITH LIVE COUNTS */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex bg-white dark:bg-slate-900/80 p-1.5 rounded-2xl border border-slate-200 dark:border-white/10 shadow-xs">
                        {([
                            { id: "overview", label: "Overview", badge: unlockedBadgesCount > 0 ? `${unlockedBadgesCount}🏆` : undefined },
                            { id: "learning", label: "Learning", badge: learning.length > 0 ? String(learning.length) : undefined },
                            { id: "teaching", label: "Teaching", badge: teaching.length > 0 ? String(teaching.length) : undefined }
                        ] as const).map(tab => {
                            const isActive = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => {
                                        haptic.light();
                                        setActiveTab(tab.id);
                                    }}
                                    className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 ${
                                        isActive
                                            ? tab.id === "learning"
                                                ? "bg-teal-500 text-white shadow-sm"
                                                : tab.id === "teaching"
                                                    ? "bg-rose-500 text-white shadow-sm"
                                                    : "bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-sm"
                                            : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                    }`}
                                >
                                    <span>{tab.label}</span>
                                    {tab.badge && (
                                        <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
                                            isActive ? "bg-white/20 text-white dark:text-slate-900 dark:bg-slate-200" : "bg-slate-100 dark:bg-white/10"
                                        }`}>
                                            {tab.badge}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {(incomingSwaps.length > 0 || outgoingSwaps.length > 0) && (
                        <a
                            href="#swap-requests"
                            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/30 text-xs font-bold"
                        >
                            <MessageSquare className="w-3.5 h-3.5" />
                            {incomingSwaps.length} Incoming · {outgoingSwaps.length} Sent Requests
                        </a>
                    )}
                </div>

                {/* TAB CONTENT */}
                <AnimatePresence mode="wait">
                    {activeTab === "overview" && (
                        <motion.div
                            key="overview"
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -12 }}
                            className="space-y-6"
                        >
                            {/* 4 IMPACT KPI CARDS */}
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                                {[
                                    {
                                        label: "Total Swaps",
                                        value: stats.totalSwaps,
                                        sub: `${stats.completedSwaps} completed`,
                                        icon: <Users className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />,
                                        bg: "bg-cyan-50 dark:bg-cyan-500/15"
                                    },
                                    {
                                        label: "Hours Learned",
                                        value: `${stats.hoursLearned}h`,
                                        sub: "Sessions attended",
                                        icon: <Clock className="w-5 h-5 text-teal-600 dark:text-teal-400" />,
                                        bg: "bg-teal-50 dark:bg-teal-500/15"
                                    },
                                    {
                                        label: "Hours Taught",
                                        value: `${stats.hoursTaught}h`,
                                        sub: `${stats.studentsTaught} active learners`,
                                        icon: <BookOpen className="w-5 h-5 text-rose-500" />,
                                        bg: "bg-rose-50 dark:bg-rose-500/15"
                                    },
                                    {
                                        label: "Mentor Rating",
                                        value: stats.avgRating > 0 ? stats.avgRating.toFixed(1) : "—",
                                        sub: `Reputation ${stats.reputation}`,
                                        icon: <Star className="w-5 h-5 text-amber-500 fill-amber-400" />,
                                        bg: "bg-amber-50 dark:bg-amber-500/15"
                                    }
                                ].map((stat, i) => (
                                    <motion.div
                                        key={i}
                                        whileHover={{ y: -3 }}
                                        className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 p-5 shadow-xs flex flex-col justify-between gap-3"
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">{stat.label}</span>
                                            <div className={`w-10 h-10 rounded-xl ${stat.bg} flex items-center justify-center`}>
                                                {stat.icon}
                                            </div>
                                        </div>
                                        <div>
                                            <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">{stat.value}</p>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{stat.sub}</p>
                                        </div>
                                    </motion.div>
                                ))}
                            </div>

                            {/* ACTIVITY PULSE + DAILY QUESTS BENTO */}
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                                {/* 7-Day Activity Rhythm */}
                                <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 shadow-sm flex flex-col justify-between space-y-4">
                                    <div className="flex items-center justify-between gap-2">
                                        <div>
                                            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                                <BarChart3 className="w-5 h-5 text-cyan-500" /> Weekly Learning Rhythm
                                            </h3>
                                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                                Real posts, comments, likes, and swaps over the past 7 days
                                            </p>
                                        </div>
                                        <span className="px-2.5 py-1 rounded-lg bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-xs font-bold">
                                            {totalWeeklyActions} actions
                                        </span>
                                    </div>

                                    {weeklyActivity.length > 0 ? (
                                        <div className="grid grid-cols-7 gap-2.5 items-end h-36 pt-3">
                                            {weeklyActivity.map(day => {
                                                const heightPct =
                                                    day.actions > 0 ? Math.max(20, Math.round((day.actions / maxWeeklyActions) * 100)) : 8;
                                                return (
                                                    <div key={day.key} className="flex flex-col items-center gap-1.5 h-full justify-end group">
                                                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                                            {day.actions}
                                                        </span>
                                                        <div className="w-full max-w-[38px] flex-1 flex items-end">
                                                            <div
                                                                title={`${day.label}: ${day.actions} actions`}
                                                                className={`w-full rounded-t-xl transition-all duration-500 ${
                                                                    day.actions > 0
                                                                        ? "bg-gradient-to-t from-cyan-500 to-indigo-500 shadow-sm shadow-cyan-500/20"
                                                                        : "bg-slate-100 dark:bg-white/10"
                                                                }`}
                                                                style={{ height: `${heightPct}%` }}
                                                            />
                                                        </div>
                                                        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                                            {day.label}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <div className="py-10 text-center text-xs text-slate-500">
                                            Start swapping, posting, or checking in to light up your 7-day pulse!
                                        </div>
                                    )}
                                </div>

                                {/* Starter & Daily Quests Checklist */}
                                <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 shadow-sm space-y-4">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                            <Target className="w-5 h-5 text-emerald-500" /> Active Quests
                                        </h3>
                                        <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold">
                                            {completedQuestsCount} / {questItems.length} Done
                                        </span>
                                    </div>

                                    <div className="space-y-2.5">
                                        {questItems.map(q => (
                                            <div
                                                key={q.id}
                                                className={`p-3 rounded-2xl border flex items-center justify-between gap-2 transition-all ${
                                                    q.done
                                                        ? "bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/25"
                                                        : "bg-slate-50/80 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/10"
                                                }`}
                                            >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <div
                                                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                                                            q.done
                                                                ? "bg-emerald-500 text-white"
                                                                : "bg-white dark:bg-slate-800 border border-slate-300 dark:border-white/20 text-slate-400"
                                                        }`}
                                                    >
                                                        {q.done ? <Check className="w-3.5 h-3.5" /> : <Gift className="w-3 h-3" />}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className={`text-xs font-bold truncate ${q.done ? "line-through text-slate-500 dark:text-slate-400" : "text-slate-900 dark:text-white"}`}>
                                                            {q.title}
                                                        </p>
                                                        <p className="text-[10px] font-bold text-amber-600 dark:text-amber-400">{q.reward}</p>
                                                    </div>
                                                </div>

                                                {!q.done && (
                                                    q.onAction ? (
                                                        <button
                                                            type="button"
                                                            onClick={q.onAction}
                                                            className="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-bold shrink-0 cursor-pointer"
                                                        >
                                                            {q.actionLabel}
                                                        </button>
                                                    ) : q.href ? (
                                                        <Link
                                                            href={q.href}
                                                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/15 text-slate-800 dark:text-white text-[11px] font-bold hover:border-cyan-400 shrink-0"
                                                        >
                                                            {q.actionLabel}
                                                        </Link>
                                                    ) : null
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* INTERACTIVE TROPHY VAULT (BADGES) */}
                            <section id="trophy-vault" className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 shadow-sm space-y-5">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div>
                                        <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                            <Trophy className="w-5 h-5 text-amber-500" /> Trophy Vault
                                        </h3>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {unlockedBadgesCount} of {BADGE_DEFINITIONS.length} collectible badges unlocked · Tap any badge to inspect progress
                                        </p>
                                    </div>

                                    <div className="flex flex-wrap gap-1.5 bg-slate-100 dark:bg-white/5 p-1 rounded-xl border border-slate-200/70 dark:border-white/10">
                                        {([
                                            { id: "all", label: "All" },
                                            { id: "unlocked", label: `Unlocked (${unlockedBadgesCount})` },
                                            { id: "milestone", label: "Milestones" },
                                            { id: "streak", label: "Streaks" }
                                        ] as const).map(f => (
                                            <button
                                                key={f.id}
                                                type="button"
                                                onClick={() => {
                                                    haptic.light();
                                                    setBadgeFilter(f.id);
                                                }}
                                                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                                    badgeFilter === f.id
                                                        ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                                                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                                                }`}
                                            >
                                                {f.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {filteredBadges.length === 0 ? (
                                    <div className="py-10 text-center rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-dashed border-slate-200 dark:border-white/10">
                                        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                                            No unlocked badges in this filter yet — keep claiming streaks and completing swaps!
                                        </p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
                                        {filteredBadges.map(badge => {
                                            const isUnlocked = badge.check(stats);
                                            const prog = badge.progress(stats);
                                            const pct = Math.min(100, Math.round((prog.current / prog.target) * 100));
                                            return (
                                                <motion.button
                                                    type="button"
                                                    key={badge.id}
                                                    whileHover={{ y: -4, scale: 1.02 }}
                                                    whileTap={{ scale: 0.98 }}
                                                    onClick={() => {
                                                        haptic.light();
                                                        setSelectedBadge(badge);
                                                        setActiveModal("badgeDetail");
                                                    }}
                                                    className={`p-4 rounded-2xl flex flex-col items-center text-center border transition-all cursor-pointer ${
                                                        isUnlocked
                                                            ? "bg-gradient-to-b from-amber-50/70 to-white dark:from-amber-500/10 dark:to-slate-900 border-amber-300/80 dark:border-amber-500/30 shadow-md"
                                                            : "bg-slate-50/70 dark:bg-white/[0.02] border-slate-200/80 dark:border-white/10 hover:border-cyan-400/50"
                                                    }`}
                                                >
                                                    <div
                                                        className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3 transition-transform ${
                                                            isUnlocked
                                                                ? `bg-gradient-to-br ${badge.gradient} text-white shadow-lg ${badge.glow}`
                                                                : "bg-slate-200/80 dark:bg-white/10 text-slate-500 dark:text-slate-400"
                                                        }`}
                                                    >
                                                        {badge.icon}
                                                    </div>
                                                    <p className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white leading-tight mb-1">
                                                        {badge.name}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mb-3">
                                                        {badge.description}
                                                    </p>

                                                    {isUnlocked ? (
                                                        <span className="mt-auto inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-[10px] font-extrabold uppercase">
                                                            <Check className="w-3 h-3" /> Unlocked
                                                        </span>
                                                    ) : (
                                                        <div className="w-full mt-auto space-y-1">
                                                            <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                                                                <span className="inline-flex items-center gap-0.5"><Lock className="w-2.5 h-2.5" /> Locked</span>
                                                                <span>{prog.current}/{prog.target} {prog.unit}</span>
                                                            </div>
                                                            <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                                                                <div
                                                                    className={`h-full rounded-full bg-gradient-to-r ${badge.gradient}`}
                                                                    style={{ width: `${pct}%` }}
                                                                />
                                                            </div>
                                                        </div>
                                                    )}
                                                </motion.button>
                                            );
                                        })}
                                    </div>
                                )}
                            </section>

                            {/* SWAP REQUESTS ACTION CENTER */}
                            <div id="swap-requests" className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                                <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 shadow-sm space-y-4">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                            <MessageSquare className="w-5 h-5 text-cyan-500" /> Incoming Requests
                                        </h3>
                                        <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-xs font-bold">
                                            {incomingSwaps.length}
                                        </span>
                                    </div>
                                    {incomingSwaps.length > 0 ? (
                                        <div className="space-y-3">
                                            {incomingSwaps.map(req => {
                                                const av = resolveMediaUrl(req.proposer?.avatarUrl);
                                                return (
                                                    <div key={req.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3">
                                                        <Link href={`/profile?id=${req.proposer?.id}`} className="flex items-center gap-3 min-w-0 group">
                                                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 text-white font-bold flex items-center justify-center overflow-hidden shrink-0">
                                                                {av ? (
                                                                    <img src={av} className="w-full h-full object-cover" alt={req.proposer?.name || "Member"} />
                                                                ) : (
                                                                    req.proposer?.name?.[0]?.toUpperCase() || "S"
                                                                )}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="font-bold text-sm text-slate-900 dark:text-white truncate group-hover:text-cyan-600 transition-colors">
                                                                    {req.proposer?.name}
                                                                </p>
                                                                <p className="text-xs text-slate-500 dark:text-slate-400">Wants to swap skills (+50 XP)</p>
                                                            </div>
                                                        </Link>
                                                        <button
                                                            type="button"
                                                            onClick={() => acceptSwap(req.id)}
                                                            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-bold shadow-sm hover:opacity-95 flex items-center gap-1 shrink-0 cursor-pointer"
                                                        >
                                                            <Check className="w-3.5 h-3.5" /> Accept
                                                        </button>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <div className="py-8 text-center rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-dashed border-slate-200 dark:border-white/10 space-y-2">
                                            <p className="text-xs font-semibold text-slate-500">No incoming requests right now.</p>
                                            <Link href="/feed" className="inline-flex text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline">
                                                Post an offer on Feed to attract partners →
                                            </Link>
                                        </div>
                                    )}
                                </div>

                                <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 shadow-sm space-y-4">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                            <ArrowUpRight className="w-5 h-5 text-teal-500" /> Sent Requests
                                        </h3>
                                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 text-xs font-bold">
                                            {outgoingSwaps.length} / 5
                                        </span>
                                    </div>
                                    {outgoingSwaps.length > 0 ? (
                                        <div className="space-y-3">
                                            {outgoingSwaps.map(req => {
                                                const av = resolveMediaUrl(req.receiver?.avatarUrl);
                                                return (
                                                    <div key={req.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3">
                                                        <Link href={`/profile?id=${req.receiver?.id}`} className="flex items-center gap-3 min-w-0 group">
                                                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white font-bold flex items-center justify-center overflow-hidden shrink-0">
                                                                {av ? (
                                                                    <img src={av} className="w-full h-full object-cover" alt={req.receiver?.name || "Member"} />
                                                                ) : (
                                                                    req.receiver?.name?.[0]?.toUpperCase() || "S"
                                                                )}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="font-bold text-sm text-slate-900 dark:text-white truncate group-hover:text-cyan-600 transition-colors">
                                                                    {req.receiver?.name}
                                                                </p>
                                                                <p className="text-xs text-slate-500 dark:text-slate-400">Awaiting partner approval</p>
                                                            </div>
                                                        </Link>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRevokeSwap(req.id)}
                                                            className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 text-xs font-bold hover:bg-rose-500 hover:text-white transition-all flex items-center gap-1 shrink-0 cursor-pointer"
                                                        >
                                                            <X className="w-3.5 h-3.5" /> Revoke
                                                        </button>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <div className="py-8 text-center rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-dashed border-slate-200 dark:border-white/10 space-y-2">
                                            <p className="text-xs font-semibold text-slate-500">You haven&apos;t sent any pending swap requests.</p>
                                            <Link href="/explore" className="inline-flex text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline">
                                                Explore skilled mentors →
                                            </Link>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    )}

                    {/* LEARNING TAB */}
                    {activeTab === "learning" && (
                        <motion.div
                            key="learning"
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -12 }}
                            className="space-y-5"
                        >
                            {learning.length > 0 ? (
                                learning.map(m => {
                                    const prog = calculateProgress(m);
                                    const isExpanded = Boolean(expandedCards[m.id]);
                                    const teacherImg = resolveMediaUrl(m.teacher?.avatarUrl);
                                    return (
                                        <div key={m.id} className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 shadow-sm space-y-5">
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                                <div className="flex items-center gap-4">
                                                    <Link href={m.teacher?.id ? `/profile?id=${m.teacher.id}` : "#"} className="w-14 h-14 rounded-2xl bg-gradient-to-br from-teal-500 to-cyan-600 text-white font-black text-xl flex items-center justify-center overflow-hidden shrink-0">
                                                        {teacherImg ? (
                                                            <img src={teacherImg} alt={m.teacher?.name || "Mentor"} className="w-full h-full object-cover" />
                                                        ) : (
                                                            m.teacher?.name?.[0]?.toUpperCase() || "T"
                                                        )}
                                                    </Link>
                                                    <div>
                                                        <span className="px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 text-[10px] font-extrabold uppercase">
                                                            Ongoing Learning
                                                        </span>
                                                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{m.skill?.name}</h2>
                                                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                                                            Mentor:{" "}
                                                            <Link href={m.teacher?.id ? `/profile?id=${m.teacher.id}` : "#"} className="font-bold text-slate-800 dark:text-slate-200 hover:text-cyan-600">
                                                                {m.teacher?.name}
                                                            </Link>
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2 self-start sm:self-auto">
                                                    {m.meetingLink && (
                                                        <a
                                                            href={safeExternalHref(m.meetingLink)}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="px-4 py-2 rounded-xl bg-teal-500 text-white text-xs font-bold hover:bg-teal-600 inline-flex items-center gap-1.5 shadow-sm"
                                                        >
                                                            <LinkIcon className="w-3.5 h-3.5" /> Join Class
                                                        </a>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleExpand(m.id)}
                                                        className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                                                    >
                                                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                                        Details
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="space-y-1.5">
                                                <div className="flex justify-between text-xs font-bold">
                                                    <span className="text-slate-500 dark:text-slate-400 uppercase tracking-wider">Skill Mastery</span>
                                                    <span className="text-teal-600 dark:text-teal-400">{prog}%</span>
                                                </div>
                                                <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                                                    <div className="h-full bg-gradient-to-r from-teal-400 to-cyan-500 rounded-full transition-all duration-700" style={{ width: `${prog}%` }} />
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10">
                                                    <p className="text-[10px] font-bold uppercase text-slate-500">Target Hours</p>
                                                    <p className="text-lg font-black text-slate-900 dark:text-white">{m.targetDurationHours || 0}h</p>
                                                </div>
                                                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10">
                                                    <p className="text-[10px] font-bold uppercase text-slate-500">Classes</p>
                                                    <p className="text-lg font-black text-slate-900 dark:text-white">{m.classes?.length || 0}</p>
                                                </div>
                                                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10">
                                                    <p className="text-[10px] font-bold uppercase text-slate-500">Assignments</p>
                                                    <p className="text-lg font-black text-slate-900 dark:text-white">{m.assignments?.length || 0}</p>
                                                </div>
                                                <div className="p-3 rounded-2xl bg-teal-50 dark:bg-teal-500/15 border border-teal-200 dark:border-teal-500/30">
                                                    <p className="text-[10px] font-bold uppercase text-teal-700 dark:text-teal-300">Status</p>
                                                    <p className="text-lg font-black text-teal-700 dark:text-teal-300">{m.status}</p>
                                                </div>
                                            </div>

                                            {isExpanded && (
                                                <div className="pt-4 border-t border-slate-200/70 dark:border-white/10 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                                                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] space-y-2">
                                                        <p className="font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                                                            <Calendar className="w-3.5 h-3.5 text-teal-500" /> Classes ({m.classes?.length || 0})
                                                        </p>
                                                        {m.classes?.length ? (
                                                            m.classes.map((c: any) => (
                                                                <div key={c.id} className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/10">
                                                                    <p className="font-bold text-slate-900 dark:text-white">{c.title}</p>
                                                                    <p className="text-[11px] text-slate-500">{c.durationMinutes} min · {c.isCompleted ? "Completed" : new Date(c.startTime).toLocaleDateString()}</p>
                                                                </div>
                                                            ))
                                                        ) : (
                                                            <p className="text-slate-400">No sessions scheduled yet.</p>
                                                        )}
                                                    </div>

                                                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] space-y-2">
                                                        <p className="font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                                                            <FileText className="w-3.5 h-3.5 text-indigo-500" /> Assignments ({m.assignments?.length || 0})
                                                        </p>
                                                        {m.assignments?.length ? (
                                                            m.assignments.map((a: any) => (
                                                                <div key={a.id} className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/10">
                                                                    <p className="font-bold text-slate-900 dark:text-white">{a.title}</p>
                                                                    <p className="text-[11px] text-slate-500">{a.score !== null && a.score !== undefined ? `Score: ${a.score}/100` : a.isCompleted ? "Completed" : "In Progress"}</p>
                                                                </div>
                                                            ))
                                                        ) : (
                                                            <p className="text-slate-400">No assignments yet.</p>
                                                        )}
                                                    </div>

                                                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] space-y-2">
                                                        <p className="font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                                                            <LinkIcon className="w-3.5 h-3.5 text-cyan-500" /> Study Resources ({m.resources?.length || 0})
                                                        </p>
                                                        {m.resources?.length ? (
                                                            m.resources.map((r: any) => (
                                                                <a
                                                                    key={r.id}
                                                                    href={safeExternalHref(r.url)}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/10 flex items-center justify-between hover:border-cyan-400"
                                                                >
                                                                    <span className="font-bold text-slate-800 dark:text-slate-200 truncate">{r.title}</span>
                                                                    <ExternalLink className="w-3 h-3 text-cyan-500 shrink-0" />
                                                                </a>
                                                            ))
                                                        ) : (
                                                            <p className="text-slate-400">No shared links yet.</p>
                                                        )}
                                                    </div>
                                                </div>
                                            )}

                                            <div className="flex flex-wrap gap-2.5 pt-1">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setActiveMentorship(m);
                                                        setFormData({ rating: 5, feedback: "" });
                                                        setActiveModal("rate");
                                                    }}
                                                    className="px-4 py-2 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-amber-100 cursor-pointer"
                                                >
                                                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" /> Rate Teacher (+20 XP)
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setActiveMentorship(m);
                                                        setActiveModal("leave");
                                                    }}
                                                    className="px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-500/20 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-rose-100 cursor-pointer"
                                                >
                                                    <AlertTriangle className="w-3.5 h-3.5" /> Leave Swap
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 py-16 px-4 text-center space-y-3">
                                    <div className="w-14 h-14 mx-auto rounded-2xl bg-teal-50 dark:bg-teal-500/15 text-teal-600 flex items-center justify-center">
                                        <BookOpen className="w-7 h-7" />
                                    </div>
                                    <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">No active learning swaps</h3>
                                    <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                                        Accept an incoming swap request or discover skilled mentors on Explore to begin your first guided quest.
                                    </p>
                                    <Link
                                        href="/explore"
                                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-500 text-white text-xs font-bold shadow-sm hover:bg-teal-600"
                                    >
                                        <Compass className="w-4 h-4" /> Explore Mentors
                                    </Link>
                                </div>
                            )}
                        </motion.div>
                    )}

                    {/* TEACHING TAB */}
                    {activeTab === "teaching" && (
                        <motion.div
                            key="teaching"
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -12 }}
                            className="space-y-5"
                        >
                            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 text-xs font-bold">
                                <ShieldCheck className="w-4 h-4" /> Active Learners: {teaching.length}
                            </div>

                            {teaching.length > 0 ? (
                                teaching.map(m => {
                                    const prog = calculateProgress(m);
                                    const isExpanded = Boolean(expandedCards[m.id]);
                                    const studentImg = resolveMediaUrl(m.student?.avatarUrl);
                                    return (
                                        <div key={m.id} className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 shadow-sm space-y-5">
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                                <div className="flex items-center gap-4">
                                                    <Link href={m.student?.id ? `/profile?id=${m.student.id}` : "#"} className="w-14 h-14 rounded-2xl bg-gradient-to-br from-rose-500 to-orange-500 text-white font-black text-xl flex items-center justify-center overflow-hidden shrink-0">
                                                        {studentImg ? (
                                                            <img src={studentImg} alt={m.student?.name || "Learner"} className="w-full h-full object-cover" />
                                                        ) : (
                                                            m.student?.name?.[0]?.toUpperCase() || "S"
                                                        )}
                                                    </Link>
                                                    <div>
                                                        <span className="px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[10px] font-extrabold uppercase">
                                                            Mentor Workspace
                                                        </span>
                                                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{m.skill?.name}</h2>
                                                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                                                            Learner:{" "}
                                                            <Link href={m.student?.id ? `/profile?id=${m.student.id}` : "#"} className="font-bold text-slate-800 dark:text-slate-200 hover:text-cyan-600">
                                                                {m.student?.name}
                                                            </Link>
                                                        </p>
                                                    </div>
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() => toggleExpand(m.id)}
                                                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 self-start sm:self-auto cursor-pointer"
                                                >
                                                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                                    Curriculum ({(m.classes?.length || 0) + (m.assignments?.length || 0) + (m.resources?.length || 0)})
                                                </button>
                                            </div>

                                            <div className="space-y-1.5">
                                                <div className="flex justify-between text-xs font-bold">
                                                    <span className="text-slate-500 dark:text-slate-400 uppercase tracking-wider">Student Mastery</span>
                                                    <span className="text-rose-600 dark:text-rose-400">{prog}%</span>
                                                </div>
                                                <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                                                    <div className="h-full bg-gradient-to-r from-rose-500 to-orange-500 rounded-full transition-all duration-700" style={{ width: `${prog}%` }} />
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10">
                                                    <p className="text-[10px] font-bold uppercase text-slate-500">Target Hours</p>
                                                    <p className="text-lg font-black text-slate-900 dark:text-white">{m.targetDurationHours || 0}h</p>
                                                </div>
                                                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10">
                                                    <p className="text-[10px] font-bold uppercase text-slate-500">Classes Done</p>
                                                    <p className="text-lg font-black text-slate-900 dark:text-white">{m.classes?.filter((c: any) => c.isCompleted).length || 0}</p>
                                                </div>
                                                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10">
                                                    <p className="text-[10px] font-bold uppercase text-slate-500">Assignments Done</p>
                                                    <p className="text-lg font-black text-slate-900 dark:text-white">{m.assignments?.filter((a: any) => a.isCompleted).length || 0}</p>
                                                </div>
                                                <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30">
                                                    <p className="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-300">Status</p>
                                                    <p className="text-lg font-black text-rose-700 dark:text-rose-300">{m.status}</p>
                                                </div>
                                            </div>

                                            {isExpanded && (
                                                <div className="pt-4 border-t border-slate-200/70 dark:border-white/10 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                                                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] space-y-2">
                                                        <p className="font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">Scheduled Classes</p>
                                                        {m.classes?.length ? m.classes.map((c: any) => (
                                                            <div key={c.id} className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/10">
                                                                <p className="font-bold text-slate-900 dark:text-white">{c.title}</p>
                                                                <p className="text-[11px] text-slate-500">{c.durationMinutes} min · {c.isCompleted ? "Completed" : "Upcoming"}</p>
                                                            </div>
                                                        )) : <p className="text-slate-400">No classes yet.</p>}
                                                    </div>
                                                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] space-y-2">
                                                        <p className="font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">Assignments</p>
                                                        {m.assignments?.length ? m.assignments.map((a: any) => (
                                                            <div key={a.id} className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/10">
                                                                <p className="font-bold text-slate-900 dark:text-white">{a.title}</p>
                                                                <p className="text-[11px] text-slate-500">{a.score !== null && a.score !== undefined ? `${a.score}/100` : "Graded/Assigned"}</p>
                                                            </div>
                                                        )) : <p className="text-slate-400">No assignments yet.</p>}
                                                    </div>
                                                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] space-y-2">
                                                        <p className="font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">Shared Resources</p>
                                                        {m.resources?.length ? m.resources.map((r: any) => (
                                                            <a
                                                                key={r.id}
                                                                href={safeExternalHref(r.url)}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-white/10 flex items-center justify-between hover:border-cyan-400"
                                                            >
                                                                <span className="font-bold text-slate-800 dark:text-slate-200 truncate">{r.title}</span>
                                                                <ExternalLink className="w-3 h-3 text-rose-500 shrink-0" />
                                                            </a>
                                                        )) : <p className="text-slate-400">No resources shared yet.</p>}
                                                    </div>
                                                </div>
                                            )}

                                            <div className="flex flex-wrap gap-2.5 pt-1">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setActiveMentorship(m);
                                                        setFormData({
                                                            targetDurationHours: m.targetDurationHours || 10,
                                                            meetingLink: m.meetingLink || ""
                                                        });
                                                        setActiveModal("settings");
                                                    }}
                                                    className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 cursor-pointer"
                                                >
                                                    Manage Swap
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setActiveMentorship(m);
                                                        setFormData({});
                                                        setActiveModal("class");
                                                    }}
                                                    className="px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-rose-100 cursor-pointer"
                                                >
                                                    <Calendar className="w-3.5 h-3.5" /> Schedule Class
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setActiveMentorship(m);
                                                        setFormData({});
                                                        setActiveModal("assignment");
                                                    }}
                                                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 text-xs font-bold inline-flex items-center gap-1.5 hover:border-cyan-400 cursor-pointer"
                                                >
                                                    <FileText className="w-3.5 h-3.5" /> Add Assignment
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setActiveMentorship(m);
                                                        setFormData({});
                                                        setActiveModal("resource");
                                                    }}
                                                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 text-xs font-bold inline-flex items-center gap-1.5 hover:border-cyan-400 cursor-pointer"
                                                >
                                                    <LinkIcon className="w-3.5 h-3.5" /> Add Resource
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 py-16 px-4 text-center space-y-3">
                                    <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-500 flex items-center justify-center">
                                        <Users className="w-7 h-7" />
                                    </div>
                                    <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">No active students yet</h3>
                                    <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                                        Share what you love teaching on Feed or accept a swap request to mentor a peer.
                                    </p>
                                    <Link
                                        href="/feed"
                                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-500 text-white text-xs font-bold shadow-sm hover:bg-rose-600"
                                    >
                                        <Sparkles className="w-4 h-4" /> Post Skill Offer
                                    </Link>
                                </div>
                            )}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* MODALS */}
            <AnimatePresence>
                {activeModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm"
                    >
                        <motion.div
                            initial={{ scale: 0.95, y: 10 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.95, y: 10 }}
                            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 rounded-3xl p-6 w-full max-w-md relative shadow-2xl text-slate-900 dark:text-white"
                        >
                            <button
                                type="button"
                                onClick={() => setActiveModal(null)}
                                className="absolute top-4 right-4 p-2 hover:bg-slate-100 dark:hover:bg-white/10 rounded-full cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>

                            {activeModal === "badgeDetail" && selectedBadge && (
                                <div className="text-center space-y-4 pt-2">
                                    {(() => {
                                        const isUnlocked = selectedBadge.check(stats);
                                        const prog = selectedBadge.progress(stats);
                                        const pct = Math.min(100, Math.round((prog.current / prog.target) * 100));
                                        return (
                                            <>
                                                <div
                                                    className={`w-20 h-20 mx-auto rounded-3xl flex items-center justify-center text-white shadow-xl ${
                                                        isUnlocked
                                                            ? `bg-gradient-to-br ${selectedBadge.gradient} ${selectedBadge.glow}`
                                                            : "bg-slate-300 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                                                    }`}
                                                >
                                                    <div className="scale-150">{selectedBadge.icon}</div>
                                                </div>
                                                <div>
                                                    <span className={`px-3 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                                                        isUnlocked
                                                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                                                            : "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300"
                                                    }`}>
                                                        {isUnlocked ? "Collected Trophy" : "Locked Milestone"}
                                                    </span>
                                                    <h3 className="text-2xl font-black mt-2">{selectedBadge.name}</h3>
                                                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{selectedBadge.description}</p>
                                                </div>
                                                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2 text-left">
                                                    <div className="flex justify-between text-xs font-bold">
                                                        <span>Milestone Progress</span>
                                                        <span>{prog.current} / {prog.target} {prog.unit} ({pct}%)</span>
                                                    </div>
                                                    <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                                                        <div
                                                            className={`h-full rounded-full bg-gradient-to-r ${selectedBadge.gradient}`}
                                                            style={{ width: `${pct}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            </>
                                        );
                                    })()}
                                </div>
                            )}

                            {activeModal === "rate" && (
                                <div className="space-y-4">
                                    <div>
                                        <h3 className="text-xl font-extrabold">Rate Your Mentor</h3>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                            Share feedback for {activeMentorship?.teacher?.name} (+20 XP reward!)
                                        </p>
                                    </div>
                                    <div className="flex items-center justify-center gap-2 py-2">
                                        {[1, 2, 3, 4, 5].map(star => (
                                            <button
                                                key={star}
                                                type="button"
                                                onClick={() => {
                                                    haptic.light();
                                                    setFormData({ ...formData, rating: star });
                                                }}
                                                className="p-1.5 hover:scale-110 transition-transform cursor-pointer"
                                            >
                                                <Star
                                                    className={`w-8 h-8 ${
                                                        (formData.rating || 5) >= star
                                                            ? "text-amber-400 fill-amber-400"
                                                            : "text-slate-300 dark:text-slate-700"
                                                    }`}
                                                />
                                            </button>
                                        ))}
                                    </div>
                                    <textarea
                                        placeholder="What did you enjoy learning most?"
                                        className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm h-24 outline-none focus:border-cyan-500"
                                        onChange={e => setFormData({ ...formData, feedback: e.target.value })}
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            actionMentorship(
                                                `/api/mentorships/${activeMentorship.id}/rate`,
                                                "POST",
                                                { rating: formData.rating || 5, feedback: formData.feedback },
                                                "Thanks for rating your mentor!",
                                                20
                                            )
                                        }
                                        className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-600 text-white text-sm font-bold hover:opacity-95 cursor-pointer"
                                    >
                                        Submit Rating (+20 XP)
                                    </button>
                                </div>
                            )}

                            {activeModal === "leave" && (
                                <div className="space-y-4">
                                    <h3 className="text-xl font-extrabold text-rose-500">Leave Swap Early?</h3>
                                    <p className="text-sm text-slate-600 dark:text-slate-300">
                                        If you end this swap before meeting target hours, reputation points are reduced. Completing full target hours awards +500 XP!
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            actionMentorship(`/api/mentorships/${activeMentorship.id}/leave`, "POST", undefined, "Swap updated")
                                        }
                                        className="w-full py-3 bg-rose-500 text-white text-sm font-bold rounded-xl hover:bg-rose-600 cursor-pointer"
                                    >
                                        Confirm End Swap
                                    </button>
                                </div>
                            )}

                            {activeModal === "settings" && (
                                <div className="space-y-3.5">
                                    <h3 className="text-xl font-extrabold">Mentorship Settings</h3>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-slate-500">Target Duration (Hours)</label>
                                        <input
                                            type="number"
                                            value={formData.targetDurationHours ?? ""}
                                            placeholder="e.g. 20"
                                            className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm outline-none focus:border-cyan-500"
                                            onChange={e => setFormData({ ...formData, targetDurationHours: parseFloat(e.target.value) })}
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-slate-500">Meeting Link (Zoom, Meet, Discord)</label>
                                        <input
                                            type="url"
                                            value={formData.meetingLink ?? ""}
                                            placeholder="https://meet.google.com/..."
                                            className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm outline-none focus:border-cyan-500"
                                            onChange={e => setFormData({ ...formData, meetingLink: e.target.value })}
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            actionMentorship(`/api/mentorships/${activeMentorship.id}/progress`, "PUT", formData, "Mentorship updated!")
                                        }
                                        className="w-full py-3 bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-sm rounded-xl cursor-pointer"
                                    >
                                        Save Settings
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            actionMentorship(`/api/mentorships/${activeMentorship.id}/leave`, "POST", undefined, "Swap updated")
                                        }
                                        className="w-full py-2.5 bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 font-bold text-xs rounded-xl cursor-pointer"
                                    >
                                        End Swap
                                    </button>
                                </div>
                            )}

                            {activeModal === "class" && (
                                <div className="space-y-3">
                                    <h3 className="text-xl font-extrabold">Schedule Class</h3>
                                    <input
                                        type="text"
                                        placeholder="Class Title"
                                        className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm outline-none"
                                        onChange={e => setFormData({ ...formData, title: e.target.value })}
                                    />
                                    <input
                                        type="datetime-local"
                                        className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm outline-none"
                                        onChange={e => setFormData({ ...formData, startTime: e.target.value })}
                                    />
                                    <input
                                        type="number"
                                        placeholder="Duration (Minutes)"
                                        className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm outline-none"
                                        onChange={e => setFormData({ ...formData, durationMinutes: parseInt(e.target.value, 10) })}
                                    />
                                    <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                                        <input type="checkbox" onChange={e => setFormData({ ...formData, isCompleted: e.target.checked })} />
                                        Mark as completed now (+10 Reputation)
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            actionMentorship(`/api/mentorships/${activeMentorship.id}/classes`, "POST", formData, "Class saved!")
                                        }
                                        className="w-full py-3 bg-rose-500 text-white text-sm font-bold rounded-xl hover:bg-rose-600 cursor-pointer"
                                    >
                                        Save Class
                                    </button>
                                </div>
                            )}

                            {activeModal === "assignment" && (
                                <div className="space-y-3">
                                    <h3 className="text-xl font-extrabold">Create / Grade Assignment</h3>
                                    <input
                                        type="text"
                                        placeholder="Assignment Title"
                                        className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm outline-none"
                                        onChange={e => setFormData({ ...formData, title: e.target.value })}
                                    />
                                    <input
                                        type="number"
                                        placeholder="Score (0-100)"
                                        className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm outline-none"
                                        onChange={e => setFormData({ ...formData, score: parseFloat(e.target.value) })}
                                    />
                                    <textarea
                                        placeholder="Feedback"
                                        className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm outline-none"
                                        onChange={e => setFormData({ ...formData, feedback: e.target.value })}
                                    />
                                    <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                                        <input type="checkbox" onChange={e => setFormData({ ...formData, isCompleted: e.target.checked })} />
                                        Mark as completed (Boosts student mastery)
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            actionMentorship(`/api/mentorships/${activeMentorship.id}/assignments`, "POST", formData, "Assignment saved!")
                                        }
                                        className="w-full py-3 bg-rose-500 text-white text-sm font-bold rounded-xl hover:bg-rose-600 cursor-pointer"
                                    >
                                        Save Assignment
                                    </button>
                                </div>
                            )}

                            {activeModal === "streakCalendar" && (
                                <div className="text-center space-y-4 pt-2">
                                    <div className="w-16 h-16 mx-auto bg-gradient-to-br from-orange-500 to-rose-500 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-orange-500/25">
                                        <Flame className="w-8 h-8 fill-amber-200" />
                                    </div>
                                    <div>
                                        <h3 className="text-2xl font-black">Streak Calendar</h3>
                                        <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
                                            Current flame: {stats.currentStreak} day{stats.currentStreak === 1 ? "" : "s"}
                                        </p>
                                    </div>
                                    <div className="bg-slate-50 dark:bg-white/5 rounded-2xl p-4 border border-slate-200 dark:border-white/10">
                                        <div className="grid grid-cols-7 gap-2">
                                            {[...Array(7)].map((_, i) => {
                                                const date = new Date();
                                                date.setDate(date.getDate() - (6 - i));
                                                const weekday = date.toLocaleDateString("en-US", { weekday: "narrow" });
                                                const isLit = isStreakMarkedToday()
                                                    ? 6 - i < stats.currentStreak
                                                    : i !== 6 && 5 - i < stats.currentStreak;
                                                const isToday = i === 6;

                                                return (
                                                    <div key={i} className="flex flex-col items-center gap-1.5">
                                                        <span className="text-[10px] font-bold uppercase text-slate-400">{weekday}</span>
                                                        <div
                                                            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                                                                isLit
                                                                    ? "bg-gradient-to-br from-orange-500 to-rose-500 text-white shadow-md shadow-orange-500/30"
                                                                    : "bg-white dark:bg-slate-800 text-slate-400 border border-slate-200 dark:border-white/10"
                                                            }`}
                                                        >
                                                            {isLit ? <Flame className="w-5 h-5 fill-amber-200" /> : <span className="font-bold text-xs">{date.getDate()}</span>}
                                                        </div>
                                                        {isToday && <span className="text-[9px] font-extrabold text-orange-500 uppercase">Today</span>}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                    <div className="flex justify-between items-center text-sm font-bold bg-slate-50 dark:bg-white/5 p-4 rounded-2xl border border-slate-200 dark:border-white/10">
                                        <div className="text-left">
                                            <span className="text-slate-400 text-[10px] uppercase tracking-wider block">All-Time Record</span>
                                            <span className="text-lg">{stats.highestStreak} Days</span>
                                        </div>
                                        <Award className="w-8 h-8 text-amber-500" />
                                    </div>
                                </div>
                            )}

                            {activeModal === "resource" && (
                                <div className="space-y-3">
                                    <h3 className="text-xl font-extrabold">Add Study Resource</h3>
                                    <input
                                        type="text"
                                        placeholder="Resource Title"
                                        className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm outline-none"
                                        onChange={e => setFormData({ ...formData, title: e.target.value })}
                                    />
                                    <input
                                        type="url"
                                        placeholder="Resource URL (https://...)"
                                        className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm outline-none"
                                        onChange={e => setFormData({ ...formData, url: e.target.value })}
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            actionMentorship(`/api/mentorships/${activeMentorship.id}/resources`, "POST", formData, "Resource shared!")
                                        }
                                        className="w-full py-3 bg-rose-500 text-white text-sm font-bold rounded-xl hover:bg-rose-600 cursor-pointer"
                                    >
                                        Share Resource
                                    </button>
                                </div>
                            )}
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
