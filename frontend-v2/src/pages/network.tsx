import React, { useState, useEffect, useCallback, useMemo } from "react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { motion, AnimatePresence } from "framer-motion";
import {
    Users, UserPlus, UserCheck, MessageSquare, Search, Sparkles,
    Check, X, MapPin, Award, Flame, Share2, Compass, HeartHandshake,
    ArrowRight, Inbox
} from "lucide-react";
import { API_URL } from "../lib/api";
import { haptic } from "../lib/haptics";
import { getCoverTheme, resolveMediaUrl, getSkillBadgeColor } from "../lib/profileThemes";
import { ChatPanel } from "../components/ChatPanel";

const AVATAR_GRADIENTS = [
    "from-cyan-500 to-blue-600",
    "from-emerald-500 to-teal-600",
    "from-violet-500 to-indigo-600",
    "from-rose-500 to-pink-600",
    "from-amber-500 to-orange-600"
];

const getAvatarGradient = (name?: string) => {
    const code = (name || "S").charCodeAt(0);
    return AVATAR_GRADIENTS[code % AVATAR_GRADIENTS.length];
};

const summarizeMember = (node: any) => {
    if (node.bio && node.bio.trim() && !/^bio pending|^no (manual|professional)/i.test(node.bio.trim())) {
        return node.bio.trim();
    }
    const teach = Array.isArray(node.teaching) && node.teaching.length ? node.teaching.slice(0, 2).join(" & ") : "";
    const learn = Array.isArray(node.learning) && node.learning.length ? node.learning.slice(0, 2).join(" & ") : "";
    if (teach && learn) return `Shares ${teach} · Exploring ${learn}`;
    if (teach) return `Mentoring in ${teach}`;
    if (learn) return `Learning ${learn}`;
    return "Swapifhy Community Peer";
};

export default function SwapNetwork() {
    const [view, setView] = useState<"FOLLOWING" | "FOLLOWERS" | "MUTUAL">("FOLLOWING");
    const [followingNodes, setFollowingNodes] = useState<any[] | null>(null);
    const [followerNodes, setFollowerNodes] = useState<any[] | null>(null);
    const [pendingInvites, setPendingInvites] = useState<any[]>([]);
    const [recommendations, setRecommendations] = useState<any[]>([]);
    const [dismissedRecIds, setDismissedRecIds] = useState<string[]>([]);
    const [stats, setStats] = useState({
        followerCount: 0,
        followingCount: 0,
        mutualCount: 0,
        pendingInvitesCount: 0
    });
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");

    // Chat States
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [activeSwapId, setActiveSwapId] = useState<string | null>(null);
    const [currentUserId, setCurrentUserId] = useState<string>("");
    const [copiedLink, setCopiedLink] = useState(false);
    const [toastMsg, setToastMsg] = useState<string | null>(null);

    const router = useRouter();

    const showToast = useCallback((msg: string) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg(prev => (prev === msg ? null : prev)), 3000);
    }, []);

    const fetchNodesForView = useCallback(async (targetView: "FOLLOWING" | "FOLLOWERS" | "MUTUAL", force = false) => {
        const token = localStorage.getItem("swapifhy_token");
        if (!token) {
            router.push("/auth");
            return;
        }
        const needFollowing = targetView === "FOLLOWING" || targetView === "MUTUAL";
        if (needFollowing && followingNodes !== null && !force) return;
        if (targetView === "FOLLOWERS" && followerNodes !== null && !force) return;

        try {
            const endpoint = needFollowing ? "/api/follow/following" : "/api/follow/cloud";
            const res = await fetch(`${API_URL}${endpoint}`, { headers: { Authorization: `Bearer ${token}` } });
            const data = await res.json();
            if (res.ok) {
                if (needFollowing) {
                    setFollowingNodes(data.following || []);
                } else {
                    setFollowerNodes(data.followers || []);
                }
            }
        } catch (error) {
            console.error("Network sync failed", error);
        }
    }, [router, followingNodes, followerNodes]);

    const loadOverview = useCallback(async () => {
        const token = localStorage.getItem("swapifhy_token");
        if (!token) {
            router.push("/auth");
            return;
        }
        try {
            const headers = { Authorization: `Bearer ${token}` };
            const [overviewRes, followingRes, followersRes] = await Promise.all([
                fetch(`${API_URL}/api/follow/network-overview`, { headers, cache: "no-store" }),
                fetch(`${API_URL}/api/follow/following`, { headers, cache: "no-store" }),
                fetch(`${API_URL}/api/follow/cloud`, { headers, cache: "no-store" })
            ]);

            if (overviewRes.status === 401) {
                router.push("/auth");
                return;
            }

            const [overviewJson, followingJson, followersJson]: [any, any, any] = await Promise.all([
                overviewRes.json().catch(() => ({})),
                followingRes.json().catch(() => ({})),
                followersRes.json().catch(() => ({}))
            ]);

            if (overviewJson.stats) setStats(overviewJson.stats);
            if (Array.isArray(overviewJson.pendingSwapInvites)) setPendingInvites(overviewJson.pendingSwapInvites);
            if (Array.isArray(overviewJson.peopleYouMayKnow)) setRecommendations(overviewJson.peopleYouMayKnow);
            if (Array.isArray(followingJson.following)) setFollowingNodes(followingJson.following);
            if (Array.isArray(followersJson.followers)) setFollowerNodes(followersJson.followers);
        } catch (err) {
            console.error("Network overview failed", err);
        } finally {
            setLoading(false);
        }
    }, [router]);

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
        loadOverview();
    }, [router, loadOverview]);

    const visibleNodes = useMemo(() => {
        let base: any[] = [];
        if (view === "FOLLOWING") base = followingNodes || [];
        else if (view === "FOLLOWERS") base = followerNodes || [];
        else base = (followingNodes || []).filter(n => n.isMutual);

        const q = searchQuery.toLowerCase().trim();
        if (!q) return base;
        return base.filter(
            n =>
                n.name?.toLowerCase().includes(q) ||
                n.headline?.toLowerCase().includes(q) ||
                n.bio?.toLowerCase().includes(q) ||
                (Array.isArray(n.teaching) && n.teaching.some((s: string) => s.toLowerCase().includes(q))) ||
                (Array.isArray(n.learning) && n.learning.some((s: string) => s.toLowerCase().includes(q)))
        );
    }, [view, followingNodes, followerNodes, searchQuery]);

    const visibleRecommendations = useMemo(
        () => recommendations.filter(r => !dismissedRecIds.includes(r.id)),
        [recommendations, dismissedRecIds]
    );

    const handleFollow = async (member: any) => {
        haptic.medium();
        const prevFollowers = followerNodes ? [...followerNodes] : null;
        const prevFollowing = followingNodes ? [...followingNodes] : null;
        const prevRecs = [...recommendations];
        const prevStats = { ...stats };

        // 0ms optimistic UI updates
        const isAlreadyMutual = Boolean(member.followsMe || (followerNodes && followerNodes.some(n => n.id === member.id)));
        setFollowerNodes(prev => (prev ? prev.map(n => (n.id === member.id ? { ...n, isFollowingBack: true } : n)) : prev));
        setFollowingNodes(prev => (prev && !prev.some(n => n.id === member.id) ? [{ ...member, isMutual: isAlreadyMutual }, ...prev] : prev));
        setRecommendations(prev => prev.filter(r => r.id !== member.id));
        setStats(s => ({
            ...s,
            followingCount: s.followingCount + 1,
            mutualCount: isAlreadyMutual ? s.mutualCount + 1 : s.mutualCount
        }));
        haptic.success();
        showToast(`Following ${member.name}!`);

        try {
            const token = localStorage.getItem("swapifhy_token");
            const res = await fetch(`${API_URL}/api/follow/sync`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ followingId: member.id })
            });
            if (!res.ok) throw new Error("Follow failed");
            window.dispatchEvent(new CustomEvent("swapifhy-sync-changed"));
        } catch (err) {
            console.error("Follow failed", err);
            setFollowerNodes(prevFollowers);
            setFollowingNodes(prevFollowing);
            setRecommendations(prevRecs);
            setStats(prevStats);
            showToast("Could not connect — please try again");
        }
    };

    const handleUnfollow = async (targetId: string, name?: string) => {
        haptic.light();
        const prevFollowers = followerNodes ? [...followerNodes] : null;
        const prevFollowing = followingNodes ? [...followingNodes] : null;
        const prevStats = { ...stats };
        const wasMutual = followingNodes?.find(n => n.id === targetId)?.isMutual;

        // 0ms optimistic removal
        setFollowingNodes(prev => (prev ? prev.filter(n => n.id !== targetId) : []));
        setFollowerNodes(prev => (prev ? prev.map(n => (n.id === targetId ? { ...n, isFollowingBack: false } : n)) : prev));
        setStats(s => ({
            ...s,
            followingCount: Math.max(0, s.followingCount - 1),
            mutualCount: wasMutual ? Math.max(0, s.mutualCount - 1) : s.mutualCount
        }));
        showToast(name ? `Unfollowed ${name}` : "Connection removed");

        try {
            const token = localStorage.getItem("swapifhy_token");
            const res = await fetch(`${API_URL}/api/follow/sever`, {
                method: "DELETE",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ followingId: targetId })
            });
            if (!res.ok) throw new Error("Unfollow failed");
            window.dispatchEvent(new CustomEvent("swapifhy-sync-changed"));
        } catch (error) {
            console.error("Failed to sever node", error);
            setFollowerNodes(prevFollowers);
            setFollowingNodes(prevFollowing);
            setStats(prevStats);
            showToast("Failed to remove connection");
        }
    };

    const handleAcceptSwapInvite = async (swapId: string, proposerName: string) => {
        haptic.medium();
        const prevInvites = [...pendingInvites];
        const prevStats = { ...stats };
        setPendingInvites(prev => prev.filter(i => i.swapId !== swapId));
        setStats(s => ({ ...s, pendingInvitesCount: Math.max(0, s.pendingInvitesCount - 1) }));
        haptic.success();
        showToast(`Accepted swap with ${proposerName}! (+50 XP)`);

        try {
            const token = localStorage.getItem("swapifhy_token");
            const res = await fetch(`${API_URL}/api/mentorships/${swapId}/accept`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (!res.ok) throw new Error("Accept failed");
            window.dispatchEvent(new CustomEvent("swapifhy-sync-changed"));
        } catch (err) {
            console.error("Accept invite failed", err);
            setPendingInvites(prevInvites);
            setStats(prevStats);
            showToast("Could not accept invite");
        }
    };

    const handleDismissSwapInvite = async (swapId: string, proposerName: string) => {
        haptic.light();
        const prevInvites = [...pendingInvites];
        const prevStats = { ...stats };
        setPendingInvites(prev => prev.filter(i => i.swapId !== swapId));
        setStats(s => ({ ...s, pendingInvitesCount: Math.max(0, s.pendingInvitesCount - 1) }));
        showToast(`Removed invitation from ${proposerName}`);

        try {
            const token = localStorage.getItem("swapifhy_token");
            const res = await fetch(`${API_URL}/api/chat/swap/${swapId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (!res.ok) throw new Error("Dismiss failed");
            window.dispatchEvent(new CustomEvent("swapifhy-sync-changed"));
        } catch (err) {
            console.error("Dismiss invite failed", err);
            setPendingInvites(prevInvites);
            setStats(prevStats);
        }
    };

    const handleInitiateSync = async (receiverId: string) => {
        haptic.light();
        const token = localStorage.getItem("swapifhy_token");
        try {
            const res = await fetch(`${API_URL}/api/chat/sync`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ receiverId })
            });
            const data = await res.json();
            if (res.ok && data.swapId) {
                setActiveSwapId(data.swapId);
                setIsChatOpen(true);
            }
        } catch (error) {
            console.error("Sync initiation failed", error);
        }
    };

    const handleCopyProfileUrl = async () => {
        if (!currentUserId || typeof window === "undefined") return;
        const url = `${window.location.origin}/profile?id=${currentUserId}`;
        try {
            await navigator.clipboard.writeText(url);
            setCopiedLink(true);
            haptic.success();
            showToast("Visitor profile link copied!");
            setTimeout(() => setCopiedLink(false), 2500);
        } catch {
            showToast(url);
        }
    };

    return (
        <div className="w-full min-h-screen bg-slate-50/70 dark:bg-background relative overflow-x-clip px-3 sm:px-6 pt-[calc(4.75rem+env(safe-area-inset-top,0px))] sm:pt-24 pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] md:pb-24">
            <Head>
                <title>My Network - Swapifhy</title>
            </Head>

            {/* Toast Banner */}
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
                {/* TOP HEADER */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                        <h1 className="text-3xl sm:text-4xl font-heading font-black text-slate-900 dark:text-white tracking-tight">
                            My{" "}
                            <span className="bg-gradient-to-r from-cyan-500 via-teal-500 to-indigo-600 bg-clip-text text-transparent">
                                Network
                            </span>
                        </h1>
                        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-1">
                            Grow your skill-exchange circle, manage invitations, and connect with recommended peers.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href="/profile"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-cyan-400 transition-colors shadow-xs"
                        >
                            Visitor Profile
                        </Link>
                        <Link
                            href="/explore"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-xs font-bold shadow-md shadow-cyan-500/20 hover:opacity-95"
                        >
                            <Compass className="w-3.5 h-3.5" /> Discover Peers
                        </Link>
                    </div>
                </div>

                {/* LINKEDIN TWO-COLUMN NETWORK HUB */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* LEFT SIDEBAR: MANAGE MY NETWORK */}
                    <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
                        <div className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/10 shadow-sm overflow-hidden">
                            <div className="px-5 py-4 border-b border-slate-100 dark:border-white/5">
                                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">Manage my network</h2>
                            </div>
                            <div className="divide-y divide-slate-100 dark:divide-white/5 text-sm">
                                <button
                                    type="button"
                                    onClick={() => {
                                        haptic.light();
                                        setView("MUTUAL");
                                        fetchNodesForView("MUTUAL");
                                    }}
                                    className={`w-full px-5 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors cursor-pointer ${
                                        view === "MUTUAL" ? "bg-cyan-50/60 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 font-bold" : "text-slate-700 dark:text-slate-200"
                                    }`}
                                >
                                    <span className="flex items-center gap-3 text-xs sm:text-sm font-semibold">
                                        <HeartHandshake className="w-4 h-4 text-emerald-500" /> Mutual Connections
                                    </span>
                                    <span className="font-extrabold text-xs sm:text-sm">{stats.mutualCount}</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        haptic.light();
                                        setView("FOLLOWING");
                                        fetchNodesForView("FOLLOWING");
                                    }}
                                    className={`w-full px-5 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors cursor-pointer ${
                                        view === "FOLLOWING" ? "bg-cyan-50/60 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 font-bold" : "text-slate-700 dark:text-slate-200"
                                    }`}
                                >
                                    <span className="flex items-center gap-3 text-xs sm:text-sm font-semibold">
                                        <UserCheck className="w-4 h-4 text-cyan-500" /> People I Follow
                                    </span>
                                    <span className="font-extrabold text-xs sm:text-sm">{stats.followingCount}</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        haptic.light();
                                        setView("FOLLOWERS");
                                        fetchNodesForView("FOLLOWERS");
                                    }}
                                    className={`w-full px-5 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors cursor-pointer ${
                                        view === "FOLLOWERS" ? "bg-cyan-50/60 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 font-bold" : "text-slate-700 dark:text-slate-200"
                                    }`}
                                >
                                    <span className="flex items-center gap-3 text-xs sm:text-sm font-semibold">
                                        <Users className="w-4 h-4 text-indigo-500" /> Followers
                                    </span>
                                    <span className="font-extrabold text-xs sm:text-sm">{stats.followerCount}</span>
                                </button>

                                <a
                                    href="#invitations"
                                    className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors text-slate-700 dark:text-slate-200"
                                >
                                    <span className="flex items-center gap-3 text-xs sm:text-sm font-semibold">
                                        <Inbox className="w-4 h-4 text-amber-500" /> Swap Invitations
                                    </span>
                                    <span className={`px-2 py-0.5 rounded-full text-xs font-extrabold ${
                                        pendingInvites.length > 0
                                            ? "bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300"
                                            : "text-slate-400"
                                    }`}>
                                        {pendingInvites.length}
                                    </span>
                                </a>
                            </div>
                        </div>

                        {/* Share & Grow Card */}
                        <div className="rounded-3xl bg-gradient-to-br from-cyan-50 via-white to-indigo-50 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/50 border border-cyan-200/70 dark:border-white/10 p-5 shadow-sm space-y-3">
                            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                <Sparkles className="w-4 h-4 text-cyan-500" /> Grow Your Circle
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                Share your Swapifhy visitor profile with peers or check your personalized 2-way skill matches.
                            </p>
                            <div className="grid grid-cols-2 gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={handleCopyProfileUrl}
                                    className="py-2 px-3 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 text-xs font-bold text-slate-800 dark:text-white hover:border-cyan-400 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Share2 className="w-3.5 h-3.5 text-cyan-500" />}
                                    {copiedLink ? "Copied!" : "Share Profile"}
                                </button>
                                <Link
                                    href="/matches"
                                    className="py-2 px-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold text-center hover:opacity-90"
                                >
                                    View Matches
                                </Link>
                            </div>
                        </div>
                    </aside>

                    {/* RIGHT MAIN COLUMN */}
                    <div className="lg:col-span-8 space-y-6">
                        {/* 1. LINKEDIN-STYLE INVITATIONS SECTION */}
                        <section id="invitations" className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/10 p-5 shadow-sm space-y-3.5">
                            <div className="flex items-center justify-between">
                                <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                    <Inbox className="w-4 h-4 text-amber-500" />
                                    Swap Invitations ({pendingInvites.length})
                                </h2>
                                <Link href="/progress#swap-requests" className="text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline inline-flex items-center gap-1">
                                    Manage all <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>

                            {pendingInvites.length > 0 ? (
                                <div className="divide-y divide-slate-100 dark:divide-white/5">
                                    {pendingInvites.map(inv => {
                                        const p = inv.proposer;
                                        const av = resolveMediaUrl(p?.avatarUrl);
                                        return (
                                            <div key={inv.swapId} className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                <Link href={`/profile?id=${p?.id}`} className="flex items-center gap-3 min-w-0 group">
                                                    <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${getAvatarGradient(p?.name)} text-white font-bold flex items-center justify-center overflow-hidden shrink-0`}>
                                                        {av ? <img src={av} alt={p?.name} className="w-full h-full object-cover" /> : p?.name?.[0]?.toUpperCase() || "S"}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-cyan-600 truncate">
                                                            {p?.name}
                                                        </p>
                                                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                                            {p?.headline?.trim() || summarizeMember(p)}
                                                        </p>
                                                    </div>
                                                </Link>

                                                <div className="flex items-center gap-2 shrink-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDismissSwapInvite(inv.swapId, p.name)}
                                                        className="px-3 py-2 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-500 hover:text-rose-500 text-xs font-bold cursor-pointer"
                                                    >
                                                        Ignore
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleInitiateSync(p.id)}
                                                        className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-200 dark:hover:bg-white/15 cursor-pointer"
                                                    >
                                                        Chat
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleAcceptSwapInvite(inv.swapId, p.name)}
                                                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-bold shadow-sm hover:opacity-95 cursor-pointer inline-flex items-center gap-1"
                                                    >
                                                        <Check className="w-3.5 h-3.5" /> Accept
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    No pending swap invitations right now — discover skilled peers below to start a connection.
                                </p>
                            )}
                        </section>

                        {/* 2. YOUR CONNECTIONS / FOLLOWING / FOLLOWERS MANAGER */}
                        <section className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/10 p-5 shadow-sm space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex flex-wrap gap-1.5 bg-slate-100 dark:bg-white/5 p-1 rounded-2xl border border-slate-200/70 dark:border-white/10">
                                    {([
                                        { id: "FOLLOWING", label: "Following", count: stats.followingCount },
                                        { id: "FOLLOWERS", label: "Followers", count: stats.followerCount },
                                        { id: "MUTUAL", label: "Mutual", count: stats.mutualCount }
                                    ] as const).map(tab => (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => {
                                                haptic.light();
                                                setView(tab.id);
                                                fetchNodesForView(tab.id);
                                            }}
                                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                                                view === tab.id
                                                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                                                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                                            }`}
                                        >
                                            <span>{tab.label}</span>
                                            <span className="px-1.5 py-0.2 rounded-md bg-slate-200/70 dark:bg-white/10 text-[10px]">
                                                {tab.count}
                                            </span>
                                        </button>
                                    ))}
                                </div>

                                <div className="relative w-full sm:w-56">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                                    <input
                                        type="text"
                                        placeholder="Search connections..."
                                        value={searchQuery}
                                        onChange={e => setSearchQuery(e.target.value)}
                                        className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white py-2 pl-8 pr-3 rounded-xl outline-none focus:border-cyan-500"
                                    />
                                </div>
                            </div>

                            {loading ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 animate-pulse">
                                    {[1, 2, 3, 4].map(i => (
                                        <div key={i} className="h-32 rounded-2xl bg-slate-100 dark:bg-white/5" />
                                    ))}
                                </div>
                            ) : visibleNodes.length === 0 ? (
                                <div className="py-10 text-center rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-dashed border-slate-200 dark:border-white/10 space-y-2">
                                    <Users className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                                        {searchQuery ? "No matching connections" : "No connections in this tab yet"}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Connect with recommended peers below or explore mentors to grow your circle.
                                    </p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                    {visibleNodes.map(node => {
                                        const av = resolveMediaUrl(node.avatarUrl);
                                        const theme = getCoverTheme(node.coverTheme);
                                        return (
                                            <div
                                                key={node.id}
                                                className="rounded-2xl bg-slate-50/70 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 overflow-hidden hover:border-cyan-400/60 transition-all flex flex-col"
                                            >
                                                <div className={`h-2 bg-gradient-to-r ${theme.gradient}`} />
                                                <div className="p-4 flex-1 flex flex-col gap-3">
                                                    <div className="flex items-start gap-3">
                                                        <Link href={`/profile?id=${node.id}`} className="relative shrink-0">
                                                            <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${getAvatarGradient(node.name)} text-white font-extrabold flex items-center justify-center overflow-hidden`}>
                                                                {av ? <img src={av} alt={node.name} className="w-full h-full object-cover" /> : node.name?.[0]?.toUpperCase() || "S"}
                                                            </div>
                                                            {node.isOnline && (
                                                                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
                                                            )}
                                                        </Link>

                                                        <div className="min-w-0 flex-1">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <Link href={`/profile?id=${node.id}`} className="text-sm font-extrabold text-slate-900 dark:text-white hover:text-cyan-600 truncate">
                                                                    {node.name}
                                                                </Link>
                                                                {node.isMutual && (
                                                                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[9px] font-extrabold uppercase shrink-0">
                                                                        Mutual
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                                                {node.headline?.trim() || summarizeMember(node)}
                                                            </p>
                                                            {node.location && (
                                                                <p className="text-[11px] text-slate-400 inline-flex items-center gap-1 mt-0.5">
                                                                    <MapPin className="w-3 h-3 text-rose-500" /> {node.location}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {Array.isArray(node.teaching) && node.teaching.length > 0 && (
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {node.teaching.slice(0, 3).map((sk: string, idx: number) => (
                                                                <span key={idx} className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getSkillBadgeColor(sk)}`}>
                                                                    {sk}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )}

                                                    <div className="flex items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-white/5 mt-auto">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleInitiateSync(node.id)}
                                                            className="flex-1 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
                                                        >
                                                            <MessageSquare className="w-3.5 h-3.5" /> Message
                                                        </button>

                                                        {view === "FOLLOWERS" && !node.isFollowingBack ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleFollow(node)}
                                                                className="flex-1 py-2 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/30 text-xs font-bold inline-flex items-center justify-center gap-1 hover:bg-cyan-100 cursor-pointer"
                                                            >
                                                                <UserPlus className="w-3.5 h-3.5" /> Follow Back
                                                            </button>
                                                        ) : view !== "FOLLOWERS" ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleUnfollow(node.id, node.name)}
                                                                className="px-3.5 py-2 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:text-rose-500 hover:border-rose-300 text-xs font-bold cursor-pointer"
                                                            >
                                                                Unfollow
                                                            </button>
                                                        ) : (
                                                            <Link
                                                                href={`/profile?id=${node.id}`}
                                                                className="px-3.5 py-2 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold"
                                                            >
                                                                Profile
                                                            </Link>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </section>

                        {/* 3. LINKEDIN "PEOPLE YOU MAY KNOW" PERSONALIZED GRID */}
                        {visibleRecommendations.length > 0 && (
                            <section className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/10 p-5 shadow-sm space-y-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                            <Sparkles className="w-5 h-5 text-cyan-500" /> People You May Know
                                        </h2>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            Recommended peers matching your skills, interests, and active community circles
                                        </p>
                                    </div>
                                    <Link href="/explore" className="text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline">
                                        See all →
                                    </Link>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                                    {visibleRecommendations.map(rec => {
                                        const theme = getCoverTheme(rec.coverTheme);
                                        const coverImg = resolveMediaUrl(rec.coverImageUrl) || theme.imageUrl;
                                        const av = resolveMediaUrl(rec.avatarUrl);

                                        return (
                                            <motion.div
                                                key={rec.id}
                                                whileHover={{ y: -3 }}
                                                className="rounded-2xl bg-slate-50/70 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col relative group"
                                            >
                                                {/* Dismiss button */}
                                                <button
                                                    type="button"
                                                    onClick={() => setDismissedRecIds(prev => [...prev, rec.id])}
                                                    title="Dismiss suggestion"
                                                    className="absolute top-2 right-2 z-20 w-6 h-6 rounded-full bg-slate-950/50 text-white hover:bg-slate-950 flex items-center justify-center cursor-pointer"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                </button>

                                                <div className={`relative h-14 bg-gradient-to-r ${theme.gradient}`}>
                                                    {coverImg && <img src={coverImg} alt="" className="w-full h-full object-cover opacity-85" />}
                                                    {rec.isOnline && (
                                                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[9px] font-bold">
                                                            Online
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="px-4 pb-4 flex-1 flex flex-col items-center text-center">
                                                    <Link
                                                        href={`/profile?id=${rec.id}`}
                                                        className={`-mt-7 mb-2 w-14 h-14 rounded-2xl ring-4 ring-white dark:ring-slate-900 bg-gradient-to-br ${getAvatarGradient(rec.name)} text-white text-xl font-black flex items-center justify-center overflow-hidden shadow-sm relative z-10`}
                                                    >
                                                        {av ? <img src={av} alt={rec.name} className="w-full h-full object-cover" /> : rec.name?.[0]?.toUpperCase() || "S"}
                                                    </Link>

                                                    <Link href={`/profile?id=${rec.id}`} className="text-sm font-extrabold text-slate-900 dark:text-white hover:text-cyan-600 truncate max-w-full">
                                                        {rec.name}
                                                    </Link>
                                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mb-1.5">
                                                        {rec.headline?.trim() || summarizeMember(rec)}
                                                    </p>

                                                    <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-[10px] font-bold mb-2.5">
                                                        {rec.reason}
                                                    </span>

                                                    {rec.teaching?.length > 0 && (
                                                        <div className="flex flex-wrap justify-center gap-1 mb-3 flex-1 content-start">
                                                            {rec.teaching.slice(0, 2).map((sk: string, idx: number) => (
                                                                <span key={idx} className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getSkillBadgeColor(sk)}`}>
                                                                    {sk}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )}

                                                    <div className="flex items-center gap-1.5 w-full pt-2 border-t border-slate-200/70 dark:border-white/5 mt-auto">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleFollow(rec)}
                                                            className="flex-1 py-2 rounded-xl bg-white dark:bg-white/5 border border-cyan-500 text-cyan-700 dark:text-cyan-300 text-xs font-extrabold hover:bg-cyan-500 hover:text-white transition-colors inline-flex items-center justify-center gap-1 cursor-pointer"
                                                        >
                                                            <UserPlus className="w-3.5 h-3.5" /> Connect
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleInitiateSync(rec.id)}
                                                            title={`Message ${rec.name}`}
                                                            className="p-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
                                                        >
                                                            <MessageSquare className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </motion.div>
                                        );
                                    })}
                                </div>
                            </section>
                        )}
                    </div>
                </div>
            </div>

            {/* WHATSAPP-STYLE CHAT OVERLAY */}
            {isChatOpen && activeSwapId && (
                <ChatPanel
                    swapId={activeSwapId}
                    currentUserId={currentUserId || undefined}
                    onClose={() => setIsChatOpen(false)}
                />
            )}
        </div>
    );
}
