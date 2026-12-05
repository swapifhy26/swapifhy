// TAILWIND SAFELIST FOR DYNAMIC CLASSES
// bg-orange-500 bg-orange-500/15 text-orange-500 border-orange-500/50
// bg-secondary bg-secondary/15 text-secondary border-secondary/50
// bg-accent bg-accent/15 text-accent border-accent/50
// bg-primary bg-primary/15 text-primary border-primary/50
import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    Send, Zap, MessageSquare, Heart, MoreHorizontal, CheckCircle2,
    TrendingUp, Activity, Edit2, Archive, Trash2, Bookmark, EyeOff,
    Download, Repeat, Share, Sparkles, Compass, ArrowRight, Users,
    Image as ImageIcon, Eye, Flame, Award, BarChart3, Hash, X,
    MapPin, BookOpen, ExternalLink, Clock, Layers
} from "lucide-react";
import { useRouter } from "next/router";
import { API_URL } from "../lib/api";
import { ChatPanel } from "../components/ChatPanel";
import { Loader } from "../components/ui/Loader";
import { haptic } from "../lib/haptics";
import {
    getCoverTheme,
    resolveMediaUrl,
    getSkillBadgeColor,
    FEATURED_POST_VISUALS
} from "../lib/profileThemes";

type FeedFilter = "ALL" | "OFFER" | "REQUEST" | "BOUNTY" | "WELCOME";
type ActivityPreviewTab = "POSTS" | "COMMENTS" | "LIKES" | "SWAPS";

export default function SwapFeed() {
    const [posts, setPosts] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [content, setContent] = useState("");
    const [postType, setPostType] = useState("UPDATE");
    const [postTags, setPostTags] = useState("");
    const [mediaUrl, setMediaUrl] = useState("");
    const [uploadingMedia, setUploadingMedia] = useState(false);
    const [showVisualPicker, setShowVisualPicker] = useState(false);

    const [activeUser, setActiveUser] = useState<any>(null);
    const [analytics, setAnalytics] = useState<any>(null);
    const [activity, setActivity] = useState<any>(null);
    const [activityTab, setActivityTab] = useState<ActivityPreviewTab>("POSTS");

    const [trending, setTrending] = useState<{ trendingSkills: any[]; totalMembers: number; activeSwaps: number }>({
        trendingSkills: [],
        totalMembers: 0,
        activeSwaps: 0
    });

    const [feedFilter, setFeedFilter] = useState<FeedFilter>("ALL");
    const [selectedSkillTag, setSelectedSkillTag] = useState<string>("");
    const [expandedComments, setExpandedComments] = useState<{ [key: string]: boolean }>({});
    const [commentInputs, setCommentInputs] = useState<{ [key: string]: string }>({});
    const [isFocused, setIsFocused] = useState(false);
    const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);
    const [editingPostId, setEditingPostId] = useState<string | null>(null);
    const [editContent, setEditContent] = useState("");
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [activeSwapId, setActiveSwapId] = useState<string | null>(null);
    const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

    const [sidebarMatches, setSidebarMatches] = useState<any[]>([]);
    const [matchesLoading, setMatchesLoading] = useState(true);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const composerRef = useRef<HTMLTextAreaElement>(null);
    const router = useRouter();

    const [toastMessage, setToastMessage] = useState<string | null>(null);
    const showToast = (msg: string) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(null), 3000);
    };

    const loadAllFeedData = async () => {
        const token = localStorage.getItem("swapifhy_token");
        if (!token) { router.push("/auth"); return; }

        const savedUser = JSON.parse(localStorage.getItem("swapifhy_user") || "{}");
        if (savedUser?.id) setActiveUser(savedUser);

        try {
            const headers = { Authorization: `Bearer ${token}` };
            const [profRes, streamRes, trendRes, matchRes, analyticsRes] = await Promise.all([
                fetch(`${API_URL}/api/user/profile`, { headers }).then(r => r.ok ? r.json() : null).catch(() => null),
                fetch(`${API_URL}/api/posts/stream`, { headers }).then(r => r.ok ? r.json() : null).catch(() => null),
                fetch(`${API_URL}/api/posts/trending`, { headers }).then(r => r.ok ? r.json() : null).catch(() => null),
                fetch(`${API_URL}/api/match/sync-matrix`, { headers }).then(r => r.ok ? r.json() : null).catch(() => null),
                fetch(`${API_URL}/api/user/analytics`, { headers }).then(r => r.ok ? r.json() : null).catch(() => null)
            ]);

            if (profRes?.user) {
                const u = profRes.user;
                const hasSkills = (u.teachSkills?.length || 0) > 0 || (u.learnSkills?.length || 0) > 0;
                if (!hasSkills && localStorage.getItem("swapifhy_has_skills") !== "true") {
                    router.replace("/onboarding");
                    return;
                }
                if (hasSkills) localStorage.setItem("swapifhy_has_skills", "true");
                setActiveUser(u);
                localStorage.setItem("swapifhy_user", JSON.stringify({ ...savedUser, ...u }));
            }

            if (streamRes) {
                setPosts(Array.isArray(streamRes) ? streamRes : streamRes.posts || []);
            }
            if (trendRes?.trendingSkills) {
                setTrending(trendRes);
            }
            if (matchRes?.matches) {
                setSidebarMatches(matchRes.matches.slice(0, 4));
            }
            if (analyticsRes?.analytics) {
                setAnalytics(analyticsRes.analytics);
                setActivity(analyticsRes.activity);
            }
        } catch (error) {
            console.error("Feed sync failed", error);
        } finally {
            setLoading(false);
            setMatchesLoading(false);
        }
    };

    useEffect(() => {
        loadAllFeedData();
    }, []);

    const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadingMedia(true);
        const formData = new FormData();
        formData.append("image", file);
        try {
            const token = localStorage.getItem("swapifhy_token");
            const res = await fetch(`${API_URL}/api/upload`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
                body: formData
            });
            if (res.ok) {
                const data = await res.json();
                setMediaUrl(data.url);
                setShowVisualPicker(false);
                showToast("Image attached to your post!");
            } else {
                showToast("Image upload failed (max 5MB JPG/PNG/WebP).");
            }
        } catch {
            showToast("Failed to upload image.");
        } finally {
            setUploadingMedia(false);
        }
    };

    const handleBroadcast = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!content.trim()) return;
        const token = localStorage.getItem("swapifhy_token");
        haptic.success();
        try {
            const res = await fetch(`${API_URL}/api/posts/broadcast`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                    content,
                    type: postType,
                    mediaUrl: mediaUrl || undefined,
                    tags: postTags || undefined
                })
            });
            if (res.ok) {
                const data = await res.json();
                setPosts(prev => [data, ...prev]);
                setContent("");
                setPostTags("");
                setMediaUrl("");
                setPostType("UPDATE");
                showToast("Broadcast published to the Swapifhy Feed!");
            }
        } catch (error) {
            console.error("Broadcast failed", error);
        }
    };

    const handleRepost = async (post: any) => {
        try {
            haptic.light();
            const token = localStorage.getItem("swapifhy_token");
            await fetch(`${API_URL}/api/posts/broadcast`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                    content: `🔁 Reposted from @${post.user.name}\n\n${post.content}`,
                    type: post.type === "WELCOME" ? "UPDATE" : post.type,
                    mediaUrl: post.mediaUrl || undefined,
                    tags: post.tags || undefined,
                    originalPostId: post.id
                })
            });
            showToast("Successfully reposted to your feed!");
            loadAllFeedData();
        } catch {
            showToast("Failed to repost.");
        }
    };

    const handleShare = (post: any) => {
        haptic.light();
        const url = `https://swapifhy.com/feed`;
        if (navigator.share) {
            navigator.share({
                title: `Swapifhy Post by ${post.user?.name || "Member"}`,
                text: post.content,
                url
            }).catch(() => {});
        } else {
            navigator.clipboard.writeText(url);
            showToast("Feed link copied to clipboard!");
        }
    };

    const handleDelete = async (postId: string) => {
        const token = localStorage.getItem("swapifhy_token");
        try {
            const res = await fetch(`${API_URL}/api/posts/${postId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                setPosts(prev => prev.filter(p => p.id !== postId));
                setActiveDropdownId(null);
                showToast("Post removed.");
            }
        } catch (error) { console.error("Delete failed", error); }
    };

    const handleArchive = async (postId: string) => {
        const token = localStorage.getItem("swapifhy_token");
        try {
            const res = await fetch(`${API_URL}/api/posts/${postId}/archive`, {
                method: "PATCH",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                setPosts(prev => prev.filter(p => p.id !== postId));
                setActiveDropdownId(null);
                showToast("Post archived.");
            }
        } catch (error) { console.error("Archive failed", error); }
    };

    const saveEdit = async (postId: string) => {
        if (!editContent.trim()) return;
        const token = localStorage.getItem("swapifhy_token");
        try {
            const res = await fetch(`${API_URL}/api/posts/${postId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ content: editContent })
            });
            if (res.ok) {
                const data = await res.json();
                setPosts(prev => prev.map(p => p.id === postId ? { ...p, content: data.content } : p));
                setEditingPostId(null);
                showToast("Post updated.");
            }
        } catch (error) { console.error("Edit failed", error); }
    };

    const handleLike = async (postId: string, isLiked: boolean) => {
        haptic.light();
        const token = localStorage.getItem("swapifhy_token");
        try {
            const method = isLiked ? "DELETE" : "POST";
            await fetch(`${API_URL}/api/engagement/like`, {
                method,
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ postId })
            });
            setPosts(prev => prev.map(p => {
                if (p.id === postId) {
                    const likes = isLiked
                        ? (p.likes || []).filter((l: any) => l.userId !== activeUser?.id)
                        : [...(p.likes || []), { userId: activeUser?.id }];
                    return { ...p, likes };
                }
                return p;
            }));
        } catch (error) { console.error("Like failed", error); }
    };

    const submitComment = async (postId: string) => {
        const commentText = commentInputs[postId];
        if (!commentText?.trim()) return;
        haptic.light();
        const token = localStorage.getItem("swapifhy_token");
        try {
            const res = await fetch(`${API_URL}/api/engagement/comment`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ postId, content: commentText })
            });
            const data = await res.json();
            if (res.ok) {
                setPosts(prev => prev.map(p => p.id === postId ? { ...p, comments: [...(p.comments || []), data] } : p));
                setCommentInputs(prev => ({ ...prev, [postId]: "" }));
            }
        } catch (error) { console.error("Comment failed", error); }
    };

    const handleInitiateSync = async (receiverId: string) => {
        haptic.medium();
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
        } catch (error) { console.error("Sync failed", error); }
    };

    const toggleComments = (postId: string) => {
        haptic.light();
        setExpandedComments(prev => ({ ...prev, [postId]: !prev[postId] }));
    };

    const filteredPosts = useMemo(() => {
        return posts.filter(p => {
            if (feedFilter !== "ALL" && p.type !== feedFilter) return false;
            if (selectedSkillTag) {
                const q = selectedSkillTag.toLowerCase();
                const inTags = (p.tags || "").toLowerCase().includes(q);
                const inContent = (p.content || "").toLowerCase().includes(q);
                const inUserSkills =
                    (p.user?.skillsTeaching || []).some((st: any) => st.skill?.name?.toLowerCase().includes(q)) ||
                    (p.user?.skillsLearning || []).some((sl: any) => sl.skill?.name?.toLowerCase().includes(q));
                return inTags || inContent || inUserSkills;
            }
            return true;
        });
    }, [posts, feedFilter, selectedSkillTag]);

    const userCover = getCoverTheme(activeUser?.coverTheme);
    const resolvedCoverImg = resolveMediaUrl(activeUser?.coverImageUrl) || userCover.imageUrl;
    const resolvedAvatar = resolveMediaUrl(activeUser?.avatarUrl);

    const useStarterPrompt = (preset: (typeof FEATURED_POST_VISUALS)[number]) => {
        haptic.light();
        setContent(preset.defaultPrompt);
        setPostType(preset.defaultType);
        setMediaUrl(preset.url);
        setShowVisualPicker(false);
        composerRef.current?.focus();
        window.scrollTo({ top: 0, behavior: "smooth" });
        showToast(`Loaded "${preset.title}" starter!`);
    };

    return (
        <div className="w-full min-h-screen bg-background relative overflow-x-clip pt-[calc(4.75rem+env(safe-area-inset-top,0px))] md:pt-28 pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] md:pb-24 bg-grid">
            <div className="max-w-[1240px] mx-auto px-3 sm:px-6 relative z-10 w-full grid grid-cols-1 lg:grid-cols-12 gap-5 md:gap-6 lg:gap-7">

                {/* ── LEFT COLUMN: LINKEDIN PROFILE, ANALYTICS & ACTIVITY SNAPSHOT ── */}
                <aside className="hidden lg:block lg:col-span-3 space-y-5">
                    <div className="sticky top-28 space-y-5">
                        {/* Profile Identity + Analytics Card */}
                        <div className="glass-elite rounded-3xl overflow-hidden border border-border/80 shadow-lg">
                            {/* Customizable Cover Banner */}
                            <div
                                className="h-24 w-full relative overflow-hidden"
                                style={{ background: userCover.gradient }}
                            >
                                {resolvedCoverImg && (
                                    <img
                                        src={resolvedCoverImg}
                                        alt="Cover banner"
                                        className="w-full h-full object-cover opacity-90"
                                    />
                                )}
                                <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
                                <button
                                    onClick={() => router.push("/profile?edit=1")}
                                    className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/40 hover:bg-black/60 text-white backdrop-blur-md transition-all"
                                    title="Customize Profile & Banner"
                                >
                                    <Edit2 className="w-3.5 h-3.5" />
                                </button>
                            </div>

                            {/* Centered Avatar — Cleanly below banner, zero text overlap */}
                            <div className="px-5 pb-5 relative text-center">
                                <div className="-mt-10 mb-3 flex justify-center">
                                    <button
                                        onClick={() => router.push("/profile")}
                                        className="w-20 h-20 rounded-2xl bg-surface border-[3px] border-background shadow-xl overflow-hidden flex items-center justify-center text-2xl font-heading font-black text-primary ring-2 ring-primary/20 hover:scale-105 transition-transform"
                                    >
                                        {resolvedAvatar ? (
                                            <img src={resolvedAvatar} alt={activeUser?.name} className="w-full h-full object-cover" />
                                        ) : (
                                            <span>{activeUser?.name?.charAt(0) || "?"}</span>
                                        )}
                                    </button>
                                </div>

                                <div className="flex items-center justify-center gap-1.5">
                                    <h3
                                        onClick={() => router.push("/profile")}
                                        className="text-base font-heading font-extrabold text-foreground hover:text-primary cursor-pointer transition-colors truncate"
                                    >
                                        {activeUser?.name || "Member"}
                                    </h3>
                                    <CheckCircle2 className="w-4 h-4 text-[#5BC4C0] shrink-0" />
                                </div>

                                <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed">
                                    {activeUser?.headline ||
                                        (activeUser?.teachSkills?.length > 0
                                            ? `Teaching ${activeUser.teachSkills.slice(0, 2).map((s: any) => s.name).join(" & ")}`
                                            : "Peer Learner & Swapper on Swapifhy")}
                                </p>

                                {activeUser?.location && (
                                    <p className="text-[11px] text-muted-foreground/80 mt-1.5 flex items-center justify-center gap-1">
                                        <MapPin className="w-3 h-3" /> {activeUser.location}
                                    </p>
                                )}

                                {/* Skill Pills */}
                                {(activeUser?.teachSkills?.length > 0 || activeUser?.learnSkills?.length > 0) && (
                                    <div className="flex flex-wrap justify-center gap-1.5 mt-3">
                                        {activeUser?.teachSkills?.slice(0, 2).map((s: any) => (
                                            <span key={s.name} className={`px-2 py-0.5 rounded-md text-[10px] font-bold border uppercase ${getSkillBadgeColor(s.name)}`}>
                                                {s.name}
                                            </span>
                                        ))}
                                        {activeUser?.learnSkills?.slice(0, 1).map((s: any) => (
                                            <span key={s.name} className="px-2 py-0.5 rounded-md text-[10px] font-bold border bg-foreground/5 text-muted-foreground border-border uppercase">
                                                +{s.name}
                                            </span>
                                        ))}
                                    </div>
                                )}

                                <hr className="border-t border-border/70 my-4" />

                                {/* Live Analytics Summary */}
                                <div className="space-y-2.5 text-left">
                                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground/70 mb-1">
                                        <span className="flex items-center gap-1.5"><BarChart3 className="w-3.5 h-3.5 text-primary" /> Analytics</span>
                                        <button onClick={() => router.push("/profile#analytics")} className="text-primary hover:underline text-[10px]">
                                            View all
                                        </button>
                                    </div>

                                    <button
                                        onClick={() => router.push("/profile#analytics")}
                                        className="w-full flex justify-between items-center text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-foreground/[0.04] px-2 py-1.5 rounded-lg transition-colors"
                                    >
                                        <span className="flex items-center gap-2"><Eye className="w-3.5 h-3.5 text-[#5BC4C0]" /> Profile views</span>
                                        <span className="text-foreground font-mono font-bold">{analytics?.profileViews ?? activeUser?.profileViews ?? 0}</span>
                                    </button>

                                    <button
                                        onClick={() => router.push("/profile#analytics")}
                                        className="w-full flex justify-between items-center text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-foreground/[0.04] px-2 py-1.5 rounded-lg transition-colors"
                                    >
                                        <span className="flex items-center gap-2"><TrendingUp className="w-3.5 h-3.5 text-[#6B8FD4]" /> Post impressions</span>
                                        <span className="text-foreground font-mono font-bold">{analytics?.postImpressions ?? 0}</span>
                                    </button>

                                    <button
                                        onClick={() => router.push("/network")}
                                        className="w-full flex justify-between items-center text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-foreground/[0.04] px-2 py-1.5 rounded-lg transition-colors"
                                    >
                                        <span className="flex items-center gap-2"><Users className="w-3.5 h-3.5 text-[#F07060]" /> Matching peers</span>
                                        <span className="text-foreground font-mono font-bold">{analytics?.matchingPeersCount ?? 0}</span>
                                    </button>
                                </div>

                                {/* Profile & Visitor Preview CTAs */}
                                <div className="grid grid-cols-2 gap-2 mt-4">
                                    <button
                                        onClick={() => router.push("/profile")}
                                        className="py-2 px-2.5 rounded-xl bg-primary text-white text-[11px] font-bold hover:opacity-90 transition-all shadow-sm"
                                    >
                                        My Profile
                                    </button>
                                    <button
                                        onClick={() => router.push("/profile?preview=visitor")}
                                        className="py-2 px-2.5 rounded-xl bg-foreground/5 hover:bg-foreground/10 border border-border text-foreground text-[11px] font-bold flex items-center justify-center gap-1 transition-all"
                                    >
                                        <Eye className="w-3.5 h-3.5" /> Visitor
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Interactive Activity Preview Mini-Panel */}
                        <div className="glass-elite rounded-3xl p-4 border border-border/80 shadow-md">
                            <div className="flex items-center justify-between mb-3">
                                <span className="text-[11px] font-tech font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                                    <Layers className="w-3.5 h-3.5 text-primary" /> Your Activity
                                </span>
                                <button
                                    onClick={() => router.push("/profile#activity")}
                                    className="text-[11px] font-bold text-primary hover:underline"
                                >
                                    Expand →
                                </button>
                            </div>

                            <div className="grid grid-cols-4 gap-1 bg-foreground/[0.04] p-1 rounded-xl mb-3">
                                {([
                                    { key: "POSTS", label: "Posts", count: activity?.myPosts?.length ?? 0 },
                                    { key: "COMMENTS", label: "Notes", count: activity?.myComments?.length ?? 0 },
                                    { key: "LIKES", label: "Likes", count: activity?.likedPosts?.length ?? 0 },
                                    { key: "SWAPS", label: "Swaps", count: activity?.swapHistory?.length ?? 0 }
                                ] as const).map(tab => (
                                    <button
                                        key={tab.key}
                                        onClick={() => setActivityTab(tab.key)}
                                        className={`py-1.5 rounded-lg text-[10px] font-bold transition-all flex flex-col items-center ${
                                            activityTab === tab.key
                                                ? "bg-surface text-foreground shadow-sm border border-border/60"
                                                : "text-muted-foreground hover:text-foreground"
                                        }`}
                                    >
                                        <span>{tab.count}</span>
                                        <span className="opacity-80">{tab.label}</span>
                                    </button>
                                ))}
                            </div>

                            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                                {activityTab === "POSTS" && (
                                    activity?.myPosts?.length ? activity.myPosts.slice(0, 3).map((p: any) => (
                                        <div key={p.id} onClick={() => router.push("/profile#activity")} className="p-2.5 rounded-xl bg-foreground/[0.03] hover:bg-foreground/[0.06] border border-border/50 cursor-pointer transition-all">
                                            <p className="text-[11px] text-foreground line-clamp-2 font-medium">{p.content}</p>
                                            <div className="flex items-center gap-3 mt-1 text-[10px] text-muted-foreground">
                                                <span>♥ {p._count?.likes ?? 0}</span>
                                                <span>💬 {p._count?.comments ?? 0}</span>
                                                <span>👁 {p.views ?? 0}</span>
                                            </div>
                                        </div>
                                    )) : <p className="text-[11px] text-muted-foreground text-center py-4">Share your first post above!</p>
                                )}

                                {activityTab === "COMMENTS" && (
                                    activity?.myComments?.length ? activity.myComments.slice(0, 3).map((c: any) => (
                                        <div key={c.id} onClick={() => router.push("/profile#activity")} className="p-2.5 rounded-xl bg-foreground/[0.03] hover:bg-foreground/[0.06] border border-border/50 cursor-pointer transition-all">
                                            <p className="text-[11px] text-foreground line-clamp-2">"{c.content}"</p>
                                            <p className="text-[10px] text-muted-foreground mt-1 truncate">on {c.post?.user?.name || "Post"}</p>
                                        </div>
                                    )) : <p className="text-[11px] text-muted-foreground text-center py-4">No comments written yet.</p>
                                )}

                                {activityTab === "LIKES" && (
                                    activity?.likedPosts?.length ? activity.likedPosts.slice(0, 3).map((lp: any) => (
                                        <div key={lp.id} onClick={() => router.push("/profile#activity")} className="p-2.5 rounded-xl bg-foreground/[0.03] hover:bg-foreground/[0.06] border border-border/50 cursor-pointer transition-all">
                                            <p className="text-[11px] font-bold text-foreground truncate">{lp.user?.name}</p>
                                            <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">{lp.content}</p>
                                        </div>
                                    )) : <p className="text-[11px] text-muted-foreground text-center py-4">No liked posts yet.</p>
                                )}

                                {activityTab === "SWAPS" && (
                                    activity?.swapHistory?.length ? activity.swapHistory.slice(0, 3).map((sw: any) => (
                                        <div key={sw.id} onClick={() => router.push("/profile#activity")} className="p-2.5 rounded-xl bg-foreground/[0.03] hover:bg-foreground/[0.06] border border-border/50 cursor-pointer transition-all">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-[11px] font-bold text-foreground truncate">{sw.partnerName}</span>
                                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                                    sw.status === "COMPLETED" ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                                    : sw.status === "ACCEPTED" ? "bg-primary/15 text-primary"
                                                    : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                                                }`}>{sw.status}</span>
                                            </div>
                                            <p className="text-[10px] text-muted-foreground truncate mt-0.5">
                                                {sw.skills?.length ? sw.skills.join(" • ") : "Skill Exchange"}
                                            </p>
                                        </div>
                                    )) : <p className="text-[11px] text-muted-foreground text-center py-4">Start a swap in Explore!</p>
                                )}
                            </div>
                        </div>
                    </div>
                </aside>

                {/* ── MAIN CENTER COLUMN ── */}
                <div className="col-span-1 lg:col-span-6 space-y-5">

                    {/* Mobile Quick Profile + Visitor View + Trending Strip (< lg) */}
                    <div className="lg:hidden space-y-3">
                        <div className="glass-elite rounded-2xl p-3 sm:p-3.5 border border-border/80 flex flex-wrap items-center justify-between gap-2.5">
                            <div
                                onClick={() => router.push("/profile")}
                                className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
                            >
                                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-surface border border-border overflow-hidden flex items-center justify-center font-bold text-primary shrink-0">
                                    {resolvedAvatar ? (
                                        <img src={resolvedAvatar} alt={activeUser?.name} className="w-full h-full object-cover" />
                                    ) : (
                                        activeUser?.name?.charAt(0) || "?"
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <div className="text-sm font-heading font-bold text-foreground truncate flex items-center gap-1">
                                        {activeUser?.name || "Your Profile"}
                                        <CheckCircle2 className="w-3.5 h-3.5 text-[#5BC4C0] shrink-0" />
                                    </div>
                                    <div className="text-[11px] text-muted-foreground flex items-center gap-2 truncate">
                                        <span>👁 {analytics?.profileViews ?? activeUser?.profileViews ?? 0} views</span>
                                        <span>•</span>
                                        <span>📈 {analytics?.postImpressions ?? 0} reach</span>
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                    onClick={() => router.push("/profile?preview=visitor")}
                                    className="px-2.5 py-1.5 rounded-xl bg-foreground/5 border border-border text-[11px] font-bold text-foreground flex items-center gap-1"
                                >
                                    <Eye className="w-3.5 h-3.5" /> Visitor
                                </button>
                                <button
                                    onClick={() => router.push("/profile")}
                                    className="px-2.5 py-1.5 rounded-xl bg-primary text-white text-[11px] font-bold"
                                >
                                    Profile
                                </button>
                            </div>
                        </div>

                        {trending.trendingSkills.length > 0 && (
                            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                                <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground shrink-0 flex items-center gap-1 pl-1">
                                    <Flame className="w-3.5 h-3.5 text-[#F07060]" /> Trending:
                                </span>
                                {trending.trendingSkills.slice(0, 6).map(sk => (
                                    <button
                                        key={sk.name}
                                        onClick={() => setSelectedSkillTag(prev => prev === sk.name ? "" : sk.name)}
                                        className={`px-3 py-1 rounded-full text-[11px] font-bold border shrink-0 transition-all ${
                                            selectedSkillTag === sk.name
                                                ? "bg-primary text-white border-primary"
                                                : "bg-surface border-border text-foreground hover:border-primary/40"
                                        }`}
                                    >
                                        #{sk.name}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* LinkedIn-Style Post Composer */}
                    <div className={`glass-elite rounded-3xl p-4 sm:p-5 md:p-6 transition-all duration-300 border border-border/80 shadow-md ${isFocused ? 'ring-2 ring-primary/35' : ''}`}>
                        <div className="flex items-center justify-between gap-2 mb-3">
                            <div className="min-w-0">
                                <h3 className="text-base sm:text-lg font-heading font-extrabold text-foreground tracking-tight flex items-center gap-2">
                                    Start a Skill Post
                                    <Sparkles className="w-4 h-4 text-[#5BC4C0] shrink-0" />
                                </h3>
                                <p className="text-xs text-muted-foreground">Share what you built, offer mentorship, or request a swap</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowVisualPicker(v => !v)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary/10 hover:bg-primary/15 text-primary text-xs font-bold border border-primary/20 transition-all shrink-0"
                            >
                                <ImageIcon className="w-3.5 h-3.5" /> Templates
                            </button>
                        </div>

                        <form onSubmit={handleBroadcast}>
                            <div className="flex gap-3.5">
                                <div className="w-11 h-11 rounded-2xl bg-surface border border-border flex items-center justify-center text-foreground font-bold shrink-0 overflow-hidden">
                                    {resolvedAvatar ? (
                                        <img src={resolvedAvatar} alt={activeUser?.name} className="w-full h-full object-cover" />
                                    ) : (
                                        activeUser?.name?.charAt(0) || "U"
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <textarea
                                        ref={composerRef}
                                        value={content}
                                        onChange={e => setContent(e.target.value)}
                                        onFocus={() => setIsFocused(true)}
                                        onBlur={() => setIsFocused(false)}
                                        placeholder="Share a skill insight, study goal, or offer to swap..."
                                        className="w-full bg-foreground/[0.03] border border-border/60 rounded-2xl px-4 py-3 outline-none text-foreground placeholder-muted-foreground resize-none min-h-[84px] text-sm leading-relaxed font-sans focus:border-primary/40 transition-all"
                                        required
                                    />
                                </div>
                            </div>

                            {/* Attached Media Preview */}
                            {mediaUrl && (
                                <div className="relative mt-3 rounded-2xl overflow-hidden border border-border bg-black/5 max-h-64">
                                    <img src={resolveMediaUrl(mediaUrl)} alt="Post attachment" className="w-full max-h-64 object-cover" />
                                    <button
                                        type="button"
                                        onClick={() => setMediaUrl("")}
                                        className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/70 text-white hover:bg-black transition-all"
                                        aria-label="Remove image"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            )}

                            {/* Featured Visual Starter Picker Drawer */}
                            <AnimatePresence>
                                {showVisualPicker && (
                                    <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: "auto", opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        className="overflow-hidden mt-3"
                                    >
                                        <div className="p-3.5 rounded-2xl bg-foreground/[0.03] border border-border space-y-2.5">
                                            <div className="flex items-center justify-between px-1">
                                                <span className="text-[11px] font-bold text-foreground">Choose a Post Template ({FEATURED_POST_VISUALS.length} styles)</span>
                                                <span className="text-[10px] text-muted-foreground">Auto-fills starter text</span>
                                            </div>
                                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-[260px] overflow-y-auto pr-0.5">
                                                {FEATURED_POST_VISUALS.map(v => (
                                                    <button
                                                        key={v.id}
                                                        type="button"
                                                        onClick={() => useStarterPrompt(v)}
                                                        className="group rounded-xl overflow-hidden border border-border hover:border-primary/50 bg-surface text-left transition-all cursor-pointer"
                                                    >
                                                        <div className="h-14 w-full overflow-hidden">
                                                            <img src={v.url} alt={v.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                                        </div>
                                                        <div className="p-2">
                                                            <div className="text-[11px] font-bold text-foreground truncate">{v.title}</div>
                                                            <div className="text-[9px] text-muted-foreground truncate">{v.subtitle}</div>
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Tags + Photo Upload Toolbar */}
                            <div className="flex flex-wrap items-center gap-2 mt-3">
                                <div className="relative flex-1 min-w-[160px]">
                                    <Hash className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        value={postTags}
                                        onChange={e => setPostTags(e.target.value)}
                                        placeholder="Add skill tags (e.g. python, figma, ui/ux)"
                                        className="w-full bg-foreground/[0.03] border border-border/60 rounded-xl pl-8 pr-3 py-2 text-xs text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary/40"
                                    />
                                </div>

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    onChange={handleMediaUpload}
                                    className="hidden"
                                />

                                <button
                                    type="button"
                                    disabled={uploadingMedia}
                                    onClick={() => fileInputRef.current?.click()}
                                    className="px-3.5 py-2 rounded-xl bg-foreground/[0.04] hover:bg-foreground/[0.08] border border-border text-xs font-bold text-foreground flex items-center gap-1.5 transition-all"
                                >
                                    <ImageIcon className="w-4 h-4 text-[#5BC4C0]" />
                                    <span>{uploadingMedia ? "Uploading..." : "Photo"}</span>
                                </button>
                            </div>

                            <hr className="border-border/60 my-4" />

                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none w-full sm:w-auto">
                                    {(["UPDATE", "OFFER", "REQUEST", "BOUNTY"] as const).map(type => {
                                        const isActive = postType === type;
                                        return (
                                            <button
                                                key={type}
                                                type="button"
                                                onClick={() => { haptic.light(); setPostType(type); }}
                                                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold tracking-wide transition-all flex items-center gap-1.5 shrink-0 border ${
                                                    isActive
                                                        ? "bg-primary/15 text-primary border-primary/35 shadow-sm"
                                                        : "text-muted-foreground hover:bg-surface hover:text-foreground border-transparent"
                                                }`}
                                            >
                                                {type === "BOUNTY" ? "🚨 Bounty" : type === "OFFER" ? "🎓 Offer" : type === "REQUEST" ? "🤝 Request" : "✨ Update"}
                                            </button>
                                        );
                                    })}
                                </div>
                                <motion.button
                                    whileTap={{ scale: 0.96 }}
                                    type="submit"
                                    disabled={!content.trim()}
                                    className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-primary text-white flex items-center justify-center gap-2 text-xs font-bold disabled:opacity-40 transition-all shadow-md hover:opacity-95"
                                >
                                    <span>Publish Post</span>
                                    <Send className="w-3.5 h-3.5" />
                                </motion.button>
                            </div>
                        </form>
                    </div>

                    {/* LinkedIn-Style Filter Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none max-w-full">
                            {([
                                { key: "ALL", label: "All Feed" },
                                { key: "OFFER", label: "Skill Offers" },
                                { key: "REQUEST", label: "Learning Requests" },
                                { key: "BOUNTY", label: "Bounties" },
                                { key: "WELCOME", label: "Announcements" }
                            ] as const).map(f => (
                                <button
                                    key={f.key}
                                    onClick={() => { haptic.light(); setFeedFilter(f.key); }}
                                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all border shrink-0 ${
                                        feedFilter === f.key
                                            ? "bg-foreground text-background border-foreground shadow-sm"
                                            : "bg-surface/80 border-border text-muted-foreground hover:text-foreground"
                                    }`}
                                >
                                    {f.label}
                                </button>
                            ))}
                        </div>

                        {selectedSkillTag && (
                            <button
                                onClick={() => setSelectedSkillTag("")}
                                className="px-3 py-1 rounded-full bg-primary/15 border border-primary/30 text-primary text-xs font-bold flex items-center gap-1.5"
                            >
                                #{selectedSkillTag} <X className="w-3 h-3" />
                            </button>
                        )}
                    </div>

                    {/* Posts Stream */}
                    <div className="space-y-5">
                        {loading ? (
                            <Loader inline message="Loading community feed..." subtitle="Fetching live posts & skill swaps" />
                        ) : filteredPosts.length === 0 ? (
                            <div className="text-center py-20 glass-elite rounded-3xl border border-border/80">
                                <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4 border border-primary/20">
                                    <MessageSquare className="w-7 h-7 text-primary/80" />
                                </div>
                                <h3 className="text-lg font-heading text-foreground mb-1">No Matching Posts</h3>
                                <p className="text-sm font-medium text-muted-foreground mb-4">
                                    {selectedSkillTag ? `Nothing tagged #${selectedSkillTag} yet.` : "Be the first to share an update with the community."}
                                </p>
                                {(selectedSkillTag || feedFilter !== "ALL") && (
                                    <button
                                        onClick={() => { setSelectedSkillTag(""); setFeedFilter("ALL"); }}
                                        className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold"
                                    >
                                        Show All Posts
                                    </button>
                                )}
                            </div>
                        ) : filteredPosts.map(post => {
                            const isLiked = post.likes?.some((l: any) => l.userId === activeUser?.id) || false;
                            const postAuthorAvatar = resolveMediaUrl(post.user?.avatarUrl);
                            const postImage = resolveMediaUrl(post.mediaUrl);
                            const tagList = (post.tags || "").split(",").map((t: string) => t.trim()).filter(Boolean);

                            // ── 1. OFFICIAL SWAPIFHY WELCOME POST ──
                            if (post.type === "WELCOME") {
                                const paragraphs = (post.content || "").split("\n\n").filter(Boolean);
                                const heroHeadline = paragraphs[0] || "Welcome to Swapifhy! ✨";
                                const bodyParagraphs = paragraphs.slice(1);

                                return (
                                    <motion.div
                                        key={post.id}
                                        initial={{ opacity: 0, y: 14 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="relative rounded-3xl glass-liquid overflow-hidden shadow-xl border border-primary/25 dark:border-white/15 performance-card"
                                    >
                                        <div className="h-1.5 w-full bg-gradient-to-r from-[#F07060] via-[#5BC4C0] to-[#6B8FD4]" />

                                        <div
                                            className="absolute inset-0 pointer-events-none opacity-35 dark:opacity-20"
                                            style={{
                                                background: "radial-gradient(circle 420px at 90% 10%, rgba(91,196,192,0.22), transparent 65%), radial-gradient(circle 360px at 10% 90%, rgba(240,112,96,0.16), transparent 65%)"
                                            }}
                                        />

                                        <div className="p-6 sm:p-8 relative z-10">
                                            <div className="flex items-start justify-between gap-3 mb-5">
                                                <div className="flex items-center gap-3.5 min-w-0">
                                                    <div className="w-12 h-12 rounded-2xl bg-[#0c121e] border border-white/15 flex items-center justify-center p-2 shadow-lg shrink-0">
                                                        <img src="/images/swapifhy-mark.png" alt="Swapifhy" className="w-full h-full object-contain" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <h4 className="text-base font-heading font-extrabold text-foreground leading-tight">
                                                                {post.user?.name || "Swapifhy"}
                                                            </h4>
                                                            <CheckCircle2 className="w-4 h-4 text-[#5BC4C0] shrink-0" />
                                                            <span className="px-2 py-0.5 rounded-full bg-primary/15 border border-primary/25 text-primary text-[9px] font-black uppercase tracking-wider">
                                                                Official
                                                            </span>
                                                        </div>
                                                        <p className="text-[11px] text-muted-foreground font-tech tracking-wide mt-0.5">
                                                            Inaugural Post • {new Date(post.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                                                        </p>
                                                    </div>
                                                </div>

                                                <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-foreground/5 border border-border text-[10px] font-black uppercase tracking-widest text-foreground/80 shrink-0">
                                                    <Sparkles className="w-3 h-3 text-[#5BC4C0]" /> Pinned Welcome
                                                </span>
                                            </div>

                                            {/* Welcome Illustration Banner */}
                                            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center mb-6">
                                                <div className="md:col-span-8">
                                                    <h3 className="text-2xl sm:text-3xl font-heading font-black tracking-tight text-foreground mb-3 leading-tight">
                                                        {heroHeadline}
                                                    </h3>
                                                    <div className="space-y-3 text-foreground/85 text-[14.5px] leading-relaxed font-sans">
                                                        {bodyParagraphs.map((para: string, idx: number) => (
                                                            <p key={idx}>{para}</p>
                                                        ))}
                                                    </div>
                                                </div>
                                                <div className="md:col-span-4 rounded-2xl overflow-hidden border border-border/60 shadow-md bg-white/50 dark:bg-black/20">
                                                    <img
                                                        src="/images/features/learnandteachatthesametime.png"
                                                        alt="Learn and Teach Together"
                                                        className="w-full h-44 md:h-48 object-cover"
                                                    />
                                                </div>
                                            </div>

                                            {/* Quick-Start Navigation Cards */}
                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-5">
                                                <button
                                                    onClick={() => { haptic.light(); router.push("/explore"); }}
                                                    className="group/cta flex items-center justify-between p-3.5 rounded-2xl bg-foreground/[0.04] hover:bg-primary/10 border border-border hover:border-primary/40 transition-all text-left active:scale-[0.98]"
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <div className="w-8 h-8 rounded-xl bg-[#5BC4C0]/15 text-[#5BC4C0] flex items-center justify-center shrink-0">
                                                            <Compass className="w-4 h-4" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="text-xs font-bold text-foreground truncate">Explore Peers</div>
                                                            <div className="text-[10px] text-muted-foreground truncate">Find swap partners</div>
                                                        </div>
                                                    </div>
                                                    <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover/cta:text-primary shrink-0" />
                                                </button>

                                                <button
                                                    onClick={() => { haptic.light(); router.push("/profile"); }}
                                                    className="group/cta flex items-center justify-between p-3.5 rounded-2xl bg-foreground/[0.04] hover:bg-primary/10 border border-border hover:border-primary/40 transition-all text-left active:scale-[0.98]"
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <div className="w-8 h-8 rounded-xl bg-[#6B8FD4]/15 text-[#6B8FD4] flex items-center justify-center shrink-0">
                                                            <Award className="w-4 h-4" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="text-xs font-bold text-foreground truncate">Your Profile</div>
                                                            <div className="text-[10px] text-muted-foreground truncate">Customize &amp; analytics</div>
                                                        </div>
                                                    </div>
                                                    <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover/cta:text-primary shrink-0" />
                                                </button>

                                                <button
                                                    onClick={() => { haptic.light(); router.push("/settings"); }}
                                                    className="group/cta flex items-center justify-between p-3.5 rounded-2xl bg-foreground/[0.04] hover:bg-primary/10 border border-border hover:border-primary/40 transition-all text-left active:scale-[0.98]"
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <div className="w-8 h-8 rounded-xl bg-[#F07060]/15 text-[#F07060] flex items-center justify-center shrink-0">
                                                            <Zap className="w-4 h-4" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="text-xs font-bold text-foreground truncate">Set Your Skills</div>
                                                            <div className="text-[10px] text-muted-foreground truncate">Teach &amp; learn tags</div>
                                                        </div>
                                                    </div>
                                                    <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover/cta:text-primary shrink-0" />
                                                </button>
                                            </div>

                                            {/* Action Bar (NO Swap Option on Swapifhy post) */}
                                            <div className="flex items-center gap-2 border-t border-border/50 pt-4">
                                                <motion.button
                                                    whileTap={{ scale: 0.92 }}
                                                    onClick={() => handleLike(post.id, isLiked)}
                                                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all ${isLiked ? "text-pink-500 bg-pink-500/10 border border-pink-500/25" : "text-muted-foreground border border-transparent hover:bg-surface hover:text-foreground hover:border-border/50"}`}
                                                >
                                                    <Heart className={`w-4 h-4 ${isLiked ? "fill-pink-500" : ""}`} />
                                                    <span>{post.likes?.length > 0 ? post.likes.length : ""} Like</span>
                                                </motion.button>

                                                <button
                                                    onClick={() => toggleComments(post.id)}
                                                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all border border-transparent ${expandedComments[post.id] ? "bg-surface text-foreground border-border/50" : "text-muted-foreground hover:bg-surface hover:text-foreground hover:border-border/50"}`}
                                                >
                                                    <MessageSquare className="w-4 h-4" />
                                                    <span>{post.comments?.length > 0 ? post.comments.length : ""} Say Hi</span>
                                                </button>

                                                <button
                                                    onClick={() => handleRepost(post)}
                                                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all border border-transparent text-muted-foreground hover:bg-surface hover:text-foreground hover:border-border/50"
                                                >
                                                    <Repeat className="w-4 h-4" />
                                                    <span>{post.repostCount > 0 ? post.repostCount : ""} Repost</span>
                                                </button>

                                                <button
                                                    onClick={() => handleShare(post)}
                                                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all border border-transparent text-muted-foreground hover:bg-surface hover:text-foreground hover:border-border/50"
                                                >
                                                    <Share className="w-4 h-4" />
                                                    <span>Share</span>
                                                </button>
                                            </div>
                                        </div>

                                        <AnimatePresence>
                                            {expandedComments[post.id] && (
                                                <motion.div
                                                    initial={{ height: 0, opacity: 0 }}
                                                    animate={{ height: "auto", opacity: 1 }}
                                                    exit={{ height: 0, opacity: 0 }}
                                                    className="bg-surface/40 border-t border-border/50 overflow-hidden"
                                                >
                                                    <div className="p-5 sm:p-7 space-y-4">
                                                        {post.comments?.length > 0 ? (
                                                            post.comments.map((comment: any) => (
                                                                <div key={comment.id} className="flex gap-3">
                                                                    <div
                                                                        onClick={() => comment.user?.id && router.push(`/profile?id=${comment.user.id}`)}
                                                                        className="w-8 h-8 rounded-full bg-background border border-border shrink-0 flex items-center justify-center text-[10px] font-bold text-foreground cursor-pointer overflow-hidden"
                                                                    >
                                                                        {comment.user?.avatarUrl ? (
                                                                            <img src={resolveMediaUrl(comment.user.avatarUrl)} alt="" className="w-full h-full object-cover" />
                                                                        ) : (
                                                                            comment.user?.name?.charAt(0) || "?"
                                                                        )}
                                                                    </div>
                                                                    <div className="bg-surface/70 px-4 py-2.5 rounded-2xl rounded-tl-sm border border-border/50 max-w-[90%]">
                                                                        <h5
                                                                            onClick={() => comment.user?.id && router.push(`/profile?id=${comment.user.id}`)}
                                                                            className="text-[12px] font-bold text-foreground hover:text-primary cursor-pointer mb-0.5"
                                                                        >
                                                                            {comment.user?.name}
                                                                        </h5>
                                                                        <p className="text-[13px] text-foreground/85 leading-relaxed font-sans">{comment.content}</p>
                                                                    </div>
                                                                </div>
                                                            ))
                                                        ) : (
                                                            <p className="text-xs font-tech text-muted-foreground text-center py-1 uppercase tracking-wider">Be the first to say hello!</p>
                                                        )}

                                                        <div className="flex gap-3 pt-3 border-t border-border/30">
                                                            <div className="w-8 h-8 rounded-full bg-primary/15 border border-primary/25 shrink-0 flex items-center justify-center text-[11px] font-bold text-foreground overflow-hidden">
                                                                {resolvedAvatar ? <img src={resolvedAvatar} alt="" className="w-full h-full object-cover" /> : (activeUser?.name?.charAt(0) || "?")}
                                                            </div>
                                                            <div className="flex-1 relative flex items-center">
                                                                <input
                                                                    type="text"
                                                                    value={commentInputs[post.id] || ""}
                                                                    onChange={e => setCommentInputs(prev => ({ ...prev, [post.id]: e.target.value }))}
                                                                    onKeyDown={e => e.key === 'Enter' && submitComment(post.id)}
                                                                    placeholder="Say hello or share what you want to learn..."
                                                                    className="w-full bg-background border border-border/80 rounded-xl pl-4 pr-12 py-2.5 text-[13px] text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all font-sans"
                                                                />
                                                                <button
                                                                    onClick={() => submitComment(post.id)}
                                                                    disabled={!commentInputs[post.id]?.trim()}
                                                                    className="absolute right-3 text-muted-foreground hover:text-primary disabled:opacity-30 transition-colors"
                                                                >
                                                                    <Send className="w-4 h-4" />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </motion.div>
                                );
                            }

                            // ── 2. ACHIEVEMENT CARD ──
                            if (post.type === "ACHIEVEMENT") {
                                return (
                                    <motion.div
                                        key={post.id}
                                        initial={{ opacity: 0, y: 14 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="relative rounded-3xl overflow-hidden shadow-xl group/post border border-white/15 performance-card"
                                    >
                                        <div className="absolute inset-0 bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 opacity-95" />
                                        <div className="relative z-10 p-8 flex flex-col items-center justify-center text-center">
                                            <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center mb-4 border border-white/30 text-3xl">🏆</div>
                                            <h3 className="text-xl font-heading font-black text-white uppercase mb-2">Milestone Unlocked!</h3>
                                            <p className="text-base sm:text-lg font-medium text-white/90 max-w-lg mb-5">{post.content}</p>
                                            <div className="flex items-center gap-4 text-xs text-white/80 font-bold">
                                                <button onClick={() => handleLike(post.id, isLiked)} className="flex items-center gap-1.5 hover:text-white">
                                                    <Heart className={`w-4 h-4 ${isLiked ? "fill-pink-300 text-pink-300" : ""}`} /> {post.likes?.length || 0} Like
                                                </button>
                                                <button onClick={() => toggleComments(post.id)} className="flex items-center gap-1.5 hover:text-white">
                                                    <MessageSquare className="w-4 h-4" /> {post.comments?.length || 0} Comment
                                                </button>
                                                <button onClick={() => handleShare(post)} className="flex items-center gap-1.5 hover:text-white">
                                                    <Share className="w-4 h-4" /> Share
                                                </button>
                                            </div>
                                        </div>
                                    </motion.div>
                                );
                            }

                            // ── 3. STANDARD LINKEDIN-STYLE MEMBER POST CARD ──
                            const postColor =
                                post.type === "BOUNTY" ? "text-orange-500"
                                : post.type === "OFFER" ? "text-[#0f766e] dark:text-[#5BC4C0]"
                                : post.type === "REQUEST" ? "text-rose-500"
                                : "text-primary";

                            return (
                                <motion.div
                                    key={post.id}
                                    initial={{ opacity: 0, y: 12 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="relative rounded-3xl glass-elite overflow-hidden border border-border/80 hover:border-primary/30 transition-all shadow-md performance-card"
                                >
                                    <div className="p-5 md:p-6 relative z-10">
                                        {/* Post Author Header */}
                                        <div className="flex items-start justify-between gap-3 mb-4">
                                            <div
                                                onClick={() => post.user?.name !== "Swapifhy" && router.push(`/profile?id=${post.userId}`)}
                                                className={`flex items-center gap-3 min-w-0 ${post.user?.name !== "Swapifhy" ? "cursor-pointer group/author" : ""}`}
                                            >
                                                <div className="w-11 h-11 rounded-2xl bg-surface border border-border flex items-center justify-center text-foreground font-bold shrink-0 overflow-hidden group-hover/author:border-primary/50 transition-all">
                                                    {postAuthorAvatar ? (
                                                        <img src={postAuthorAvatar} alt={post.user?.name} className="w-full h-full object-cover" />
                                                    ) : (
                                                        post.user?.name?.charAt(0) || "?"
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1.5">
                                                        <h4 className="text-sm font-bold text-foreground group-hover/author:text-primary transition-colors truncate">
                                                            {post.user?.name || "Member"}
                                                        </h4>
                                                        {post.user?.reputation >= 50 && <CheckCircle2 className="w-3.5 h-3.5 text-[#5BC4C0] shrink-0" />}
                                                    </div>
                                                    <p className="text-[11px] text-muted-foreground truncate">
                                                        {post.user?.headline ||
                                                            (post.user?.skillsTeaching?.length > 0
                                                                ? `Teaches ${post.user.skillsTeaching.slice(0, 2).map((s: any) => s.skill?.name).join(", ")}`
                                                                : "Swapifhy Peer Learner")}
                                                    </p>
                                                    <p className="text-[10px] text-muted-foreground/75 font-mono mt-0.5 flex items-center gap-2">
                                                        <span>{new Date(post.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                                                        {post.views > 0 && <span>• 👁 {post.views} views</span>}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2 shrink-0">
                                                <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-foreground/[0.04] border border-border ${postColor}`}>
                                                    {post.type === "BOUNTY" ? "🚨 Bounty" : post.type}
                                                </span>
                                                <div className="relative">
                                                    <button
                                                        onClick={() => setActiveDropdownId(activeDropdownId === post.id ? null : post.id)}
                                                        className="p-1.5 rounded-lg text-muted-foreground hover:bg-foreground/5 hover:text-foreground transition-all"
                                                    >
                                                        <MoreHorizontal className="w-5 h-5" />
                                                    </button>
                                                    <AnimatePresence>
                                                        {activeDropdownId === post.id && (
                                                            <motion.div
                                                                initial={{ opacity: 0, scale: 0.95, y: -5 }}
                                                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                                                exit={{ opacity: 0, scale: 0.95, y: -5 }}
                                                                className="absolute right-0 top-full mt-2 w-44 glass-elite rounded-xl border border-border shadow-xl overflow-hidden z-20 flex flex-col py-1"
                                                            >
                                                                <button onClick={() => { showToast("Saved to bookmarks!"); setActiveDropdownId(null); }} className="flex items-center gap-2.5 w-full px-4 py-2 text-xs font-semibold text-foreground hover:bg-foreground/5 text-left">
                                                                    <Bookmark className="w-3.5 h-3.5" /> Save Post
                                                                </button>
                                                                <button onClick={() => { showToast("Post hidden from feed."); setActiveDropdownId(null); }} className="flex items-center gap-2.5 w-full px-4 py-2 text-xs font-semibold text-foreground hover:bg-foreground/5 text-left">
                                                                    <EyeOff className="w-3.5 h-3.5" /> Hide Post
                                                                </button>
                                                                <button onClick={() => { showToast("Preparing print view..."); window.print(); setActiveDropdownId(null); }} className="flex items-center gap-2.5 w-full px-4 py-2 text-xs font-semibold text-foreground hover:bg-foreground/5 text-left">
                                                                    <Download className="w-3.5 h-3.5" /> Print / PDF
                                                                </button>
                                                                {activeUser?.id === post.userId && (
                                                                    <>
                                                                        <hr className="border-t border-border/50 my-1" />
                                                                        <button onClick={() => { setEditingPostId(post.id); setEditContent(post.content); setActiveDropdownId(null); }} className="flex items-center gap-2.5 w-full px-4 py-2 text-xs font-semibold text-foreground hover:text-primary text-left">
                                                                            <Edit2 className="w-3.5 h-3.5" /> Edit Post
                                                                        </button>
                                                                        <button onClick={() => handleArchive(post.id)} className="flex items-center gap-2.5 w-full px-4 py-2 text-xs font-semibold text-foreground hover:text-secondary text-left">
                                                                            <Archive className="w-3.5 h-3.5" /> Archive
                                                                        </button>
                                                                        <button onClick={() => handleDelete(post.id)} className="flex items-center gap-2.5 w-full px-4 py-2 text-xs font-semibold text-red-500 hover:bg-red-500/10 text-left">
                                                                            <Trash2 className="w-3.5 h-3.5" /> Delete
                                                                        </button>
                                                                    </>
                                                                )}
                                                            </motion.div>
                                                        )}
                                                    </AnimatePresence>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Post Body / Editor */}
                                        {editingPostId === post.id ? (
                                            <div className="mb-5 bg-surface/60 rounded-2xl border border-primary/30 p-2">
                                                <textarea
                                                    value={editContent}
                                                    onChange={e => setEditContent(e.target.value)}
                                                    className="w-full bg-transparent text-sm leading-relaxed text-foreground p-2 resize-none focus:outline-none min-h-[90px]"
                                                />
                                                <div className="flex justify-end gap-2 pt-2 border-t border-border/50">
                                                    <button onClick={() => setEditingPostId(null)} className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-muted-foreground">Cancel</button>
                                                    <button onClick={() => saveEdit(post.id)} className="px-4 py-1.5 rounded-lg text-xs font-bold bg-primary text-white">Save</button>
                                                </div>
                                            </div>
                                        ) : (
                                            <p className="text-foreground/90 text-[14.5px] leading-[1.7] mb-4 whitespace-pre-wrap font-sans">{post.content}</p>
                                        )}

                                        {/* Attached Post Picture */}
                                        {postImage && (
                                            <div
                                                onClick={() => setLightboxUrl(postImage)}
                                                className="mb-4 rounded-2xl overflow-hidden border border-border/70 bg-foreground/[0.02] cursor-zoom-in"
                                            >
                                                <img src={postImage} alt="Post media" className="w-full max-h-96 object-cover hover:scale-[1.01] transition-transform duration-300" />
                                            </div>
                                        )}

                                        {/* Clickable Skill Tags */}
                                        {tagList.length > 0 && (
                                            <div className="flex flex-wrap gap-1.5 mb-4">
                                                {tagList.map((tag: string) => (
                                                    <button
                                                        key={tag}
                                                        onClick={() => setSelectedSkillTag(prev => prev === tag ? "" : tag)}
                                                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition-all ${getSkillBadgeColor(tag)}`}
                                                    >
                                                        #{tag}
                                                    </button>
                                                ))}
                                            </div>
                                        )}

                                        {/* Action Bar */}
                                        <div className="flex items-center gap-1.5 border-t border-border/50 pt-3">
                                            <motion.button
                                                whileTap={{ scale: 0.92 }}
                                                onClick={() => handleLike(post.id, isLiked)}
                                                className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all ${isLiked ? "text-primary bg-primary/10 border border-primary/20" : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground"}`}
                                            >
                                                <Heart className={`w-4 h-4 ${isLiked ? "fill-primary" : ""}`} />
                                                <span>{post.likes?.length > 0 ? post.likes.length : ""} Like</span>
                                            </motion.button>

                                            <button
                                                onClick={() => toggleComments(post.id)}
                                                className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all ${expandedComments[post.id] ? "bg-foreground/[0.06] text-foreground" : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground"}`}
                                            >
                                                <MessageSquare className="w-4 h-4" />
                                                <span>{post.comments?.length > 0 ? post.comments.length : ""} Comment</span>
                                            </button>

                                            <button
                                                onClick={() => handleRepost(post)}
                                                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground transition-all"
                                            >
                                                <Repeat className="w-4 h-4" />
                                                <span>{post.repostCount > 0 ? post.repostCount : ""} Repost</span>
                                            </button>

                                            <button
                                                onClick={() => handleShare(post)}
                                                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground transition-all"
                                            >
                                                <Share className="w-4 h-4" />
                                                <span className="hidden sm:inline">Share</span>
                                            </button>

                                            {activeUser?.id !== post.userId && post.user?.name !== "Swapifhy" && (
                                                <button
                                                    onClick={() => handleInitiateSync(post.userId)}
                                                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold text-primary bg-primary/10 hover:bg-primary/15 border border-primary/20 transition-all"
                                                >
                                                    <Zap className="w-4 h-4" />
                                                    <span>Swap</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Comments Section */}
                                    <AnimatePresence>
                                        {expandedComments[post.id] && (
                                            <motion.div
                                                initial={{ height: 0, opacity: 0 }}
                                                animate={{ height: "auto", opacity: 1 }}
                                                exit={{ height: 0, opacity: 0 }}
                                                className="bg-surface/40 border-t border-border/50 overflow-hidden"
                                            >
                                                <div className="p-5 md:p-6 space-y-4">
                                                    {post.comments?.length > 0 ? (
                                                        post.comments.map((comment: any) => (
                                                            <div key={comment.id} className="flex gap-3">
                                                                <div
                                                                    onClick={() => comment.user?.id && router.push(`/profile?id=${comment.user.id}`)}
                                                                    className="w-8 h-8 rounded-full bg-background border border-border shrink-0 flex items-center justify-center text-[10px] font-bold text-foreground cursor-pointer overflow-hidden"
                                                                >
                                                                    {comment.user?.avatarUrl ? (
                                                                        <img src={resolveMediaUrl(comment.user.avatarUrl)} alt="" className="w-full h-full object-cover" />
                                                                    ) : (
                                                                        comment.user?.name?.charAt(0) || "?"
                                                                    )}
                                                                </div>
                                                                <div className="bg-surface/70 px-4 py-2.5 rounded-2xl rounded-tl-sm border border-border/50 max-w-[90%]">
                                                                    <h5
                                                                        onClick={() => comment.user?.id && router.push(`/profile?id=${comment.user.id}`)}
                                                                        className="text-[12px] font-bold text-foreground hover:text-primary cursor-pointer mb-0.5"
                                                                    >
                                                                        {comment.user?.name}
                                                                    </h5>
                                                                    <p className="text-[13px] text-foreground/85 leading-relaxed font-sans">{comment.content}</p>
                                                                </div>
                                                            </div>
                                                        ))
                                                    ) : (
                                                        <p className="text-xs font-tech text-muted-foreground text-center py-1 uppercase tracking-wider">No comments yet</p>
                                                    )}
                                                    <div className="flex gap-3 pt-3 border-t border-border/30">
                                                        <div className="w-8 h-8 rounded-full bg-primary/15 border border-primary/25 shrink-0 flex items-center justify-center text-[11px] font-bold text-foreground overflow-hidden">
                                                            {resolvedAvatar ? <img src={resolvedAvatar} alt="" className="w-full h-full object-cover" /> : (activeUser?.name?.charAt(0) || "?")}
                                                        </div>
                                                        <div className="flex-1 relative flex items-center">
                                                            <input
                                                                type="text"
                                                                value={commentInputs[post.id] || ""}
                                                                onChange={e => setCommentInputs(prev => ({ ...prev, [post.id]: e.target.value }))}
                                                                onKeyDown={e => e.key === 'Enter' && submitComment(post.id)}
                                                                placeholder="Write a comment..."
                                                                className="w-full bg-background border border-border/80 rounded-xl pl-4 pr-12 py-2.5 text-[13px] text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all font-sans"
                                                            />
                                                            <button
                                                                onClick={() => submitComment(post.id)}
                                                                disabled={!commentInputs[post.id]?.trim()}
                                                                className="absolute right-3 text-muted-foreground hover:text-primary disabled:opacity-30 transition-colors"
                                                            >
                                                                <Send className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </motion.div>
                            );
                        })}
                    </div>
                </div>

                {/* ── RIGHT COLUMN: TRENDING SKILLS, VISUAL PROMPTS & TOP MATCHES ── */}
                <aside className="hidden lg:block lg:col-span-3 space-y-5">
                    <div className="sticky top-28 space-y-5">

                        {/* Trending Skills Card (Live DB Data) */}
                        <div className="glass-elite rounded-3xl p-5 border border-border/80 shadow-lg">
                            <div className="flex items-center justify-between mb-4">
                                <h4 className="font-heading font-extrabold text-sm text-foreground flex items-center gap-2">
                                    <Flame className="w-4 h-4 text-[#F07060]" /> Trending Skills
                                </h4>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                    {trending.totalMembers || 0} peers
                                </span>
                            </div>

                            {trending.trendingSkills.length > 0 ? (
                                <div className="space-y-2">
                                    {trending.trendingSkills.slice(0, 6).map((skill, idx) => (
                                        <div
                                            key={skill.name}
                                            onClick={() => setSelectedSkillTag(prev => prev === skill.name ? "" : skill.name)}
                                            className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-all ${
                                                selectedSkillTag === skill.name
                                                    ? "bg-primary/10 border-primary/40"
                                                    : "bg-foreground/[0.02] border-transparent hover:bg-foreground/[0.05] hover:border-border/60"
                                            }`}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <span className="w-5 h-5 rounded-md bg-foreground/5 text-[10px] font-mono font-bold text-muted-foreground flex items-center justify-center shrink-0">
                                                    {idx + 1}
                                                </span>
                                                <div className="min-w-0">
                                                    <div className="text-xs font-bold text-foreground capitalize truncate">
                                                        {skill.name}
                                                    </div>
                                                    <div className="text-[10px] text-muted-foreground">
                                                        {skill.mentors} mentors • {skill.learners} learners
                                                    </div>
                                                </div>
                                            </div>
                                            <span className={`px-2 py-0.5 rounded-md text-[9px] font-bold border uppercase shrink-0 ${getSkillBadgeColor(skill.name)}`}>
                                                {skill.score}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs text-muted-foreground py-3 text-center">Loading network skills...</p>
                            )}

                            <button
                                onClick={() => router.push("/explore")}
                                className="w-full mt-4 py-2 rounded-xl bg-foreground/[0.04] hover:bg-primary/10 hover:text-primary border border-border/70 text-xs font-bold text-foreground flex items-center justify-center gap-1.5 transition-all"
                            >
                                <Compass className="w-3.5 h-3.5" /> Explore All Skills
                            </button>
                        </div>

                        {/* Top Peer Matches Card */}
                        <div className="glass-elite rounded-3xl p-5 border border-border/80 shadow-md">
                            <div className="flex items-center justify-between mb-4">
                                <h4 className="font-heading font-extrabold text-sm text-foreground flex items-center gap-2">
                                    <TrendingUp className="w-4 h-4 text-primary" /> People to Swap With
                                </h4>
                            </div>

                            <div className="space-y-3">
                                {matchesLoading ? (
                                    [...Array(3)].map((_, i) => (
                                        <div key={i} className="flex items-center gap-3 animate-pulse p-2">
                                            <div className="w-10 h-10 rounded-full bg-border/30 shrink-0" />
                                            <div className="flex-1 space-y-2">
                                                <div className="h-2.5 w-3/4 bg-border/30 rounded" />
                                                <div className="h-2 w-1/2 bg-border/20 rounded" />
                                            </div>
                                        </div>
                                    ))
                                ) : sidebarMatches.length === 0 ? (
                                    <div className="text-center py-4 opacity-70">
                                        <p className="text-xs text-muted-foreground mb-2">Add more skills to unlock matches.</p>
                                        <button onClick={() => router.push("/profile?edit=1")} className="text-xs font-bold text-primary hover:underline">
                                            Update Skills →
                                        </button>
                                    </div>
                                ) : (
                                    sidebarMatches.map(match => (
                                        <div
                                            key={match.id}
                                            className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-foreground/[0.04] border border-transparent hover:border-border/60 transition-all"
                                        >
                                            <div
                                                onClick={() => router.push(`/profile?id=${match.id}`)}
                                                className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 shrink-0 flex items-center justify-center text-primary font-bold text-sm overflow-hidden cursor-pointer"
                                            >
                                                {match.avatarUrl ? (
                                                    <img src={resolveMediaUrl(match.avatarUrl)} alt={match.name} className="w-full h-full object-cover" />
                                                ) : (
                                                    match.name?.charAt(0) ?? "?"
                                                )}
                                            </div>

                                            <div
                                                onClick={() => router.push(`/profile?id=${match.id}`)}
                                                className="flex-1 min-w-0 cursor-pointer"
                                            >
                                                <h5 className="text-xs font-bold text-foreground truncate hover:text-primary transition-colors">
                                                    {match.name}
                                                </h5>
                                                <p className="text-[10px] text-muted-foreground truncate">
                                                    {match.teaching?.slice(0, 2).join(", ") || "Open to learn"}
                                                </p>
                                            </div>

                                            <button
                                                onClick={() => handleInitiateSync(match.id)}
                                                className="px-2.5 py-1.5 rounded-lg bg-primary/10 hover:bg-primary hover:text-white text-primary text-[10px] font-bold transition-all shrink-0"
                                            >
                                                Swap
                                            </button>
                                        </div>
                                    ))
                                )}
                            </div>

                            <button
                                onClick={() => router.push("/matches")}
                                className="w-full mt-4 py-2 rounded-xl bg-surface border border-border/80 hover:border-primary/40 hover:text-primary text-xs font-bold text-foreground transition-all"
                            >
                                View All Matches →
                            </button>
                        </div>

                        {/* Visual Learning Prompt Spotlight Card */}
                        <div className="glass-elite rounded-3xl overflow-hidden border border-border/80 shadow-md">
                            <div className="h-24 w-full relative overflow-hidden">
                                <img src="/images/features/buildtogether.png" alt="Collaborate" className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                                <span className="absolute bottom-2.5 left-3 text-xs font-heading font-black text-white flex items-center gap-1.5">
                                    <BookOpen className="w-3.5 h-3.5 text-[#5BC4C0]" /> Post Idea
                                </span>
                            </div>
                            <div className="p-4">
                                <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                                    Kickstart your network! Share what project or skill session you want to trade this week.
                                </p>
                                <button
                                    onClick={() => useStarterPrompt(FEATURED_POST_VISUALS[0])}
                                    className="w-full py-2 rounded-xl bg-primary/10 hover:bg-primary hover:text-white text-primary text-xs font-bold transition-all border border-primary/20"
                                >
                                    Use Collaborative Template ✨
                                </button>
                            </div>
                        </div>

                    </div>
                </aside>
            </div>

            {/* Image Lightbox */}
            <AnimatePresence>
                {lightboxUrl && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setLightboxUrl(null)}
                        className="fixed inset-0 z-[220] bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
                    >
                        <button
                            onClick={() => setLightboxUrl(null)}
                            className="absolute top-6 right-6 p-2 rounded-full bg-white/10 text-white hover:bg-white/20"
                        >
                            <X className="w-6 h-6" />
                        </button>
                        <img
                            src={lightboxUrl}
                            alt="Full preview"
                            className="max-w-full max-h-[85vh] rounded-2xl shadow-2xl object-contain"
                        />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Toast */}
            <AnimatePresence>
                {toastMessage && (
                    <motion.div
                        initial={{ opacity: 0, y: 50, scale: 0.9, x: "-50%" }}
                        animate={{ opacity: 1, y: 0, scale: 1, x: "-50%" }}
                        exit={{ opacity: 0, y: 50, scale: 0.9, x: "-50%" }}
                        className="fixed bottom-24 md:bottom-6 left-1/2 z-[200] bg-black/90 backdrop-blur-xl border border-white/10 px-6 py-3 rounded-full shadow-2xl flex items-center gap-3"
                    >
                        <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                        <span className="text-sm font-bold text-white whitespace-nowrap">{toastMessage}</span>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Chat overlay */}
            {isChatOpen && activeSwapId && (
                <ChatPanel
                    swapId={activeSwapId}
                    onClose={() => setIsChatOpen(false)}
                    currentUserId={activeUser?.id}
                />
            )}
        </div>
    );
}
