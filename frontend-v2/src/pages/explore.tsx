import React, { useState, useEffect, useRef, useMemo } from "react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { motion, AnimatePresence } from "framer-motion";
import {
    User, Zap, MessageSquare, Github, Linkedin, Instagram, Check,
    Globe, Search, Filter, SlidersHorizontal, X, CheckCircle2,
    Flame, Sparkles, MapPin, Users, Award, Compass, Code2,
    Palette, Music, Languages, Briefcase, FlaskConical, Camera,
    PenTool, Dumbbell, Utensils, TrendingUp, Activity, HeartHandshake
} from "lucide-react";
import { ChatPanel } from "../components/ChatPanel";
import { API_URL } from "../lib/api";
import { haptic } from "../lib/haptics";
import { getCoverTheme, resolveMediaUrl, getSkillBadgeColor } from "../lib/profileThemes";

interface TrendingSkillItem {
    name: string;
    category?: string;
    mentors?: number;
    learners?: number;
    score?: number;
}

interface NetworkStats {
    totalMembers: number;
    onlineNow: number;
    activeThisWeek: number;
    activeSwaps: number;
    uniqueSkillsCount: number;
}

const DOMAIN_OPTIONS = [
    { value: "all", label: "All Domains", icon: Compass },
    { value: "technology", label: "Technology", icon: Code2 },
    { value: "design", label: "Design", icon: Palette },
    { value: "music", label: "Music", icon: Music },
    { value: "languages", label: "Languages", icon: Languages },
    { value: "business", label: "Business", icon: Briefcase },
    { value: "science", label: "Science", icon: FlaskConical },
    { value: "arts", label: "Arts & Crafts", icon: Sparkles },
    { value: "writing", label: "Writing", icon: PenTool },
    { value: "photography", label: "Photography", icon: Camera },
    { value: "fitness", label: "Fitness", icon: Dumbbell },
    { value: "cooking", label: "Cooking", icon: Utensils }
];

const AVATAR_GRADIENTS = [
    "from-cyan-500 to-blue-600",
    "from-emerald-500 to-teal-600",
    "from-violet-500 to-indigo-600",
    "from-rose-500 to-pink-600",
    "from-amber-500 to-orange-600",
    "from-sky-500 to-cyan-600"
];

const getAvatarGradient = (name?: string) => {
    const code = (name || "S").charCodeAt(0);
    return AVATAR_GRADIENTS[code % AVATAR_GRADIENTS.length];
};

const hasRealBio = (bio?: string | null) => {
    if (!bio) return false;
    const trimmed = bio.trim();
    return Boolean(trimmed) && !/^bio pending/i.test(trimmed);
};

const formatRelativeActivity = (m: any): { label: string; tone: "online" | "today" | "recent" | "member" } => {
    if (m.isOnline) return { label: "Online Now", tone: "online" };
    const ts = m.lastActiveAt || m.createdAt;
    if (!ts) return { label: "Community Member", tone: "member" };
    const diffHours = Math.floor((Date.now() - new Date(ts).getTime()) / (1000 * 60 * 60));
    if (diffHours < 24) return { label: "Active Today", tone: "today" };
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays <= 7) return { label: `Active ${diffDays}d ago`, tone: "recent" };
    return { label: "Verified Member", tone: "member" };
};

const buildDynamicSummary = (m: any) => {
    if (hasRealBio(m.bio)) return m.bio.trim();
    const teach = Array.isArray(m.teaching) && m.teaching.length > 0 ? m.teaching.slice(0, 2).join(" & ") : "";
    const learn = Array.isArray(m.learning) && m.learning.length > 0 ? m.learning.slice(0, 2).join(" & ") : "";
    if (teach && learn) return `Teaches ${teach} and is excited to explore ${learn} with fellow peers.`;
    if (teach) return `Mentoring in ${teach} · Open to skill exchanges and collaborative learning.`;
    if (learn) return `Focused on learning ${learn} · Looking to connect with helpful mentors.`;
    if (m.hobbies) return `Interests: ${m.hobbies}`;
    return "Exploring new skills and open to collaborative peer learning on Swapifhy.";
};

const computeRichnessScore = (m: any) => {
    const skillsCount = (m.teaching?.length || 0) + (m.learning?.length || 0);
    let score = 0;
    if (m.isOnline) score += 40;
    if (m.isActiveRecently) score += 22;
    if (m.avatarUrl) score += 16;
    if (hasRealBio(m.bio)) score += 14;
    if (m.headline?.trim()) score += 12;
    if (m.location?.trim()) score += 6;
    if (m.currentStreak > 0) score += 10;
    if ((m.xp || 0) > 0) score += Math.min(18, Math.floor((m.xp || 0) / 50));
    if ((m.postsCount || 0) > 0) score += 8;
    if (m.github || m.linkedin || m.instagram || m.otherLink) score += 6;
    score += Math.min(12, skillsCount * 3);
    return score;
};

export default function Explore() {
    const [matches, setMatches] = useState<any[]>([]);
    const [trendingSkills, setTrendingSkills] = useState<TrendingSkillItem[]>([]);
    const [networkStats, setNetworkStats] = useState<NetworkStats>({
        totalMembers: 0,
        onlineNow: 0,
        activeThisWeek: 0,
        activeSwaps: 0,
        uniqueSkillsCount: 0
    });
    const [loading, setLoading] = useState(true);
    const [activeSwapId, setActiveSwapId] = useState<string | null>(null);
    const [syncTarget, setSyncTarget] = useState<any>(null);
    const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
    const [syncing, setSyncing] = useState(false);
    const [currentUserId, setCurrentUserId] = useState<string>("");
    const [myTeaching, setMyTeaching] = useState<string[]>([]);
    const [myLearning, setMyLearning] = useState<string[]>([]);
    const [mySwaps, setMySwaps] = useState<any[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [sortBy, setSortBy] = useState<"featured" | "match" | "reputation" | "most_skills" | "newest">("featured");
    const [filterDomain, setFilterDomain] = useState("all");
    const [quickView, setQuickView] = useState<"all" | "active" | "matches" | "mentors">("all");
    const [xpToast, setXpToast] = useState<{ show: boolean; amount: number; text: string }>({ show: false, amount: 0, text: "" });
    const [visibleCount, setVisibleCount] = useState(24);
    const loadMoreRef = useRef<HTMLDivElement>(null);

    const router = useRouter();

    useEffect(() => {
        setVisibleCount(24);
    }, [searchQuery, filterDomain, sortBy, quickView]);

    useEffect(() => {
        const token = typeof window !== "undefined" ? localStorage.getItem("swapifhy_token") : null;
        if (!token) {
            router.push("/auth");
            return;
        }

        try {
            const user = JSON.parse(localStorage.getItem("swapifhy_user") || "{}");
            if (user.id) setCurrentUserId(user.id);
        } catch {
            // Ignore malformed JSON
        }

        const headers = { Authorization: `Bearer ${token}` };

        const refreshExplore = () => {
            Promise.all([
                fetch(`${API_URL}/api/user/profile`, { headers, cache: "no-store" }).then(r => r.json()).catch(() => ({} as any)),
                fetch(`${API_URL}/api/match/all`, { headers, cache: "no-store" }).then((r): Promise<any> => {
                    if (r.status === 401) {
                        router.push("/auth");
                        return Promise.resolve({});
                    }
                    return r.json();
                }).catch(() => ({} as any)),
                fetch(`${API_URL}/api/chat/conversations`, { headers, cache: "no-store" }).then(r => r.json()).catch(() => ({} as any)),
                fetch(`${API_URL}/api/posts/trending`, { headers, cache: "no-store" }).then(r => r.json()).catch(() => ({} as any))
            ]).then(([profData, allData, convData, trendData]: [any, any, any, any]) => {
                if (profData.user) {
                    setMyTeaching(profData.user.teachSkills?.map((s: any) => s.name.toLowerCase()) || []);
                    setMyLearning(profData.user.learnSkills?.map((s: any) => s.name.toLowerCase()) || []);
                }
                if (allData.matches) setMatches(allData.matches);
                if (allData.networkStats) setNetworkStats(allData.networkStats);
                if (convData.conversations) setMySwaps(convData.conversations);
                if (trendData.trendingSkills) setTrendingSkills(trendData.trendingSkills);
                setLoading(false);
            });
        };

        refreshExplore();
        window.addEventListener("swapifhy-sync-changed", refreshExplore);
        return () => window.removeEventListener("swapifhy-sync-changed", refreshExplore);
    }, [router]);

    const calculateMatchScore = React.useCallback((m: any) => {
        const theirTeaching = (m.teaching || []).map((s: string) => s.toLowerCase());
        const theirLearning = (m.learning || []).map((s: string) => s.toLowerCase());

        if (theirTeaching.length === 0 && theirLearning.length === 0) return 0;
        if (myTeaching.length === 0 && myLearning.length === 0) return 0;

        const overlapTeach = myLearning.filter(s => theirTeaching.includes(s)).length;
        const overlapLearn = myTeaching.filter(s => theirLearning.includes(s)).length;
        const totalOverlap = overlapTeach + overlapLearn;
        if (totalOverlap === 0) return 0;

        let hash = 0;
        for (let i = 0; i < (m.id || "").length; i++) {
            hash += m.id.charCodeAt(i);
        }

        let finalScore = 75 + (hash % 10);
        if (totalOverlap === 1) finalScore = 85 + (hash % 10);
        if (totalOverlap >= 2) finalScore = 95 + (hash % 5);
        return finalScore;
    }, [myTeaching, myLearning]);

    const handleFollow = async (followingId: string, isCurrentlyFollowing: boolean) => {
        haptic.light();
        const nextFollow = !isCurrentlyFollowing;
        // 0ms instant optimistic toggle
        setMatches(prev =>
            prev.map(m =>
                m.id === followingId
                    ? {
                          ...m,
                          isFollowing: nextFollow,
                          followersCount: Math.max(0, (m.followersCount || 0) + (nextFollow ? 1 : -1))
                      }
                    : m
            )
        );
        try {
            const token = localStorage.getItem("swapifhy_token");
            const method = isCurrentlyFollowing ? "DELETE" : "POST";
            const endpoint = isCurrentlyFollowing ? "/api/follow/sever" : "/api/follow/sync";
            const res = await fetch(`${API_URL}${endpoint}`, {
                method,
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ followingId })
            });
            if (!res.ok) {
                throw new Error("Follow sync failed");
            }
            window.dispatchEvent(new CustomEvent("swapifhy-sync-changed"));
        } catch (err) {
            console.error(err);
            // Rollback only on failure
            setMatches(prev =>
                prev.map(m =>
                    m.id === followingId
                        ? {
                              ...m,
                              isFollowing: isCurrentlyFollowing,
                              followersCount: Math.max(0, (m.followersCount || 0) + (isCurrentlyFollowing ? 1 : -1))
                          }
                        : m
                )
            );
        }
    };

    const handleSync = async () => {
        if (!syncTarget) return;
        if (selectedSkills.length === 0) {
            alert("Please select at least one skill to learn.");
            return;
        }
        const targetUser = syncTarget;
        const pickedSkills = [...selectedSkills];
        const tempSwapId = `temp-swap-${targetUser.id}-${Date.now()}`;

        // 0ms optimistic swap request UI
        setSyncTarget(null);
        setSelectedSkills([]);
        setSyncing(false);
        setMySwaps(prev => [
            ...prev.filter(s => s.partnerId !== targetUser.id),
            {
                swapId: tempSwapId,
                partnerId: targetUser.id,
                partnerName: targetUser.name,
                status: "PENDING",
                isProposer: true,
                updatedAt: new Date().toISOString()
            }
        ]);
        haptic.success();
        setXpToast({ show: true, amount: 50, text: `Swap requested with ${targetUser.name}!` });
        setTimeout(() => setXpToast(s => ({ ...s, show: false })), 3200);

        try {
            const token = localStorage.getItem("swapifhy_token");
            const res = await fetch(`${API_URL}/api/chat/sync`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ receiverId: targetUser.id, skillsToLearn: pickedSkills })
            });
            const data = await res.json();
            if (data.swapId) {
                setMySwaps(prev =>
                    prev.map(s => (s.swapId === tempSwapId ? { ...s, swapId: data.swapId } : s))
                );
                window.dispatchEvent(new CustomEvent("swapifhy-sync-changed"));
            } else {
                setMySwaps(prev => prev.filter(s => s.swapId !== tempSwapId));
                if (data.error) alert(data.error);
            }
        } catch (err) {
            console.error(err);
            setMySwaps(prev => prev.filter(s => s.swapId !== tempSwapId));
        }
    };

    const initiateSyncPrompt = (user: any) => {
        haptic.light();
        setSyncTarget(user);
        setSelectedSkills(user.teaching?.length === 1 ? [user.teaching[0]] : []);
    };

    const handleRevokeSwap = async (swapId: string) => {
        haptic.medium();
        const previousSwaps = [...mySwaps];
        // 0ms optimistic removal
        setMySwaps(prev => prev.filter(s => s.swapId !== swapId));

        if (swapId.startsWith("temp-")) return;

        try {
            const token = localStorage.getItem("swapifhy_token");
            const res = await fetch(`${API_URL}/api/chat/swap/${swapId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                window.dispatchEvent(new CustomEvent("swapifhy-sync-changed"));
            } else {
                setMySwaps(previousSwaps);
                const d = await res.json().catch(() => ({}));
                alert(d.error || "Failed to remove swap");
            }
        } catch (err) {
            console.error(err);
            setMySwaps(previousSwaps);
        }
    };

    const handleAcceptSwap = async (swapId: string) => {
        haptic.medium();
        const previousSwaps = [...mySwaps];
        setMySwaps(prev => prev.map(s => (s.swapId === swapId ? { ...s, status: "ACCEPTED" } : s)));
        try {
            const token = localStorage.getItem("swapifhy_token");
            const res = await fetch(`${API_URL}/api/mentorships/${swapId}/accept`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                haptic.success();
                setXpToast({ show: true, amount: 50, text: "Swap Accepted!" });
                setTimeout(() => setXpToast(s => ({ ...s, show: false })), 3000);
                window.dispatchEvent(new CustomEvent("swapifhy-sync-changed"));
            } else {
                setMySwaps(previousSwaps);
            }
        } catch (err) {
            console.error(err);
            setMySwaps(previousSwaps);
        }
    };

    const spotlightMembers = useMemo(() => {
        return [...matches]
            .sort((a, b) => computeRichnessScore(b) - computeRichnessScore(a))
            .slice(0, 3);
    }, [matches]);

    const activeRecentMembersCount = useMemo(
        () => matches.filter(m => m.isOnline || m.isActiveRecently).length,
        [matches]
    );

    const matchedMembersCount = useMemo(
        () => matches.filter(m => calculateMatchScore(m) > 0).length,
        [matches, calculateMatchScore]
    );

    const highRepCount = useMemo(
        () => matches.filter(m => (m.reputation || 0) > 0 || (m.xp || 0) > 0 || (m.postsCount || 0) > 0).length,
        [matches]
    );

    const processedMatches = useMemo(() => {
        let result = [...matches];

        if (quickView === "active") {
            result = result.filter(m => m.isOnline || m.isActiveRecently);
        } else if (quickView === "matches") {
            result = result.filter(m => calculateMatchScore(m) > 0);
        } else if (quickView === "mentors") {
            result = result.filter(m => (m.teaching?.length || 0) > 0 && ((m.reputation || 0) > 0 || (m.xp || 0) > 0 || hasRealBio(m.bio)));
        }

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            result = result.filter(
                m =>
                    m.name?.toLowerCase().includes(q) ||
                    m.headline?.toLowerCase().includes(q) ||
                    m.location?.toLowerCase().includes(q) ||
                    m.bio?.toLowerCase().includes(q) ||
                    m.hobbies?.toLowerCase().includes(q) ||
                    (Array.isArray(m.teaching) && m.teaching.some((s: string) => s.toLowerCase().includes(q))) ||
                    (Array.isArray(m.learning) && m.learning.some((s: string) => s.toLowerCase().includes(q)))
            );
        }

        if (filterDomain !== "all") {
            result = result.filter(m => {
                const all = [
                    ...(m.teachingCategories || []),
                    ...(m.learningCategories || []),
                    ...(m.teaching || []),
                    ...(m.learning || [])
                ].map((s: string) => s.toLowerCase());
                return all.some(t => t.includes(filterDomain));
            });
        }

        result.sort((a, b) => {
            if (sortBy === "match") {
                const scoreDiff = calculateMatchScore(b) - calculateMatchScore(a);
                if (scoreDiff !== 0) return scoreDiff;
                return computeRichnessScore(b) - computeRichnessScore(a);
            }
            if (sortBy === "reputation") return (b.reputation ?? 0) - (a.reputation ?? 0) || (b.xp ?? 0) - (a.xp ?? 0);
            if (sortBy === "most_skills") {
                return (b.teaching?.length || 0) + (b.learning?.length || 0) - ((a.teaching?.length || 0) + (a.learning?.length || 0));
            }
            if (sortBy === "newest") {
                return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
            }
            // "featured" default: live/active + rich complete profiles float to the top!
            const rDiff = computeRichnessScore(b) - computeRichnessScore(a);
            if (rDiff !== 0) return rDiff;
            return new Date(b.lastActiveAt || b.createdAt || 0).getTime() - new Date(a.lastActiveAt || a.createdAt || 0).getTime();
        });

        return result;
    }, [matches, quickView, searchQuery, filterDomain, sortBy, calculateMatchScore]);

    useEffect(() => {
        if (!loadMoreRef.current) return;
        const observer = new IntersectionObserver(
            entries => {
                if (entries[0].isIntersecting && visibleCount < processedMatches.length) {
                    setVisibleCount(prev => Math.min(prev + 24, processedMatches.length));
                }
            },
            { rootMargin: "400px" }
        );
        observer.observe(loadMoreRef.current);
        return () => observer.disconnect();
    }, [visibleCount, processedMatches.length]);

    const effectiveTotalMembers = networkStats.totalMembers || matches.length;
    const effectiveActiveWeek = networkStats.activeThisWeek || activeRecentMembersCount;
    const displayedTrending: TrendingSkillItem[] =
        trendingSkills.length > 0
            ? trendingSkills.slice(0, 8)
            : ["Python", "UI/UX", "Next.js", "Spanish", "Figma", "AI"].map(name => ({ name }));

    return (
        <div className="w-full min-h-screen bg-slate-50/70 dark:bg-background relative overflow-x-clip pt-[calc(4.75rem+env(safe-area-inset-top,0px))] sm:pt-24 pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] md:pb-24">
            <Head>
                <title>Explore Community & Mentors - Swapifhy</title>
            </Head>

            {/* Floating XP Notification */}
            <AnimatePresence>
                {xpToast.show && (
                    <motion.div
                        initial={{ opacity: 0, y: -20, scale: 0.92 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -15 }}
                        className="fixed top-[calc(4.5rem+env(safe-area-inset-top,0px))] sm:top-24 left-1/2 -translate-x-1/2 z-50 w-[min(90vw,360px)] sm:w-auto px-5 py-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white shadow-2xl flex items-center gap-3 border border-white/20"
                    >
                        <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center font-black text-xs">
                            +{xpToast.amount}
                        </div>
                        <span className="text-xs sm:text-sm font-bold">{xpToast.text}</span>
                    </motion.div>
                )}
            </AnimatePresence>

            <div className="max-w-7xl mx-auto px-3 sm:px-6 space-y-6 relative z-10">
                {/* LIVE COMMUNITY PULSE HERO */}
                <section className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 shadow-sm relative overflow-hidden">
                    <div className="absolute -top-20 -right-16 w-64 h-64 rounded-full bg-gradient-to-br from-cyan-400/20 via-indigo-400/15 to-rose-400/15 blur-3xl pointer-events-none" />

                    <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                        <div className="space-y-3 max-w-2xl">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                    {networkStats.onlineNow > 0
                                        ? `${networkStats.onlineNow} Online Now`
                                        : `${effectiveActiveWeek} Active This Week`}
                                </span>
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-50 dark:bg-cyan-500/15 border border-cyan-200 dark:border-cyan-500/30 text-cyan-700 dark:text-cyan-300 text-xs font-bold">
                                    <Users className="w-3.5 h-3.5" /> {effectiveTotalMembers} Total Members
                                </span>
                            </div>

                            <h1 className="text-3xl sm:text-4xl font-heading font-black text-slate-900 dark:text-white tracking-tight leading-tight">
                                Discover{" "}
                                <span className="bg-gradient-to-r from-cyan-500 via-teal-500 to-indigo-600 bg-clip-text text-transparent">
                                    Active Mentors & Peers
                                </span>
                            </h1>
                            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
                                Connect with real builders, musicians, designers, and developers ready to swap skills 1-on-1.
                            </p>

                            {/* Recently Active Avatars Strip */}
                            {!loading && spotlightMembers.length > 0 && (
                                <div className="flex flex-wrap items-center gap-3 pt-1">
                                    <div className="flex -space-x-2.5">
                                        {matches.slice(0, 6).map(m => {
                                            const av = resolveMediaUrl(m.avatarUrl);
                                            return (
                                                <Link
                                                    key={m.id}
                                                    href={`/profile?id=${m.id}`}
                                                    title={`${m.name} · View visitor profile`}
                                                    className={`w-8 h-8 rounded-full ring-2 ring-white dark:ring-slate-900 bg-gradient-to-br ${getAvatarGradient(m.name)} text-white text-xs font-extrabold flex items-center justify-center overflow-hidden hover:scale-110 hover:z-10 transition-transform`}
                                                >
                                                    {av ? (
                                                        <img src={av} alt={m.name} className="w-full h-full object-cover" />
                                                    ) : (
                                                        m.name?.[0]?.toUpperCase() || "S"
                                                    )}
                                                </Link>
                                            );
                                        })}
                                    </div>
                                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                        Join <span className="font-extrabold text-slate-900 dark:text-white">{effectiveActiveWeek}</span> active peers swapping this week
                                    </span>
                                    <Link href="/feed" className="text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline">
                                        Live Feed →
                                    </Link>
                                </div>
                            )}
                        </div>

                        {/* Live Community Stats 2x2 Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5 shrink-0">
                            <div className="p-3 sm:p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 min-w-0 sm:min-w-[130px]">
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                    <Activity className="w-3.5 h-3.5 text-emerald-500" /> Active 7d
                                </div>
                                <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5">{effectiveActiveWeek}</p>
                            </div>
                            <div className="p-3 sm:p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 min-w-0 sm:min-w-[130px]">
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                    <HeartHandshake className="w-3.5 h-3.5 text-cyan-500" /> Active Swaps
                                </div>
                                <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5">{networkStats.activeSwaps}</p>
                            </div>
                            <div className="p-3 sm:p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 min-w-0 sm:min-w-[130px]">
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                    <TrendingUp className="w-3.5 h-3.5 text-indigo-500" /> Unique Skills
                                </div>
                                <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5">{networkStats.uniqueSkillsCount}</p>
                            </div>
                            <div className="p-3 sm:p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 min-w-0 sm:min-w-[130px]">
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                    <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Your Matches
                                </div>
                                <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5">{matchedMembersCount}</p>
                            </div>
                        </div>
                    </div>

                    {/* Live Trending Skills Strip */}
                    {!loading && (
                        <div className="mt-5 pt-4 border-t border-slate-200/80 dark:border-white/10 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-orange-600 dark:text-orange-400 mr-1">
                                <Flame className="w-3.5 h-3.5" /> Trending Skills:
                            </span>
                            {displayedTrending.map(skill => {
                                const isActive = searchQuery.toLowerCase() === skill.name.toLowerCase();
                                const totalCount = (skill.mentors || 0) + (skill.learners || 0);
                                return (
                                    <button
                                        key={skill.name}
                                        type="button"
                                        onClick={() => {
                                            haptic.light();
                                            setSearchQuery(isActive ? "" : skill.name);
                                        }}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                                            isActive
                                                ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-sm"
                                                : "bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-cyan-400"
                                        }`}
                                    >
                                        <span>#{skill.name}</span>
                                        {totalCount > 0 && (
                                            <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isActive ? "bg-white/20" : "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300"}`}>
                                                {totalCount}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* DOMAIN CATEGORY ICON CHIPS */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                    {DOMAIN_OPTIONS.map(dom => {
                        const Icon = dom.icon;
                        const active = filterDomain === dom.value;
                        return (
                            <button
                                key={dom.value}
                                type="button"
                                onClick={() => {
                                    haptic.light();
                                    setFilterDomain(dom.value);
                                }}
                                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-bold border shrink-0 transition-all cursor-pointer ${
                                    active
                                        ? "bg-gradient-to-r from-cyan-500 to-indigo-600 text-white border-transparent shadow-sm shadow-cyan-500/20"
                                        : "bg-white dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-cyan-400"
                                }`}
                            >
                                <Icon className="w-3.5 h-3.5" />
                                <span>{dom.label}</span>
                            </button>
                        );
                    })}
                </div>

                {/* FEATURED SPOTLIGHT (SHOWN WHEN BROWSE MODE IS CLEAN) */}
                {!loading && !searchQuery.trim() && filterDomain === "all" && quickView === "all" && spotlightMembers.length > 0 && (
                    <section className="space-y-3">
                        <div className="flex items-center justify-between">
                            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                <Sparkles className="w-4 h-4 text-amber-500" /> Spotlight Mentors & Active Swappers
                            </h2>
                            <Link href="/matches" className="text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline">
                                View AI Matches →
                            </Link>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {spotlightMembers.map(m => {
                                const theme = getCoverTheme(m.coverTheme);
                                const coverImg = resolveMediaUrl(m.coverImageUrl) || theme.imageUrl;
                                const av = resolveMediaUrl(m.avatarUrl);
                                const activity = formatRelativeActivity(m);
                                const swap = mySwaps.find(s => s.partnerId === m.id);

                                return (
                                    <div
                                        key={m.id}
                                        className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/10 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col"
                                    >
                                        <div className={`relative h-16 bg-gradient-to-r ${theme.gradient}`}>
                                            {coverImg && (
                                                <img src={coverImg} alt="" className="w-full h-full object-cover opacity-85" />
                                            )}
                                            <span
                                                className={`absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold backdrop-blur-md ${
                                                    activity.tone === "online"
                                                        ? "bg-emerald-500 text-white"
                                                        : "bg-white/90 dark:bg-slate-950/75 text-slate-800 dark:text-white"
                                                }`}
                                            >
                                                {activity.tone === "online" && <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />}
                                                {activity.label}
                                            </span>
                                        </div>

                                        <div className="px-4 pb-4 flex-1 flex flex-col">
                                            <div className="flex items-end justify-between -mt-7 mb-2.5 relative z-10">
                                                <Link
                                                    href={`/profile?id=${m.id}`}
                                                    className={`w-14 h-14 rounded-2xl ring-4 ring-white dark:ring-slate-900 bg-gradient-to-br ${getAvatarGradient(m.name)} text-white text-xl font-black flex items-center justify-center overflow-hidden shadow-md`}
                                                >
                                                    {av ? (
                                                        <img src={av} alt={m.name} className="w-full h-full object-cover" />
                                                    ) : (
                                                        m.name?.[0]?.toUpperCase() || "S"
                                                    )}
                                                </Link>
                                                <div className="flex items-center gap-1.5 pt-7">
                                                    {m.currentStreak > 0 && (
                                                        <span className="px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-500/15 text-orange-600 dark:text-orange-300 text-[10px] font-bold inline-flex items-center gap-0.5">
                                                            <Flame className="w-3 h-3" /> {m.currentStreak}d
                                                        </span>
                                                    )}
                                                    <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                                        {m.xp || 0} XP
                                                    </span>
                                                </div>
                                            </div>

                                            <Link href={`/profile?id=${m.id}`} className="font-extrabold text-base text-slate-900 dark:text-white hover:text-cyan-600 transition-colors truncate">
                                                {m.name}
                                            </Link>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mb-2">
                                                {m.headline?.trim() || (m.teaching?.length ? `Mentoring ${m.teaching[0]}` : "Skill Swapper")}
                                            </p>
                                            <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mb-3 flex-1">
                                                {buildDynamicSummary(m)}
                                            </p>

                                            <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-white/5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleFollow(m.id, m.isFollowing)}
                                                    className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                                                        m.isFollowing
                                                            ? "bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-white border-slate-200 dark:border-white/15"
                                                            : "bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-cyan-400"
                                                    }`}
                                                >
                                                    {m.isFollowing ? "Following ✓" : "Follow"}
                                                </button>
                                                {swap && (swap.status === "ACCEPTED" || swap.status === "COMPLETED") ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => setActiveSwapId(swap.swapId)}
                                                        className="flex-1 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer"
                                                    >
                                                        Message
                                                    </button>
                                                ) : swap && swap.status === "PENDING" ? (
                                                    swap.isProposer ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRevokeSwap(swap.swapId)}
                                                            title="Click to cancel swap request"
                                                            className="flex-1 py-2 rounded-xl bg-slate-800 text-slate-200 border border-slate-700 text-xs font-bold hover:bg-rose-600 hover:border-rose-500 transition-colors cursor-pointer inline-flex items-center justify-center gap-1"
                                                        >
                                                            <CheckCircle2 className="w-3.5 h-3.5 text-teal-400" /> Requested
                                                        </button>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleAcceptSwap(swap.swapId)}
                                                            className="flex-1 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 text-white text-xs font-bold cursor-pointer"
                                                        >
                                                            Accept
                                                        </button>
                                                    )
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => initiateSyncPrompt(m)}
                                                        className="flex-1 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1"
                                                    >
                                                        Swap <Zap className="w-3 h-3" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* SEARCH, QUICK TABS & SORT BAR */}
                {!loading && (
                    <div className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/10 p-4 shadow-sm space-y-3">
                        <div className="flex flex-col md:flex-row gap-3 items-center">
                            <div className="relative w-full md:flex-1">
                                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="Search members by name, skill, location, headline, or bio..."
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white py-2.5 pl-10 pr-9 rounded-xl focus:outline-none focus:border-cyan-500 text-sm placeholder:text-slate-400"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery("")}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                )}
                            </div>

                            <div className="flex items-center gap-2 w-full md:w-auto">
                                <div className="relative flex-1 md:flex-initial">
                                    <SlidersHorizontal className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                                    <select
                                        value={sortBy}
                                        onChange={e => setSortBy(e.target.value as any)}
                                        className="w-full appearance-none bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-800 dark:text-white py-2.5 pl-9 pr-8 rounded-xl focus:outline-none focus:border-cyan-500 text-xs font-bold cursor-pointer"
                                    >
                                        <option value="featured">Most Active & Complete</option>
                                        <option value="match">Best Skill Match</option>
                                        <option value="reputation">Highest Reputation</option>
                                        <option value="most_skills">Most Skills Listed</option>
                                        <option value="newest">Newest Joined</option>
                                    </select>
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-[10px]">▼</span>
                                </div>

                                {(searchQuery || filterDomain !== "all" || quickView !== "all" || sortBy !== "featured") && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearchQuery("");
                                            setFilterDomain("all");
                                            setQuickView("all");
                                            setSortBy("featured");
                                        }}
                                        className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                                    >
                                        <X className="w-3.5 h-3.5" /> Reset
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Quick Filter Tabs */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            <div className="flex flex-wrap gap-1.5">
                                {([
                                    { id: "all", label: "All Members", count: matches.length },
                                    { id: "active", label: "Active Recently", count: activeRecentMembersCount },
                                    { id: "matches", label: "Skill Matches", count: matchedMembersCount },
                                    { id: "mentors", label: "Verified Mentors", count: highRepCount }
                                ] as const).map(tab => (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => {
                                            haptic.light();
                                            setQuickView(tab.id);
                                        }}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                                            quickView === tab.id
                                                ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs"
                                                : "bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70"
                                        }`}
                                    >
                                        <span>{tab.label}</span>
                                        <span className={`px-1.5 py-0.2 rounded-md text-[10px] ${quickView === tab.id ? "bg-white/20 text-white dark:bg-slate-200 dark:text-slate-900" : "bg-white dark:bg-slate-800 text-slate-500"}`}>
                                            {tab.count}
                                        </span>
                                    </button>
                                ))}
                            </div>

                            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                Showing <span className="font-bold text-slate-900 dark:text-white">{processedMatches.length}</span> of {matches.length} peers
                            </p>
                        </div>
                    </div>
                )}

                {/* MEMBERS DIRECTORY GRID */}
                {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 animate-pulse">
                        {[...Array(6)].map((_, i) => (
                            <div key={i} className="h-[370px] rounded-3xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-white/10" />
                        ))}
                    </div>
                ) : processedMatches.length === 0 ? (
                    <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-14 text-center space-y-3">
                        <Search className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
                        <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">No Matching Members Found</h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                            Try clearing filters or searching another skill keyword.
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery("");
                                setFilterDomain("all");
                                setQuickView("all");
                                setSortBy("featured");
                            }}
                            className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer"
                        >
                            Reset All Filters
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {processedMatches.slice(0, visibleCount).map(m => {
                            const matchScore = calculateMatchScore(m);
                            const theme = getCoverTheme(m.coverTheme);
                            const coverImg = resolveMediaUrl(m.coverImageUrl) || theme.imageUrl;
                            const av = resolveMediaUrl(m.avatarUrl);
                            const activity = formatRelativeActivity(m);
                            const swap = mySwaps.find(s => s.partnerId === m.id);
                            const hasThreeButtons = swap && (swap.status === "ACCEPTED" || swap.status === "COMPLETED");

                            return (
                                <motion.div
                                    key={m.id}
                                    whileHover={{ y: -3 }}
                                    transition={{ duration: 0.2 }}
                                    className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/10 shadow-sm hover:shadow-md transition-all flex flex-col overflow-hidden group"
                                >
                                    {/* Mini Themed Card Banner */}
                                    <div className={`relative h-16 bg-gradient-to-r ${theme.gradient} overflow-hidden`}>
                                        {coverImg && (
                                            <img src={coverImg} alt="" className="w-full h-full object-cover opacity-85" />
                                        )}
                                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/35 to-transparent" />

                                        {/* Activity Pill */}
                                        <span
                                            className={`absolute top-2.5 left-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold backdrop-blur-md ${
                                                activity.tone === "online"
                                                    ? "bg-emerald-500 text-white"
                                                    : activity.tone === "today"
                                                        ? "bg-white/95 text-emerald-700 dark:bg-slate-950/80 dark:text-emerald-300"
                                                        : "bg-white/90 text-slate-700 dark:bg-slate-950/75 dark:text-slate-200"
                                            }`}
                                        >
                                            {activity.tone === "online" && <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />}
                                            {activity.tone === "today" && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />}
                                            {activity.label}
                                        </span>

                                        {/* Match Score or XP Pill */}
                                        {matchScore > 0 ? (
                                            <span
                                                className={`absolute top-2.5 right-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold text-white shadow-sm ${
                                                    matchScore >= 85
                                                        ? "bg-gradient-to-r from-orange-500 to-rose-500"
                                                        : "bg-gradient-to-r from-cyan-500 to-indigo-600"
                                                }`}
                                            >
                                                {matchScore >= 85 ? "🔥" : "✨"} {matchScore}% Match
                                            </span>
                                        ) : (m.xp > 0 || m.currentStreak > 0) ? (
                                            <span className="absolute top-2.5 right-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-950/65 text-amber-300 backdrop-blur-md">
                                                <Award className="w-3 h-3" /> {m.xp || 0} XP
                                            </span>
                                        ) : null}
                                    </div>

                                    {/* Card Body */}
                                    <div className="px-5 pb-5 flex-1 flex flex-col">
                                        <div className="flex items-end justify-between -mt-8 mb-3 relative z-10">
                                            <Link
                                                href={`/profile?id=${m.id}`}
                                                className={`w-16 h-16 rounded-2xl ring-4 ring-white dark:ring-slate-900 bg-gradient-to-br ${getAvatarGradient(m.name)} text-white text-2xl font-black flex items-center justify-center overflow-hidden shadow-md group-hover:scale-105 transition-transform`}
                                            >
                                                {av ? (
                                                    <img src={av} alt={m.name} className="w-full h-full object-cover" />
                                                ) : (
                                                    m.name?.[0]?.toUpperCase() || "S"
                                                )}
                                            </Link>

                                            {/* Social Links */}
                                            <div className="flex items-center gap-1.5 pt-8">
                                                {m.github && (
                                                    <a
                                                        href={m.github.startsWith("http") ? m.github : `https://${m.github}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                                                    >
                                                        <Github className="w-3.5 h-3.5" />
                                                    </a>
                                                )}
                                                {m.linkedin && (
                                                    <a
                                                        href={m.linkedin.startsWith("http") ? m.linkedin : `https://${m.linkedin}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="p-1.5 rounded-lg bg-sky-50 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400 hover:opacity-80 transition-opacity"
                                                    >
                                                        <Linkedin className="w-3.5 h-3.5" />
                                                    </a>
                                                )}
                                                {m.instagram && (
                                                    <a
                                                        href={m.instagram.startsWith("http") ? m.instagram : `https://instagram.com/${m.instagram.replace("@", "")}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="p-1.5 rounded-lg bg-pink-50 dark:bg-pink-500/10 text-pink-600 dark:text-pink-400 hover:opacity-80 transition-opacity"
                                                    >
                                                        <Instagram className="w-3.5 h-3.5" />
                                                    </a>
                                                )}
                                                {m.otherLink && (
                                                    <a
                                                        href={m.otherLink.startsWith("http") ? m.otherLink : `https://${m.otherLink}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="p-1.5 rounded-lg bg-violet-50 dark:bg-violet-500/10 text-violet-600 dark:text-violet-400 hover:opacity-80 transition-opacity"
                                                    >
                                                        <Globe className="w-3.5 h-3.5" />
                                                    </a>
                                                )}
                                            </div>
                                        </div>

                                        {/* Identity & Location */}
                                        <div className="mb-2.5">
                                            <Link href={`/profile?id=${m.id}`} className="block">
                                                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white group-hover:text-cyan-600 dark:group-hover:text-cyan-400 transition-colors truncate">
                                                    {m.name}
                                                </h3>
                                            </Link>
                                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                                {m.headline?.trim() && (
                                                    <span className="font-semibold text-slate-700 dark:text-slate-300 truncate max-w-full">
                                                        {m.headline}
                                                    </span>
                                                )}
                                                {m.location?.trim() && (
                                                    <span className="inline-flex items-center gap-1 text-[11px]">
                                                        <MapPin className="w-3 h-3 text-rose-500" /> {m.location}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2 mb-4">
                                            {buildDynamicSummary(m)}
                                        </p>

                                        {/* Teaching & Learning Skills */}
                                        <div className="space-y-3 flex-1">
                                            <div>
                                                <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-1.5">
                                                    Can Teach
                                                </p>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {m.teaching?.length > 0 ? (
                                                        <>
                                                            {m.teaching.slice(0, 3).map((skill: string, idx: number) => (
                                                                <span
                                                                    key={idx}
                                                                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getSkillBadgeColor(skill)}`}
                                                                >
                                                                    {skill}
                                                                </span>
                                                            ))}
                                                            {m.teaching.length > 3 && (
                                                                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                                                                    +{m.teaching.length - 3}
                                                                </span>
                                                            )}
                                                        </>
                                                    ) : (
                                                        <span className="text-[11px] text-slate-400">Open to sharing</span>
                                                    )}
                                                </div>
                                            </div>

                                            <div>
                                                <p className="text-[10px] font-extrabold uppercase tracking-wider text-violet-700 dark:text-violet-400 mb-1.5">
                                                    Wants to Learn
                                                </p>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {m.learning?.length > 0 ? (
                                                        <>
                                                            {m.learning.slice(0, 3).map((skill: string, idx: number) => (
                                                                <span
                                                                    key={idx}
                                                                    className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-500/30"
                                                                >
                                                                    {skill}
                                                                </span>
                                                            ))}
                                                            {m.learning.length > 3 && (
                                                                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                                                                    +{m.learning.length - 3}
                                                                </span>
                                                            )}
                                                        </>
                                                    ) : (
                                                        <span className="text-[11px] text-slate-400">Curious explorer</span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Engagement Footer */}
                                        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                            <div className="flex items-center gap-3">
                                                <span>{m.followersCount || 0} followers</span>
                                                <span>{m.postsCount || 0} posts</span>
                                                {m.currentStreak > 0 && (
                                                    <span className="inline-flex items-center gap-0.5 text-orange-600 dark:text-orange-400 font-bold">
                                                        <Flame className="w-3 h-3" /> {m.currentStreak}d
                                                    </span>
                                                )}
                                            </div>
                                            <Link href={`/profile?id=${m.id}`} className="text-cyan-600 dark:text-cyan-400 font-bold hover:underline">
                                                Profile →
                                            </Link>
                                        </div>

                                        {/* Action Buttons */}
                                        <div className={`grid gap-2 mt-3 ${hasThreeButtons ? "grid-cols-3" : "grid-cols-2"}`}>
                                            <button
                                                type="button"
                                                onClick={() => handleFollow(m.id, m.isFollowing)}
                                                className={`py-2.5 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                                    m.isFollowing
                                                        ? "bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-white border-slate-200 dark:border-white/15"
                                                        : "bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-cyan-400"
                                                }`}
                                            >
                                                {m.isFollowing ? (
                                                    <>
                                                        <span>Following</span>
                                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                                    </>
                                                ) : (
                                                    "Follow"
                                                )}
                                            </button>

                                            {hasThreeButtons ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => setActiveSwapId(swap.swapId)}
                                                        className="py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                                                    >
                                                        Chat <MessageSquare className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => initiateSyncPrompt(m)}
                                                        className="py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-xs font-bold flex items-center justify-center gap-1 shadow-sm cursor-pointer"
                                                    >
                                                        Swap <Zap className="w-3.5 h-3.5" />
                                                    </button>
                                                </>
                                            ) : swap && swap.status === "PENDING" ? (
                                                swap.isProposer ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRevokeSwap(swap.swapId)}
                                                        className="py-2.5 rounded-xl bg-slate-800 dark:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-bold flex items-center justify-center gap-1 hover:bg-rose-600 hover:border-rose-500 transition-colors cursor-pointer"
                                                    >
                                                        <CheckCircle2 className="w-3.5 h-3.5 text-teal-400" /> Requested
                                                    </button>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleAcceptSwap(swap.swapId)}
                                                        className="py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 text-white text-xs font-bold shadow-sm cursor-pointer"
                                                    >
                                                        Accept Swap
                                                    </button>
                                                )
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => initiateSyncPrompt(m)}
                                                    className="py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-xs font-bold shadow-sm shadow-cyan-500/20 hover:opacity-95 flex items-center justify-center gap-1.5 cursor-pointer"
                                                >
                                                    Start a Swap <Zap className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}

                        <div ref={loadMoreRef} className="col-span-full py-6 flex flex-col items-center justify-center">
                            {visibleCount < processedMatches.length && (
                                <button
                                    type="button"
                                    onClick={() => setVisibleCount(prev => Math.min(prev + 24, processedMatches.length))}
                                    className="px-6 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-cyan-400 transition-all shadow-xs cursor-pointer"
                                >
                                    Load More Active Members ({processedMatches.length - visibleCount} remaining)
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {activeSwapId && (
                    <ChatPanel
                        swapId={activeSwapId}
                        currentUserId={currentUserId || undefined}
                        onClose={() => setActiveSwapId(null)}
                    />
                )}
            </div>

            {/* Skill Selection Modal */}
            <AnimatePresence>
                {syncTarget && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm"
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 rounded-3xl p-6 w-full max-w-sm shadow-2xl relative text-slate-900 dark:text-white"
                        >
                            <button
                                type="button"
                                onClick={() => setSyncTarget(null)}
                                className="absolute top-4 right-4 p-2 hover:bg-slate-100 dark:hover:bg-white/10 rounded-full cursor-pointer"
                            >
                                <X className="w-5 h-5 text-slate-500" />
                            </button>
                            <div className="text-center mb-5">
                                <h3 className="text-xl font-extrabold mb-1">Start a Skill Swap</h3>
                                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                                    Pick what you&apos;d like to learn from <span className="font-bold text-slate-900 dark:text-white">{syncTarget.name}</span>
                                </p>
                            </div>

                            <div className="space-y-2.5 mb-6 max-h-60 overflow-y-auto">
                                {syncTarget.teaching?.length > 0 ? (
                                    syncTarget.teaching.map((skill: string) => {
                                        const isSelected = selectedSkills.includes(skill);
                                        return (
                                            <button
                                                type="button"
                                                key={skill}
                                                onClick={() => {
                                                    if (isSelected) {
                                                        setSelectedSkills(prev => prev.filter(s => s !== skill));
                                                    } else {
                                                        setSelectedSkills(prev => [...prev, skill]);
                                                    }
                                                }}
                                                className={`w-full p-3.5 rounded-xl border-2 transition-all flex items-center justify-between cursor-pointer ${
                                                    isSelected
                                                        ? "border-cyan-500 bg-cyan-50 dark:bg-cyan-500/15"
                                                        : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 hover:border-cyan-400"
                                                }`}
                                            >
                                                <span className={`text-sm font-bold ${isSelected ? "text-cyan-700 dark:text-cyan-300" : "text-slate-800 dark:text-white"}`}>
                                                    {skill}
                                                </span>
                                                <div
                                                    className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                                                        isSelected ? "bg-cyan-500 border-cyan-500" : "border-slate-300 dark:border-white/25"
                                                    }`}
                                                >
                                                    {isSelected && <Check className="w-3.5 h-3.5 text-white" />}
                                                </div>
                                            </button>
                                        );
                                    })
                                ) : (
                                    <p className="text-xs sm:text-sm text-slate-500 text-center italic py-4">
                                        {syncTarget.name} hasn&apos;t added teaching skills yet — message them directly from their profile!
                                    </p>
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={handleSync}
                                disabled={selectedSkills.length === 0 || syncing}
                                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 cursor-pointer"
                            >
                                {syncing ? "Sending Request..." : <>Send Swap Request (+50 XP) <Zap className="w-4 h-4" /></>}
                            </button>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
