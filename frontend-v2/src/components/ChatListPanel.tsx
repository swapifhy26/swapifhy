import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
    X, MessageSquare, User, Zap, Search, Wifi, WifiOff,
    Users, Plus, ArrowLeft, Sparkles, Trash2
} from "lucide-react";
import { API_URL } from "../lib/api";
import { haptic } from "../lib/haptics";
import { resolveMediaUrl } from "../lib/profileThemes";

interface Conversation {
    swapId: string;
    partnerId: string;
    partnerName: string;
    partnerAvatar?: string;
    partnerHeadline?: string;
    isOnline?: boolean;
    lastActiveAt?: string | null;
    lastMessage: string;
    status: string;
    isProposer?: boolean;
    updatedAt: string;
    unreadCount?: number;
}

interface QuickPeer {
    id: string;
    name: string;
    avatarUrl?: string;
    headline?: string;
    teaching?: string[];
    isOnline?: boolean;
}

interface ChatListPanelProps {
    onClose: () => void;
    onSelectChat: (swapId: string) => void;
    currentUserId?: string;
    embedded?: boolean;
    activeSwapId?: string | null;
}

const cleanPreview = (text: string) => {
    if (!text) return "Tap to start chatting";
    if (/WARNING:|violated our safety policy/i.test(text)) return "Tap to open chat";
    return text
        .replace(/Sync Protocol Initialized/gi, "Connected on Swapifhy")
        .replace(/securely share coordinates/gi, "share contact info")
        .replace(/Privacy Protocol: Coordinates Revoked/gi, "Contact info removed")
        .replace(/Sync Bridge Shared/gi, "Link shared")
        .replace(/Contact Coordinates Shared/gi, "Contact info shared");
};

const formatRelativeTime = (iso?: string) => {
    if (!iso) return "";
    const d = new Date(iso);
    const diffMs = Date.now() - d.getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h`;
    const days = Math.floor(hrs / 24);
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days}d`;
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
};

type FilterMode = "ALL" | "ONLINE" | "UNREAD" | "REQUESTS";

export const ChatListPanel = ({ onClose, onSelectChat, embedded = false, activeSwapId }: ChatListPanelProps) => {
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [filter, setFilter] = useState<FilterMode>("ALL");

    // Quick Start New Chat Peer Browser
    const [showNewChat, setShowNewChat] = useState(false);
    const [peers, setPeers] = useState<QuickPeer[]>([]);
    const [peersLoading, setPeersLoading] = useState(false);
    const [startingPeerId, setStartingPeerId] = useState<string | null>(null);

    const fetchConversations = useCallback(async () => {
        try {
            const token = localStorage.getItem("swapifhy_token");
            if (!token) return;
            const res = await fetch(`${API_URL}/api/chat/conversations`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store"
            });
            const data = await res.json();
            if (data.conversations) {
                setConversations(data.conversations);
            }
        } catch (err) {
            console.error("Failed to fetch conversations", err);
        } finally {
            setLoading(false);
        }
    }, []);

    const handleRemovePendingSwap = async (e: React.MouseEvent, swapId: string) => {
        e.stopPropagation();
        haptic.medium();
        const prev = [...conversations];
        setConversations(cur => cur.filter(c => c.swapId !== swapId));
        try {
            const token = localStorage.getItem("swapifhy_token");
            const res = await fetch(`${API_URL}/api/chat/swap/${swapId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                window.dispatchEvent(new CustomEvent("swapifhy-sync-changed"));
            } else {
                setConversations(prev);
            }
        } catch {
            setConversations(prev);
        }
    };

    const fetchSuggestedPeers = useCallback(async () => {
        setPeersLoading(true);
        try {
            const token = localStorage.getItem("swapifhy_token");
            if (!token) return;
            const res = await fetch(`${API_URL}/api/match/all`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store"
            });
            const data = await res.json();
            if (Array.isArray(data.matches)) {
                let myId = "";
                try {
                    myId = JSON.parse(localStorage.getItem("swapifhy_user") || "{}").id || "";
                } catch {}
                const seenIds = new Set<string>();
                const seenNames = new Set<string>();
                const uniquePeers: QuickPeer[] = [];
                for (const p of data.matches) {
                    if (!p?.id || p.id === myId || seenIds.has(p.id)) continue;
                    const normName = String(p.name || "").trim().toLowerCase();
                    if (normName && seenNames.has(normName)) continue;
                    seenIds.add(p.id);
                    if (normName) seenNames.add(normName);
                    uniquePeers.push(p);
                    if (uniquePeers.length >= 60) break;
                }
                setPeers(uniquePeers);
            }
        } catch (err) {
            console.error("Failed to fetch peers", err);
        } finally {
            setPeersLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchConversations();
        fetchSuggestedPeers();
        const interval = setInterval(fetchConversations, 5000);
        const onFocus = () => fetchConversations();
        window.addEventListener("focus", onFocus);
        window.addEventListener("swapifhy-sync-changed", onFocus);
        return () => {
            clearInterval(interval);
            window.removeEventListener("focus", onFocus);
            window.removeEventListener("swapifhy-sync-changed", onFocus);
        };
    }, [fetchConversations, fetchSuggestedPeers]);

    const handleStartDirectChat = async (peerId: string) => {
        haptic.medium();
        setStartingPeerId(peerId);
        try {
            const token = localStorage.getItem("swapifhy_token");
            const res = await fetch(`${API_URL}/api/chat/sync`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ receiverId: peerId })
            });
            const data = await res.json();
            if (data.swapId) {
                onSelectChat(data.swapId);
            }
        } catch (err) {
            console.error("Start chat failed", err);
        } finally {
            setStartingPeerId(null);
        }
    };

    const onlineCount = conversations.filter(c => c.isOnline).length;
    const unreadTotal = conversations.filter(c => (c.unreadCount || 0) > 0).length;
    const requestsCount = conversations.filter(c => c.status === "PENDING" && !c.isProposer).length;

    const filteredConversations = conversations.filter(c => {
        const q = searchQuery.toLowerCase().trim();
        const matchesSearch =
            !q ||
            c.partnerName.toLowerCase().includes(q) ||
            (c.lastMessage || "").toLowerCase().includes(q);
        const matchesFilter =
            filter === "ALL"
                ? true
                : filter === "ONLINE"
                    ? Boolean(c.isOnline)
                    : filter === "UNREAD"
                        ? (c.unreadCount || 0) > 0
                        : c.status === "PENDING" && !c.isProposer;
        return matchesSearch && matchesFilter;
    });

    const filteredPeers = peers.filter(p => {
        const q = searchQuery.toLowerCase().trim();
        if (!q) return true;
        return (
            p.name?.toLowerCase().includes(q) ||
            p.headline?.toLowerCase().includes(q) ||
            (Array.isArray(p.teaching) && p.teaching.some(s => s.toLowerCase().includes(q)))
        );
    });

    const filters: { mode: FilterMode; label: string; count: number; dot?: string }[] = [
        { mode: "ALL", label: "All", count: conversations.length },
        { mode: "ONLINE", label: "Online", count: onlineCount, dot: "bg-emerald-500" },
        { mode: "UNREAD", label: "Unread", count: unreadTotal, dot: "bg-cyan-500" },
        ...(requestsCount > 0 ? [{ mode: "REQUESTS" as FilterMode, label: "Requests", count: requestsCount, dot: "bg-amber-500" }] : [])
    ];

    const drawerContent = (
        <aside
            className={
                embedded
                    ? "h-full w-full bg-white dark:bg-[#111b21] flex flex-col overflow-hidden"
                    : "relative z-10 h-[100dvh] w-full sm:w-[410px] bg-white dark:bg-[#111b21] border-l border-slate-200 dark:border-white/10 flex flex-col shadow-2xl overflow-hidden"
            }
        >
                    {/* Header */}
                    <div className="px-4 sm:px-5 pt-[max(1rem,env(safe-area-inset-top,0px))] sm:pt-4 pb-3.5 sm:pb-4 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between bg-slate-50/85 dark:bg-[#202c33]/70">
                        <div className="flex items-center gap-3">
                            {showNewChat ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        haptic.light();
                                        setShowNewChat(false);
                                        setSearchQuery("");
                                    }}
                                    className="w-9 h-9 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-700 dark:text-white hover:border-emerald-400 transition-colors cursor-pointer"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                </button>
                            ) : (
                                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
                                    <MessageSquare className="w-5 h-5" />
                                </div>
                            )}

                            <div>
                                <h4 className="text-base font-extrabold text-slate-900 dark:text-white tracking-tight leading-none">
                                    {showNewChat ? "Start New Chat" : "Messages & Swaps"}
                                </h4>
                                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                                    {showNewChat ? (
                                        "Pick anyone to message freely"
                                    ) : (
                                        <>
                                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">{onlineCount} online</span>
                                            <span className="mx-1.5 opacity-40">·</span>
                                            {conversations.length} chats
                                        </>
                                    )}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                            {!showNewChat && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        haptic.light();
                                        setShowNewChat(true);
                                        setSearchQuery("");
                                    }}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                                >
                                    <Plus className="w-3.5 h-3.5" /> New Chat
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={onClose}
                                className={`p-2 hover:bg-slate-200/70 dark:hover:bg-white/10 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer ${embedded ? "md:hidden" : ""}`}
                                aria-label="Close chats"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                    </div>

                    {/* Search + Filters */}
                    <div className="px-4 pt-3.5 pb-3 border-b border-slate-200/80 dark:border-white/10 space-y-2.5">
                        <div className="relative">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input
                                type="text"
                                placeholder={showNewChat ? "Search peers by name or skill..." : "Search chats or messages..."}
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                className="w-full bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl py-2.5 pl-10 pr-8 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 transition-all"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>

                        {!showNewChat && (
                            <div className="flex gap-1.5">
                                {filters.map(({ mode, label, count, dot }) => {
                                    const isActive = filter === mode;
                                    return (
                                        <button
                                            key={mode}
                                            type="button"
                                            onClick={() => {
                                                haptic.light();
                                                setFilter(mode);
                                            }}
                                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                                isActive
                                                    ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs"
                                                    : "bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                            }`}
                                        >
                                            {dot && <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />}
                                            {mode === "ALL" && <Users className="w-3 h-3" />}
                                            <span>{label}</span>
                                            <span className={`text-[10px] ${isActive ? "opacity-80" : "opacity-60"}`}>{count}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Quick Active Peers Story Strip */}
                    {!showNewChat && peers.length > 0 && (
                        <div className="px-4 py-2.5 border-b border-slate-200/70 dark:border-white/5 bg-slate-50/40 dark:bg-white/[0.01]">
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">
                                Active Swappers · Tap to Chat
                            </p>
                            <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-0.5">
                                {peers.slice(0, 12).map(peer => {
                                    const av = resolveMediaUrl(peer.avatarUrl);
                                    const busy = startingPeerId === peer.id;
                                    return (
                                        <button
                                            key={`quick-${peer.id}`}
                                            type="button"
                                            disabled={busy}
                                            onClick={() => handleStartDirectChat(peer.id)}
                                            className="flex flex-col items-center gap-1 shrink-0 w-13 group cursor-pointer"
                                        >
                                            <div className="relative">
                                                <div className="w-11 h-11 rounded-full p-[2px] bg-gradient-to-tr from-emerald-500 to-cyan-500 group-hover:scale-105 transition-transform">
                                                    <div className="w-full h-full rounded-full overflow-hidden bg-white dark:bg-slate-900 flex items-center justify-center text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                                                        {av ? (
                                                            <img src={av} alt={peer.name} className="w-full h-full object-cover" />
                                                        ) : (
                                                            peer.name?.[0]?.toUpperCase() || "S"
                                                        )}
                                                    </div>
                                                </div>
                                                {peer.isOnline && (
                                                    <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-950" />
                                                )}
                                            </div>
                                            <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 truncate w-full text-center">
                                                {peer.name?.split(" ")[0]}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Body */}
                    <div className="flex-1 overflow-y-auto p-2.5 space-y-1 custom-scrollbar">
                        {showNewChat ? (
                            peersLoading ? (
                                <div className="p-8 text-center space-y-2">
                                    <Zap className="w-6 h-6 text-emerald-500 animate-pulse mx-auto" />
                                    <p className="text-xs font-semibold text-slate-500">Loading community members...</p>
                                </div>
                            ) : filteredPeers.length === 0 ? (
                                <div className="p-10 text-center space-y-2">
                                    <User className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No peers found</p>
                                    <p className="text-xs text-slate-500">Try a different name or skill keyword.</p>
                                </div>
                            ) : (
                                filteredPeers.map(peer => {
                                    const av = resolveMediaUrl(peer.avatarUrl);
                                    const busy = startingPeerId === peer.id;
                                    return (
                                        <button
                                            key={peer.id}
                                            type="button"
                                            disabled={busy}
                                            onClick={() => handleStartDirectChat(peer.id)}
                                            className="w-full p-3 rounded-2xl flex items-center justify-between gap-3 hover:bg-slate-100/80 dark:hover:bg-white/[0.04] transition-all text-left cursor-pointer group"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="relative shrink-0">
                                                    <div className="w-11 h-11 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-bold flex items-center justify-center overflow-hidden">
                                                        {av ? <img src={av} alt={peer.name} className="w-full h-full object-cover" /> : peer.name?.[0]?.toUpperCase() || "U"}
                                                    </div>
                                                    {peer.isOnline && (
                                                        <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-950" />
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-emerald-600 transition-colors">
                                                        {peer.name}
                                                    </p>
                                                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                                        {peer.headline?.trim() || (peer.teaching?.length ? `Teaches ${peer.teaching.slice(0, 2).join(", ")}` : "Swapifhy Member")}
                                                    </p>
                                                </div>
                                            </div>

                                            <span className="px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold shrink-0">
                                                {busy ? "Opening..." : "Message"}
                                            </span>
                                        </button>
                                    );
                                })
                            )
                        ) : loading ? (
                            <div className="space-y-2 p-2 animate-pulse">
                                {[1, 2, 3, 4].map(i => (
                                    <div key={i} className="h-16 rounded-2xl bg-slate-100 dark:bg-white/5" />
                                ))}
                            </div>
                        ) : filteredConversations.length === 0 ? (
                            <div className="p-4 space-y-5">
                                <div className="p-6 rounded-3xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 text-center space-y-2.5">
                                    {filter === "ONLINE" ? (
                                        <>
                                            <Wifi className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">No contacts online right now</p>
                                            <p className="text-xs text-slate-500 dark:text-slate-400">Your messages are saved anytime — send one whenever you&apos;re ready.</p>
                                        </>
                                    ) : filter === "UNREAD" ? (
                                        <>
                                            <WifiOff className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">You&apos;re all caught up!</p>
                                        </>
                                    ) : (
                                        <>
                                            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 flex items-center justify-center mx-auto">
                                                <Sparkles className="w-6 h-6" />
                                            </div>
                                            <p className="text-sm font-extrabold text-slate-900 dark:text-white">Start Your First Conversation</p>
                                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                                Chat freely with anyone below or tap New Chat to pick a skill partner.
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => setShowNewChat(true)}
                                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-white text-xs font-bold hover:bg-emerald-600 transition-colors cursor-pointer"
                                            >
                                                <Plus className="w-3.5 h-3.5" /> Browse All People
                                            </button>
                                        </>
                                    )}
                                </div>

                                {/* Quick Suggested Peers Right Inside Empty Hub */}
                                {filter === "ALL" && peers.length > 0 && (
                                    <div className="space-y-2">
                                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 px-2">
                                            Quick Message Suggestions
                                        </p>
                                        {peers.slice(0, 5).map(peer => {
                                            const av = resolveMediaUrl(peer.avatarUrl);
                                            const busy = startingPeerId === peer.id;
                                            return (
                                                <button
                                                    key={peer.id}
                                                    type="button"
                                                    disabled={busy}
                                                    onClick={() => handleStartDirectChat(peer.id)}
                                                    className="w-full p-3 rounded-2xl bg-white dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 hover:border-emerald-400 flex items-center justify-between gap-3 text-left cursor-pointer transition-all"
                                                >
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-500 to-indigo-600 text-white font-bold flex items-center justify-center overflow-hidden shrink-0">
                                                            {av ? <img src={av} alt={peer.name} className="w-full h-full object-cover" /> : peer.name?.[0]?.toUpperCase() || "U"}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">{peer.name}</p>
                                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                                                {peer.teaching?.slice(0, 2).join(", ") || "Open to chat"}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold shrink-0">
                                                        {busy ? "..." : "Chat"}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-1">
                                {filteredConversations.map(conv => {
                                    const av = resolveMediaUrl(conv.partnerAvatar);
                                    const isSelected = Boolean(activeSwapId && activeSwapId === conv.swapId);
                                    return (
                                        <div
                                            key={conv.swapId}
                                            role="button"
                                            tabIndex={0}
                                            onClick={() => {
                                                haptic.light();
                                                onSelectChat(conv.swapId);
                                            }}
                                            onKeyDown={e => {
                                                if (e.key === "Enter" || e.key === " ") {
                                                    e.preventDefault();
                                                    onSelectChat(conv.swapId);
                                                }
                                            }}
                                            className={`w-full p-3 rounded-2xl flex items-center gap-3.5 border transition-colors duration-150 group text-left cursor-pointer ${
                                                isSelected
                                                    ? "bg-emerald-50/95 dark:bg-[#2a3942] border-emerald-200/80 dark:border-emerald-500/20 shadow-2xs"
                                                    : "border-transparent hover:bg-slate-100/85 dark:hover:bg-[#202c33]"
                                            }`}
                                        >
                                            <div className="relative shrink-0">
                                                {av ? (
                                                    <img
                                                        src={av}
                                                        alt={conv.partnerName}
                                                        className="w-12 h-12 rounded-full border border-slate-200 dark:border-white/10 object-cover"
                                                    />
                                                ) : (
                                                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-extrabold text-base flex items-center justify-center shadow-xs">
                                                        {conv.partnerName?.[0]?.toUpperCase() || "S"}
                                                    </div>
                                                )}
                                                <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-white dark:bg-[#111b21] rounded-full flex items-center justify-center">
                                                    <span
                                                        className={`w-2.5 h-2.5 rounded-full ${
                                                            conv.isOnline ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600"
                                                        }`}
                                                    />
                                                </div>
                                            </div>

                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center justify-between gap-2 mb-0.5">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <h5 className={`text-sm font-bold transition-colors truncate ${isSelected ? "text-emerald-700 dark:text-emerald-300" : "text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400"}`}>
                                                            {conv.partnerName}
                                                        </h5>
                                                        {conv.status === "PENDING" && !conv.isProposer && (
                                                            <span className="px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[9px] font-extrabold uppercase shrink-0">
                                                                Request
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        <span
                                                            className={`text-[11px] font-semibold ${
                                                                conv.unreadCount ? "text-emerald-600 dark:text-emerald-400 font-bold" : "text-slate-400"
                                                            }`}
                                                        >
                                                            {formatRelativeTime(conv.updatedAt)}
                                                        </span>
                                                        {conv.status === "PENDING" && (
                                                            <button
                                                                type="button"
                                                                onClick={e => handleRemovePendingSwap(e, conv.swapId)}
                                                                title="Remove pending swap"
                                                                className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-between gap-2">
                                                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                                        {cleanPreview(conv.lastMessage)}
                                                    </p>
                                                    {conv.unreadCount ? (
                                                        <span className="flex items-center justify-center bg-emerald-500 text-white text-[10px] font-extrabold rounded-full min-w-[20px] h-5 px-1.5 shrink-0">
                                                            {conv.unreadCount}
                                                        </span>
                                                    ) : null}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Footer */}
                    <div className="px-4 sm:px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:pb-3 border-t border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-[#202c33]/50 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <Link href="/explore" onClick={onClose} className="font-bold hover:text-emerald-600 transition-colors">
                            Explore Directory →
                        </Link>
                        <span className="font-semibold">Swapifhy Chat</span>
                    </div>
        </aside>
    );

    if (embedded) return drawerContent;

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[200] flex justify-end">
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    onClick={onClose}
                    className="fixed inset-0 bg-slate-950/35"
                />
                <motion.div
                    initial={{ x: "100%" }}
                    animate={{ x: 0 }}
                    exit={{ x: "100%" }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="relative z-10 h-[100dvh] w-full sm:w-[410px]"
                >
                    {drawerContent}
                </motion.div>
            </div>
        </AnimatePresence>
    );
};
