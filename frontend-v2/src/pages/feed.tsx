// TAILWIND SAFELIST FOR DYNAMIC CLASSES
// bg-orange-500 bg-orange-500/15 text-orange-500 border-orange-500/50
// bg-secondary bg-secondary/15 text-secondary border-secondary/50
// bg-accent bg-accent/15 text-accent border-accent/50
// bg-primary bg-primary/15 text-primary border-primary/50
import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, Zap, MessageSquare, Heart, Share2, MoreHorizontal, CheckCircle2, TrendingUp, Activity, Edit2, Archive, Trash2, Bookmark, EyeOff, Download, Repeat, Share, Sparkles, Compass, ArrowRight, Users } from "lucide-react";
import { useRouter } from "next/router";
import { API_URL } from "../lib/api";
import { ChatPanel } from "../components/ChatPanel";
import { haptic } from "../lib/haptics";

export default function SwapFeed() {
    const [posts, setPosts] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [content, setContent] = useState("");
    const [postType, setPostType] = useState("UPDATE");
    const [activeUser, setActiveUser] = useState<any>(null);
    const [expandedComments, setExpandedComments] = useState<{ [key: string]: boolean }>({});
    const [commentInputs, setCommentInputs] = useState<{ [key: string]: string }>({});
    const [isFocused, setIsFocused] = useState(false);
    const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);
    const [editingPostId, setEditingPostId] = useState<string | null>(null);
    const [editContent, setEditContent] = useState("");
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [activeSwapId, setActiveSwapId] = useState<string | null>(null);

    // ✅ Real matches state
    const [sidebarMatches, setSidebarMatches] = useState<any[]>([]);
    const [matchesLoading, setMatchesLoading] = useState(true);

    const router = useRouter();

    const [toastMessage, setToastMessage] = useState<string | null>(null);
    const showToast = (msg: string) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(null), 3000);
    };

    const handleRepost = async (post: any) => {
        try {
            const token = localStorage.getItem("swapifhy_token");
            await fetch(`${API_URL}/api/posts/broadcast`, {
                method: "POST",
                headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                body: JSON.stringify({
                    content: `🔁 Reposted from @${post.user.name}\n\n${post.content}`,
                    type: post.type === "WELCOME" ? "UPDATE" : post.type,
                    originalPostId: post.id
                })
            });
            showToast("Successfully reposted to your feed!");
            fetchFeed();
        } catch (e) {
            showToast("Failed to repost.");
        }
    };

    const handleShare = (post: any) => {
        const url = `https://swapifhy.com/post/${post.id}`;
        if (navigator.share) {
            navigator.share({
                title: `Swapifhy Post by ${post.user.name}`,
                text: post.content,
                url: url
            }).catch(() => {});
        } else {
            navigator.clipboard.writeText(url);
            showToast("Link copied to clipboard!");
        }
    };

    const fetchFeed = async () => {
        setLoading(true);
        const token = localStorage.getItem("swapifhy_token");
        if (!token) { router.push("/auth"); return; }

        const user = JSON.parse(localStorage.getItem("swapifhy_user") || "{}");
        setActiveUser(user);

        try {
            // Check if skills status is already verified in storage
            const hasVerifiedSkills = localStorage.getItem("swapifhy_has_skills") === "true";

            if (!hasVerifiedSkills) {
                const [profRes, streamRes] = await Promise.all([
                    fetch(`${API_URL}/api/user/profile`, { headers: { "Authorization": `Bearer ${token}` } }),
                    fetch(`${API_URL}/api/posts/stream`, { headers: { "Authorization": `Bearer ${token}` } })
                ]);

                const prof = await profRes.json();
                const hasSkills = (prof?.user?.teachSkills?.length || 0) > 0 || (prof?.user?.learnSkills?.length || 0) > 0;
                if (!hasSkills) { router.replace("/onboarding"); return; }
                localStorage.setItem("swapifhy_has_skills", "true");

                if (streamRes.ok) {
                    const data = await streamRes.json();
                    setPosts(Array.isArray(data) ? data : data.posts || []);
                }
            } else {
                // High-speed direct stream load
                const streamRes = await fetch(`${API_URL}/api/posts/stream`, { headers: { "Authorization": `Bearer ${token}` } });
                if (streamRes.ok) {
                    const data = await streamRes.json();
                    setPosts(Array.isArray(data) ? data : data.posts || []);
                }
            }
        } catch (error) {
            console.error("Feed sync failed", error);
        } finally {
            setLoading(false);
        }
    };

    // ✅ Fetch real matches for sidebar
    const fetchSidebarMatches = async () => {
        try {
            const token = localStorage.getItem("swapifhy_token");
            if (!token) return;
            const res = await fetch(`${API_URL}/api/match/sync-matrix`, {
                headers: { "Authorization": `Bearer ${token}` }
            });
            const data = await res.json();
            if (data.matches) setSidebarMatches(data.matches.slice(0, 4)); // show top 4
        } catch (err) {
            console.error("Sidebar matches failed", err);
        } finally {
            setMatchesLoading(false);
        }
    };

    useEffect(() => {
        fetchFeed();
        fetchSidebarMatches();
    }, []);

    const handleBroadcast = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!content.trim()) return;
        const token = localStorage.getItem("swapifhy_token");
        try {
            const res = await fetch(`${API_URL}/api/posts/broadcast`, {
                method: "POST",
                headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                body: JSON.stringify({ content, type: postType })
            });
            if (res.ok) {
                const data = await res.json();
                setPosts([data, ...posts]);
                setContent("");
                setPostType("UPDATE");
            }
        } catch (error) { console.error("Broadcast failed", error); }
    };

    const handleDelete = async (postId: string) => {
        const token = localStorage.getItem("swapifhy_token");
        try {
            const res = await fetch(`${API_URL}/api/posts/${postId}`, {
                method: "DELETE",
                headers: { "Authorization": `Bearer ${token}` }
            });
            if (res.ok) { setPosts(posts.filter(p => p.id !== postId)); setActiveDropdownId(null); }
        } catch (error) { console.error("Delete failed", error); }
    };

    const handleArchive = async (postId: string) => {
        const token = localStorage.getItem("swapifhy_token");
        try {
            const res = await fetch(`${API_URL}/api/posts/${postId}/archive`, {
                method: "PATCH",
                headers: { "Authorization": `Bearer ${token}` }
            });
            if (res.ok) { setPosts(posts.filter(p => p.id !== postId)); setActiveDropdownId(null); }
        } catch (error) { console.error("Archive failed", error); }
    };

    const saveEdit = async (postId: string) => {
        if (!editContent.trim()) return;
        const token = localStorage.getItem("swapifhy_token");
        try {
            const res = await fetch(`${API_URL}/api/posts/${postId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                body: JSON.stringify({ content: editContent })
            });
            if (res.ok) {
                const data = await res.json();
                setPosts(posts.map(p => p.id === postId ? { ...p, content: data.content } : p));
                setEditingPostId(null);
            }
        } catch (error) { console.error("Edit failed", error); }
    };

    const handleLike = async (postId: string, isLiked: boolean) => {
        const token = localStorage.getItem("swapifhy_token");
        try {
            const method = isLiked ? "DELETE" : "POST";
            await fetch(`${API_URL}/api/engagement/like`, {
                method,
                headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                body: JSON.stringify({ postId })
            });
            setPosts(posts.map(p => {
                if (p.id === postId) {
                    const likes = isLiked
                        ? p.likes.filter((l: any) => l.userId !== activeUser.id)
                        : [...p.likes, { userId: activeUser.id }];
                    return { ...p, likes };
                }
                return p;
            }));
        } catch (error) { console.error("Like failed", error); }
    };

    const submitComment = async (postId: string) => {
        const commentText = commentInputs[postId];
        if (!commentText?.trim()) return;
        const token = localStorage.getItem("swapifhy_token");
        try {
            const res = await fetch(`${API_URL}/api/engagement/comment`, {
                method: "POST",
                headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                body: JSON.stringify({ postId, content: commentText })
            });
            const data = await res.json();
            if (res.ok) {
                setPosts(posts.map(p => p.id === postId ? { ...p, comments: [...(p.comments || []), data] } : p));
                setCommentInputs(prev => ({ ...prev, [postId]: "" }));
            }
        } catch (error) { console.error("Comment failed", error); }
    };

    const handleInitiateSync = async (receiverId: string) => {
        const token = localStorage.getItem("swapifhy_token");
        try {
            const res = await fetch(`${API_URL}/api/chat/sync`, {
                method: "POST",
                headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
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
        setExpandedComments(prev => ({ ...prev, [postId]: !prev[postId] }));
    };

    const containerVariants: any = {
        hidden: { opacity: 0 },
        show: { opacity: 1, transition: { staggerChildren: 0.1 } }
    };

    const itemVariants: any = {
        hidden: { opacity: 0, y: 20 },
        show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 24 } }
    };

    return (
        <div className="w-full min-h-screen bg-background relative overflow-x-clip pt-28 md:pt-32 pb-36 md:pb-24 bg-grid">

            <div className="max-w-[1080px] mx-auto px-4 sm:px-6 relative z-10 w-full grid grid-cols-1 lg:grid-cols-12 gap-8">

                {/* ── LEFT: Mini Profile ── */}
                <div className="hidden lg:block lg:col-span-3 space-y-6">
                    <div className="glass-elite rounded-2xl overflow-hidden sticky top-32">
                        <div className="h-20 bg-gradient-to-br from-primary/30 to-accent/20 relative border-b border-border/40" />
                        <div className="px-5 pb-6 relative text-center">
                            <div className="space-y-2">
                                <h1 className="text-3xl font-heading font-bold text-foreground tracking-tight leading-tight">
                                    Swap <span className="text-gradient">Feed</span>
                                </h1>
                                <p className="text-muted-foreground font-medium text-sm leading-relaxed">
                                    Discover people in the <span className="text-foreground italic">Swapifhy Hub</span>.
                                </p>
                            </div>
                            <div className="w-16 h-16 rounded-full bg-surface border-[3px] border-background flex items-center justify-center text-xl font-bold text-foreground absolute -top-8 left-1/2 -translate-x-1/2 shadow-xl ring-2 ring-primary/20">
                                {activeUser?.name?.charAt(0) || "?"}
                            </div>
                            <h3 className="text-foreground font-bold text-base mt-10 tracking-tight">{activeUser?.name || "..."}</h3>
                            <div className="flex items-center justify-center gap-1.5 mt-1 text-primary/80">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <p className="text-[12px] font-medium tracking-wide">Verified User</p>
                            </div>
                            <hr className="border-t border-border/60 my-5" />
                            <div className="space-y-3">
                                <div className="flex justify-between items-center text-[12px] font-medium text-muted-foreground hover:text-foreground cursor-pointer transition-colors group" onClick={() => router.push('/network')}>
                                    <span className="group-hover:text-primary transition-colors">User Reach</span>
                                    <span className="text-foreground font-tech">128</span>
                                </div>
                                <div className="flex justify-between items-center text-[12px] font-medium text-muted-foreground">
                                    <span>Impressions</span>
                                    <span className="text-foreground font-tech">1.2K</span>
                                </div>
                                <div className="flex justify-between items-center text-[12px] font-medium text-muted-foreground">
                                    <span>Platform Trust</span>
                                    <span className="text-foreground font-tech">98%</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── MAIN FEED ── */}
                <div className="col-span-1 lg:col-span-6 space-y-8">

                    {/* Broadcast Composer */}
                    <div className={`glass-elite rounded-2xl p-5 md:p-6 transition-all duration-300 ${isFocused ? 'ring-1 ring-primary/40' : ''}`}>
                        <h3 className="text-xl font-heading font-black text-foreground tracking-tighter uppercase italic mb-1">
                            Share <span className="text-primary">Skills</span>
                        </h3>
                        <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-[0.3em] opacity-60 mb-4">
                            Broadcast your learning needs to the network
                        </p>
                        <form onSubmit={handleBroadcast}>
                            <div className="flex gap-4">
                                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center text-foreground font-bold shrink-0">
                                    {activeUser?.name?.charAt(0) || "U"}
                                </div>
                                <textarea
                                    value={content}
                                    onChange={e => setContent(e.target.value)}
                                    onFocus={() => setIsFocused(true)}
                                    onBlur={() => setIsFocused(false)}
                                    placeholder="What do you want to learn or teach today?"
                                    className="w-full bg-transparent border-none outline-none text-foreground placeholder-muted-foreground resize-none h-16 text-[14px] leading-relaxed pt-2.5 font-sans"
                                    required
                                />
                            </div>
                            <hr className="border-border/60 my-4" />
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex gap-2 overflow-x-auto pb-2 sm:pb-0 scrollbar-none w-full sm:w-auto" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                                    
                                    {(["UPDATE", "OFFER", "REQUEST", "BOUNTY"] as const).map(type => {
                                        const isActive = postType === type;
                                        const typeColor = type === "BOUNTY" ? "orange-500" : type === "OFFER" ? "secondary" : type === "REQUEST" ? "accent" : "primary";
                                        return (
                                            <button
                                                key={type}
                                                type="button"
                                                onClick={() => setPostType(type)}
                                                className={`px-3.5 py-1.5 rounded-lg text-[11px] font-tech transition-all flex items-center gap-1.5 ${
                                                    isActive
                                                        ? `bg-${typeColor}/15 text-${typeColor} border-b border-${typeColor}/50`
                                                        : `text-muted-foreground hover:bg-surface hover:text-foreground border border-transparent`
                                                }`}
                                            >
                                                {isActive && <motion.div layoutId="broadcast-dot" className={`w-1.5 h-1.5 rounded-full bg-${typeColor}`} />}
                                                {type === "BOUNTY" ? "🚨 BOUNTY" : type}
                                            </button>
                                        );
                                    })}
                                
                                </div>
                                <motion.button
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    type="submit"
                                    disabled={!content.trim()}
                                    className="w-full sm:w-auto px-5 py-2 rounded-xl bg-gradient-to-r from-primary to-accent text-white flex items-center gap-2 text-[13px] font-bold disabled:opacity-40 disabled:grayscale transition-all shadow-md"
                                >
                                    <span>Post</span>
                                    <Send className="w-3.5 h-3.5" />
                                </motion.button>
                            </div>
                        </form>
                    </div>

                    <div className="flex items-center gap-3">
                        <Activity className="w-4 h-4 text-primary" />
                        <h2 className="font-tech text-xs tracking-[0.2em] text-muted-foreground">ALL POSTS</h2>
                        <div className="flex-1 h-px bg-gradient-to-r from-border/50 to-transparent" />
                    </div>

                    <motion.div variants={containerVariants} initial="hidden" animate="show" className="space-y-6">
                        {loading ? (
                            [...Array(3)].map((_, i) => <div key={i} className="h-[220px] rounded-2xl glass-elite animate-pulse" />)
                        ) : posts.length === 0 ? (
                            <motion.div variants={itemVariants} className="text-center py-24 glass-elite rounded-2xl">
                                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4 border border-primary/20">
                                    <MessageSquare className="w-7 h-7 text-primary/80" />
                                </div>
                                <h3 className="text-lg font-heading text-foreground mb-1">No Posts Yet</h3>
                                <p className="text-sm font-medium text-muted-foreground">Be the first to share with your network.</p>
                            </motion.div>
                        ) : posts.map(post => {
                            const isLiked = post.likes?.some((l: any) => l.userId === activeUser?.id) || false;

                            if (post.type === "WELCOME") {
                                const paragraphs = (post.content || "").split("\n\n").filter(Boolean);
                                const heroHeadline = paragraphs[0] || "Welcome to Swapifhy! ✨";
                                const bodyParagraphs = paragraphs.slice(1);

                                return (
                                    <motion.div
                                        key={post.id}
                                        variants={itemVariants}
                                        className="relative rounded-[2rem] glass-liquid overflow-hidden shadow-2xl border border-primary/25 dark:border-white/15 mb-6 performance-card"
                                    >
                                        {/* Top Brand Gradient Accent */}
                                        <div className="h-1.5 w-full bg-gradient-to-r from-[#F07060] via-[#5BC4C0] to-[#6B8FD4]" />

                                        {/* Subtle Radial Brand Glow (Zero-Lag GPU) */}
                                        <div
                                            className="absolute inset-0 pointer-events-none opacity-40 dark:opacity-25"
                                            style={{
                                                background: "radial-gradient(circle 420px at 90% 10%, rgba(91,196,192,0.22), transparent 65%), radial-gradient(circle 360px at 10% 90%, rgba(240,112,96,0.16), transparent 65%)"
                                            }}
                                        />

                                        <div className="p-6 sm:p-8 relative z-10">
                                            {/* Header */}
                                            <div className="flex items-start justify-between gap-3 mb-6">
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

                                            {/* Hero Headline */}
                                            <h3 className="text-2xl sm:text-3xl font-heading font-black tracking-tight text-foreground mb-4 leading-tight">
                                                {heroHeadline}
                                            </h3>

                                            {/* Welcome Body */}
                                            <div className="space-y-3.5 text-foreground/85 text-[14.5px] sm:text-[15px] leading-relaxed font-sans mb-7">
                                                {bodyParagraphs.map((para: string, idx: number) => (
                                                    <p key={idx}>{para}</p>
                                                ))}
                                            </div>

                                            {/* Quick-Start Navigation Grid */}
                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-6">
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
                                                    <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover/cta:text-primary group-hover/cta:translate-x-0.5 transition-all shrink-0" />
                                                </button>

                                                <button
                                                    onClick={() => { haptic.light(); router.push("/matches"); }}
                                                    className="group/cta flex items-center justify-between p-3.5 rounded-2xl bg-foreground/[0.04] hover:bg-primary/10 border border-border hover:border-primary/40 transition-all text-left active:scale-[0.98]"
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <div className="w-8 h-8 rounded-xl bg-[#6B8FD4]/15 text-[#6B8FD4] flex items-center justify-center shrink-0">
                                                            <Users className="w-4 h-4" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="text-xs font-bold text-foreground truncate">Your Matches</div>
                                                            <div className="text-[10px] text-muted-foreground truncate">View skill overlap</div>
                                                        </div>
                                                    </div>
                                                    <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover/cta:text-primary group-hover/cta:translate-x-0.5 transition-all shrink-0" />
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
                                                    <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover/cta:text-primary group-hover/cta:translate-x-0.5 transition-all shrink-0" />
                                                </button>
                                            </div>

                                            {/* Action Bar */}
                                            <div className="flex items-center gap-2 border-t border-border/50 pt-4">
                                                <motion.button
                                                    whileTap={{ scale: 0.92 }}
                                                    onClick={() => { haptic.light(); handleLike(post.id, isLiked); }}
                                                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all ${isLiked ? "text-pink-500 bg-pink-500/10 border border-pink-500/25" : "text-muted-foreground border border-transparent hover:bg-surface hover:text-foreground hover:border-border/50"}`}
                                                >
                                                    <Heart className={`w-4 h-4 ${isLiked ? "fill-pink-500" : ""}`} />
                                                    <span>{post.likes?.length > 0 ? post.likes.length : ""} Like</span>
                                                </motion.button>

                                                <button
                                                    onClick={() => { haptic.light(); toggleComments(post.id); }}
                                                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all border border-transparent ${expandedComments[post.id] ? "bg-surface text-foreground border-border/50" : "text-muted-foreground hover:bg-surface hover:text-foreground hover:border-border/50"}`}
                                                >
                                                    <MessageSquare className="w-4 h-4" />
                                                    <span>{post.comments?.length > 0 ? post.comments.length : ""} Say Hi</span>
                                                </button>

                                                <button
                                                    onClick={() => { haptic.light(); handleRepost(post); }}
                                                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all border border-transparent text-muted-foreground hover:bg-surface hover:text-foreground hover:border-border/50"
                                                >
                                                    <Repeat className="w-4 h-4" />
                                                    <span>{post.repostCount > 0 ? post.repostCount : ""} Repost</span>
                                                </button>

                                                <button
                                                    onClick={() => { haptic.light(); handleShare(post); }}
                                                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all border border-transparent text-muted-foreground hover:bg-surface hover:text-foreground hover:border-border/50"
                                                >
                                                    <Share className="w-4 h-4" />
                                                    <span>Share</span>
                                                </button>
                                            </div>
                                        </div>

                                        {/* Expandable Community Welcome Comments */}
                                        <AnimatePresence>
                                            {expandedComments[post.id] && (
                                                <motion.div
                                                    initial={{ height: 0, opacity: 0 }}
                                                    animate={{ height: "auto", opacity: 1 }}
                                                    exit={{ height: 0, opacity: 0 }}
                                                    transition={{ duration: 0.25, ease: "easeInOut" }}
                                                    className="bg-surface/40 border-t border-border/50 overflow-hidden"
                                                >
                                                    <div className="p-5 sm:p-7 space-y-4">
                                                        {post.comments?.length > 0 ? (
                                                            post.comments.map((comment: any) => (
                                                                <div key={comment.id} className="flex gap-3">
                                                                    <div className="w-8 h-8 rounded-full bg-background border border-border shrink-0 flex items-center justify-center text-[10px] font-bold text-foreground mt-0.5">
                                                                        {comment.user?.name?.charAt(0) || "?"}
                                                                    </div>
                                                                    <div className="bg-surface/70 px-4 py-2.5 rounded-2xl rounded-tl-sm border border-border/50 max-w-[90%]">
                                                                        <h5 className="text-[12px] font-bold text-foreground mb-0.5">{comment.user?.name}</h5>
                                                                        <p className="text-[13px] text-foreground/85 leading-relaxed font-sans">{comment.content}</p>
                                                                    </div>
                                                                </div>
                                                            ))
                                                        ) : (
                                                            <p className="text-xs font-tech text-muted-foreground text-center py-1 uppercase tracking-wider">Be the first to say hello!</p>
                                                        )}

                                                        <div className="flex gap-3 pt-3 border-t border-border/30">
                                                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 shrink-0 flex items-center justify-center text-[11px] font-bold text-foreground mt-0.5">
                                                                {activeUser?.name?.charAt(0) || "?"}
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

                            if (post.type === "ACHIEVEMENT") {
                                return (
                                    <motion.div
                                        key={post.id}
                                        variants={itemVariants}
                                        className="relative rounded-[2rem] overflow-hidden transition-transform duration-200 hover:scale-[1.01] shadow-2xl group/post border border-white/10 mb-6 performance-card"
                                    >
                                        <div className="absolute inset-0 bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 opacity-90"></div>
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                                        
                                        {/* Floating decorative elements */}
                                        <div className="absolute top-4 right-4 z-20">
                                            <button onClick={() => setActiveDropdownId(activeDropdownId === post.id ? null : post.id)} className="p-2 rounded-full bg-black/20 hover:bg-black/40 text-white/70 hover:text-white transition-all backdrop-blur-md">
                                                <MoreHorizontal className="w-5 h-5" />
                                            </button>
                                            <AnimatePresence>
                                                {activeDropdownId === post.id && (
                                                    <motion.div
                                                        initial={{ opacity: 0, scale: 0.95, y: -5 }}
                                                        animate={{ opacity: 1, scale: 1, y: 0 }}
                                                        exit={{ opacity: 0, scale: 0.95, y: -5 }}
                                                        className="absolute right-0 top-full mt-2 w-48 bg-black/80 backdrop-blur-xl rounded-xl border border-white/20 shadow-2xl overflow-hidden z-20 flex flex-col py-1"
                                                    >
                                                        <button onClick={() => { showToast("Post saved to bookmarks!"); setActiveDropdownId(null); }} className="flex items-center gap-3 w-full px-4 py-2 text-[13px] font-bold text-white/90 hover:bg-white/10 hover:text-white transition-all text-left">
                                                            <Bookmark className="w-4 h-4" /> Save Post
                                                        </button>
                                                        <button onClick={() => { showToast("Post hidden from your feed."); setActiveDropdownId(null); }} className="flex items-center gap-3 w-full px-4 py-2 text-[13px] font-bold text-white/90 hover:bg-white/10 hover:text-white transition-all text-left">
                                                            <EyeOff className="w-4 h-4" /> Hide Post
                                                        </button>
                                                        <button onClick={() => { showToast("Generating PDF..."); window.print(); setActiveDropdownId(null); }} className="flex items-center gap-3 w-full px-4 py-2 text-[13px] font-bold text-white/90 hover:bg-white/10 hover:text-white transition-all text-left">
                                                            <Download className="w-4 h-4" /> Download PDF
                                                        </button>
                                                    </motion.div>
                                                )}
                                            </AnimatePresence>
                                        </div>

                                        <div className="relative z-10 p-8 sm:p-10 flex flex-col items-center justify-center text-center">
                                            {/* Trophy Icon */}
                                            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center mb-6 border border-white/30 shadow-[0_0_40px_rgba(255,255,255,0.4)] relative">
                                                <span className="text-3xl sm:text-4xl" dangerouslySetInnerHTML={{ __html: '&#x1F3C6;' }} />
                                            </div>
                                            
                                            <h3 className="text-xl sm:text-2xl font-black font-heading tracking-tight text-white mb-3 uppercase drop-shadow-md">
                                                Milestone Unlocked!
                                            </h3>
                                            
                                            <p className="text-lg sm:text-xl font-medium text-white/90 leading-relaxed max-w-lg mb-8" dangerouslySetInnerHTML={{ __html: (post.content || "").replace(/\*\*(.*?)\*\*/g, '<span class="font-bold text-white bg-white/10 px-2 py-0.5 rounded-md mx-1 border border-white/20">$1</span>').replace(/@(\w+)/g, '<span class="text-pink-200 font-bold">@$1</span>') }} />
                                            
                                            <div className="flex items-center gap-2 px-5 py-2 rounded-full bg-black/40 backdrop-blur-xl border border-white/15 text-xs font-bold text-white/80 uppercase tracking-widest shadow-lg">
                                                <span dangerouslySetInnerHTML={{ __html: '&#x2728;' }} /> Community Celebration
                                            </div>
                                        </div>
                                        
                                        {/* Action Bar */}
                                        <div className="relative z-10 bg-black/40 backdrop-blur-xl border-t border-white/10 px-6 py-4 flex items-center justify-between">
                                            <div className="flex items-center gap-6">
                                                <button onClick={() => handleLike(post.id, isLiked)} className={`flex items-center gap-2 text-sm font-bold transition-all ${isLiked ? 'text-pink-400 drop-shadow-[0_0_10px_rgba(244,114,182,0.5)]' : 'text-white/70 hover:text-white'}`}>
                                                    <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
                                                    {post.likes?.length || 0}
                                                </button>
                                                <button onClick={() => setActiveDropdownId(activeDropdownId === post.id ? null : post.id)} className="flex items-center gap-2 text-sm font-bold text-white/70 hover:text-white transition-all">
                                                    <MessageSquare className="w-5 h-5" />
                                                    {post.comments?.length || 0}
                                                </button>
                                                <button onClick={() => handleRepost(post)} className="flex items-center gap-2 text-sm font-bold text-white/70 hover:text-white transition-all">
                                                    <Repeat className="w-5 h-5" />
                                                    {post.repostCount > 0 && <span>{post.repostCount}</span>}
                                                </button>
                                                <button onClick={() => handleShare(post)} className="flex items-center gap-2 text-sm font-bold text-white/70 hover:text-white transition-all">
                                                    <Share className="w-5 h-5" />
                                                </button>
                                            </div>
                                            <div className="text-xs font-bold text-white/50 tracking-wider">
                                                {new Date(post.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                            </div>
                                        </div>

                                        {/* Expandable Comments (Re-use existing UI but customized for dark post) */}
                                        <AnimatePresence>
                                            {activeDropdownId === post.id && (
                                                <motion.div
                                                    initial={{ height: 0, opacity: 0 }}
                                                    animate={{ height: "auto", opacity: 1 }}
                                                    exit={{ height: 0, opacity: 0 }}
                                                    className="overflow-hidden bg-black/60 backdrop-blur-2xl border-t border-white/10"
                                                >
                                                    <div className="p-6">
                                                        <div className="space-y-4 mb-6">
                                                            {post.comments?.map((comment: any) => (
                                                                <div key={comment.id} className="flex gap-3">
                                                                    <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                                                                        {comment.user?.avatarUrl ? (
                                                                            <img src={comment.user?.avatarUrl} alt="" className="w-full h-full object-cover rounded-full" />
                                                                        ) : (
                                                                            <span className="text-xs font-bold text-white/80">{comment.user?.name?.charAt(0) || "?"}</span>
                                                                        )}
                                                                    </div>
                                                                    <div className="flex-1 bg-white/5 rounded-2xl rounded-tl-none p-3 border border-white/5">
                                                                        <div className="flex items-center gap-2 mb-1">
                                                                            <span className="text-[12px] font-bold text-white/90">{comment.user?.name}</span>
                                                                            <span className="text-[10px] text-white/40">{new Date(comment.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                                                                        </div>
                                                                        <p className="text-[13px] text-white/70">{comment.content}</p>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                        <div className="flex gap-3 items-center">
                                                            <div className="w-8 h-8 rounded-full bg-white/10 shrink-0 overflow-hidden">
                                                                {activeUser?.avatarUrl && <img src={activeUser.avatarUrl} className="w-full h-full object-cover" />}
                                                            </div>
                                                            <div className="flex-1 relative flex items-center">
                                                                <input
                                                                    type="text"
                                                                    value={commentInputs[post.id] || ""}
                                                                    onChange={e => setCommentInputs(prev => ({ ...prev, [post.id]: e.target.value }))}
                                                                    onKeyDown={e => e.key === 'Enter' && submitComment(post.id)}
                                                                    placeholder="Congratulate them..."
                                                                    className="w-full bg-white/5 border border-white/10 rounded-xl pl-4 pr-12 py-2.5 text-[13px] text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-white/20 transition-all"
                                                                />
                                                                <button
                                                                    onClick={() => submitComment(post.id)}
                                                                    disabled={!commentInputs[post.id]?.trim()}
                                                                    className="absolute right-3 text-white/40 hover:text-white disabled:opacity-30 transition-colors"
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
                            const postColor = post.type === "BOUNTY" ? "text-orange-500" : post.type === "OFFER" ? "text-secondary" : post.type === "REQUEST" ? "text-accent" : "text-primary";
                            const bgGlowRef = post.type === "BOUNTY" ? "from-orange-500/15" : post.type === "OFFER" ? "from-secondary/10" : post.type === "REQUEST" ? "from-accent/10" : "from-primary/10";

                            return (
                                <motion.div
                                    key={post.id}
                                    variants={itemVariants}
                                    className="relative rounded-2xl glass-elite overflow-hidden transition-all duration-300 hover:border-border/80 group/post performance-card"
                                >
                                    <div className={`absolute top-0 left-0 w-full h-24 bg-gradient-to-b ${bgGlowRef} to-transparent opacity-50 pointer-events-none`} />

                                    <div className="p-5 md:p-7 relative z-10">
                                        {/* Post Header */}
                                        <div className="flex items-start justify-between mb-5">
                                            <div className="flex items-center gap-3.5">
                                                <div className="w-11 h-11 rounded-full bg-surface border-[1.5px] border-border flex items-center justify-center text-foreground font-bold cursor-pointer hover:border-primary/50 transition-all">
                                                    {post.user.name.charAt(0)}
                                                </div>
                                                <div>
                                                    <h4 className="text-[14px] font-bold text-foreground hover:text-primary transition-colors cursor-pointer leading-tight mb-1">{post.user.name}</h4>
                                                    <p className="text-[12px] text-muted-foreground font-tech tracking-wide">
                                                        {new Date(post.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <div className={`px-2.5 py-1 rounded-[6px] flex items-center gap-1.5 text-[10px] font-tech bg-surface/50 border border-border/80 ${postColor} backdrop-blur-md`}>
                                                    <span className={`w-1.5 h-1.5 rounded-full ${postColor.replace('text-', 'bg-')}`} />
                                                    {post.type === "BOUNTY" ? "🚨 BOUNTY" : post.type}
                                                </div>
                                                <div className="relative">
                                                        <button
                                                            onClick={() => setActiveDropdownId(activeDropdownId === post.id ? null : post.id)}
                                                            className="p-1.5 rounded-lg text-muted-foreground hover:bg-white/5 hover:text-foreground transition-all"
                                                        >
                                                            <MoreHorizontal className="w-5 h-5" />
                                                        </button>
                                                        <AnimatePresence>
                                                            {activeDropdownId === post.id && (
                                                                <motion.div
                                                                    initial={{ opacity: 0, scale: 0.95, y: -5 }}
                                                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                                                    exit={{ opacity: 0, scale: 0.95, y: -5 }}
                                                                    className="absolute right-0 top-full mt-2 w-40 glass-elite rounded-xl border border-white/10 shadow-xl overflow-hidden z-20 flex flex-col py-1"
                                                                >
                                                                    <button onClick={() => { showToast("Post saved to bookmarks!"); setActiveDropdownId(null); }} className="flex items-center gap-3 w-full px-4 py-2 text-[12px] font-semibold text-foreground hover:bg-white/5 transition-all text-left">
                                                                        <Bookmark className="w-3.5 h-3.5" /> Save Post
                                                                    </button>
                                                                    <button onClick={() => { showToast("Post hidden from your feed."); setActiveDropdownId(null); }} className="flex items-center gap-3 w-full px-4 py-2 text-[12px] font-semibold text-foreground hover:bg-white/5 transition-all text-left">
                                                                        <EyeOff className="w-3.5 h-3.5" /> Hide Post
                                                                    </button>
                                                                    <button onClick={() => { showToast("Generating PDF..."); window.print(); setActiveDropdownId(null); }} className="flex items-center gap-3 w-full px-4 py-2 text-[12px] font-semibold text-foreground hover:bg-white/5 transition-all text-left">
                                                                        <Download className="w-3.5 h-3.5" /> Download PDF
                                                                    </button>

                                                                    {activeUser?.id === post.userId && (
                                                                        <>
                                                                            <hr className="border-t border-white/5 my-1" />
                                                                            <button onClick={() => { setEditingPostId(post.id); setEditContent(post.content); setActiveDropdownId(null); }} className="flex items-center gap-3 w-full px-4 py-2 text-[12px] font-semibold text-foreground hover:bg-white/5 hover:text-primary transition-all text-left">
                                                                                <Edit2 className="w-3.5 h-3.5" /> Edit Post
                                                                            </button>
                                                                    <button onClick={() => handleArchive(post.id)} className="flex items-center gap-3 w-full px-4 py-2 text-[12px] font-semibold text-foreground hover:bg-white/5 hover:text-secondary transition-all text-left">
                                                                        <Archive className="w-3.5 h-3.5" /> Archive
                                                                    </button>
                                                                    <hr className="border-t border-white/5 my-1" />
                                                                    <button onClick={() => handleDelete(post.id)} className="flex items-center gap-3 w-full px-4 py-2 text-[12px] font-semibold text-red-400 hover:bg-red-500/10 transition-all text-left">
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

                                        {/* Post Content */}
                                        {editingPostId === post.id ? (
                                            <div className="mb-7 bg-surface/50 rounded-xl border border-primary/30 p-1">
                                                <textarea
                                                    value={editContent}
                                                    onChange={e => setEditContent(e.target.value)}
                                                    className="w-full bg-transparent text-[14.5px] leading-[1.7] text-foreground p-3 resize-none focus:outline-none min-h-[100px]"
                                                />
                                                <div className="flex justify-end gap-2 p-2 border-t border-white/5">
                                                    <button onClick={() => setEditingPostId(null)} className="px-4 py-2 rounded-lg text-xs font-bold text-muted-foreground hover:bg-white/5 transition-all">Cancel</button>
                                                    <button onClick={() => saveEdit(post.id)} className="px-4 py-2 rounded-lg text-xs font-bold bg-primary/20 text-primary hover:bg-primary hover:text-white transition-all">Save Changes</button>
                                                </div>
                                            </div>
                                        ) : (
                                            <p className="text-foreground/90 text-[14.5px] leading-[1.7] mb-7 whitespace-pre-wrap font-sans">{post.content}</p>
                                        )}

                                        {/* Action Bar */}
                                        <div className="flex items-center gap-2 border-t border-border/40 pt-4 mt-2">
                                            <motion.button
                                                whileTap={{ scale: 0.9 }}
                                                onClick={() => handleLike(post.id, isLiked)}
                                                className={`flex-1 flex items-center justify-center gap-2.5 py-2 rounded-xl text-[12px] font-bold transition-all ${isLiked ? "text-primary bg-primary/10 border border-primary/20" : "text-muted-foreground border border-transparent hover:bg-surface hover:text-foreground hover:border-border/50"}`}
                                            >
                                                <Heart className={`w-4 h-4 ${isLiked ? "fill-primary" : ""}`} />
                                                <span>{post.likes?.length > 0 ? post.likes.length : ""} Like</span>
                                            </motion.button>

                                            <button
                                                onClick={() => toggleComments(post.id)}
                                                className={`flex-1 flex items-center justify-center gap-2.5 py-2 rounded-xl text-[12px] font-bold transition-all border border-transparent ${expandedComments[post.id] ? "bg-surface text-foreground border-border/50" : "text-muted-foreground hover:bg-surface hover:text-foreground hover:border-border/50"}`}
                                            >
                                                <MessageSquare className="w-4 h-4" />
                                                <span>{post.comments?.length > 0 ? post.comments.length : ""} Comment</span>
                                            </button>

                                            <button
                                                onClick={() => handleRepost(post)}
                                                className="flex-1 flex items-center justify-center gap-2.5 py-2 rounded-xl text-[12px] font-bold transition-all border border-transparent text-muted-foreground hover:bg-surface hover:text-foreground hover:border-border/50"
                                            >
                                                <Repeat className="w-4 h-4" />
                                                <span>{post.repostCount > 0 ? post.repostCount : ""} Repost</span>
                                            </button>

                                            <button
                                                onClick={() => handleShare(post)}
                                                className="flex-1 flex items-center justify-center gap-2.5 py-2 rounded-xl text-[12px] font-bold transition-all border border-transparent text-muted-foreground hover:bg-surface hover:text-foreground hover:border-border/50"
                                            >
                                                <Share className="w-4 h-4" />
                                                <span>Share</span>
                                            </button>

                                            {activeUser?.id !== post.userId && post.user?.name !== "Swapifhy" && (
                                                <button
                                                    onClick={() => handleInitiateSync(post.userId)}
                                                    className="flex-1 flex items-center justify-center gap-2.5 py-2 rounded-xl text-[12px] font-bold text-primary bg-primary/5 hover:bg-primary/10 border border-primary/10 transition-all"
                                                >
                                                    <Zap className="w-4 h-4" />
                                                    <span>Swap</span>
                                                </button>
                                            )}

                                            <button className="w-12 flex items-center justify-center py-2 rounded-xl text-muted-foreground border border-transparent hover:bg-surface hover:text-foreground hover:border-border/50 transition-all group/share">
                                                <Share2 className="w-4 h-4 group-hover/share:rotate-12 transition-transform" />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Comments */}
                                    <AnimatePresence>
                                        {expandedComments[post.id] && (
                                            <motion.div
                                                initial={{ height: 0, opacity: 0 }}
                                                animate={{ height: "auto", opacity: 1 }}
                                                exit={{ height: 0, opacity: 0 }}
                                                transition={{ duration: 0.3, ease: "easeInOut" }}
                                                className="bg-surface/30 border-t border-border/40 overflow-hidden"
                                            >
                                                <div className="p-5 md:p-7 space-y-5">
                                                    {post.comments?.length > 0 ? (
                                                        post.comments.map((comment: any) => (
                                                            <div key={comment.id} className="flex gap-3.5">
                                                                <div className="w-8 h-8 rounded-full bg-background border border-border shrink-0 flex items-center justify-center text-[10px] font-bold text-foreground mt-0.5">
                                                                    {comment.user?.name.charAt(0)}
                                                                </div>
                                                                <div className="bg-surface/60 px-4 py-3 rounded-2xl rounded-tl-sm border border-border/40 max-w-[90%]">
                                                                    <h5 className="text-[12px] font-bold text-foreground mb-1">{comment.user?.name}</h5>
                                                                    <p className="text-[13px] text-foreground/80 leading-relaxed font-sans">{comment.content}</p>
                                                                </div>
                                                            </div>
                                                        ))
                                                    ) : (
                                                        <p className="text-xs font-tech text-muted-foreground text-center py-2 uppercase tracking-wider">No comments yet</p>
                                                    )}
                                                    <div className="flex gap-3.5 mt-6 pt-4 border-t border-border/30">
                                                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 shrink-0 flex items-center justify-center text-[11px] font-bold text-foreground mt-0.5">
                                                            {activeUser?.name?.charAt(0)}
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
                    </motion.div>
                </div>

                {/* ── RIGHT: Real Matches Sidebar ── */}
                <div className="hidden lg:block lg:col-span-3 space-y-6">
                    <div className="glass-elite rounded-2xl p-6 sticky top-32">
                        <div className="flex items-center gap-2.5 mb-6">
                            <TrendingUp className="w-4 h-4 text-primary" />
                            <h4 className="font-tech text-xs tracking-widest text-foreground uppercase">
                                Your Top Matches
                            </h4>
                        </div>

                        <div className="space-y-4">
                            {matchesLoading ? (
                                // Loading skeletons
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
                                <div className="text-center py-6 opacity-40">
                                    <p className="text-[11px] font-tech text-muted-foreground uppercase tracking-widest">
                                        No matches yet. Add skills in Settings.
                                    </p>
                                </div>
                            ) : (
                                sidebarMatches.map((match, i) => (
                                    <motion.div
                                        key={match.id}
                                        initial={{ opacity: 0, x: 10 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: i * 0.08 }}
                                        className="flex items-center gap-3 group cursor-pointer p-2.5 rounded-xl hover:bg-surface border border-transparent hover:border-border/50 transition-all"
                                        onClick={() => handleInitiateSync(match.id)}
                                    >
                                        {/* Avatar */}
                                        <div className="w-10 h-10 rounded-full bg-primary/10 border border-primary/20 shrink-0 flex items-center justify-center text-primary font-bold text-sm overflow-hidden group-hover:border-primary/50 transition-all">
                                            {match.avatarUrl ? (
                                                <img src={match.avatarUrl} alt={match.name} className="w-full h-full object-cover" />
                                            ) : (
                                                match.name?.charAt(0) ?? "?"
                                            )}
                                        </div>

                                        {/* Info */}
                                        <div className="flex-1 min-w-0">
                                            <h5 className="text-[13px] font-bold text-foreground truncate group-hover:text-primary transition-colors">
                                                {match.name}
                                            </h5>
                                            <p className="text-[11px] text-muted-foreground truncate">
                                                {match.teaching?.slice(0, 2).join(", ") || "No skills listed"}
                                            </p>
                                        </div>

                                        {/* Match score badge */}
                                        {match.matchScore > 0 && (
                                            <div className="shrink-0 px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20 text-primary text-[9px] font-black uppercase tracking-widest">
                                                {match.matchScore}pts
                                            </div>
                                        )}
                                    </motion.div>
                                ))
                            )}
                        </div>

                        {/* ✅ View More → navigates to /matches */}
                        <button
                            onClick={() => router.push("/matches")}
                            className="w-full mt-6 py-2.5 rounded-xl bg-surface border border-border/80 hover:bg-border/50 hover:border-primary/30 hover:text-primary text-[12px] font-bold tracking-wide text-foreground transition-all"
                        >
                            View More Matches →
                        </button>
                    </div>
                </div>

            </div>

            <AnimatePresence>
                {toastMessage && (
                    <motion.div
                        initial={{ opacity: 0, y: 50, scale: 0.9, x: "-50%" }}
                        animate={{ opacity: 1, y: 0, scale: 1, x: "-50%" }}
                        exit={{ opacity: 0, y: 50, scale: 0.9, x: "-50%" }}
                        className="fixed bottom-6 left-1/2 z-50 bg-black/90 backdrop-blur-xl border border-white/10 px-6 py-3 rounded-full shadow-2xl flex items-center gap-3"
                    >
                        <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                        <span className="text-sm font-bold text-white shadow-sm whitespace-nowrap">{toastMessage}</span>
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
