import EmojiPicker from "emoji-picker-react";
import Link from "next/link";
import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    X, Send, Trash2, Github, Linkedin, Instagram,
    Phone, Mail, Link as LinkIcon, ExternalLink,
    MoreVertical, Maximize2, Minimize2, CheckCircle,
    Activity, Copy, Flag, Bell, BellOff, LogOut, Check,
    CheckCheck, Sun, Moon, Smile, Plus, Image as ImageIcon,
    Reply, Sparkles, Repeat2, ArrowLeft, ArrowDown, Palette
} from "lucide-react";
import { SyncBridgeModal } from "./SyncBridgeModal";
import { API_URL } from "../lib/api";
import { haptic } from "../lib/haptics";
import { resolveMediaUrl } from "../lib/profileThemes";

type ChatMoodId = "warm-ivory" | "morning-mint" | "sunset-glow" | "cozy-lavender";

const CHAT_MOOD_THEMES: Record<ChatMoodId, { label: string; dot: string; lightBg: string; darkBg: string }> = {
    "warm-ivory": {
        label: "Warm Ivory",
        dot: "#e6b87d",
        lightBg: "linear-gradient(160deg, #faf5eb 0%, #f1ede4 55%, #edf4f0 100%)",
        darkBg: "linear-gradient(160deg, #0b141a 0%, #0e1a20 55%, #112229 100%)"
    },
    "morning-mint": {
        label: "Morning Mint",
        dot: "#34d399",
        lightBg: "linear-gradient(160deg, #effaf5 0%, #eaf6f9 55%, #f3f7ff 100%)",
        darkBg: "linear-gradient(160deg, #091716 0%, #0d1f21 55%, #101e2b 100%)"
    },
    "sunset-glow": {
        label: "Golden Glow",
        dot: "#fb923c",
        lightBg: "linear-gradient(160deg, #fff5ed 0%, #fdf0f4 55%, #f7f4f9 100%)",
        darkBg: "linear-gradient(160deg, #161118 0%, #1c141d 55%, #121826 100%)"
    },
    "cozy-lavender": {
        label: "Cozy Cloud",
        dot: "#a78bfa",
        lightBg: "linear-gradient(160deg, #f5f3ff 0%, #eff6ff 55%, #f8fafc 100%)",
        darkBg: "linear-gradient(160deg, #0e1020 0%, #14172b 55%, #0c141d 100%)"
    }
};

interface Message {
    id: string;
    senderId: string;
    content: string;
    type: string;
    details?: any;
    isRead?: boolean;
    isRevoked: boolean;
    createdAt: string;
    pending?: boolean;
}

interface ChatPanelProps {
    swapId: string;
    onClose: () => void;
    onBackToHub?: () => void;
    currentUserId?: string;
    embedded?: boolean;
}

const QUICK_REACTIONS = ["❤️", "👍", "😂", "🔥", "🙌"];

const cleanJargon = (text: string) => {
    if (!text) return text;
    return text
        .replace(/Sync Protocol Initialized/gi, "Connected on Swapifhy")
        .replace(/securely share coordinates/gi, "share contact info")
        .replace(/Privacy Protocol: Coordinates Revoked/gi, "Message deleted")
        .replace(/Sync Bridge Shared/gi, "Link shared")
        .replace(/Contact Coordinates Shared/gi, "Contact info shared");
};

const getSafeHref = (href: string | undefined): string => {
    if (!href) return "#";
    if (href.startsWith("http") || href.startsWith("mailto") || href.startsWith("tel")) return href;
    return `https://${href}`;
};

const formatDatePill = (iso: string) => {
    const d = new Date(iso);
    const today = new Date();
    const yesterday = new Date(Date.now() - 86400000);
    if (d.toDateString() === today.toDateString()) return "Today";
    if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

const formatLastSeen = (isOnline: boolean, lastActiveAt?: string | null) => {
    if (isOnline) return "online";
    if (!lastActiveAt) return "tap to view profile";
    const diffMins = Math.floor((Date.now() - new Date(lastActiveAt).getTime()) / 60000);
    if (diffMins < 5) return "online";
    if (diffMins < 60) return `last seen ${diffMins}m ago`;
    const hrs = Math.floor(diffMins / 60);
    if (hrs < 24) return `last seen ${hrs}h ago`;
    return `last seen ${new Date(lastActiveAt).toLocaleDateString([], { month: "short", day: "numeric" })}`;
};

export const ChatPanel = ({ swapId, onClose, onBackToHub, currentUserId: propUserId, embedded = false }: ChatPanelProps) => {
    const [messages, setMessages] = useState<Message[]>([]);
    const [inputText, setInputText] = useState("");
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [isBridgeModalOpen, setIsBridgeModalOpen] = useState(false);
    const [replyingTo, setReplyingTo] = useState<{ id: string; senderName: string; content: string } | null>(null);
    const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
    const [uploadingPhoto, setUploadingPhoto] = useState(false);
    const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
    const [showScrollBottom, setShowScrollBottom] = useState(false);

    const [currentUserId] = useState(() => {
        if (propUserId) return propUserId;
        if (typeof window !== "undefined") {
            try {
                const user = JSON.parse(localStorage.getItem("swapifhy_user") || "{}");
                return user.id || "";
            } catch {
                return "";
            }
        }
        return "";
    });

    const [isExpanded, setIsExpanded] = useState(false);
    const [partner, setPartner] = useState<any>(null);
    const [userProfile, setUserProfile] = useState<any>(null);
    const [isOnline, setIsOnline] = useState(false);
    const [showMenu, setShowMenu] = useState(false);
    const [muted, setMuted] = useState(false);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [swapStatus, setSwapStatus] = useState<string>("PENDING");
    const [isProposer, setIsProposer] = useState<boolean>(false);
    const [acceptBusy, setAcceptBusy] = useState(false);

    const [isDark, setIsDark] = useState<boolean>(() => {
        if (typeof window === "undefined") return false;
        return localStorage.getItem("swapifhy_theme") === "dark";
    });
    const [chatMood, setChatMood] = useState<ChatMoodId>(() => {
        if (typeof window === "undefined") return "warm-ivory";
        const saved = localStorage.getItem("swapifhy_chat_mood") as ChatMoodId | null;
        return saved && CHAT_MOOD_THEMES[saved] ? saved : "warm-ivory";
    });
    const [showMoodPicker, setShowMoodPicker] = useState(false);

    const scrollRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const moodRef = useRef<HTMLDivElement>(null);
    const photoInputRef = useRef<HTMLInputElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const initialScrollDoneRef = useRef(false);
    const nearBottomRef = useRef(true);

    useEffect(() => {
        const handleThemeEvent = (e: Event) => {
            const detail = (e as CustomEvent<{ isDark: boolean }>).detail;
            if (typeof detail?.isDark === "boolean") {
                setIsDark(detail.isDark);
            }
        };
        const handleMoodEvent = (e: Event) => {
            const detail = (e as CustomEvent<{ mood: ChatMoodId }>).detail;
            if (detail?.mood && CHAT_MOOD_THEMES[detail.mood]) {
                setChatMood(detail.mood);
            }
        };
        window.addEventListener("swapifhy-theme-change", handleThemeEvent);
        window.addEventListener("swapifhy-chat-mood-change", handleMoodEvent);
        return () => {
            window.removeEventListener("swapifhy-theme-change", handleThemeEvent);
            window.removeEventListener("swapifhy-chat-mood-change", handleMoodEvent);
        };
    }, []);

    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setShowMenu(false);
            }
            if (moodRef.current && !moodRef.current.contains(e.target as Node)) {
                setShowMoodPicker(false);
            }
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, []);

    const scrollToBottom = useCallback((instant = false) => {
        requestAnimationFrame(() => {
            const el = scrollRef.current;
            if (!el) return;
            el.scrollTo({
                top: el.scrollHeight,
                behavior: instant ? "auto" : "smooth"
            });
            nearBottomRef.current = true;
            setShowScrollBottom(false);
        });
    }, []);

    const handleScrollContainer = () => {
        const el = scrollRef.current;
        if (!el) return;
        const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
        const near = dist < 140;
        nearBottomRef.current = near;
        setShowScrollBottom(!near);
    };

    const fetchData = useCallback(async () => {
        try {
            const token = localStorage.getItem("swapifhy_token");
            if (!token) return;
            const res = await fetch(`${API_URL}/api/chat/messages/${swapId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await res.json();
            if (Array.isArray(data.messages)) {
                const cleanMsgs: Message[] = data.messages.filter(
                    (m: Message) => !m.senderId?.startsWith("SYSTEM_WARNING") && !/WARNING: Your message violated/i.test(m.content || "")
                );
                setMessages(prev => {
                    const pendingMsgs = prev.filter(p => p.pending && !cleanMsgs.some((cm: Message) => cm.content === p.content));
                    const nextMsgs = [...cleanMsgs, ...pendingMsgs];
                    if (prev.length === nextMsgs.length) {
                        let identical = true;
                        for (let i = 0; i < prev.length; i++) {
                            if (
                                prev[i].id !== nextMsgs[i].id ||
                                prev[i].isRead !== nextMsgs[i].isRead ||
                                prev[i].isRevoked !== nextMsgs[i].isRevoked ||
                                prev[i].content !== nextMsgs[i].content ||
                                JSON.stringify(prev[i].details || null) !== JSON.stringify(nextMsgs[i].details || null)
                            ) {
                                identical = false;
                                break;
                            }
                        }
                        if (identical) return prev;
                    }
                    return nextMsgs;
                });
            }
            if (data.partner) {
                setPartner(data.partner);
                setIsOnline(Boolean(data.partner.isOnline));
            }
            if (data.status) setSwapStatus(data.status);
            if (typeof data.isProposer === "boolean") setIsProposer(data.isProposer);
        } catch (err) {
            console.error(err);
        }
    }, [swapId]);

    const fetchProfile = useCallback(async () => {
        try {
            const token = localStorage.getItem("swapifhy_token");
            if (!token) return;
            const res = await fetch(`${API_URL}/api/user/profile`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await res.json();
            if (data.user) setUserProfile(data.user);
        } catch (err) {
            console.error(err);
        }
    }, []);

    const sendHeartbeat = useCallback(async () => {
        try {
            const token = localStorage.getItem("swapifhy_token");
            if (!token) return;
            await fetch(`${API_URL}/api/chat/heartbeat`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` }
            });
        } catch {
            // Silent heartbeat fail
        }
    }, []);

    useEffect(() => {
        if (!swapId) return;
        initialScrollDoneRef.current = false;
        setActiveMessageId(null);
        setReplyingTo(null);
        setShowMenu(false);
        setShowEmojiPicker(false);
        fetchData();
        fetchProfile();
        sendHeartbeat();
        const msgInterval = setInterval(fetchData, 1600);
        const heartbeatInterval = setInterval(sendHeartbeat, 25000);
        const onWake = () => {
            if (!document.hidden) fetchData();
        };
        window.addEventListener("focus", onWake);
        document.addEventListener("visibilitychange", onWake);

        return () => {
            clearInterval(msgInterval);
            clearInterval(heartbeatInterval);
            window.removeEventListener("focus", onWake);
            document.removeEventListener("visibilitychange", onWake);
        };
    }, [swapId, fetchData, fetchProfile, sendHeartbeat]);

    useEffect(() => {
        if (messages.length === 0) return;
        if (!initialScrollDoneRef.current) {
            initialScrollDoneRef.current = true;
            scrollToBottom(true);
        } else if (nearBottomRef.current) {
            scrollToBottom(false);
        }
    }, [messages.length, scrollToBottom]);

    const sendMessage = async (type = "TEXT", details: any = null, overrideText: string | null = null) => {
        const textToSend = overrideText !== null ? overrideText : inputText;
        if (type === "TEXT" && !textToSend.trim()) return;

        const replyPayload = replyingTo ? { replyTo: replyingTo } : null;
        const mergedDetails = details || replyPayload ? { ...(details || {}), ...(replyPayload || {}) } : null;

        const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const optimisticMsg: Message = {
            id: tempId,
            senderId: currentUserId,
            content: type === "TEXT" ? textToSend.trim() : type === "IMAGE" ? "📷 Photo" : "Contact info shared",
            type,
            details: mergedDetails,
            isRead: false,
            isRevoked: false,
            createdAt: new Date().toISOString(),
            pending: true
        };

        nearBottomRef.current = true;
        setMessages(prev => [...prev, optimisticMsg]);
        if (overrideText === null && type === "TEXT") {
            setInputText("");
            if (textareaRef.current) {
                textareaRef.current.style.height = "auto";
                textareaRef.current.focus();
            }
        }
        setReplyingTo(null);
        setShowEmojiPicker(false);
        setActiveMessageId(null);
        haptic.light();
        scrollToBottom(false);

        try {
            const token = localStorage.getItem("swapifhy_token");
            const res = await fetch(`${API_URL}/api/chat/send`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                    swapId,
                    content: type === "TEXT" ? textToSend.trim() : textToSend || null,
                    type,
                    details: mergedDetails
                })
            });
            if (res.ok) {
                const json = await res.json();
                if (json.message) {
                    setMessages(prev => prev.map(m => (m.id === tempId ? json.message : m)));
                } else {
                    fetchData();
                }
            } else {
                setMessages(prev => prev.filter(m => m.id !== tempId));
            }
        } catch (err) {
            console.error(err);
            setMessages(prev => prev.filter(m => m.id !== tempId));
        }
    };

    const handleReact = async (messageId: string, emoji: string) => {
        haptic.light();
        setActiveMessageId(null);
        // Optimistic immediate reaction UI
        setMessages(prev =>
            prev.map(m => {
                if (m.id !== messageId) return m;
                const d = typeof m.details === "string" ? (() => { try { return JSON.parse(m.details); } catch { return {}; } })() : { ...(m.details || {}) };
                const rx: Record<string, string[]> = { ...(d.reactions || {}) };
                const list = Array.isArray(rx[emoji]) ? rx[emoji] : [];
                if (list.includes(currentUserId)) {
                    const next = list.filter(id => id !== currentUserId);
                    if (next.length > 0) rx[emoji] = next;
                    else delete rx[emoji];
                } else {
                    rx[emoji] = [...list, currentUserId];
                }
                return { ...m, details: { ...d, reactions: rx } };
            })
        );

        try {
            const token = localStorage.getItem("swapifhy_token");
            await fetch(`${API_URL}/api/chat/react/${messageId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ emoji })
            });
        } catch {
            fetchData();
        }
    };

    const handlePhotoUpload = async (file: File) => {
        const token = localStorage.getItem("swapifhy_token");
        if (!token) return;
        setUploadingPhoto(true);
        try {
            const fd = new FormData();
            fd.append("image", file);
            const res = await fetch(`${API_URL}/api/upload`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
                body: fd
            });
            const data = await res.json();
            if (res.ok && data.url) {
                await sendMessage("IMAGE", { url: data.url }, inputText.trim() || "📷 Photo");
                setInputText("");
            }
        } catch (err) {
            console.error("Chat photo upload failed", err);
        } finally {
            setUploadingPhoto(false);
        }
    };

    const handleAcceptSwap = async () => {
        setAcceptBusy(true);
        haptic.medium();
        try {
            const token = localStorage.getItem("swapifhy_token");
            const res = await fetch(`${API_URL}/api/mentorships/${swapId}/accept`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                haptic.success();
                await fetchData();
            }
        } catch (err) {
            console.error(err);
        } finally {
            setAcceptBusy(false);
        }
    };

    const revokeMessage = async (messageId: string) => {
        haptic.medium();
        setActiveMessageId(null);
        setMessages(prev => prev.map(m => (m.id === messageId ? { ...m, isRevoked: true, content: "Message deleted." } : m)));
        try {
            const token = localStorage.getItem("swapifhy_token");
            await fetch(`${API_URL}/api/chat/revoke/${messageId}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}` }
            });
        } catch {
            fetchData();
        }
    };

    const copyMessage = (text: string, id: string) => {
        navigator.clipboard.writeText(text);
        setCopiedId(id);
        setActiveMessageId(null);
        haptic.light();
        setTimeout(() => setCopiedId(null), 1800);
    };

    const menuActions = [
        {
            icon: muted ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />,
            label: muted ? "Unmute Notifications" : "Mute Notifications",
            onClick: () => {
                setMuted(m => !m);
                setShowMenu(false);
            },
            color: "text-slate-800 dark:text-slate-100"
        },
        ...(!embedded
            ? [
                  {
                      icon: isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />,
                      label: isExpanded ? "Compact View" : "Wide View",
                      onClick: () => {
                          setIsExpanded(e => !e);
                          setShowMenu(false);
                      },
                      color: "text-slate-800 dark:text-slate-100"
                  }
              ]
            : []),
        {
            icon: <Copy className="w-4 h-4" />,
            label: "Copy Name",
            onClick: () => {
                if (partner?.name) navigator.clipboard.writeText(partner.name);
                setShowMenu(false);
            },
            color: "text-slate-800 dark:text-slate-100"
        },
        {
            icon: <Flag className="w-4 h-4" />,
            label: "Support / Report",
            onClick: () => {
                window.open(`mailto:support@swapifhy.com?subject=Support: ${partner?.name || "Member"}`, "_blank");
                setShowMenu(false);
            },
            color: "text-rose-600 dark:text-rose-400"
        },
        {
            icon: <LogOut className="w-4 h-4" />,
            label: "Close Chat",
            onClick: () => {
                onClose();
                setShowMenu(false);
            },
            color: "text-slate-600 dark:text-slate-300"
        }
    ];

    const renderContactCard = (msg: Message) => {
        if (msg.isRevoked) {
            return (
                <div className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-400 text-xs italic">
                    Message deleted
                </div>
            );
        }

        let details: any = {};
        try {
            details = typeof msg.details === "string" ? JSON.parse(msg.details) : msg.details || {};
        } catch {
            // Malformed JSON
        }

        const keys = Object.keys(details).filter(k => k !== "replyTo" && k !== "reactions" && details[k]);
        if (keys.length === 0) return null;

        return (
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 shadow-sm space-y-2.5 min-w-[240px]">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-emerald-500" />
                        <span className="text-xs font-extrabold text-slate-900 dark:text-white">Shared Contact Info</span>
                    </div>
                    {msg.senderId === currentUserId && (
                        <button
                            type="button"
                            onClick={() => revokeMessage(msg.id)}
                            className="p-1 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                            title="Delete card"
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>

                <div className="space-y-1.5">
                    {keys.map(key => {
                        let icon = <LinkIcon className="w-3.5 h-3.5 text-emerald-500" />;
                        let label = key;
                        let value = details[key];
                        let href = value;

                        if (key === "email") {
                            icon = <Mail className="w-3.5 h-3.5 text-cyan-500" />;
                            label = "Email";
                            href = `mailto:${value}`;
                        } else if (key === "phone") {
                            icon = <Phone className="w-3.5 h-3.5 text-emerald-500" />;
                            label = "Phone";
                            href = `tel:${value}`;
                        } else if (key === "github") {
                            icon = <Github className="w-3.5 h-3.5 text-slate-700 dark:text-white" />;
                            label = "GitHub";
                            href = value.startsWith("http") ? value : `https://github.com/${value}`;
                        } else if (key === "linkedin") {
                            icon = <Linkedin className="w-3.5 h-3.5 text-sky-600" />;
                            label = "LinkedIn";
                            href = value.startsWith("http") ? value : `https://linkedin.com/in/${value}`;
                        } else if (key === "instagram") {
                            icon = <Instagram className="w-3.5 h-3.5 text-pink-500" />;
                            label = "Instagram";
                            href = value.startsWith("http") ? value : `https://instagram.com/${value}`;
                        } else if (key === "custom") {
                            icon = <Activity className="w-3.5 h-3.5 text-indigo-500" />;
                            label = details[key]?.label || "Meeting Link";
                            value = details[key]?.url;
                            href = value;
                        }

                        if (!value) return null;

                        return (
                            <a
                                key={key}
                                href={getSafeHref(href)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 hover:border-emerald-400 transition-colors gap-2"
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 flex items-center justify-center shrink-0 shadow-xs">
                                        {icon}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-[10px] font-bold uppercase text-slate-400">{label}</p>
                                        <p className="text-xs font-semibold text-slate-800 dark:text-white truncate">{value}</p>
                                    </div>
                                </div>
                                <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            </a>
                        );
                    })}
                </div>
            </div>
        );
    };

    const partnerImg = resolveMediaUrl(partner?.avatarUrl);
    const nonSystemMessages = messages.filter(m => m.senderId !== "SYSTEM");

    const chatBody = (
        <div
            className={
                embedded
                    ? "relative h-full w-full bg-white dark:bg-[#0b141a] flex flex-col overflow-hidden"
                    : `relative z-10 h-[100dvh] bg-white dark:bg-[#0b141a] border-l border-slate-200 dark:border-white/10 flex flex-col shadow-2xl overflow-hidden transition-[width] duration-200 ${
                          isExpanded ? "w-full lg:w-[680px]" : "w-full sm:w-[440px]"
                      }`
            }
        >
                    {/* WHATSAPP-STYLE TOP HEADER (STRICT z-30 LAYERING SO DROPDOWNS NEVER CLIP OR FADE) */}
                    <div className="relative z-30 shrink-0 px-3 sm:px-5 pt-[max(0.75rem,env(safe-area-inset-top,0px))] sm:pt-3 pb-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between bg-slate-50/95 dark:bg-[#202c33] shadow-2xs">
                        <div className="flex items-center gap-2 min-w-0">
                            {onBackToHub && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        haptic.light();
                                        onBackToHub();
                                    }}
                                    className={`p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0 ${embedded ? "md:hidden" : ""}`}
                                    title="Back to Swap Hub"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                </button>
                            )}

                            <Link
                                href={partner?.id ? `/profile?id=${partner.id}` : "#"}
                                className="flex items-center gap-3 min-w-0 group"
                            >
                                <div className="relative shrink-0">
                                    {partnerImg ? (
                                        <img
                                            src={partnerImg}
                                            alt={partner?.name || "Partner"}
                                            className="w-10 h-10 rounded-full border border-slate-200 dark:border-white/10 object-cover"
                                        />
                                    ) : (
                                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-extrabold flex items-center justify-center">
                                            {partner?.name?.[0]?.toUpperCase() || "S"}
                                        </div>
                                    )}
                                    <span
                                        className={`absolute bottom-0 right-0 w-3 h-3 rounded-full ring-2 ring-white dark:ring-[#202c33] ${
                                            isOnline ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600"
                                        }`}
                                    />
                                </div>
                                <div className="min-w-0">
                                    <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate leading-tight">
                                        {partner?.name || "Loading chat..."}
                                    </h4>
                                    <p className={`text-[11px] font-semibold truncate ${isOnline ? "text-emerald-600 dark:text-emerald-400" : "text-slate-500 dark:text-slate-400"}`}>
                                        {formatLastSeen(isOnline, partner?.lastActiveAt)}
                                    </p>
                                </div>
                            </Link>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                            {/* Chat Mood Wallpaper Selector */}
                            <div className="relative" ref={moodRef}>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowMoodPicker(v => !v);
                                        setShowMenu(false);
                                    }}
                                    className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
                                    title="Chat wallpaper mood"
                                >
                                    <Palette className="w-4 h-4" />
                                </button>

                                <AnimatePresence>
                                    {showMoodPicker && (
                                        <motion.div
                                            initial={{ opacity: 0, scale: 0.95, y: -6 }}
                                            animate={{ opacity: 1, scale: 1, y: 0 }}
                                            exit={{ opacity: 0, scale: 0.95, y: -6 }}
                                            transition={{ duration: 0.15 }}
                                            className="absolute right-0 top-full mt-2 w-48 rounded-2xl bg-white dark:bg-[#233138] border border-slate-200 dark:border-white/15 shadow-[0_14px_40px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_18px_44px_-8px_rgba(0,0,0,0.75)] z-50 p-2 space-y-1"
                                        >
                                            <p className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                                Warm Chat Vibes
                                            </p>
                                            {(Object.keys(CHAT_MOOD_THEMES) as ChatMoodId[]).map(key => {
                                                const m = CHAT_MOOD_THEMES[key];
                                                const active = chatMood === key;
                                                return (
                                                    <button
                                                        key={key}
                                                        type="button"
                                                        onClick={() => {
                                                            setChatMood(key);
                                                            localStorage.setItem("swapifhy_chat_mood", key);
                                                            window.dispatchEvent(new CustomEvent("swapifhy-chat-mood-change", { detail: { mood: key } }));
                                                            setShowMoodPicker(false);
                                                        }}
                                                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                                                            active
                                                                ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                                                : "text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/10"
                                                        }`}
                                                    >
                                                        <span className="flex items-center gap-2">
                                                            <span className="w-3.5 h-3.5 rounded-full border border-black/15" style={{ backgroundColor: m.dot }} />
                                                            <span>{m.label}</span>
                                                        </span>
                                                        {active && <Check className="w-3.5 h-3.5" />}
                                                    </button>
                                                );
                                            })}
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    const nextDark = !isDark;
                                    localStorage.setItem("swapifhy_theme", nextDark ? "dark" : "light");
                                    setIsDark(nextDark);
                                    window.dispatchEvent(new CustomEvent("swapifhy-theme-change", { detail: { isDark: nextDark } }));
                                }}
                                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
                                title={isDark ? "Light mode" : "Night mode"}
                            >
                                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                            </button>

                            {!embedded && (
                                <button
                                    type="button"
                                    onClick={() => setIsExpanded(e => !e)}
                                    className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors hidden lg:flex cursor-pointer"
                                    title={isExpanded ? "Restore width" : "Expand chat"}
                                >
                                    {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                                </button>
                            )}

                            <div className="relative" ref={menuRef}>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowMenu(m => !m);
                                        setShowMoodPicker(false);
                                    }}
                                    className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
                                    title="Chat options"
                                >
                                    <MoreVertical className="w-4 h-4" />
                                </button>

                                <AnimatePresence>
                                    {showMenu && (
                                        <motion.div
                                            initial={{ opacity: 0, scale: 0.95, y: -6 }}
                                            animate={{ opacity: 1, scale: 1, y: 0 }}
                                            exit={{ opacity: 0, scale: 0.95, y: -6 }}
                                            transition={{ duration: 0.15 }}
                                            className="absolute right-0 top-full mt-2 w-52 rounded-2xl bg-white dark:bg-[#233138] border border-slate-200 dark:border-white/15 shadow-[0_14px_40px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_18px_44px_-8px_rgba(0,0,0,0.75)] overflow-hidden z-50 py-1.5"
                                        >
                                            {menuActions.map((action, i) => (
                                                <button
                                                    key={i}
                                                    type="button"
                                                    onClick={action.onClick}
                                                    className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer ${action.color}`}
                                                >
                                                    {action.icon}
                                                    <span>{action.label}</span>
                                                </button>
                                            ))}
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>

                            <button
                                type="button"
                                onClick={onClose}
                                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
                                title="Close Swap Hub"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                    </div>

                    {/* NON-BLOCKING SWAP INVITE BAR */}
                    {swapStatus === "PENDING" && !isProposer && partner && (
                        <div className="relative z-20 shrink-0 px-4 py-2 bg-emerald-50 dark:bg-emerald-500/15 border-b border-emerald-200 dark:border-emerald-500/25 flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-200 truncate">
                                <Repeat2 className="w-3.5 h-3.5 inline mr-1" />
                                {partner.name} sent you a swap request
                            </p>
                            <button
                                type="button"
                                disabled={acceptBusy}
                                onClick={handleAcceptSwap}
                                className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors shrink-0 cursor-pointer"
                            >
                                {acceptBusy ? "Accepting..." : "Accept (+50 XP)"}
                            </button>
                        </div>
                    )}

                    {/* WARM WHATSAPP CHAT CANVAS WITH AMBIENT TEXTURE */}
                    <div
                        className="relative z-10 flex-1 overflow-hidden"
                        style={{ background: isDark ? CHAT_MOOD_THEMES[chatMood].darkBg : CHAT_MOOD_THEMES[chatMood].lightBg }}
                    >
                        <div
                            className="pointer-events-none absolute inset-0 opacity-[0.22] dark:opacity-[0.07]"
                            style={{
                                backgroundImage: `radial-gradient(${isDark ? "#94a3b8" : "#8c8270"} 1px, transparent 1px)`,
                                backgroundSize: "24px 24px"
                            }}
                        />
                        <div
                            ref={scrollRef}
                            onScroll={handleScrollContainer}
                            onClick={() => setActiveMessageId(null)}
                            className="relative z-10 h-full overflow-y-auto px-3.5 sm:px-5 py-4 space-y-2.5 custom-scrollbar"
                        >
                            {nonSystemMessages.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-center p-6">
                                    <div className="max-w-xs w-full rounded-3xl bg-white/90 dark:bg-[#1f2c33]/90 border border-slate-200/80 dark:border-white/10 p-6 shadow-sm space-y-3">
                                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-500 text-white flex items-center justify-center mx-auto shadow-md shadow-emerald-500/20">
                                            <Sparkles className="w-6 h-6" />
                                        </div>
                                        <div className="space-y-1">
                                            <h5 className="text-base font-extrabold text-slate-900 dark:text-white">
                                                Say hello to {partner?.name || "your peer"} ✨
                                            </h5>
                                            {partner?.headline && (
                                                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 line-clamp-2">
                                                    {partner.headline}
                                                </p>
                                            )}
                                            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-0.5">
                                                Every great skill swap starts with a friendly hello. Chat freely, react with emojis, or share ideas anytime!
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                messages.map((msg, idx) => {
                                    const isMine = msg.senderId === currentUserId;
                                    const isSystem = msg.senderId === "SYSTEM";
                                    const prevMsg = idx > 0 ? messages[idx - 1] : null;
                                    const showDatePill =
                                        !prevMsg ||
                                        new Date(prevMsg.createdAt).toDateString() !== new Date(msg.createdAt).toDateString();

                                    const parsedDetails =
                                        typeof msg.details === "string"
                                            ? (() => {
                                                  try {
                                                      return JSON.parse(msg.details);
                                                  } catch {
                                                      return {};
                                                  }
                                              })()
                                            : msg.details || {};
                                    const quotedReply = parsedDetails?.replyTo;
                                    const photoUrl = msg.type === "IMAGE" ? resolveMediaUrl(parsedDetails?.url) : undefined;
                                    const reactionsMap: Record<string, string[]> = parsedDetails?.reactions || {};
                                    const reactionEntries = Object.entries(reactionsMap).filter(([, ids]) => Array.isArray(ids) && ids.length > 0);
                                    const isActionBarOpen = activeMessageId === msg.id;

                                    return (
                                        <React.Fragment key={msg.id}>
                                            {showDatePill && (
                                                <div className="flex justify-center py-2">
                                                    <span className="px-3 py-1 rounded-full bg-white/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 text-[11px] font-bold shadow-xs border border-slate-200/70 dark:border-white/10">
                                                        {formatDatePill(msg.createdAt)}
                                                    </span>
                                                </div>
                                            )}

                                            <div className={`flex flex-col ${isMine ? "items-end" : isSystem ? "items-center" : "items-start"}`}>
                                                {isSystem ? (
                                                    <span className="my-1 px-3.5 py-1.5 rounded-xl bg-white/85 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 text-[11px] font-semibold border border-slate-200/60 dark:border-white/10 text-center max-w-[85%] shadow-xs">
                                                        {cleanJargon(msg.content)}
                                                    </span>
                                                ) : msg.isRevoked ? (
                                                    <div className="px-3.5 py-2 rounded-2xl bg-white/70 dark:bg-slate-800/50 text-slate-400 text-xs italic border border-slate-200/60 dark:border-white/5">
                                                        This message was deleted
                                                    </div>
                                                ) : (
                                                    <div className={`max-w-[86%] sm:max-w-[78%] group relative flex flex-col ${isMine ? "items-end" : "items-start"}`}>
                                                        {msg.type === "CONTACT_SHARE" ? (
                                                            renderContactCard(msg)
                                                        ) : (
                                                            <div
                                                                onClick={e => {
                                                                    e.stopPropagation();
                                                                    if (!msg.pending) setActiveMessageId(isActionBarOpen ? null : msg.id);
                                                                }}
                                                                className={`relative px-3.5 py-2.5 rounded-2xl shadow-xs text-[13.5px] sm:text-sm leading-relaxed cursor-pointer ${
                                                                    isMine
                                                                        ? "bg-gradient-to-br from-[#d9fdd3] to-[#ccf7c6] dark:from-[#005c4b] dark:to-[#024d40] text-slate-900 dark:text-white rounded-tr-xs border border-emerald-200/80 dark:border-emerald-600/35"
                                                                        : "bg-white/95 dark:bg-[#202c33] text-slate-900 dark:text-slate-100 rounded-tl-xs border border-slate-200/80 dark:border-white/10"
                                                                }`}
                                                            >
                                                                {quotedReply && (
                                                                    <div className="mb-2 px-2.5 py-1.5 rounded-lg bg-black/5 dark:bg-black/25 border-l-4 border-emerald-500 text-xs">
                                                                        <p className="font-bold text-emerald-700 dark:text-emerald-300 text-[11px]">
                                                                            {quotedReply.senderName}
                                                                        </p>
                                                                        <p className="text-slate-600 dark:text-slate-300 line-clamp-1">
                                                                            {quotedReply.content}
                                                                        </p>
                                                                    </div>
                                                                )}

                                                                {photoUrl && (
                                                                    <div className="mb-1.5 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900 max-w-[260px]">
                                                                        <img
                                                                            src={photoUrl}
                                                                            alt="Chat attachment"
                                                                            onClick={e => {
                                                                                e.stopPropagation();
                                                                                setLightboxUrl(photoUrl);
                                                                            }}
                                                                            className="w-full max-h-60 object-cover cursor-zoom-in"
                                                                        />
                                                                    </div>
                                                                )}

                                                                {msg.content && msg.content !== "📷 Photo" && (
                                                                    <p className="whitespace-pre-wrap break-words pr-12">
                                                                        {cleanJargon(msg.content)}
                                                                    </p>
                                                                )}

                                                                <div className="flex items-center justify-end gap-1 mt-0.5 text-[10px] text-slate-500 dark:text-slate-300/75 select-none">
                                                                    <span>
                                                                        {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                                                    </span>
                                                                    {isMine && (
                                                                        msg.pending ? (
                                                                            <Check className="w-3 h-3 text-slate-400" />
                                                                        ) : msg.isRead ? (
                                                                            <CheckCheck className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
                                                                        ) : (
                                                                            <CheckCheck className="w-3.5 h-3.5 text-slate-400" />
                                                                        )
                                                                    )}
                                                                </div>

                                                                {/* Quick Action & Emoji Bar (Works on Mobile Tap & Desktop Hover) */}
                                                                {!msg.pending && (
                                                                    <div
                                                                        onClick={e => e.stopPropagation()}
                                                                        className={`absolute -top-9 ${
                                                                            isMine ? "right-0" : "left-0"
                                                                        } ${isActionBarOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none lg:group-hover:opacity-100 lg:group-hover:pointer-events-auto"} transition-opacity flex items-center gap-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/15 rounded-full px-2 py-1 shadow-lg z-20 whitespace-nowrap`}
                                                                    >
                                                                        {QUICK_REACTIONS.map(em => (
                                                                            <button
                                                                                key={em}
                                                                                type="button"
                                                                                onClick={() => handleReact(msg.id, em)}
                                                                                className="text-sm hover:scale-125 transition-transform px-0.5 cursor-pointer"
                                                                            >
                                                                                {em}
                                                                            </button>
                                                                        ))}
                                                                        <span className="w-px h-3.5 bg-slate-200 dark:bg-white/15 mx-0.5" />
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setReplyingTo({
                                                                                    id: msg.id,
                                                                                    senderName: isMine ? "You" : partner?.name || "Peer",
                                                                                    content: cleanJargon(msg.content) || "Photo"
                                                                                });
                                                                                setActiveMessageId(null);
                                                                                textareaRef.current?.focus();
                                                                            }}
                                                                            className="p-1 text-slate-500 hover:text-emerald-600 cursor-pointer"
                                                                            title="Reply"
                                                                        >
                                                                            <Reply className="w-3.5 h-3.5" />
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => copyMessage(msg.content, msg.id)}
                                                                            className="p-1 text-slate-500 hover:text-cyan-600 cursor-pointer"
                                                                            title="Copy"
                                                                        >
                                                                            {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                                                                        </button>
                                                                        {isMine && (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => revokeMessage(msg.id)}
                                                                                className="p-1 text-slate-500 hover:text-rose-500 cursor-pointer"
                                                                                title="Delete"
                                                                            >
                                                                                <Trash2 className="w-3.5 h-3.5" />
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}

                                                        {/* Emoji Reaction Pills Row */}
                                                        {reactionEntries.length > 0 && (
                                                            <div className="flex flex-wrap gap-1 mt-1 px-1">
                                                                {reactionEntries.map(([emoji, ids]) => {
                                                                    const reactedByMe = ids.includes(currentUserId);
                                                                    return (
                                                                        <button
                                                                            key={emoji}
                                                                            type="button"
                                                                            onClick={e => {
                                                                                e.stopPropagation();
                                                                                handleReact(msg.id, emoji);
                                                                            }}
                                                                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border shadow-xs cursor-pointer transition-transform active:scale-95 ${
                                                                                reactedByMe
                                                                                    ? "bg-emerald-50 dark:bg-emerald-500/20 border-emerald-400 text-emerald-700 dark:text-emerald-300"
                                                                                    : "bg-white dark:bg-slate-800 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200"
                                                                            }`}
                                                                        >
                                                                            <span>{emoji}</span>
                                                                            {ids.length > 1 && <span>{ids.length}</span>}
                                                                        </button>
                                                                    );
                                                                })}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </React.Fragment>
                                    );
                                })
                            )}
                        </div>

                        {/* Jump to Latest Button When Scrolled Up */}
                        {showScrollBottom && (
                            <button
                                type="button"
                                onClick={() => scrollToBottom(false)}
                                className="absolute bottom-3 right-4 w-10 h-10 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/15 shadow-lg flex items-center justify-center text-slate-700 dark:text-white hover:border-emerald-500 cursor-pointer z-20"
                                title="Jump to latest"
                            >
                                <ArrowDown className="w-4 h-4" />
                            </button>
                        )}
                    </div>

                    {/* 1-TAP WARM ICEBREAKERS WHEN CHAT IS NEW */}
                    {nonSystemMessages.length === 0 && (
                        <div className="relative z-20 shrink-0 px-3.5 py-2.5 bg-white/80 dark:bg-[#111b21]/95 border-t border-slate-200/75 dark:border-white/8 flex items-center gap-2 overflow-x-auto no-scrollbar">
                            {[
                                `Hey${partner?.name ? ` ${partner.name.split(" ")[0]}` : ""}! Excited to connect & swap skills ✨`,
                                "How's your week going? Free for a friendly chat?",
                                "Let's share goals & plan an awesome first session!"
                            ].map((ice, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => sendMessage("TEXT", null, ice)}
                                    className="px-3.5 py-1.5 rounded-full bg-white dark:bg-[#202c33] border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-500 hover:text-white dark:hover:bg-emerald-500 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
                                >
                                    {ice}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* RESPONSIVE COMPOSER WITH SAFE-AREA PADDING */}
                    <div className="relative z-30 shrink-0 px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-4 border-t border-slate-200 dark:border-white/10 bg-slate-50/95 dark:bg-[#202c33] space-y-2">
                        {muted && (
                            <div className="px-3 py-1 rounded-lg bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-bold text-center">
                                Notifications muted for this conversation
                            </div>
                        )}

                        {replyingTo && (
                            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border-l-4 border-emerald-500 border border-slate-200 dark:border-white/10">
                                <div className="min-w-0">
                                    <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                        Replying to {replyingTo.senderName}
                                    </p>
                                    <p className="text-xs text-slate-600 dark:text-slate-300 truncate">{replyingTo.content}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setReplyingTo(null)}
                                    className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        )}

                        <div className="flex items-end gap-2 relative">
                            {showEmojiPicker && (
                                <div className="absolute bottom-full left-0 mb-3 z-50 shadow-2xl rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10">
                                    <EmojiPicker
                                        onEmojiClick={emojiData => {
                                            setInputText(prev => prev + emojiData.emoji);
                                            setShowEmojiPicker(false);
                                            textareaRef.current?.focus();
                                        }}
                                        theme={isDark ? ("dark" as any) : ("light" as any)}
                                        lazyLoadEmojis={true}
                                        searchDisabled={true}
                                        skinTonesDisabled={true}
                                        width={280}
                                        height={340}
                                    />
                                </div>
                            )}

                            <input
                                ref={photoInputRef}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={e => {
                                    const file = e.target.files?.[0];
                                    if (file) handlePhotoUpload(file);
                                    e.target.value = "";
                                }}
                            />

                            <div className="flex items-center gap-0.5 flex-1 bg-white dark:bg-[#2a3942] border border-slate-200 dark:border-white/10 rounded-3xl px-1.5 py-1 shadow-xs focus-within:border-emerald-500">
                                <button
                                    type="button"
                                    onClick={() => setShowEmojiPicker(s => !s)}
                                    className="p-2 rounded-full text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                                    title="Emoji"
                                >
                                    <Smile className="w-5 h-5" />
                                </button>

                                <button
                                    type="button"
                                    disabled={uploadingPhoto}
                                    onClick={() => photoInputRef.current?.click()}
                                    className="p-2 rounded-full text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                                    title="Send photo"
                                >
                                    <ImageIcon className="w-5 h-5" />
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setIsBridgeModalOpen(true)}
                                    className="p-2 rounded-full text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                                    title="Share contact or meeting link"
                                >
                                    <Plus className="w-5 h-5" />
                                </button>

                                <textarea
                                    ref={textareaRef}
                                    rows={1}
                                    value={inputText}
                                    onChange={e => {
                                        setInputText(e.target.value);
                                        e.target.style.height = "auto";
                                        e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
                                    }}
                                    onKeyDown={e => {
                                        if (e.key === "Enter" && !e.shiftKey) {
                                            e.preventDefault();
                                            sendMessage();
                                        }
                                    }}
                                    placeholder={uploadingPhoto ? "Uploading photo..." : "Message..."}
                                    className="flex-1 bg-transparent border-none py-2 px-1.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none resize-none max-h-[120px] leading-snug"
                                />
                            </div>

                            <button
                                type="button"
                                onClick={() => sendMessage()}
                                disabled={!inputText.trim() || uploadingPhoto}
                                className={`w-11 h-11 rounded-full flex items-center justify-center transition-all shrink-0 cursor-pointer ${
                                    inputText.trim()
                                        ? "bg-emerald-500 hover:bg-emerald-600 text-white shadow-md shadow-emerald-500/25 active:scale-95"
                                        : "bg-slate-200 dark:bg-white/10 text-slate-400 cursor-not-allowed"
                                }`}
                                title="Send message"
                            >
                                <Send className="w-4 h-4 translate-x-0.5" />
                            </button>
                        </div>
                    </div>
        </div>
    );

    return (
        <>
            {embedded ? (
                chatBody
            ) : (
                <AnimatePresence>
                    <div className="fixed inset-0 z-[210] flex justify-end">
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
                            className="relative z-10 h-[100dvh] flex justify-end w-full sm:w-auto"
                        >
                            {chatBody}
                        </motion.div>
                    </div>
                </AnimatePresence>
            )}

            <SyncBridgeModal
                isOpen={isBridgeModalOpen}
                onClose={() => setIsBridgeModalOpen(false)}
                onShare={details => sendMessage("CONTACT_SHARE", details)}
                userProfile={userProfile}
            />

            {lightboxUrl && (
                <div
                    onClick={() => setLightboxUrl(null)}
                    className="fixed inset-0 z-[320] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out"
                >
                    <button
                        type="button"
                        onClick={() => setLightboxUrl(null)}
                        className="absolute top-5 right-5 p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20"
                    >
                        <X className="w-5 h-5" />
                    </button>
                    <img src={lightboxUrl} alt="Attachment preview" className="max-w-full max-h-[88vh] rounded-2xl object-contain" />
                </div>
            )}
        </>
    );
};
