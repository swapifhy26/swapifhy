import React, { useState, useEffect, useCallback, useRef } from "react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { motion, AnimatePresence } from "framer-motion";
import {
    Camera, Edit3, Eye, EyeOff, MapPin, Users, BarChart3,
    TrendingUp, Award, Flame, Star, Clock, CheckCircle2,
    MessageSquare, Heart, Repeat2, Trash2, Share2, Check,
    Globe, Lock, ShieldCheck, Sparkles, Github, Linkedin,
    Instagram, ExternalLink, Image as ImageIcon, X,
    UserPlus, UserCheck, Zap, BookOpen, Palette, Upload,
    ArrowLeft, Compass, WifiOff, RefreshCw
} from "lucide-react";
import { API_URL } from "../lib/api";
import { haptic } from "../lib/haptics";
import {
    COVER_THEMES,
    getCoverTheme,
    resolveMediaUrl,
    getSkillBadgeColor
} from "../lib/profileThemes";
import { SkillTagManager } from "../components/SkillTagManager";
import { ChatPanel } from "../components/ChatPanel";

interface SkillItem {
    name: string;
}

interface ProfileData {
    id: string;
    name: string;
    email?: string;
    headline?: string | null;
    location?: string | null;
    bio?: string | null;
    hobbies?: string | null;
    avatarUrl?: string | null;
    coverTheme?: string | null;
    coverImageUrl?: string | null;
    profileViews: number;
    reputation: number;
    xp: number;
    currentStreak: number;
    highestStreak?: number;
    totalSwaps: number;
    completedSwaps: number;
    hoursTaught: number;
    hoursLearned: number;
    avgRating: number | null;
    followersCount: number;
    followingCount: number;
    phoneNumber?: string | null;
    github?: string | null;
    linkedin?: string | null;
    instagram?: string | null;
    otherLink?: string | null;
    privacy: string;
    teachSkills: SkillItem[];
    learnSkills: SkillItem[];
    isRestricted?: boolean;
    isOwner?: boolean;
    isFollowing?: boolean;
    existingSwapId?: string | null;
    existingSwapStatus?: string | null;
}

interface WeeklyActionDay {
    key: string;
    label: string;
    actions: number;
}

interface AnalyticsData {
    profileViews: number;
    postImpressions: number;
    matchingPeersCount: number;
    totalPosts: number;
    totalLikesReceived: number;
    totalCommentsReceived: number;
    totalRepostsReceived: number;
    totalLikesGiven: number;
    totalCommentsGiven: number;
    xp: number;
    reputation: number;
    currentStreak: number;
    highestStreak: number;
    totalSwaps: number;
    completedSwaps: number;
    hoursTaught: number;
    hoursLearned: number;
    avgRating: number | null;
    followersCount: number;
    followingCount: number;
    weeklyActivity: WeeklyActionDay[];
}

interface ActivityPost {
    id: string;
    content: string;
    type?: string;
    mediaUrl?: string | null;
    tags?: string | null;
    views?: number;
    repostCount?: number;
    createdAt: string;
    _count?: { likes: number; comments: number };
}

interface ActivityLikedPost {
    likedAt?: string;
    id: string;
    content: string;
    type?: string;
    mediaUrl?: string | null;
    createdAt: string;
    user?: {
        id: string;
        name: string;
        avatarUrl?: string | null;
        headline?: string | null;
    };
}

interface ActivityComment {
    id: string;
    content: string;
    createdAt: string;
    post?: {
        id: string;
        content: string;
        type?: string;
        user?: { id: string; name: string };
    } | null;
}

interface ActivitySwap {
    id: string;
    partnerId: string;
    partnerName: string;
    partnerAvatar?: string | null;
    partnerHeadline?: string | null;
    status: string;
    skills: string[];
    hoursLogged?: number;
    role?: string;
    date: string;
}

interface ActivityBundle {
    myPosts: ActivityPost[];
    likedPosts: ActivityLikedPost[];
    myComments: ActivityComment[];
    swapHistory: ActivitySwap[];
}

type ActivityTab = "POSTS" | "COMMENTS" | "LIKES" | "SWAPS";

const safeExternalUrl = (url?: string | null) => {
    if (!url) return "#";
    const trimmed = url.trim();
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
    return `https://${trimmed}`;
};

const formatDateShort = (iso?: string) => {
    if (!iso) return "";
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

const POST_TYPE_STYLES: Record<string, string> = {
    OFFER: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    REQUEST: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30",
    BOUNTY: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
    UPDATE: "bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/30",
    WELCOME: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30"
};

const SWAP_STATUS_STYLES: Record<string, string> = {
    COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    ACCEPTED: "bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/30",
    PENDING: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
    REJECTED: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
    CANCELLED: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-white/10 dark:text-slate-400 dark:border-white/10"
};

async function fetchWithRetry(url: string, options: RequestInit = {}, attempts = 3): Promise<Response> {
    let lastError: unknown;
    for (let i = 0; i < attempts; i++) {
        try {
            const res = await fetch(url, { cache: "no-store", ...options });
            if ((res.status === 502 || res.status === 503 || res.status === 504) && i < attempts - 1) {
                await new Promise(resolve => setTimeout(resolve, 900 * (i + 1)));
                continue;
            }
            return res;
        } catch (err) {
            lastError = err;
            if (i < attempts - 1) {
                await new Promise(resolve => setTimeout(resolve, 900 * (i + 1)));
            }
        }
    }
    throw lastError instanceof Error ? lastError : new Error("Network request failed");
}

function formatFetchErrorMessage(err: unknown, fallback: string): { message: string; isNetwork: boolean } {
    const raw = err instanceof Error ? err.message : String(err || "");
    if (/failed to fetch|networkerror|load failed|network request failed|fetch/i.test(raw)) {
        return {
            message: "Unable to reach the Swapifhy server right now — it may be waking up or reconnecting after an update. Tap Try Again below.",
            isNetwork: true
        };
    }
    return { message: raw || fallback, isNetwork: false };
}

export default function ProfilePage() {
    const router = useRouter();
    const avatarInputRef = useRef<HTMLInputElement>(null);
    const coverInputRef = useRef<HTMLInputElement>(null);
    const modalAvatarRef = useRef<HTMLInputElement>(null);
    const modalCoverRef = useRef<HTMLInputElement>(null);

    const [viewerId, setViewerId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [isNetworkError, setIsNetworkError] = useState(false);
    const [reloadTick, setReloadTick] = useState(0);

    const [profile, setProfile] = useState<ProfileData | null>(null);
    const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
    const [activity, setActivity] = useState<ActivityBundle>({
        myPosts: [],
        likedPosts: [],
        myComments: [],
        swapHistory: []
    });

    const [isOwnerView, setIsOwnerView] = useState(true);
    const [isVisitorPreview, setIsVisitorPreview] = useState(false);
    const [activeTab, setActiveTab] = useState<ActivityTab>("POSTS");

    // Edit Modal / Form State
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [uploadingField, setUploadingField] = useState<"avatar" | "cover" | null>(null);

    const [formName, setFormName] = useState("");
    const [formHeadline, setFormHeadline] = useState("");
    const [formLocation, setFormLocation] = useState("");
    const [formBio, setFormBio] = useState("");
    const [formHobbies, setFormHobbies] = useState("");
    const [formAvatarUrl, setFormAvatarUrl] = useState("");
    const [formCoverTheme, setFormCoverTheme] = useState("aurora");
    const [formCoverImageUrl, setFormCoverImageUrl] = useState("");
    const [formTeach, setFormTeach] = useState<string[]>([]);
    const [formLearn, setFormLearn] = useState<string[]>([]);
    const [formGithub, setFormGithub] = useState("");
    const [formLinkedin, setFormLinkedin] = useState("");
    const [formInstagram, setFormInstagram] = useState("");
    const [formOtherLink, setFormOtherLink] = useState("");
    const [formPrivacy, setFormPrivacy] = useState("PUBLIC");

    // Visitor Action States
    const [followBusy, setFollowBusy] = useState(false);
    const [swapBusy, setSwapBusy] = useState(false);
    const [activeChatSwapId, setActiveChatSwapId] = useState<string | null>(null);
    const [copiedLink, setCopiedLink] = useState(false);
    const [toastMsg, setToastMsg] = useState<string | null>(null);
    const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

    const showToast = useCallback((msg: string) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg(prev => (prev === msg ? null : prev)), 3200);
    }, []);

    const syncFormFromProfile = useCallback((p: ProfileData) => {
        setFormName(p.name || "");
        setFormHeadline(p.headline || "");
        setFormLocation(p.location || "");
        setFormBio(p.bio || "");
        setFormHobbies(p.hobbies || "");
        setFormAvatarUrl(p.avatarUrl || "");
        setFormCoverTheme(p.coverTheme || "aurora");
        setFormCoverImageUrl(p.coverImageUrl || "");
        setFormTeach((p.teachSkills || []).map(s => s.name));
        setFormLearn((p.learnSkills || []).map(s => s.name));
        setFormGithub(p.github || "");
        setFormLinkedin(p.linkedin || "");
        setFormInstagram(p.instagram || "");
        setFormOtherLink(p.otherLink || "");
        setFormPrivacy(p.privacy || "PUBLIC");
    }, []);

    const loadOwnerData = useCallback(async (token: string, openPreview = false) => {
        setLoading(true);
        setErrorMsg(null);
        setIsNetworkError(false);
        try {
            const headers = { Authorization: `Bearer ${token}` };
            const profRes = await fetchWithRetry(`${API_URL}/api/user/profile`, { headers }, 3);
            if (profRes.status === 401) {
                router.push("/auth");
                return;
            }
            const profJson = await profRes.json();

            if (!profRes.ok || !profJson.user) {
                throw new Error(profJson.error || "Unable to load profile");
            }

            const u: ProfileData = { ...profJson.user, isOwner: true };
            setProfile(u);
            syncFormFromProfile(u);
            setIsOwnerView(true);
            setIsVisitorPreview(openPreview);

            try {
                const stored = JSON.parse(localStorage.getItem("swapifhy_user") || "{}");
                localStorage.setItem("swapifhy_user", JSON.stringify({
                    ...stored,
                    id: u.id,
                    name: u.name,
                    avatarUrl: u.avatarUrl,
                    headline: u.headline,
                    coverTheme: u.coverTheme
                }));
            } catch {
                // Ignore storage errors
            }

            // Decouple analytics so profile still loads even if analytics endpoint hiccups
            try {
                const analyticsRes = await fetchWithRetry(`${API_URL}/api/user/analytics`, { headers }, 2);
                if (analyticsRes.ok) {
                    const analyticsJson = await analyticsRes.json();
                    if (analyticsJson.analytics) {
                        setAnalytics(analyticsJson.analytics);
                    }
                    if (analyticsJson.activity) {
                        setActivity({
                            myPosts: analyticsJson.activity.myPosts || [],
                            likedPosts: analyticsJson.activity.likedPosts || [],
                            myComments: analyticsJson.activity.myComments || [],
                            swapHistory: analyticsJson.activity.swapHistory || []
                        });
                    }
                }
            } catch {
                // Non-fatal: analytics cards degrade gracefully without breaking the profile
            }
        } catch (err: any) {
            const formatted = formatFetchErrorMessage(err, "Could not load your profile right now.");
            setErrorMsg(formatted.message);
            setIsNetworkError(formatted.isNetwork);
        } finally {
            setLoading(false);
        }
    }, [router, syncFormFromProfile]);

    const loadVisitorData = useCallback(async (token: string, targetId: string) => {
        setLoading(true);
        setErrorMsg(null);
        setIsNetworkError(false);
        try {
            const res = await fetchWithRetry(`${API_URL}/api/user/public/${encodeURIComponent(targetId)}`, {
                headers: { Authorization: `Bearer ${token}` }
            }, 3);
            if (res.status === 401) {
                router.push("/auth");
                return;
            }
            const json = await res.json();
            if (!res.ok || !json.profile) {
                throw new Error(json.error || "Member profile not found");
            }

            if (json.profile.isOwner && router.query.preview !== "visitor") {
                await loadOwnerData(token, false);
                return;
            }

            setProfile(json.profile);
            setAnalytics(null);
            setActivity(json.activity || { myPosts: [], likedPosts: [], myComments: [], swapHistory: [] });
            setIsOwnerView(Boolean(json.profile.isOwner));
            setIsVisitorPreview(Boolean(json.profile.isOwner && router.query.preview === "visitor"));
        } catch (err: any) {
            const formatted = formatFetchErrorMessage(err, "Unable to open this member profile.");
            setErrorMsg(formatted.message);
            setIsNetworkError(formatted.isNetwork);
        } finally {
            setLoading(false);
        }
    }, [router, loadOwnerData]);

    useEffect(() => {
        if (!router.isReady) return;
        const token = typeof window !== "undefined" ? localStorage.getItem("swapifhy_token") : null;
        if (!token) {
            router.push("/auth");
            return;
        }
        try {
            const savedUser = JSON.parse(localStorage.getItem("swapifhy_user") || "{}");
            if (savedUser.id) setViewerId(savedUser.id);
        } catch {
            // Ignore malformed JSON
        }

        const qId = typeof router.query.id === "string" ? router.query.id.trim() : "";
        const wantsPreview = router.query.preview === "visitor";
        const wantsEdit = router.query.edit === "1";

        if (wantsEdit) {
            setIsEditOpen(true);
        }

        if (qId) {
            loadVisitorData(token, qId);
        } else {
            loadOwnerData(token, wantsPreview);
        }
    }, [router.isReady, router.query.id, router.query.preview, router.query.edit, reloadTick, loadOwnerData, loadVisitorData, router]);

    useEffect(() => {
        if (!loading && typeof window !== "undefined" && window.location.hash) {
            const targetId = window.location.hash.replace("#", "");
            const el = document.getElementById(targetId);
            if (el) {
                setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 180);
            }
        }
    }, [loading]);

    const uploadMediaFile = async (file: File, target: "avatar" | "cover", saveImmediately = false) => {
        const token = localStorage.getItem("swapifhy_token");
        if (!token) return;
        setUploadingField(target);
        try {
            const formData = new FormData();
            formData.append("image", file);
            const res = await fetch(`${API_URL}/api/upload`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
                body: formData
            });
            const data = await res.json();
            if (!res.ok || !data.url) {
                throw new Error(data.error || "Upload failed");
            }

            if (target === "avatar") {
                setFormAvatarUrl(data.url);
                if (saveImmediately && profile) {
                    await quickPatchProfile({ avatarUrl: data.url });
                }
            } else {
                setFormCoverImageUrl(data.url);
                if (saveImmediately && profile) {
                    await quickPatchProfile({ coverImageUrl: data.url });
                }
            }
            haptic.success();
            showToast(target === "avatar" ? "Profile photo uploaded!" : "Cover banner uploaded!");
        } catch (err: any) {
            showToast(err.message || "Could not upload image");
        } finally {
            setUploadingField(null);
        }
    };

    const quickPatchProfile = async (patch: Record<string, any>) => {
        const token = localStorage.getItem("swapifhy_token");
        if (!token || !profile) return;
        try {
            const res = await fetch(`${API_URL}/api/user/profile`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(patch)
            });
            const data = await res.json();
            if (res.ok && data.user) {
                setProfile(prev => prev ? { ...prev, ...data.user } : data.user);
                try {
                    const stored = JSON.parse(localStorage.getItem("swapifhy_user") || "{}");
                    localStorage.setItem("swapifhy_user", JSON.stringify({
                        ...stored,
                        name: data.user.name,
                        avatarUrl: data.user.avatarUrl,
                        headline: data.user.headline,
                        coverTheme: data.user.coverTheme
                    }));
                } catch {
                    // Ignore storage error
                }
            }
        } catch {
            showToast("Failed to update setting");
        }
    };

    const handleSaveProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        const token = localStorage.getItem("swapifhy_token");
        if (!token) return;
        if (!formName.trim()) {
            showToast("Display name cannot be empty");
            return;
        }
        setSaving(true);
        try {
            const res = await fetch(`${API_URL}/api/user/profile`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    name: formName.trim(),
                    headline: formHeadline.trim(),
                    location: formLocation.trim(),
                    bio: formBio.trim(),
                    hobbies: formHobbies.trim(),
                    avatarUrl: formAvatarUrl.trim() || null,
                    coverTheme: formCoverTheme,
                    coverImageUrl: formCoverImageUrl.trim() || null,
                    teach: formTeach.join(", "),
                    learn: formLearn.join(", "),
                    github: formGithub.trim() || null,
                    linkedin: formLinkedin.trim() || null,
                    instagram: formInstagram.trim() || null,
                    otherLink: formOtherLink.trim() || null,
                    privacy: formPrivacy
                })
            });
            const data = await res.json();
            if (!res.ok || !data.user) {
                throw new Error(data.error || "Failed to save profile");
            }
            const updated: ProfileData = { ...profile, ...data.user, isOwner: true };
            setProfile(updated);
            syncFormFromProfile(updated);
            setIsEditOpen(false);
            haptic.success();
            showToast("Profile updated & saved!");
            loadOwnerData(token, isVisitorPreview);
        } catch (err: any) {
            showToast(err.message || "Error saving profile");
        } finally {
            setSaving(false);
        }
    };

    const handleQuickThemeSelect = async (themeId: string) => {
        haptic.light();
        setFormCoverTheme(themeId);
        setFormCoverImageUrl("");
        setProfile(prev => prev ? { ...prev, coverTheme: themeId, coverImageUrl: null } : prev);
        await quickPatchProfile({ coverTheme: themeId, coverImageUrl: null });
        showToast("Banner theme updated!");
    };

    const handleToggleFollow = async () => {
        if (!profile || profile.isOwner || isVisitorPreview) {
            showToast("Visitors use this button to follow you!");
            return;
        }
        const token = localStorage.getItem("swapifhy_token");
        if (!token) return;
        const currentlyFollowing = Boolean(profile.isFollowing);
        const nextFollow = !currentlyFollowing;

        // 0ms optimistic follow toggle
        haptic.medium();
        setProfile(prev => prev ? {
            ...prev,
            isFollowing: nextFollow,
            followersCount: Math.max(0, (prev.followersCount || 0) + (nextFollow ? 1 : -1))
        } : prev);
        showToast(nextFollow ? `Following ${profile.name}!` : `Unfollowed ${profile.name}`);

        try {
            const res = await fetch(
                `${API_URL}${currentlyFollowing ? "/api/follow/sever" : "/api/follow/sync"}`,
                {
                    method: currentlyFollowing ? "DELETE" : "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ followingId: profile.id })
                }
            );
            if (!res.ok) throw new Error("Follow failed");
            window.dispatchEvent(new CustomEvent("swapifhy-sync-changed"));
        } catch {
            // Rollback on failure
            setProfile(prev => prev ? {
                ...prev,
                isFollowing: currentlyFollowing,
                followersCount: Math.max(0, (prev.followersCount || 0) + (currentlyFollowing ? 1 : -1))
            } : prev);
            showToast("Could not update follow status");
        }
    };

    const handleInitiateSwap = async () => {
        if (!profile || profile.isOwner || isVisitorPreview) {
            showToast("Visitors click this button to start a skill swap with you!");
            return;
        }
        if (profile.existingSwapId) {
            setActiveChatSwapId(profile.existingSwapId);
            return;
        }
        const token = localStorage.getItem("swapifhy_token");
        if (!token) return;
        setSwapBusy(true);
        haptic.medium();
        try {
            const res = await fetch(`${API_URL}/api/chat/sync`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ receiverId: profile.id })
            });
            const data = await res.json();
            if (res.ok && data.swapId) {
                setProfile(prev => prev ? { ...prev, existingSwapId: data.swapId } : prev);
                setActiveChatSwapId(data.swapId);
                haptic.success();
            } else {
                showToast(data.error || "Could not start swap chat");
            }
        } catch {
            showToast("Could not initiate swap");
        } finally {
            setSwapBusy(false);
        }
    };

    const handleDeletePost = async (postId: string) => {
        const token = localStorage.getItem("swapifhy_token");
        if (!token) return;
        haptic.medium();
        try {
            const res = await fetch(`${API_URL}/api/posts/${postId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                setActivity(prev => ({
                    ...prev,
                    myPosts: prev.myPosts.filter(p => p.id !== postId)
                }));
                showToast("Post deleted");
            }
        } catch {
            showToast("Could not delete post");
        }
    };

    const handleShareProfile = async () => {
        if (!profile || typeof window === "undefined") return;
        const url = `${window.location.origin}/profile?id=${profile.id}`;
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

    const toggleVisitorPreview = () => {
        haptic.light();
        const next = !isVisitorPreview;
        setIsVisitorPreview(next);
        if (next) {
            setIsEditOpen(false);
            showToast("Visitor Preview active — seeing what peers view");
        } else {
            showToast("Returned to Owner Edit & Analytics view");
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen w-full max-w-5xl mx-auto px-4 pt-24 pb-16 space-y-6">
                <div className="h-64 rounded-3xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 animate-pulse" />
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map(i => (
                        <div key={i} className="h-28 rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 animate-pulse" />
                    ))}
                </div>
                <div className="h-72 rounded-3xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 animate-pulse" />
            </div>
        );
    }

    if (errorMsg || !profile) {
        return (
            <div className="min-h-screen w-full flex flex-col items-center justify-center px-4 text-center">
                <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-3xl p-8 shadow-sm space-y-4">
                    <div className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center ${
                        isNetworkError
                            ? "bg-amber-50 dark:bg-amber-500/15 text-amber-500"
                            : "bg-rose-50 dark:bg-rose-500/10 text-rose-500"
                    }`}>
                        {isNetworkError ? <WifiOff className="w-7 h-7" /> : <Lock className="w-7 h-7" />}
                    </div>
                    <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                        {isNetworkError ? "Connection Interrupted" : "Profile Unavailable"}
                    </h1>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {errorMsg || "This member profile could not be loaded."}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                        <button
                            type="button"
                            onClick={() => {
                                haptic.light();
                                setReloadTick(t => t + 1);
                            }}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-sm font-bold shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
                        >
                            <RefreshCw className="w-4 h-4" /> Try Again
                        </button>
                        <Link
                            href="/feed"
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-white text-sm font-semibold hover:opacity-90 transition-opacity"
                        >
                            <ArrowLeft className="w-4 h-4" /> Back to Feed
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    const activeTheme = getCoverTheme(profile.coverTheme);
    const resolvedCoverImg = resolveMediaUrl(profile.coverImageUrl) || activeTheme.imageUrl;
    const resolvedAvatarImg = resolveMediaUrl(profile.avatarUrl);
    const isOfficialAccount = profile.email === "swapifhy.official@gmail.com" || profile.name === "Swapifhy";
    const showOwnerTools = isOwnerView && !isVisitorPreview;

    // Completeness calculation for owner prompt
    const completenessChecklist = [
        { label: "Headline", done: Boolean(profile.headline?.trim()) },
        { label: "Location", done: Boolean(profile.location?.trim()) },
        { label: "Bio", done: Boolean(profile.bio?.trim()) },
        { label: "Profile Photo", done: Boolean(profile.avatarUrl) },
        { label: "Teach Skills", done: (profile.teachSkills?.length || 0) > 0 },
        { label: "Learn Skills", done: (profile.learnSkills?.length || 0) > 0 },
        { label: "Social Link", done: Boolean(profile.github || profile.linkedin || profile.instagram || profile.otherLink) }
    ];
    const completedStepsCount = completenessChecklist.filter(c => c.done).length;
    const completenessPct = Math.round((completedStepsCount / completenessChecklist.length) * 100);

    const maxWeeklyActions = Math.max(1, ...(analytics?.weeklyActivity || []).map(d => d.actions));
    const totalWeeklyActions = (analytics?.weeklyActivity || []).reduce((acc, d) => acc + d.actions, 0);

    const socialLinks = [
        { label: "GitHub", value: profile.github, icon: Github, bg: "bg-slate-100 text-slate-800 hover:bg-slate-200 dark:bg-white/10 dark:text-white dark:hover:bg-white/20" },
        { label: "LinkedIn", value: profile.linkedin, icon: Linkedin, bg: "bg-sky-50 text-sky-700 hover:bg-sky-100 dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-500/25" },
        { label: "Instagram", value: profile.instagram, icon: Instagram, bg: "bg-pink-50 text-pink-700 hover:bg-pink-100 dark:bg-pink-500/15 dark:text-pink-300 dark:hover:bg-pink-500/25" },
        { label: "Website", value: profile.otherLink, icon: ExternalLink, bg: "bg-violet-50 text-violet-700 hover:bg-violet-100 dark:bg-violet-500/15 dark:text-violet-300 dark:hover:bg-violet-500/25" }
    ].filter(s => Boolean(s.value && s.value.trim()));

    return (
        <>
            <Head>
                <title>{profile.name} | Swapifhy Profile</title>
            </Head>

            <div className="min-h-screen w-full overflow-x-clip bg-slate-50/70 dark:bg-transparent pt-[calc(4.75rem+env(safe-area-inset-top,0px))] sm:pt-24 pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] md:pb-24">
                {/* Floating Toast Notification */}
                <AnimatePresence>
                    {toastMsg && (
                        <motion.div
                            initial={{ opacity: 0, y: 18 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 10 }}
                            className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:bottom-8 left-4 right-4 sm:left-auto sm:right-8 z-50 px-4 py-3 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs sm:text-sm font-semibold shadow-xl flex items-center gap-2 border border-white/10"
                        >
                            <Sparkles className="w-4 h-4 text-cyan-400 dark:text-cyan-600 shrink-0" />
                            <span>{toastMsg}</span>
                        </motion.div>
                    )}
                </AnimatePresence>

                <div className="max-w-6xl mx-auto px-3 sm:px-6 space-y-5">
                    {/* Top Breadcrumb + Mode Switcher Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <Link
                                href="/feed"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-cyan-400 transition-colors shadow-xs"
                            >
                                <ArrowLeft className="w-3.5 h-3.5" /> Feed
                            </Link>
                            <Link
                                href="/explore"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-cyan-400 transition-colors shadow-xs"
                            >
                                <Compass className="w-3.5 h-3.5" /> Explore Peers
                            </Link>
                        </div>

                        {isOwnerView && (
                            <div className="flex items-center gap-2 flex-wrap">
                                <button
                                    type="button"
                                    onClick={toggleVisitorPreview}
                                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer shadow-xs ${
                                        isVisitorPreview
                                            ? "bg-amber-500 text-white border-amber-500 shadow-amber-500/20"
                                            : "bg-white dark:bg-slate-900/80 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-cyan-400"
                                    }`}
                                >
                                    {isVisitorPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />}
                                    {isVisitorPreview ? "Exit Visitor Preview" : "Preview as Visitor"}
                                </button>

                                {showOwnerTools && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            haptic.light();
                                            setIsEditOpen(true);
                                        }}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-xs font-bold shadow-md shadow-cyan-500/20 hover:opacity-95 transition-opacity cursor-pointer"
                                    >
                                        <Edit3 className="w-3.5 h-3.5" /> Customize Profile
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Visitor Preview Banner */}
                    <AnimatePresence>
                        {isVisitorPreview && (
                            <motion.div
                                initial={{ opacity: 0, y: -8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -8 }}
                                className="rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 dark:from-amber-500/15 dark:via-orange-500/10 dark:to-amber-500/15 border border-amber-200 dark:border-amber-500/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                                <div className="flex items-start sm:items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                                        <Eye className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                                            Visitor Profile Preview Active
                                        </p>
                                        <p className="text-xs text-slate-600 dark:text-slate-300">
                                            This is how Swapifhy members see your page (private analytics & edit controls are hidden). Current visibility:{" "}
                                            <span className="font-bold uppercase text-amber-700 dark:text-amber-300">{profile.privacy}</span>.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={toggleVisitorPreview}
                                    className="px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold shrink-0 self-start sm:self-auto cursor-pointer"
                                >
                                    Back to My Tools
                                </button>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* HERO LINKEDIN-STYLE PROFILE CARD */}
                    <section className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 shadow-sm overflow-hidden">
                        {/* Customizable Cover Banner */}
                        <div
                            className="relative h-36 sm:h-48 md:h-56 w-full overflow-hidden"
                            style={{ background: activeTheme.gradient }}
                        >
                            {resolvedCoverImg && (
                                <img
                                    src={resolvedCoverImg}
                                    alt={`${profile.name} cover banner`}
                                    onClick={() => setLightboxUrl(resolvedCoverImg)}
                                    className="w-full h-full object-cover opacity-90 cursor-zoom-in"
                                />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/45 via-transparent to-transparent pointer-events-none" />

                            {/* Cover Top Actions */}
                            <div className="absolute top-3 right-3 sm:top-4 sm:right-4 flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleShareProfile}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 dark:bg-slate-950/75 backdrop-blur-md text-slate-800 dark:text-white text-xs font-semibold shadow-sm hover:bg-white transition-colors cursor-pointer"
                                >
                                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Share2 className="w-3.5 h-3.5" />}
                                    <span className="hidden sm:inline">{copiedLink ? "Link Copied" : "Share Profile"}</span>
                                </button>

                                {showOwnerTools && (
                                    <>
                                        <input
                                            ref={coverInputRef}
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={e => {
                                                const f = e.target.files?.[0];
                                                if (f) uploadMediaFile(f, "cover", true);
                                                e.target.value = "";
                                            }}
                                        />
                                        <button
                                            type="button"
                                            disabled={uploadingField === "cover"}
                                            onClick={() => coverInputRef.current?.click()}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 dark:bg-slate-950/75 backdrop-blur-md text-slate-800 dark:text-white text-xs font-semibold shadow-sm hover:bg-white transition-colors cursor-pointer"
                                        >
                                            <Camera className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                                            <span>{uploadingField === "cover" ? "Uploading..." : "Change Cover"}</span>
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Profile Identity Body */}
                        <div className="px-5 sm:px-8 pb-6 sm:pb-8">
                            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 -mt-12 sm:-mt-16 mb-5 relative z-10">
                                {/* Avatar */}
                                <div className="relative w-24 h-24 sm:w-32 sm:h-32 shrink-0">
                                    <div className="w-full h-full rounded-3xl overflow-hidden bg-gradient-to-br from-cyan-500 to-indigo-600 ring-4 ring-white dark:ring-slate-900 shadow-lg flex items-center justify-center text-white text-3xl sm:text-4xl font-black">
                                        {resolvedAvatarImg ? (
                                            <img
                                                src={resolvedAvatarImg}
                                                alt={profile.name}
                                                onClick={() => setLightboxUrl(resolvedAvatarImg)}
                                                className="w-full h-full object-cover cursor-zoom-in"
                                            />
                                        ) : (
                                            profile.name?.[0]?.toUpperCase() || "S"
                                        )}
                                    </div>

                                    {showOwnerTools && (
                                        <>
                                            <input
                                                ref={avatarInputRef}
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={e => {
                                                    const f = e.target.files?.[0];
                                                    if (f) uploadMediaFile(f, "avatar", true);
                                                    e.target.value = "";
                                                }}
                                            />
                                            <button
                                                type="button"
                                                disabled={uploadingField === "avatar"}
                                                onClick={() => avatarInputRef.current?.click()}
                                                title="Upload profile picture"
                                                className="absolute -bottom-1.5 -right-1.5 w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/15 shadow-md flex items-center justify-center text-slate-700 dark:text-white hover:text-cyan-600 transition-colors cursor-pointer"
                                            >
                                                <Camera className="w-4 h-4" />
                                            </button>
                                        </>
                                    )}
                                </div>

                                {/* Visitor / Owner Action Buttons */}
                                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                                    {showOwnerTools ? (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => setIsEditOpen(true)}
                                                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs sm:text-sm font-bold hover:opacity-90 transition-opacity cursor-pointer"
                                            >
                                                <Edit3 className="w-4 h-4" /> Edit Details
                                            </button>
                                            <a
                                                href="#analytics"
                                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/30 text-xs sm:text-sm font-bold hover:bg-cyan-100 transition-colors"
                                            >
                                                <BarChart3 className="w-4 h-4" /> View Reach ({profile.profileViews})
                                            </a>
                                        </>
                                    ) : (
                                        <>
                                            <button
                                                type="button"
                                                disabled={followBusy}
                                                onClick={handleToggleFollow}
                                                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                                                    profile.isFollowing
                                                        ? "bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-white border-slate-200 dark:border-white/15"
                                                        : "bg-white dark:bg-slate-800 text-slate-800 dark:text-white border-slate-300 dark:border-white/20 hover:border-cyan-500"
                                                }`}
                                            >
                                                {profile.isFollowing ? <UserCheck className="w-4 h-4 text-emerald-500" /> : <UserPlus className="w-4 h-4 text-cyan-600" />}
                                                {profile.isFollowing ? "Following" : "Follow"}
                                            </button>

                                            {!isOfficialAccount && (
                                                <button
                                                    type="button"
                                                    disabled={swapBusy}
                                                    onClick={handleInitiateSwap}
                                                    className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-xs sm:text-sm font-bold shadow-md shadow-cyan-500/20 hover:opacity-95 transition-opacity cursor-pointer"
                                                >
                                                    <Repeat2 className="w-4 h-4" />
                                                    {profile.existingSwapId ? "Open Swap Chat" : "Propose Swap"}
                                                </button>
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Name, Headline & Metadata */}
                            <div className="space-y-3">
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                                        {profile.name}
                                    </h1>
                                    {isOfficialAccount ? (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/30 text-[11px] font-bold">
                                            <ShieldCheck className="w-3.5 h-3.5" /> Official Swapifhy
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 text-[11px] font-bold">
                                            <Award className="w-3.5 h-3.5" /> {profile.xp} XP
                                        </span>
                                    )}
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 text-[11px] font-semibold">
                                        {profile.privacy === "PUBLIC" ? <Globe className="w-3 h-3 text-emerald-500" /> : <Lock className="w-3 h-3 text-amber-500" />}
                                        {profile.privacy === "FOLLOWERS_ONLY" ? "Followers Only" : profile.privacy === "PRIVATE" ? "Private" : "Public Profile"}
                                    </span>
                                </div>

                                <p className="text-sm sm:text-base font-medium text-slate-700 dark:text-slate-200 max-w-3xl">
                                    {profile.headline?.trim()
                                        ? profile.headline
                                        : isOwnerView
                                            ? "Add a LinkedIn-style headline (e.g., UI Designer & Guitar Mentor) so peers recognize your craft immediately."
                                            : "Swapifhy Community Member · Open to skill exchanges & collaborative sessions"}
                                </p>

                                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                                    {profile.location && (
                                        <span className="inline-flex items-center gap-1.5">
                                            <MapPin className="w-4 h-4 text-rose-500" /> {profile.location}
                                        </span>
                                    )}
                                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                                        <Users className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                                        {profile.followersCount} Followers · {profile.followingCount} Following
                                    </span>
                                    <span className="inline-flex items-center gap-1.5">
                                        <Repeat2 className="w-4 h-4 text-emerald-500" />
                                        {profile.completedSwaps} Completed Swaps ({profile.totalSwaps} Total)
                                    </span>
                                    {profile.currentStreak > 0 && (
                                        <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400 font-semibold">
                                            <Flame className="w-4 h-4" /> {profile.currentStreak}d Streak
                                        </span>
                                    )}
                                    {profile.avgRating !== null && (
                                        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                                            <Star className="w-4 h-4 fill-amber-400 text-amber-400" /> {profile.avgRating} Rating
                                        </span>
                                    )}
                                </div>

                                {/* Social Links Pills */}
                                {socialLinks.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                        {socialLinks.map(s => {
                                            const Icon = s.icon;
                                            return (
                                                <a
                                                    key={s.label}
                                                    href={safeExternalUrl(s.value)}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold transition-colors ${s.bg}`}
                                                >
                                                    <Icon className="w-3.5 h-3.5" /> {s.label}
                                                </a>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    </section>

                    {/* PROFILE COMPLETENESS PROMPT (OWNER MODE) */}
                    {showOwnerTools && completenessPct < 100 && (
                        <section className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-4 sm:p-5 shadow-xs">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                                        <Sparkles className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                                            Profile Strength: {completenessPct}%
                                        </h2>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            Complete your profile to boost search visibility and match accuracy
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsEditOpen(true)}
                                    className="px-3.5 py-1.5 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-xs font-bold hover:bg-cyan-100 transition-colors self-start sm:self-auto cursor-pointer"
                                >
                                    Finish Setup →
                                </button>
                            </div>
                            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden mb-3">
                                <div
                                    className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-indigo-600 transition-all duration-500"
                                    style={{ width: `${completenessPct}%` }}
                                />
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {completenessChecklist.map(item => (
                                    <button
                                        key={item.label}
                                        type="button"
                                        onClick={() => !item.done && setIsEditOpen(true)}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                                            item.done
                                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20"
                                                : "bg-slate-50 text-slate-600 border-slate-200 hover:border-cyan-400 cursor-pointer dark:bg-white/5 dark:text-slate-300 dark:border-white/10"
                                        }`}
                                    >
                                        {item.done ? <Check className="w-3 h-3" /> : <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
                                        {item.label}
                                    </button>
                                ))}
                            </div>
                        </section>
                    )}

                    {/* LINKEDIN-STYLE PRIVATE ANALYTICS SECTION (OWNER MODE) */}
                    {showOwnerTools && analytics && (
                        <section id="analytics" className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 shadow-sm space-y-5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                        <BarChart3 className="w-5 h-5 text-cyan-600 dark:text-cyan-400" /> Reach & Analytics
                                    </h2>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                                        <EyeOff className="w-3.5 h-3.5" /> Private to you · Live telemetry from your Swapifhy profile & feed activity
                                    </p>
                                </div>
                                <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-[11px] font-bold">
                                    Reputation {analytics.reputation}
                                </span>
                            </div>

                            {/* 4 LinkedIn-style KPI Cards */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 hover:border-cyan-400/50 transition-colors">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Profile Views</span>
                                        <div className="w-8 h-8 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                                            <Eye className="w-4 h-4" />
                                        </div>
                                    </div>
                                    <p className="text-2xl font-black text-slate-900 dark:text-white">{analytics.profileViews}</p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                        Unique member visits recorded
                                    </p>
                                </div>

                                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 hover:border-indigo-400/50 transition-colors">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Post Impressions</span>
                                        <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                                            <TrendingUp className="w-4 h-4" />
                                        </div>
                                    </div>
                                    <p className="text-2xl font-black text-slate-900 dark:text-white">{analytics.postImpressions}</p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                        Across {analytics.totalPosts} active posts
                                    </p>
                                </div>

                                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 hover:border-emerald-400/50 transition-colors">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Matching Peers</span>
                                        <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                                            <Users className="w-4 h-4" />
                                        </div>
                                    </div>
                                    <p className="text-2xl font-black text-slate-900 dark:text-white">{analytics.matchingPeersCount}</p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                        Complementary skill partners
                                    </p>
                                </div>

                                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 hover:border-amber-400/50 transition-colors">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Post Engagement</span>
                                        <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-500 flex items-center justify-center">
                                            <Heart className="w-4 h-4" />
                                        </div>
                                    </div>
                                    <p className="text-2xl font-black text-slate-900 dark:text-white">
                                        {analytics.totalLikesReceived + analytics.totalCommentsReceived + analytics.totalRepostsReceived}
                                    </p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                        {analytics.totalLikesReceived} likes · {analytics.totalCommentsReceived} comments · {analytics.totalRepostsReceived} reposts
                                    </p>
                                </div>
                            </div>

                            {/* 7-Day Activity Bar Chart + Engagement Summary */}
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
                                <div className="lg:col-span-2 rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/10 p-4 flex flex-col justify-between">
                                    <div className="flex items-center justify-between mb-4">
                                        <div>
                                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">7-Day Activity Pulse</h3>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                Posts, comments, likes, and swaps over the past 7 days
                                            </p>
                                        </div>
                                        <span className="text-xs font-bold text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-500/15 px-2.5 py-1 rounded-lg">
                                            {totalWeeklyActions} actions this week
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
                                        {analytics.weeklyActivity.map(day => {
                                            const heightPct = day.actions > 0 ? Math.max(18, Math.round((day.actions / maxWeeklyActions) * 100)) : 8;
                                            return (
                                                <div key={day.key} className="flex flex-col items-center gap-1.5 h-full justify-end group">
                                                    <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 opacity-80 group-hover:opacity-100">
                                                        {day.actions}
                                                    </span>
                                                    <div className="w-full max-w-[34px] flex-1 flex items-end">
                                                        <div
                                                            title={`${day.label}: ${day.actions} actions`}
                                                            className={`w-full rounded-t-lg transition-all duration-300 ${
                                                                day.actions > 0
                                                                    ? "bg-gradient-to-t from-cyan-500 to-indigo-500 shadow-sm shadow-cyan-500/20"
                                                                    : "bg-slate-200 dark:bg-white/10"
                                                            }`}
                                                            style={{ height: `${heightPct}%` }}
                                                        />
                                                    </div>
                                                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                                        {day.label}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/10 p-4 flex flex-col justify-between space-y-3">
                                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Your Activity Summary</h3>
                                    <div className="space-y-2.5 text-xs">
                                        <div className="flex items-center justify-between py-1.5 border-b border-slate-200/70 dark:border-white/5">
                                            <span className="text-slate-600 dark:text-slate-400">Likes Given</span>
                                            <span className="font-bold text-slate-900 dark:text-white">{analytics.totalLikesGiven}</span>
                                        </div>
                                        <div className="flex items-center justify-between py-1.5 border-b border-slate-200/70 dark:border-white/5">
                                            <span className="text-slate-600 dark:text-slate-400">Comments Written</span>
                                            <span className="font-bold text-slate-900 dark:text-white">{analytics.totalCommentsGiven}</span>
                                        </div>
                                        <div className="flex items-center justify-between py-1.5 border-b border-slate-200/70 dark:border-white/5">
                                            <span className="text-slate-600 dark:text-slate-400">Hours Taught / Learned</span>
                                            <span className="font-bold text-slate-900 dark:text-white">{analytics.hoursTaught}h / {analytics.hoursLearned}h</span>
                                        </div>
                                        <div className="flex items-center justify-between py-1">
                                            <span className="text-slate-600 dark:text-slate-400">Highest Streak</span>
                                            <span className="font-bold text-orange-600 dark:text-orange-400">{analytics.highestStreak} days</span>
                                        </div>
                                    </div>
                                    <Link
                                        href="/matches"
                                        className="w-full py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold text-center hover:opacity-90 transition-opacity"
                                    >
                                        Discover Best Matches →
                                    </Link>
                                </div>
                            </div>
                        </section>
                    )}

                    {/* TWO-COLUMN CONTENT GRID */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                        {/* MAIN COLUMN */}
                        <div className="lg:col-span-8 space-y-5">
                            {/* About & Interests */}
                            <section className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 shadow-sm space-y-4">
                                <div className="flex items-center justify-between">
                                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                        <BookOpen className="w-5 h-5 text-indigo-500" /> About
                                    </h2>
                                    {showOwnerTools && (
                                        <button
                                            type="button"
                                            onClick={() => setIsEditOpen(true)}
                                            className="p-2 rounded-xl text-slate-500 hover:text-cyan-600 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
                                            title="Edit About section"
                                        >
                                            <Edit3 className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>

                                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                                    {profile.bio?.trim()
                                        ? profile.bio
                                        : isOwnerView
                                            ? "Tell the Swapifhy community about your background, what excites you, and what projects you want to collaborate on."
                                            : "This member has not added a bio yet."}
                                </p>

                                {profile.hobbies && profile.hobbies.trim() && (
                                    <div className="pt-2 border-t border-slate-100 dark:border-white/5">
                                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                                            Interests & Hobbies
                                        </p>
                                        <div className="flex flex-wrap gap-2">
                                            {profile.hobbies.split(",").map(h => h.trim()).filter(Boolean).map((hobby, i) => (
                                                <span
                                                    key={i}
                                                    className="px-3 py-1 rounded-full bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300 text-xs font-semibold border border-slate-200/70 dark:border-white/10"
                                                >
                                                    {hobby}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </section>

                            {/* Skills Matrix */}
                            <section className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 shadow-sm space-y-5">
                                <div className="flex items-center justify-between">
                                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                        <Zap className="w-5 h-5 text-cyan-500" /> Skill Exchange Portfolio
                                    </h2>
                                    {showOwnerTools && (
                                        <button
                                            type="button"
                                            onClick={() => setIsEditOpen(true)}
                                            className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                                        >
                                            <Edit3 className="w-3.5 h-3.5" /> Edit Skills
                                        </button>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-500/[0.06] border border-emerald-200/70 dark:border-emerald-500/20 space-y-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                                                Can Teach & Mentor
                                            </span>
                                            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                                {profile.teachSkills?.length || 0}
                                            </span>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {(profile.teachSkills || []).length > 0 ? (
                                                profile.teachSkills.map((s, idx) => (
                                                    <span
                                                        key={idx}
                                                        className={`px-3 py-1 rounded-full text-xs font-semibold border ${getSkillBadgeColor(s.name)}`}
                                                    >
                                                        {s.name}
                                                    </span>
                                                ))
                                            ) : (
                                                <p className="text-xs text-slate-500 dark:text-slate-400">No teaching skills listed yet.</p>
                                            )}
                                        </div>
                                    </div>

                                    <div className="p-4 rounded-2xl bg-violet-50/60 dark:bg-violet-500/[0.06] border border-violet-200/70 dark:border-violet-500/20 space-y-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-extrabold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                                                Wants to Learn
                                            </span>
                                            <span className="text-xs font-bold text-violet-600 dark:text-violet-400">
                                                {profile.learnSkills?.length || 0}
                                            </span>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {(profile.learnSkills || []).length > 0 ? (
                                                profile.learnSkills.map((s, idx) => (
                                                    <span
                                                        key={idx}
                                                        className="px-3 py-1 rounded-full text-xs font-semibold bg-white dark:bg-slate-900/70 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-500/30"
                                                    >
                                                        {s.name}
                                                    </span>
                                                ))
                                            ) : (
                                                <p className="text-xs text-slate-500 dark:text-slate-400">No learning goals listed yet.</p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </section>

                            {/* INTERACTIVE ACTIVITY & SWAP HISTORY SECTION */}
                            <section id="activity" className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 shadow-sm space-y-5">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div>
                                        <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                            <Sparkles className="w-5 h-5 text-amber-500" /> Activity & Swap History
                                        </h2>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            Preview posts, comments, likes, and completed skill swaps
                                        </p>
                                    </div>

                                    {!profile.isRestricted && (
                                        <div className="flex flex-wrap gap-1.5 bg-slate-100 dark:bg-white/5 p-1 rounded-2xl border border-slate-200/70 dark:border-white/10">
                                            {([
                                                { id: "POSTS", label: "Posts", count: activity.myPosts.length },
                                                { id: "COMMENTS", label: "Comments", count: activity.myComments.length },
                                                { id: "LIKES", label: "Likes", count: activity.likedPosts.length },
                                                { id: "SWAPS", label: "Swap History", count: activity.swapHistory.length }
                                            ] as { id: ActivityTab; label: string; count: number }[]).map(tab => (
                                                <button
                                                    key={tab.id}
                                                    type="button"
                                                    onClick={() => {
                                                        haptic.light();
                                                        setActiveTab(tab.id);
                                                    }}
                                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                                                        activeTab === tab.id
                                                            ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                                                            : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                                    }`}
                                                >
                                                    <span>{tab.label}</span>
                                                    <span className="px-1.5 py-0.5 rounded-md bg-slate-200/80 dark:bg-white/10 text-[10px]">
                                                        {tab.count}
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {profile.isRestricted ? (
                                    <div className="py-10 text-center space-y-2 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-dashed border-slate-200 dark:border-white/10">
                                        <Lock className="w-7 h-7 mx-auto text-slate-400" />
                                        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                                            Activity is restricted by privacy settings
                                        </p>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            Follow {profile.name} or connect to view their posts and swap activity.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {/* TAB 1: POSTS */}
                                        {activeTab === "POSTS" && (
                                            activity.myPosts.length === 0 ? (
                                                <div className="py-10 text-center rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-dashed border-slate-200 dark:border-white/10 space-y-2">
                                                    <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">No posts shared yet</p>
                                                    {showOwnerTools && (
                                                        <Link href="/feed" className="inline-flex text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline">
                                                            Write your first post on Feed →
                                                        </Link>
                                                    )}
                                                </div>
                                            ) : (
                                                activity.myPosts.map(post => {
                                                    const img = resolveMediaUrl(post.mediaUrl);
                                                    const typeBadge = POST_TYPE_STYLES[post.type || "UPDATE"] || POST_TYPE_STYLES.UPDATE;
                                                    return (
                                                        <div key={post.id} className="p-4 rounded-2xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 space-y-3">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <div className="flex items-center gap-2">
                                                                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase ${typeBadge}`}>
                                                                        {post.type || "UPDATE"}
                                                                    </span>
                                                                    <span className="text-xs text-slate-500 dark:text-slate-400">
                                                                        {formatDateShort(post.createdAt)}
                                                                    </span>
                                                                </div>
                                                                {showOwnerTools && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleDeletePost(post.id)}
                                                                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                                                                        title="Delete post"
                                                                    >
                                                                        <Trash2 className="w-3.5 h-3.5" />
                                                                    </button>
                                                                )}
                                                            </div>
                                                            <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                                                                {post.content}
                                                            </p>
                                                            {img && (
                                                                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 max-h-64 bg-slate-100 dark:bg-slate-950">
                                                                    <img
                                                                        src={img}
                                                                        alt="Post attachment"
                                                                        onClick={() => setLightboxUrl(img)}
                                                                        className="w-full max-h-64 object-cover cursor-zoom-in"
                                                                    />
                                                                </div>
                                                            )}
                                                            {post.tags && (
                                                                <div className="flex flex-wrap gap-1.5">
                                                                    {post.tags.split(",").map(t => t.trim()).filter(Boolean).map((tag, idx) => (
                                                                        <span key={idx} className="px-2 py-0.5 rounded-md bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 text-[11px] font-semibold">
                                                                            #{tag}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            )}
                                                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-white/5 text-xs text-slate-500 dark:text-slate-400">
                                                                <div className="flex items-center gap-4">
                                                                    <span className="inline-flex items-center gap-1"><Eye className="w-3.5 h-3.5" /> {post.views || 0}</span>
                                                                    <span className="inline-flex items-center gap-1"><Heart className="w-3.5 h-3.5 text-rose-500" /> {post._count?.likes || 0}</span>
                                                                    <span className="inline-flex items-center gap-1"><MessageSquare className="w-3.5 h-3.5 text-cyan-500" /> {post._count?.comments || 0}</span>
                                                                    <span className="inline-flex items-center gap-1"><Repeat2 className="w-3.5 h-3.5 text-emerald-500" /> {post.repostCount || 0}</span>
                                                                </div>
                                                                <Link href="/feed" className="text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline">
                                                                    Open Feed →
                                                                </Link>
                                                            </div>
                                                        </div>
                                                    );
                                                })
                                            )
                                        )}

                                        {/* TAB 2: COMMENTS PREVIEW */}
                                        {activeTab === "COMMENTS" && (
                                            activity.myComments.length === 0 ? (
                                                <div className="py-10 text-center rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-dashed border-slate-200 dark:border-white/10">
                                                    <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">No comments posted yet</p>
                                                </div>
                                            ) : (
                                                activity.myComments.map(comment => (
                                                    <div key={comment.id} className="p-4 rounded-2xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 space-y-2.5">
                                                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                                                            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                                                                <MessageSquare className="w-3.5 h-3.5 text-cyan-500" />
                                                                Commented on{" "}
                                                                {comment.post?.user ? (
                                                                    <Link href={`/profile?id=${comment.post.user.id}`} className="text-cyan-600 dark:text-cyan-400 hover:underline">
                                                                        {comment.post.user.name}
                                                                    </Link>
                                                                ) : (
                                                                    "a community post"
                                                                )}
                                                            </span>
                                                            <span>{formatDateShort(comment.createdAt)}</span>
                                                        </div>
                                                        <p className="text-sm font-medium text-slate-900 dark:text-white bg-white dark:bg-slate-900/80 px-3.5 py-2.5 rounded-xl border border-slate-200/70 dark:border-white/10">
                                                            &ldquo;{comment.content}&rdquo;
                                                        </p>
                                                        {comment.post?.content && (
                                                            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 pl-2 border-l-2 border-slate-300 dark:border-white/15">
                                                                Original post: {comment.post.content}
                                                            </p>
                                                        )}
                                                    </div>
                                                ))
                                            )
                                        )}

                                        {/* TAB 3: LIKES PREVIEW */}
                                        {activeTab === "LIKES" && (
                                            activity.likedPosts.length === 0 ? (
                                                <div className="py-10 text-center rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-dashed border-slate-200 dark:border-white/10">
                                                    <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">No liked posts yet</p>
                                                </div>
                                            ) : (
                                                activity.likedPosts.map(item => {
                                                    const authorAvatar = resolveMediaUrl(item.user?.avatarUrl);
                                                    const mediaImg = resolveMediaUrl(item.mediaUrl);
                                                    return (
                                                        <div key={item.id} className="p-4 rounded-2xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 space-y-2.5">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <Link href={`/profile?id=${item.user?.id || ""}`} className="flex items-center gap-2.5 group">
                                                                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500 to-amber-500 text-white text-xs font-bold flex items-center justify-center overflow-hidden">
                                                                        {authorAvatar ? (
                                                                            <img src={authorAvatar} alt={item.user?.name || "Member"} className="w-full h-full object-cover" />
                                                                        ) : (
                                                                            item.user?.name?.[0]?.toUpperCase() || "S"
                                                                        )}
                                                                    </div>
                                                                    <div>
                                                                        <p className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-cyan-600 transition-colors">
                                                                            {item.user?.name || "Swapifhy Member"}
                                                                        </p>
                                                                        {item.user?.headline && (
                                                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                                                                                {item.user.headline}
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                </Link>
                                                                <span className="inline-flex items-center gap-1 text-[11px] text-rose-500 font-semibold">
                                                                    <Heart className="w-3.5 h-3.5 fill-rose-500" /> Liked {formatDateShort(item.likedAt || item.createdAt)}
                                                                </span>
                                                            </div>
                                                            <p className="text-sm text-slate-700 dark:text-slate-300 line-clamp-3">
                                                                {item.content}
                                                            </p>
                                                            {mediaImg && (
                                                                <img
                                                                    src={mediaImg}
                                                                    alt="Liked post visual"
                                                                    onClick={() => setLightboxUrl(mediaImg)}
                                                                    className="h-32 w-full object-cover rounded-xl border border-slate-200 dark:border-white/10 cursor-zoom-in"
                                                                />
                                                            )}
                                                        </div>
                                                    );
                                                })
                                            )
                                        )}

                                        {/* TAB 4: SWAP HISTORY */}
                                        {activeTab === "SWAPS" && (
                                            activity.swapHistory.length === 0 ? (
                                                <div className="py-10 text-center rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-dashed border-slate-200 dark:border-white/10 space-y-2">
                                                    <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">No skill swaps recorded yet</p>
                                                    <Link href="/explore" className="inline-flex text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline">
                                                        Find your first swap partner →
                                                    </Link>
                                                </div>
                                            ) : (
                                                activity.swapHistory.map(swap => {
                                                    const partnerImg = resolveMediaUrl(swap.partnerAvatar);
                                                    const statusStyle = SWAP_STATUS_STYLES[swap.status] || SWAP_STATUS_STYLES.PENDING;
                                                    return (
                                                        <div key={swap.id} className="p-4 rounded-2xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                            <div className="flex items-start gap-3">
                                                                <Link href={`/profile?id=${swap.partnerId}`} className="w-11 h-11 rounded-2xl bg-gradient-to-br from-cyan-500 to-indigo-600 text-white font-bold flex items-center justify-center overflow-hidden shrink-0">
                                                                    {partnerImg ? (
                                                                        <img src={partnerImg} alt={swap.partnerName} className="w-full h-full object-cover" />
                                                                    ) : (
                                                                        swap.partnerName?.[0]?.toUpperCase() || "S"
                                                                    )}
                                                                </Link>
                                                                <div className="space-y-1">
                                                                    <div className="flex flex-wrap items-center gap-2">
                                                                        <Link href={`/profile?id=${swap.partnerId}`} className="text-sm font-bold text-slate-900 dark:text-white hover:text-cyan-600 transition-colors">
                                                                            {swap.partnerName}
                                                                        </Link>
                                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase ${statusStyle}`}>
                                                                            {swap.status}
                                                                        </span>
                                                                    </div>
                                                                    {swap.partnerHeadline && (
                                                                        <p className="text-xs text-slate-500 dark:text-slate-400">{swap.partnerHeadline}</p>
                                                                    )}
                                                                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                                                                        {swap.skills.length > 0 ? (
                                                                            swap.skills.map((sk, idx) => (
                                                                                <span key={idx} className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                                                                                    {sk}
                                                                                </span>
                                                                            ))
                                                                        ) : (
                                                                            <span className="text-[11px] text-slate-400">Skill Exchange Session</span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                                                                <span>{formatDateShort(swap.date)}</span>
                                                                {typeof swap.hoursLogged === "number" && swap.hoursLogged > 0 && (
                                                                    <span className="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400">
                                                                        <Clock className="w-3.5 h-3.5" /> {swap.hoursLogged}h logged
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })
                                            )
                                        )}
                                    </div>
                                )}
                            </section>
                        </div>

                        {/* RIGHT SIDEBAR */}
                        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
                            {/* Reputation & Learning Hours Card */}
                            <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 p-5 shadow-sm space-y-4">
                                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                    <Award className="w-4 h-4 text-amber-500" /> Impact & Milestones
                                </h3>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10">
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">Hours Taught</p>
                                        <p className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5">{profile.hoursTaught}h</p>
                                    </div>
                                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10">
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">Hours Learned</p>
                                        <p className="text-lg font-black text-indigo-600 dark:text-indigo-400 mt-0.5">{profile.hoursLearned}h</p>
                                    </div>
                                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10">
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">Completed</p>
                                        <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">{profile.completedSwaps}</p>
                                    </div>
                                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10">
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">Profile Views</p>
                                        <p className="text-lg font-black text-cyan-600 dark:text-cyan-400 mt-0.5">{profile.profileViews}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Quick Cover Theme Customizer (Owner Mode) */}
                            {showOwnerTools && (
                                <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 p-5 shadow-sm space-y-3.5">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                            <Palette className="w-4 h-4 text-cyan-500" /> Quick Cover Theme
                                        </h3>
                                        <button
                                            type="button"
                                            onClick={() => coverInputRef.current?.click()}
                                            className="text-[11px] font-bold text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                                        >
                                            Upload Photo
                                        </button>
                                    </div>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        Switch banner artwork or gradient instantly
                                    </p>
                                    <div className="grid grid-cols-3 gap-2">
                                        {COVER_THEMES.map(theme => {
                                            const isSelected = !profile.coverImageUrl && (profile.coverTheme || "aurora") === theme.id;
                                            return (
                                                <button
                                                    key={theme.id}
                                                    type="button"
                                                    onClick={() => handleQuickThemeSelect(theme.id)}
                                                    style={{ background: theme.gradient }}
                                                    className={`group relative h-14 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                                                        isSelected
                                                            ? "border-slate-900 dark:border-white scale-[1.02] shadow-md"
                                                            : "border-transparent hover:border-slate-300 dark:hover:border-white/30"
                                                    }`}
                                                >
                                                    {theme.imageUrl && (
                                                        <img src={theme.imageUrl} alt={theme.label} className="w-full h-full object-cover opacity-80" />
                                                    )}
                                                    <span className="absolute inset-x-0 bottom-0 bg-slate-950/60 text-white text-[9px] font-bold py-0.5 px-1 truncate">
                                                        {theme.label}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* Public Visitor Link Card */}
                            <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-white/10 p-5 shadow-sm space-y-3">
                                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                    <Globe className="w-4 h-4 text-emerald-500" /> Public Visitor Link
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Share your Swapifhy portfolio URL with learners, mentors, and collaborators.
                                </p>
                                <button
                                    type="button"
                                    onClick={handleShareProfile}
                                    className="w-full py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200/80 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-800 dark:text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
                                >
                                    {copiedLink ? <Check className="w-4 h-4 text-emerald-500" /> : <Share2 className="w-4 h-4 text-cyan-500" />}
                                    {copiedLink ? "Copied to Clipboard!" : "Copy Visitor Profile URL"}
                                </button>
                            </div>
                        </aside>
                    </div>
                </div>
            </div>

            {/* CUSTOMIZE PROFILE MODAL */}
            <AnimatePresence>
                {isEditOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
                    >
                        <motion.div
                            initial={{ scale: 0.96, y: 12 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.96, y: 12 }}
                            className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col"
                        >
                            {/* Modal Header */}
                            <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between shrink-0">
                                <div>
                                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Customize Visitor Profile</h2>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">Personalize your cover, photo, headline, skills & social links</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsEditOpen(false)}
                                    className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Modal Form Body */}
                            <form onSubmit={handleSaveProfile} className="overflow-y-auto p-5 sm:p-6 space-y-5 flex-1">
                                {/* Live Cover & Avatar Preview */}
                                <div className="rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden">
                                    <div
                                        className="relative h-28"
                                        style={{ background: getCoverTheme(formCoverTheme).gradient }}
                                    >
                                        {(resolveMediaUrl(formCoverImageUrl) || getCoverTheme(formCoverTheme).imageUrl) && (
                                            <img
                                                src={resolveMediaUrl(formCoverImageUrl) || getCoverTheme(formCoverTheme).imageUrl}
                                                alt="Banner preview"
                                                className="w-full h-full object-cover opacity-90"
                                            />
                                        )}
                                        <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
                                            <input
                                                ref={modalCoverRef}
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={e => {
                                                    const f = e.target.files?.[0];
                                                    if (f) uploadMediaFile(f, "cover", false);
                                                    e.target.value = "";
                                                }}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => modalCoverRef.current?.click()}
                                                className="px-2.5 py-1 rounded-lg bg-white/90 text-slate-900 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shadow-sm"
                                            >
                                                <Upload className="w-3 h-3" /> {uploadingField === "cover" ? "Uploading..." : "Upload Cover"}
                                            </button>
                                            {formCoverImageUrl && (
                                                <button
                                                    type="button"
                                                    onClick={() => setFormCoverImageUrl("")}
                                                    className="px-2 py-1 rounded-lg bg-rose-500 text-white text-[11px] font-bold cursor-pointer"
                                                >
                                                    Clear Photo
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                    <div className="px-4 pb-4 -mt-8 flex items-end justify-between">
                                        <div className="relative w-16 h-16 rounded-2xl overflow-hidden ring-4 ring-white dark:ring-slate-900 bg-gradient-to-br from-cyan-500 to-indigo-600 flex items-center justify-center text-white text-xl font-black">
                                            {resolveMediaUrl(formAvatarUrl) ? (
                                                <img src={resolveMediaUrl(formAvatarUrl)} alt="Avatar preview" className="w-full h-full object-cover" />
                                            ) : (
                                                formName?.[0]?.toUpperCase() || "S"
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2 pt-9">
                                            <input
                                                ref={modalAvatarRef}
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={e => {
                                                    const f = e.target.files?.[0];
                                                    if (f) uploadMediaFile(f, "avatar", false);
                                                    e.target.value = "";
                                                }}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => modalAvatarRef.current?.click()}
                                                className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                                            >
                                                <ImageIcon className="w-3.5 h-3.5 text-cyan-500" />
                                                {uploadingField === "avatar" ? "Uploading..." : "Upload Avatar"}
                                            </button>
                                            {formAvatarUrl && (
                                                <button
                                                    type="button"
                                                    onClick={() => setFormAvatarUrl("")}
                                                    className="text-xs font-semibold text-rose-500 hover:underline cursor-pointer"
                                                >
                                                    Reset
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Preset Cover Theme Picker */}
                                <div className="space-y-2">
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                        Cover Theme Swatch
                                    </label>
                                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                                        {COVER_THEMES.map(t => (
                                            <button
                                                key={t.id}
                                                type="button"
                                                onClick={() => {
                                                    setFormCoverTheme(t.id);
                                                    setFormCoverImageUrl("");
                                                }}
                                                style={{ background: t.gradient }}
                                                className={`h-11 rounded-xl relative overflow-hidden border-2 transition-all cursor-pointer ${
                                                    !formCoverImageUrl && formCoverTheme === t.id
                                                        ? "border-slate-900 dark:border-white scale-[1.03]"
                                                        : "border-transparent"
                                                }`}
                                            >
                                                {t.imageUrl && <img src={t.imageUrl} alt={t.label} className="w-full h-full object-cover opacity-80" />}
                                                <span className="absolute inset-x-0 bottom-0 bg-black/55 text-white text-[9px] font-bold py-0.5 truncate px-1">
                                                    {t.label}
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                            Display Name *
                                        </label>
                                        <input
                                            type="text"
                                            value={formName}
                                            onChange={e => setFormName(e.target.value)}
                                            required
                                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white outline-none focus:border-cyan-500"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                            Location
                                        </label>
                                        <input
                                            type="text"
                                            value={formLocation}
                                            onChange={e => setFormLocation(e.target.value)}
                                            placeholder="e.g. Bengaluru, India"
                                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white outline-none focus:border-cyan-500"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                        Professional Headline
                                    </label>
                                    <input
                                        type="text"
                                        value={formHeadline}
                                        onChange={e => setFormHeadline(e.target.value)}
                                        placeholder="e.g. Full-Stack Developer · Learning Acoustic Guitar"
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white outline-none focus:border-cyan-500"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                        About / Bio
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={formBio}
                                        onChange={e => setFormBio(e.target.value)}
                                        placeholder="Tell visitors what you love teaching and what projects you're exploring..."
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white outline-none focus:border-cyan-500 resize-none"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                        Hobbies & Interests (comma-separated)
                                    </label>
                                    <input
                                        type="text"
                                        value={formHobbies}
                                        onChange={e => setFormHobbies(e.target.value)}
                                        placeholder="Photography, Chess, Indie Games, Cooking"
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white outline-none focus:border-cyan-500"
                                    />
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <SkillTagManager
                                        title="Skills I Can Teach"
                                        tags={formTeach}
                                        onUpdate={setFormTeach}
                                        color="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
                                    />
                                    <SkillTagManager
                                        title="Skills I Want to Learn"
                                        tags={formLearn}
                                        onUpdate={setFormLearn}
                                        color="bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30"
                                    />
                                </div>

                                {/* Social Links */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div className="space-y-1">
                                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">GitHub</label>
                                        <input
                                            type="text"
                                            value={formGithub}
                                            onChange={e => setFormGithub(e.target.value)}
                                            placeholder="github.com/username"
                                            className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs sm:text-sm text-slate-900 dark:text-white outline-none focus:border-cyan-500"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">LinkedIn</label>
                                        <input
                                            type="text"
                                            value={formLinkedin}
                                            onChange={e => setFormLinkedin(e.target.value)}
                                            placeholder="linkedin.com/in/username"
                                            className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs sm:text-sm text-slate-900 dark:text-white outline-none focus:border-cyan-500"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">Instagram</label>
                                        <input
                                            type="text"
                                            value={formInstagram}
                                            onChange={e => setFormInstagram(e.target.value)}
                                            placeholder="instagram.com/username"
                                            className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs sm:text-sm text-slate-900 dark:text-white outline-none focus:border-cyan-500"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">Portfolio / Website</label>
                                        <input
                                            type="text"
                                            value={formOtherLink}
                                            onChange={e => setFormOtherLink(e.target.value)}
                                            placeholder="https://yourportfolio.dev"
                                            className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs sm:text-sm text-slate-900 dark:text-white outline-none focus:border-cyan-500"
                                        />
                                    </div>
                                </div>

                                {/* Visitor Privacy Toggle */}
                                <div className="space-y-2">
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                        Visitor Profile Visibility
                                    </label>
                                    <div className="grid grid-cols-3 gap-2">
                                        {[
                                            { id: "PUBLIC", label: "Public", desc: "Visible to all peers" },
                                            { id: "FOLLOWERS_ONLY", label: "Followers", desc: "Details for followers" },
                                            { id: "PRIVATE", label: "Private", desc: "Bio & activity hidden" }
                                        ].map(opt => (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                onClick={() => setFormPrivacy(opt.id)}
                                                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                                                    formPrivacy === opt.id
                                                        ? "bg-cyan-50 dark:bg-cyan-500/15 border-cyan-500 text-cyan-900 dark:text-white"
                                                        : "bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300"
                                                }`}
                                            >
                                                <p className="text-xs font-bold">{opt.label}</p>
                                                <p className="text-[10px] opacity-75">{opt.desc}</p>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-white/10">
                                    <button
                                        type="button"
                                        onClick={() => setIsEditOpen(false)}
                                        className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="px-6 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-xs sm:text-sm font-bold shadow-md shadow-cyan-500/20 hover:opacity-95 transition-opacity disabled:opacity-60 cursor-pointer"
                                    >
                                        {saving ? "Saving..." : "Save Profile"}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* IMAGE LIGHTBOX */}
            <AnimatePresence>
                {lightboxUrl && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setLightboxUrl(null)}
                        className="fixed inset-0 z-[60] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out"
                    >
                        <button
                            type="button"
                            onClick={() => setLightboxUrl(null)}
                            className="absolute top-5 right-5 p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20"
                        >
                            <X className="w-5 h-5" />
                        </button>
                        <img
                            src={lightboxUrl}
                            alt="Full preview"
                            className="max-w-full max-h-[88vh] rounded-2xl object-contain shadow-2xl"
                        />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* LIVE CHAT PANEL */}
            {activeChatSwapId && (
                <ChatPanel
                    swapId={activeChatSwapId}
                    currentUserId={viewerId || undefined}
                    onClose={() => setActiveChatSwapId(null)}
                />
            )}
        </>
    );
}
