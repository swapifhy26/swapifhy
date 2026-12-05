import React, { useState, useEffect, useRef, useMemo } from "react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { motion, AnimatePresence } from "framer-motion";
import {
    Search, Sparkles, Zap, MessageSquare, User, Github, Linkedin,
    Instagram, Globe, Flame, MapPin, Award, Repeat2, BookOpen,
    Compass, Check, SlidersHorizontal, ArrowRight, HeartHandshake
} from "lucide-react";
import { ChatPanel } from "../components/ChatPanel";
import { API_URL } from "../lib/api";
import { haptic } from "../lib/haptics";
import { getCoverTheme, resolveMediaUrl, getSkillBadgeColor } from "../lib/profileThemes";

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
    return Boolean(trimmed) && !/^bio pending|^no manual/i.test(trimmed);
};

const buildMatchBio = (m: any) => {
    if (hasRealBio(m.bio)) return m.bio.trim();
    const t = Array.isArray(m.teaching) && m.teaching.length ? m.teaching.slice(0, 2).join(" & ") : "";
    const l = Array.isArray(m.learning) && m.learning.length ? m.learning.slice(0, 2).join(" & ") : "";
    if (t && l) return `Mentors in ${t} and looking to level up in ${l}.`;
    if (t) return `Available for 1-on-1 swaps & guidance in ${t}.`;
    if (l) return `Actively seeking a swap partner to learn ${l}.`;
    return "Ready for collaborative skill swaps on Swapifhy.";
};

export default function MatchMatrix() {
    const [matches, setMatches] = useState<any[]>([]);
    const [recommendations, setRecommendations] = useState<any[]>([]);
    const [conversations, setConversations] = useState<any[]>([]);
    const [mySkills, setMySkills] = useState<{ teach: string[]; learn: string[] }>({ teach: [], learn: [] });
    const [loading, setLoading] = useState(true);
    const [activeSwapId, setActiveSwapId] = useState<string | null>(null);
    const [currentUserId, setCurrentUserId] = useState<string>("");
    const [needsSkills, setNeedsSkills] = useState(false);
    const [bannerDismissed, setBannerDismissed] = useState(false);
    const [matchFilter, setMatchFilter] = useState<"all" | "mutual" | "teach_me" | "learn_from_me">("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [toastMsg, setToastMsg] = useState<string | null>(null);
    const router = useRouter();
    const hasFetched = useRef(false);

    const showToast = (msg: string) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg(prev => (prev === msg ? null : prev)), 3000);
    };

    useEffect(() => {
        if (hasFetched.current) return;

        const token = typeof window !== "undefined" ? localStorage.getItem("swapifhy_token") : null;
        if (!token) {
            router.push("/auth");
            return;
        }

        hasFetched.current = true;

        try {
            const user = JSON.parse(localStorage.getItem("swapifhy_user") || "{}");
            if (user.id) setCurrentUserId(user.id);
        } catch {
            // Ignore malformed JSON
        }

        const headers = { Authorization: `Bearer ${token}` };
        const fetchMatches = fetch(`${API_URL}/api/match/sync-matrix`, { headers })
            .then(r => {
                if (r.status === 401) {
                    router.push("/auth");
                    return {};
                }
                return r.json();
            })
            .catch(() => ({} as any));
        const fetchConvs = fetch(`${API_URL}/api/chat/conversations`, { headers })
            .then(r => r.json())
            .catch(() => ({} as any));

        Promise.all([fetchMatches, fetchConvs])
            .then(([matchData, chatData]: [any, any]) => {
                if (matchData.matches) setMatches(matchData.matches);
                if (matchData.recommendations) setRecommendations(matchData.recommendations);
                if (matchData.mySkills) setMySkills(matchData.mySkills);
                if (chatData.conversations) setConversations(chatData.conversations);
                if (matchData.hasSkills !== undefined) {
                    setNeedsSkills(!matchData.hasSkills);
                }
                setLoading(false);
            })
            .catch(() => setLoading(false));
    }, [router]);

    const mutualCount = useMemo(
        () => matches.filter(m => m.isPerfectMatch).length,
        [matches]
    );
    const teachMeCount = useMemo(
        () => matches.filter(m => (m.matchedTeachForYou?.length || 0) > 0).length,
        [matches]
    );
    const learnFromMeCount = useMemo(
        () => matches.filter(m => (m.matchedLearnFromYou?.length || 0) > 0).length,
        [matches]
    );

    const filteredMatches = useMemo(() => {
        let list = [...matches];
        if (matchFilter === "mutual") {
            list = list.filter(m => m.isPerfectMatch);
        } else if (matchFilter === "teach_me") {
            list = list.filter(m => (m.matchedTeachForYou?.length || 0) > 0);
        } else if (matchFilter === "learn_from_me") {
            list = list.filter(m => (m.matchedLearnFromYou?.length || 0) > 0);
        }

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            list = list.filter(
                m =>
                    m.name?.toLowerCase().includes(q) ||
                    m.headline?.toLowerCase().includes(q) ||
                    m.location?.toLowerCase().includes(q) ||
                    m.bio?.toLowerCase().includes(q) ||
                    (Array.isArray(m.teaching) && m.teaching.some((s: string) => s.toLowerCase().includes(q))) ||
                    (Array.isArray(m.learning) && m.learning.some((s: string) => s.toLowerCase().includes(q)))
            );
        }
        return list;
    }, [matches, matchFilter, searchQuery]);

    const categorizedRecommendations = useMemo(() => {
        const categories: Record<string, string[]> = {
            "Technology & Coding": ["python", "java", "c++", "react", "next", "node", "sql", "web", "coding", "software", "rust", "go", "js", "typescript"],
            "AI & Data Science": ["ai", "machine", "deep", "nlp", "neural", "data", "analytics", "ml"],
            "Design & Creative": ["ui", "ux", "figma", "design", "art", "photography", "video", "guitar", "music", "writing"],
            "Business & Languages": ["marketing", "finance", "spanish", "english", "french", "product", "business", "startup"]
        };

        const groups: Record<string, any[]> = {
            "Technology & Coding": [],
            "AI & Data Science": [],
            "Design & Creative": [],
            "Business & Languages": [],
            "Featured Community Mentors": []
        };

        recommendations.forEach(user => {
            if (user.id === currentUserId) return;
            const skills = [...(user.teaching || []), ...(user.teachingCategories || [])].map((s: string) => s.toLowerCase());

            let placed = false;
            for (const [cat, keywords] of Object.entries(categories)) {
                if (skills.some(s => keywords.some(k => s.includes(k)))) {
                    groups[cat].push(user);
                    placed = true;
                    break;
                }
            }
            if (!placed) groups["Featured Community Mentors"].push(user);
        });

        for (const key in groups) {
            groups[key].sort((a, b) => ((b.xp || 0) + (b.reputation || 0)) - ((a.xp || 0) + (a.reputation || 0)));
            groups[key] = groups[key].slice(0, 4);
        }

        return Object.entries(groups).filter(([, users]) => users.length > 0);
    }, [recommendations, currentUserId]);

    const handleFollow = async (followingId: string, isCurrentlyFollowing: boolean) => {
        haptic.light();
        const nextFollow = !isCurrentlyFollowing;
        // 0ms optimistic update
        setMatches(prev => prev.map(m => (m.id === followingId ? { ...m, isFollowing: nextFollow } : m)));
        setRecommendations(prev => prev.map(r => (r.id === followingId ? { ...r, isFollowing: nextFollow } : r)));
        showToast(nextFollow ? "Following ✓" : "Unfollowed");

        try {
            const token = localStorage.getItem("swapifhy_token");
            const method = isCurrentlyFollowing ? "DELETE" : "POST";
            const endpoint = isCurrentlyFollowing ? "/api/follow/sever" : "/api/follow/sync";
            const res = await fetch(`${API_URL}${endpoint}`, {
                method,
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ followingId })
            });
            if (!res.ok) throw new Error("Follow sync failed");
            window.dispatchEvent(new CustomEvent("swapifhy-sync-changed"));
        } catch (err) {
            console.error(err);
            setMatches(prev => prev.map(m => (m.id === followingId ? { ...m, isFollowing: isCurrentlyFollowing } : m)));
            setRecommendations(prev => prev.map(r => (r.id === followingId ? { ...r, isFollowing: isCurrentlyFollowing } : r)));
            showToast("Could not update follow");
        }
    };

    const handleSync = async (receiverId: string, partnerName?: string) => {
        haptic.medium();
        try {
            const token = localStorage.getItem("swapifhy_token");
            const res = await fetch(`${API_URL}/api/chat/sync`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ receiverId })
            });
            const data = await res.json();
            if (data.swapId) {
                setActiveSwapId(data.swapId);
                haptic.success();
                if (partnerName) showToast(`Swap chat opened with ${partnerName}!`);
            } else if (data.error) {
                showToast(data.error);
            }
        } catch (err) {
            console.error(err);
        }
    };

    const topScore = matches.length > 0 ? Math.max(...matches.map(m => m.compatibilityPct || 0)) : 0;

    return (
        <div className="w-full min-h-screen bg-slate-50/70 dark:bg-background relative overflow-x-clip px-3 sm:px-6 pt-[calc(4.75rem+env(safe-area-inset-top,0px))] sm:pt-24 pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] md:pb-24">
            <Head>
                <title>Smart Skill Matches - Swapifhy</title>
            </Head>

            {/* Floating Toast */}
            <AnimatePresence>
                {toastMsg && (
                    <motion.div
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:bottom-8 left-4 right-4 sm:left-auto sm:right-8 z-50 px-4 py-3 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs sm:text-sm font-bold shadow-xl flex items-center gap-2"
                    >
                        <Sparkles className="w-4 h-4 text-emerald-400 dark:text-emerald-600" />
                        <span>{toastMsg}</span>
                    </motion.div>
                )}
            </AnimatePresence>

            <div className="max-w-7xl mx-auto space-y-6 relative z-10">
                {/* HERO HEADER + SWAP DNA CARD */}
                <section className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 shadow-sm relative overflow-hidden">
                    <div className="absolute -top-20 -right-16 w-64 h-64 rounded-full bg-gradient-to-br from-emerald-400/20 via-cyan-400/15 to-indigo-400/15 blur-3xl pointer-events-none" />

                    <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                        <div className="space-y-3 max-w-2xl">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                    Live Match Engine
                                </span>
                                {mutualCount > 0 && (
                                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold">
                                        <HeartHandshake className="w-3.5 h-3.5" /> {mutualCount} Two-Way Swaps
                                    </span>
                                )}
                            </div>

                            <h1 className="text-3xl sm:text-4xl font-heading font-black text-slate-900 dark:text-white tracking-tight">
                                Your{" "}
                                <span className="bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 bg-clip-text text-transparent">
                                    Skill Matches
                                </span>
                            </h1>
                            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
                                Curated peers paired cleanly by what you teach and what you&apos;re eager to master next.
                            </p>

                            {/* User's Swap DNA Skill Strip */}
                            {!loading && (
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Your DNA:</span>
                                    {mySkills.teach.map((sk, idx) => (
                                        <span key={`t-${idx}`} className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-[11px] font-bold">
                                            Teach: {sk}
                                        </span>
                                    ))}
                                    {mySkills.learn.map((sk, idx) => (
                                        <span key={`l-${idx}`} className="px-2.5 py-0.5 rounded-full bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-500/30 text-[11px] font-bold">
                                            Learn: {sk}
                                        </span>
                                    ))}
                                    <Link
                                        href="/profile?edit=1"
                                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-[11px] font-bold hover:text-cyan-600 transition-colors"
                                    >
                                        <SlidersHorizontal className="w-3 h-3" /> Tune Skills
                                    </Link>
                                </div>
                            )}
                        </div>

                        {/* 4 Real Telemetry Tiles */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5 shrink-0">
                            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 min-w-[130px]">
                                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Skill Matches</p>
                                <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5">{matches.length}</p>
                            </div>
                            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 min-w-[130px]">
                                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Mutual Swaps</p>
                                <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">{mutualCount}</p>
                            </div>
                            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 min-w-[130px]">
                                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Teachers For You</p>
                                <p className="text-xl font-black text-cyan-600 dark:text-cyan-400 mt-0.5">{teachMeCount}</p>
                            </div>
                            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 min-w-[130px]">
                                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Active Chats</p>
                                <p className="text-xl font-black text-indigo-600 dark:text-indigo-400 mt-0.5">{conversations.length}</p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* MISSING SKILLS BANNER */}
                {needsSkills && !bannerDismissed && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-cyan-50 via-teal-50 to-emerald-50 dark:from-cyan-500/15 dark:to-emerald-500/15 border border-cyan-200 dark:border-cyan-500/30">
                        <div className="flex items-center gap-3">
                            <Sparkles className="w-5 h-5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                Add skills you can teach and want to learn so Swapifhy can unlock tailored 2-way matches for you!
                            </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => router.push("/profile?edit=1")}
                                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition cursor-pointer"
                            >
                                Add My Skills
                            </button>
                            <button
                                type="button"
                                onClick={() => setBannerDismissed(true)}
                                className="p-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                                aria-label="Dismiss"
                            >
                                ✕
                            </button>
                        </div>
                    </div>
                )}

                {/* MAIN GRID: MATCHES + SIDEBAR */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* LEFT: MATCHES + RECOMMENDATIONS */}
                    <div className="lg:col-span-8 space-y-6">
                        {/* Filter Tabs & Quick Search */}
                        {!loading && (
                            <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 p-3.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex flex-wrap gap-1.5">
                                    {([
                                        { id: "all", label: "All Matches", count: matches.length },
                                        { id: "mutual", label: "Mutual", count: mutualCount },
                                        { id: "teach_me", label: "Teach Me", count: teachMeCount },
                                        { id: "learn_from_me", label: "Need Me", count: learnFromMeCount }
                                    ] as const).map(tab => (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => {
                                                haptic.light();
                                                setMatchFilter(tab.id);
                                            }}
                                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                                                matchFilter === tab.id
                                                    ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs"
                                                    : "bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70"
                                            }`}
                                        >
                                            <span>{tab.label}</span>
                                            <span className={`px-1.5 py-0.2 rounded-md text-[10px] ${matchFilter === tab.id ? "bg-white/20 text-white dark:bg-slate-200 dark:text-slate-900" : "bg-white dark:bg-slate-800 text-slate-500"}`}>
                                                {tab.count}
                                            </span>
                                        </button>
                                    ))}
                                </div>

                                <div className="relative w-full sm:w-56">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                                    <input
                                        type="text"
                                        placeholder="Filter matches..."
                                        value={searchQuery}
                                        onChange={e => setSearchQuery(e.target.value)}
                                        className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white py-2 pl-8 pr-3 rounded-xl outline-none focus:border-cyan-500"
                                    />
                                </div>
                            </div>
                        )}

                        {/* Matches Cards Grid */}
                        {loading ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 animate-pulse">
                                {[1, 2, 3, 4].map(i => (
                                    <div key={i} className="h-80 rounded-3xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-white/10" />
                                ))}
                            </div>
                        ) : filteredMatches.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                {filteredMatches.map((m, i) => {
                                    const theme = getCoverTheme(m.coverTheme);
                                    const coverImg = resolveMediaUrl(m.coverImageUrl) || theme.imageUrl;
                                    const av = resolveMediaUrl(m.avatarUrl);
                                    const matchTeach = Array.isArray(m.matchedTeachForYou) ? m.matchedTeachForYou : [];
                                    const matchLearn = Array.isArray(m.matchedLearnFromYou) ? m.matchedLearnFromYou : [];

                                    return (
                                        <motion.div
                                            key={m.id || i}
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: Math.min(i * 0.04, 0.25) }}
                                            whileHover={{ y: -3 }}
                                            className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/10 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col group"
                                        >
                                            {/* Themed Card Header Banner */}
                                            <div className={`relative h-18 bg-gradient-to-r ${theme.gradient} overflow-hidden`}>
                                                {coverImg && <img src={coverImg} alt="" className="w-full h-full object-cover opacity-85" />}
                                                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/35 to-transparent" />

                                                {m.isOnline && (
                                                    <span className="absolute top-2.5 left-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-bold">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> Online
                                                    </span>
                                                )}

                                                {m.compatibilityPct > 0 && (
                                                    <span
                                                        className={`absolute top-2.5 right-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold text-white shadow-sm ${
                                                            m.isPerfectMatch
                                                                ? "bg-gradient-to-r from-emerald-500 to-teal-600"
                                                                : "bg-gradient-to-r from-cyan-500 to-indigo-600"
                                                        }`}
                                                    >
                                                        {m.isPerfectMatch ? "⚡" : "✨"} {m.compatibilityPct}% {m.isPerfectMatch ? "Mutual Swap" : "Skill Match"}
                                                    </span>
                                                )}
                                            </div>

                                            <div className="px-5 pb-5 flex-1 flex flex-col">
                                                {/* Avatar + Social Icons */}
                                                <div className="flex items-end justify-between -mt-8 mb-3 relative z-10">
                                                    <Link
                                                        href={`/profile?id=${m.id}`}
                                                        className={`w-16 h-16 rounded-2xl ring-4 ring-white dark:ring-slate-900 bg-gradient-to-br ${getAvatarGradient(m.name)} text-white text-2xl font-black flex items-center justify-center overflow-hidden shadow-md group-hover:scale-105 transition-transform`}
                                                    >
                                                        {av ? <img src={av} alt={m.name} className="w-full h-full object-cover" /> : m.name?.[0]?.toUpperCase() || "S"}
                                                    </Link>

                                                    <div className="flex items-center gap-1.5 pt-8">
                                                        {m.currentStreak > 0 && (
                                                            <span className="px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-500/15 text-orange-600 dark:text-orange-300 text-[10px] font-bold inline-flex items-center gap-0.5">
                                                                <Flame className="w-3 h-3" /> {m.currentStreak}d
                                                            </span>
                                                        )}
                                                        {m.github && (
                                                            <a href={m.github.startsWith("http") ? m.github : `https://${m.github}`} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 text-slate-500 hover:text-slate-900 dark:hover:text-white">
                                                                <Github className="w-3.5 h-3.5" />
                                                            </a>
                                                        )}
                                                        {m.linkedin && (
                                                            <a href={m.linkedin.startsWith("http") ? m.linkedin : `https://${m.linkedin}`} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-lg bg-sky-50 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400">
                                                                <Linkedin className="w-3.5 h-3.5" />
                                                            </a>
                                                        )}
                                                        {m.instagram && (
                                                            <a href={m.instagram.startsWith("http") ? m.instagram : `https://instagram.com/${m.instagram.replace("@", "")}`} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-lg bg-pink-50 dark:bg-pink-500/10 text-pink-600 dark:text-pink-400">
                                                                <Instagram className="w-3.5 h-3.5" />
                                                            </a>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Name & Headline */}
                                                <Link href={`/profile?id=${m.id}`} className="block">
                                                    <h3 className="text-lg font-extrabold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate">
                                                        {m.name}
                                                    </h3>
                                                </Link>
                                                <div className="flex flex-wrap items-center gap-x-3 text-xs text-slate-500 dark:text-slate-400 mb-2">
                                                    {m.headline?.trim() && <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">{m.headline}</span>}
                                                    {m.location?.trim() && (
                                                        <span className="inline-flex items-center gap-1 text-[11px]">
                                                            <MapPin className="w-3 h-3 text-rose-500" /> {m.location}
                                                        </span>
                                                    )}
                                                </div>

                                                <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 line-clamp-2 mb-4">
                                                    {buildMatchBio(m)}
                                                </p>

                                                {/* Why You Matched Breakdown Box */}
                                                {(matchTeach.length > 0 || matchLearn.length > 0) && (
                                                    <div className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-50/80 via-teal-50/50 to-cyan-50/80 dark:from-emerald-500/10 dark:to-cyan-500/10 border border-emerald-200/80 dark:border-emerald-500/25 space-y-2.5 mb-4">
                                                        {matchTeach.length > 0 && (
                                                            <div>
                                                                <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 mb-1">
                                                                    Can Teach You
                                                                </p>
                                                                <div className="flex flex-wrap gap-1.5">
                                                                    {matchTeach.map((s: string, idx: number) => (
                                                                        <span key={idx} className="px-2.5 py-0.5 rounded-full bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-[11px] font-bold">
                                                                            {s}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}
                                                        {matchLearn.length > 0 && (
                                                            <div>
                                                                <p className="text-[10px] font-extrabold uppercase tracking-wider text-violet-700 dark:text-violet-300 mb-1">
                                                                    Wants to Learn From You
                                                                </p>
                                                                <div className="flex flex-wrap gap-1.5">
                                                                    {matchLearn.map((s: string, idx: number) => (
                                                                        <span key={idx} className="px-2.5 py-0.5 rounded-full bg-white dark:bg-slate-900 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-500/30 text-[11px] font-bold">
                                                                            {s}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                {/* All Teaching Skills Preview */}
                                                {m.teaching?.length > 0 && (
                                                    <div className="flex flex-wrap gap-1.5 mb-4 flex-1 content-start">
                                                        {m.teaching.slice(0, 3).map((s: string, j: number) => (
                                                            <span key={j} className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getSkillBadgeColor(s)}`}>
                                                                {s}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}

                                                {/* Card Actions */}
                                                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-white/5 mt-auto">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleFollow(m.id, m.isFollowing)}
                                                        className={`py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                                                            m.isFollowing
                                                                ? "bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-white border-slate-200 dark:border-white/15"
                                                                : "bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-cyan-400"
                                                        }`}
                                                    >
                                                        {m.isFollowing ? "Following" : "Follow"}
                                                    </button>
                                                    <Link
                                                        href={`/profile?id=${m.id}`}
                                                        className="py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-800 dark:text-white text-xs font-bold text-center hover:bg-slate-200/80 transition-colors"
                                                    >
                                                        Profile
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSync(m.id, m.name)}
                                                        className="py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-bold shadow-sm hover:opacity-95 flex items-center justify-center gap-1 cursor-pointer"
                                                    >
                                                        Swap <MessageSquare className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        </motion.div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-12 text-center space-y-3">
                                <Sparkles className="w-10 h-10 text-emerald-500 mx-auto" />
                                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">No Direct Matches in This Filter</h3>
                                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                                    Add more skills you want to learn or explore recommended mentors below!
                                </p>
                                <div className="flex flex-wrap justify-center gap-2 pt-1">
                                    <Link href="/profile?edit=1" className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold">
                                        Add Skills
                                    </Link>
                                    <Link href="/explore" className="px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                                        Browse All Peers
                                    </Link>
                                </div>
                            </div>
                        )}

                        {/* CATEGORIZED MENTOR RECOMMENDATIONS (POPULATED!) */}
                        {categorizedRecommendations.length > 0 && (
                            <section className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 shadow-sm space-y-6">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div>
                                        <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                            <Award className="w-5 h-5 text-amber-500" /> Recommended Mentors to Discover
                                        </h2>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            High-XP & active teachers across popular Swapifhy domains
                                        </p>
                                    </div>
                                    <Link href="/explore" className="inline-flex items-center gap-1 text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline">
                                        Explore All <ArrowRight className="w-3.5 h-3.5" />
                                    </Link>
                                </div>

                                <div className="space-y-6">
                                    {categorizedRecommendations.map(([category, users]) => (
                                        <div key={category} className="space-y-3">
                                            <div className="flex items-center gap-2.5">
                                                <Sparkles className="w-4 h-4 text-emerald-500" />
                                                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                                                    {category}
                                                </h3>
                                                <div className="h-[1px] flex-1 bg-slate-200/80 dark:bg-white/10" />
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                {users.map((user: any, idx: number) => {
                                                    const av = resolveMediaUrl(user.avatarUrl);
                                                    return (
                                                        <div
                                                            key={user.id || idx}
                                                            className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 hover:border-emerald-400/60 transition-all flex items-center justify-between gap-3 group"
                                                        >
                                                            <Link href={`/profile?id=${user.id}`} className="flex items-center gap-3 min-w-0">
                                                                <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${getAvatarGradient(user.name)} text-white font-bold flex items-center justify-center overflow-hidden shrink-0`}>
                                                                    {av ? (
                                                                        <img src={av} alt={user.name} className="w-full h-full object-cover" />
                                                                    ) : (
                                                                        user.name?.[0]?.toUpperCase() || "U"
                                                                    )}
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-emerald-600 transition-colors">
                                                                        {user.name}
                                                                    </p>
                                                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                                                        {user.teaching?.slice(0, 3).join(", ") || "Peer Mentor"}
                                                                    </p>
                                                                </div>
                                                            </Link>

                                                            <button
                                                                type="button"
                                                                onClick={() => handleSync(user.id, user.name)}
                                                                title={`Start swap chat with ${user.name}`}
                                                                className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center hover:bg-emerald-500 hover:text-white transition-all shrink-0 cursor-pointer"
                                                            >
                                                                <Zap className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        )}
                    </div>

                    {/* RIGHT SIDEBAR: ACTIVE CHATS & MATCH READINESS */}
                    <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
                        <div className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/10 p-5 shadow-sm space-y-4">
                            <div className="flex items-center justify-between">
                                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                    <MessageSquare className="w-4 h-4 text-cyan-500" /> Active Swap Chats
                                </h2>
                                <span className="px-2 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-[11px] font-bold">
                                    {conversations.length}
                                </span>
                            </div>

                            {conversations.length > 0 ? (
                                <div className="space-y-2.5">
                                    {conversations.map((conv, idx) => {
                                        const partnerAv = resolveMediaUrl(conv.partnerAvatar);
                                        return (
                                            <button
                                                type="button"
                                                key={conv.swapId || idx}
                                                onClick={() => {
                                                    haptic.light();
                                                    setActiveSwapId(conv.swapId);
                                                }}
                                                className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 hover:border-cyan-400 transition-all flex items-center gap-3 text-left cursor-pointer group"
                                            >
                                                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${getAvatarGradient(conv.partnerName)} text-white font-bold flex items-center justify-center overflow-hidden shrink-0`}>
                                                    {partnerAv ? (
                                                        <img src={partnerAv} alt={conv.partnerName || "Partner"} className="w-full h-full object-cover" />
                                                    ) : (
                                                        conv.partnerName?.[0]?.toUpperCase() || "U"
                                                    )}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-cyan-600 transition-colors">
                                                        {conv.partnerName}
                                                    </h4>
                                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                                        {conv.lastMessage || "Open swap conversation"}
                                                    </p>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="p-6 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-dashed border-slate-200 dark:border-white/10 text-center space-y-2">
                                    <MessageSquare className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600" />
                                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">No active chats yet</p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        Click &ldquo;Swap&rdquo; on any match card or recommended mentor to launch a 1-on-1 chat.
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Match Engine Strength Box */}
                        <div className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/10 p-5 shadow-sm space-y-4">
                            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                <Repeat2 className="w-4 h-4 text-emerald-500" /> Match Engine Summary
                            </h3>
                            <div className="space-y-2.5 text-xs">
                                <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-white/5">
                                    <span className="text-slate-500 dark:text-slate-400">Top Compatibility</span>
                                    <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                                        {topScore > 0 ? `${topScore}%` : "Ready"}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-white/5">
                                    <span className="text-slate-500 dark:text-slate-400">Your Skills Listed</span>
                                    <span className="font-bold text-slate-900 dark:text-white">
                                        {mySkills.teach.length} teach · {mySkills.learn.length} learn
                                    </span>
                                </div>
                                <div className="flex items-center justify-between py-1">
                                    <span className="text-slate-500 dark:text-slate-400">Mentors to Discover</span>
                                    <span className="font-bold text-slate-900 dark:text-white">{recommendations.length}</span>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <Link
                                    href="/profile?edit=1"
                                    className="py-2 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-800 dark:text-white text-xs font-bold text-center hover:bg-slate-200/80 transition-colors"
                                >
                                    Add More Skills
                                </Link>
                                <Link
                                    href="/explore"
                                    className="py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold text-center hover:opacity-90 transition-opacity"
                                >
                                    Explore Hub
                                </Link>
                            </div>
                        </div>
                    </aside>
                </div>
            </div>

            {activeSwapId && (
                <ChatPanel
                    swapId={activeSwapId}
                    currentUserId={currentUserId || undefined}
                    onClose={() => setActiveSwapId(null)}
                />
            )}
        </div>
    );
}
