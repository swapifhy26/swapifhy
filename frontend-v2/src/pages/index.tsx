import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import {
    Sparkles,
    Zap,
    Code,
    Shield,
    Users,
    Globe,
    ArrowRight,
    Mail,
    Heart,
    CheckCircle2,
    Linkedin,
    Instagram,
    ExternalLink,
    X,
    MessageSquare,
    Flame,
    HeartHandshake,
    TrendingUp,
    Check,
    Eye
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { teamData } from "../config/teamData";

const APPLE_EASE = [0.22, 1, 0.36, 1] as const;

// ── 120fps Hardware-Composited Apple Ceramic Surface Card (Zero backdrop-blur scroll lag) ──
const SurfaceCard = ({ children, className }: { children: React.ReactNode; className?: string }) => {
    return (
        <div
            className={`group relative rounded-3xl border border-slate-200/85 dark:border-white/10 bg-white/95 dark:bg-[#0f172a]/92 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_12px_34px_-18px_rgba(15,23,42,0.12)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_18px_48px_-20px_rgba(0,0,0,0.65)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:border-slate-300/90 dark:hover:border-white/20 overflow-hidden performance-card ${className ?? ""}`}
        >
            {children}
        </div>
    );
};

// ── Policy Content ──
const privacyPolicySections = [
    {
        heading: "What We Collect",
        body: "When you create a Swapifhy account, we collect basic profile details such as your name, email address, the skills you list, and messages you send to other users. We may also collect basic device and usage data to keep the platform running smoothly.",
    },
    {
        heading: "How We Use It",
        body: "We use your information to match you with relevant skill-swap partners, operate your account, respond to support requests, and improve the platform. We do not sell your personal information to third parties.",
    },
    {
        heading: "Minors on the Platform",
        body: "Swapifhy is open to users of all ages. Users aged 12–17 should have parental or guardian awareness and consent before using the platform. Parents and guardians are encouraged to stay involved and review activity for younger users.",
    },
    {
        heading: "Data Sharing",
        body: "Your profile information (name, listed skills, description) is visible to other Swapifhy users so that matching can happen. We don't share your private messages or contact details with third parties except where required by law.",
    },
    {
        heading: "Your Choices",
        body: "You can update or delete your profile information at any time from your account settings. To request full removal of your account and data, contact us at swapifhy.official@gmail.com.",
    },
    {
        heading: "Updates to This Policy",
        body: "We may update this Privacy Policy as Swapifhy evolves. Continued use of the platform after changes means you accept the updated version.",
    },
];

const cookiePolicySections = [
    {
        heading: "What Are Cookies",
        body: "Cookies are small text files stored on your device that help websites remember information about your visit, like your sign-in state and preferences.",
    },
    {
        heading: "How Swapifhy Uses Cookies",
        body: "We use essential cookies to keep you signed in and to make the platform function correctly. We may also use basic analytics cookies to understand how people use Swapifhy so we can improve it.",
    },
    {
        heading: "Third-Party Cookies",
        body: "Some features, like embedded content or analytics tools, may set their own cookies. We don't control these directly, but we choose providers that respect user privacy.",
    },
    {
        heading: "Managing Cookies",
        body: "Most browsers let you block or delete cookies through their settings. Disabling essential cookies may affect your ability to sign in or use certain features of Swapifhy.",
    },
    {
        heading: "Updates to This Policy",
        body: "We may update this Cookie Policy from time to time. Continued use of Swapifhy after changes means you accept the updated version.",
    },
];

// ── Policy Modal ──
const PolicyModal = ({
    isOpen,
    onClose,
    title,
    sections,
}: {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    sections: { heading: string; body: string }[];
}) => (
    <AnimatePresence>
        {isOpen && (
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="fixed inset-0 z-[120] flex items-center justify-center px-4 py-10"
            >
                <motion.div
                    onClick={onClose}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 bg-slate-950/60 backdrop-blur-md"
                />

                <motion.div
                    initial={{ opacity: 0, y: 18, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 12, scale: 0.98 }}
                    transition={{ duration: 0.24, ease: APPLE_EASE }}
                    className="relative z-10 w-full max-w-2xl max-h-[82vh] rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
                >
                    <div className="relative z-10 flex flex-col max-h-[82vh]">
                        <div className="flex items-center justify-between px-6 md:px-8 pt-6 pb-4 border-b border-slate-200/80 dark:border-white/10 shrink-0">
                            <h3 className="text-xl md:text-2xl font-heading font-bold tracking-tight text-foreground">
                                {title}
                            </h3>
                            <button
                                onClick={onClose}
                                aria-label="Close"
                                className="w-9 h-9 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors shrink-0 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="px-6 md:px-8 py-6 overflow-y-auto space-y-6">
                            {sections.map((s, i) => (
                                <div key={i}>
                                    <h4 className="text-xs font-bold text-primary uppercase tracking-wider mb-1.5">
                                        {s.heading}
                                    </h4>
                                    <p className="text-sm text-muted-foreground leading-relaxed">
                                        {s.body}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                </motion.div>
            </motion.div>
        )}
    </AnimatePresence>
);

const SKILL_PILLS = [
    "UI/UX Design",
    "React & Next.js",
    "Python & AI",
    "Guitar & Audio",
    "Product Strategy",
    "Spanish",
    "Figma Systems",
    "Motion Design",
    "Data Science",
    "Video Editing",
    "Public Speaking",
    "Brand Identity",
];

const DEMO_MATCHES = [
    {
        id: "rohan",
        name: "Rohan Verma",
        initial: "R",
        role: "ML Engineer",
        sync: "96% Sync",
        badge: "Two-Way Swap",
        avatarGradient: "from-emerald-500 to-teal-600",
        teach: "Python · AI",
        learn: "Figma · UI/UX",
        yourTeach: "Figma · UI/UX",
        yourLearn: "Python · AI",
    },
    {
        id: "mira",
        name: "Mira Kapoor",
        initial: "M",
        role: "Acoustic Guitarist",
        sync: "94% Sync",
        badge: "Verified Peer",
        avatarGradient: "from-amber-500 to-rose-500",
        teach: "Guitar · Ear Training",
        learn: "React · Motion",
        yourTeach: "React · Motion",
        yourLearn: "Guitar · Audio",
    },
    {
        id: "kabir",
        name: "Kabir Sen",
        initial: "K",
        role: "Growth Strategist",
        sync: "91% Sync",
        badge: "Quick Match",
        avatarGradient: "from-indigo-500 to-sky-500",
        teach: "Pitching · SEO",
        learn: "Spanish · Conversational",
        yourTeach: "Spanish · Basics",
        yourLearn: "Pitching · SEO",
    },
];

type PreviewTab = "match" | "chat" | "progress";

export default function Home() {
    const [email, setEmail] = useState("");
    const [submitted, setSubmitted] = useState(false);
    const [waitlistLoading, setWaitlistLoading] = useState(false);
    const [activeModal, setActiveModal] = useState<"privacy" | "cookie" | null>(null);
    const [previewTab, setPreviewTab] = useState<PreviewTab>("match");
    const [activeMatchIdx, setActiveMatchIdx] = useState(0);
    const [chatReactions, setChatReactions] = useState<string[]>(["🔥", "🙌"]);
    const [isSignedIn, setIsSignedIn] = useState(false);
    const router = useRouter();

    // Zero-rerender rAF cursor spotlight for PC interactive window
    const showcaseRef = useRef<HTMLDivElement | null>(null);
    const rafRef = useRef<number | null>(null);

    useEffect(() => {
        try {
            setIsSignedIn(Boolean(localStorage.getItem("swapifhy_token")));
        } catch (e) {}

        return () => {
            if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
        };
    }, []);

    const handleShowcaseMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        const el = showcaseRef.current;
        if (!el) return;
        const clientX = e.clientX;
        const clientY = e.clientY;
        if (rafRef.current !== null) return;
        rafRef.current = requestAnimationFrame(() => {
            rafRef.current = null;
            const rect = el.getBoundingClientRect();
            const x = Math.round(clientX - rect.left);
            const y = Math.round(clientY - rect.top);
            el.style.setProperty("--mx", `${x}px`);
            el.style.setProperty("--my", `${y}px`);
        });
    };

    const toggleDemoReaction = (emoji: string) => {
        setChatReactions((prev) =>
            prev.includes(emoji) ? prev.filter((item) => item !== emoji) : [...prev, emoji]
        );
    };

    const handleWaitlist = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email || waitlistLoading) return;
        setWaitlistLoading(true);
        try {
            const API_URL = process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === "production" ? "" : "http://localhost:3001");
            const res = await fetch(`${API_URL}/api/auth/waitlist`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email }),
            });
            if (res.ok || res.status === 409) {
                setSubmitted(true);
                setEmail("");
            } else {
                const data = await res.json().catch(() => ({}));
                alert(data.error || "Unable to join right now. Try creating an account instead.");
            }
        } catch (error) {
            console.error("Network error", error);
        } finally {
            setWaitlistLoading(false);
        }
    };

    const sortedTeam = [...teamData].sort((a, b) => (a.level ?? 3) - (b.level ?? 3));
    const currentDemoMatch = DEMO_MATCHES[activeMatchIdx];

    return (
        <div className="w-full overflow-x-clip flex flex-col items-center bg-background font-sans transition-colors duration-500">
            {/* ── APPLE-GRADE HERO SECTION ── */}
            <section className="relative w-full pt-[calc(6rem+env(safe-area-inset-top,0px))] md:pt-28 lg:pt-32 pb-14 md:pb-20 px-4 sm:px-6">
                {/* Zero-cost CSS Studio Radial Aura (no expensive heavy blur filters) */}
                <div className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(ellipse_70%_55%_at_50%_0%,rgba(56,189,248,0.16),rgba(99,102,241,0.08)_48%,transparent_78%)] dark:bg-[radial-gradient(ellipse_70%_55%_at_50%_0%,rgba(56,189,248,0.14),rgba(99,102,241,0.09)_48%,transparent_78%)]" />

                <div className="relative z-10 max-w-5xl mx-auto text-center">
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.42, ease: APPLE_EASE }}
                        className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 dark:bg-white/[0.06] border border-slate-200/90 dark:border-white/12 shadow-xs backdrop-blur-md text-xs font-medium text-slate-600 dark:text-slate-300 mb-6"
                    >
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span>Open Beta</span>
                        <span className="text-slate-300 dark:text-slate-600">·</span>
                        <span className="text-slate-900 dark:text-white font-semibold">Peer-to-Peer Skill Exchange</span>
                    </motion.div>

                    <motion.h1
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.06, duration: 0.55, ease: APPLE_EASE }}
                        className="text-4xl sm:text-5xl md:text-6xl lg:text-[4.45rem] font-heading font-extrabold tracking-[-0.04em] leading-[1.03] text-slate-950 dark:text-white mb-5"
                    >
                        Learn{" "}
                        <span className="bg-gradient-to-r from-sky-500 via-cyan-500 to-indigo-600 dark:from-sky-400 dark:via-cyan-300 dark:to-indigo-400 bg-clip-text text-transparent">
                            alongside
                        </span>{" "}
                        peers.
                        <br />
                        Not <span className="text-slate-400 dark:text-slate-500">beneath</span> them.
                    </motion.h1>

                    <motion.p
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.12, duration: 0.5, ease: APPLE_EASE }}
                        className="text-base sm:text-lg md:text-[19px] text-slate-600 dark:text-slate-400 font-normal max-w-2xl mx-auto leading-relaxed mb-8"
                    >
                        Solitary courses are yesterday. Trade what you already know for what you want to master next — with peers who move at your speed.
                    </motion.p>

                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.18, duration: 0.45, ease: APPLE_EASE }}
                        className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-7"
                    >
                        <button
                            onClick={() => router.push(isSignedIn ? "/feed" : "/auth")}
                            className="group w-full sm:w-auto px-7 py-3.5 rounded-full bg-slate-950 dark:bg-white text-white dark:text-slate-950 text-sm font-semibold tracking-tight shadow-[0_14px_30px_-10px_rgba(15,23,42,0.45)] dark:shadow-[0_14px_30px_-10px_rgba(255,255,255,0.22)] hover:bg-slate-800 dark:hover:bg-slate-100 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 inline-flex items-center justify-center gap-2 cursor-pointer"
                        >
                            <span>{isSignedIn ? "Open Your Feed" : "Start Swapping Free"}</span>
                            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                        </button>

                        <a
                            href="#how-it-works"
                            className="w-full sm:w-auto px-6 py-3.5 rounded-full bg-white/90 dark:bg-white/[0.06] border border-slate-200/90 dark:border-white/12 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-white dark:hover:bg-white/10 hover:border-slate-300 transition-all duration-200 inline-flex items-center justify-center gap-2"
                        >
                            <span>See How It Works</span>
                        </a>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.24, duration: 0.45 }}
                        className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500 dark:text-slate-400 mb-12 md:mb-14"
                    >
                        <span className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Free 1-on-1 Skill Trades
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-sky-500" /> Smart Swap DNA Matching
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-indigo-500" /> Real-Time Swap Hub
                        </span>
                    </motion.div>

                    {/* ── INTERACTIVE APPLE-STYLE PRODUCT STAGE (120FPS CURSOR SPOTLIGHT) ── */}
                    <motion.div
                        initial={{ opacity: 0, y: 20, scale: 0.985 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ delay: 0.22, duration: 0.6, ease: APPLE_EASE }}
                        className="relative max-w-4xl mx-auto text-left"
                    >
                        {/* Subtle GPU Floating Telemetry Badges on Wide PC Viewports */}
                        <div className="hidden xl:flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-white/12 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.16)] absolute -top-5 -right-8 z-20 animate-float-gpu pointer-events-none">
                            <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 text-white flex items-center justify-center">
                                <Sparkles className="w-3.5 h-3.5" />
                            </div>
                            <div className="text-left">
                                <p className="text-[11px] font-bold text-slate-900 dark:text-white leading-none">96% Swap Sync</p>
                                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Figma ⇄ Python matched</p>
                            </div>
                        </div>

                        <div className="hidden xl:flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-white/12 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.16)] absolute -bottom-5 -left-8 z-20 animate-float-gpu-delayed pointer-events-none">
                            <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center">
                                <Flame className="w-3.5 h-3.5" />
                            </div>
                            <div className="text-left">
                                <p className="text-[11px] font-bold text-slate-900 dark:text-white leading-none">+50 XP Earned</p>
                                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">12-Day Streak Active</p>
                            </div>
                        </div>

                        <div
                            ref={showcaseRef}
                            onMouseMove={handleShowcaseMouseMove}
                            className="group/stage relative rounded-[26px] border border-slate-200/90 dark:border-white/12 bg-white/95 dark:bg-[#0d1424]/95 shadow-[0_32px_90px_-28px_rgba(15,23,42,0.18)] dark:shadow-[0_36px_100px_-24px_rgba(0,0,0,0.85)] overflow-hidden"
                        >
                            {/* Zero-rerender radial cursor glow on hover */}
                            <div
                                className="pointer-events-none absolute inset-0 opacity-0 group-hover/stage:opacity-100 transition-opacity duration-300"
                                style={{
                                    background:
                                        "radial-gradient(460px circle at var(--mx, 50%) var(--my, 40%), rgba(56, 189, 248, 0.09), transparent 65%)",
                                }}
                            />

                            {/* Window Chrome Toolbar */}
                            <div className="relative z-10 px-4 sm:px-6 py-3 border-b border-slate-200/75 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.02] flex flex-wrap items-center justify-between gap-3">
                                <div className="hidden sm:flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
                                    <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
                                    <span className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
                                </div>

                                {/* Slim Segmented Mode Switcher with Hardware layoutId Sliding Pill */}
                                <div className="relative inline-flex items-center p-1 rounded-full bg-slate-200/70 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/8 mx-auto sm:mx-0">
                                    {([
                                        { id: "match", label: "Match Engine", icon: Sparkles },
                                        { id: "chat", label: "Swap Hub Chat", icon: MessageSquare },
                                        { id: "progress", label: "Streaks & XP", icon: Flame },
                                    ] as const).map((tab) => {
                                        const Icon = tab.icon;
                                        const active = previewTab === tab.id;
                                        return (
                                            <button
                                                key={tab.id}
                                                type="button"
                                                onClick={() => setPreviewTab(tab.id)}
                                                className={`relative z-10 px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                                                    active
                                                        ? "text-slate-950 dark:text-white"
                                                        : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                                                }`}
                                            >
                                                {active && (
                                                    <motion.span
                                                        layoutId="appleShowcasePill"
                                                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                                                        className="absolute inset-0 rounded-full bg-white dark:bg-slate-800 shadow-xs -z-10"
                                                    />
                                                )}
                                                <Icon className="w-3.5 h-3.5" />
                                                <span>{tab.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>

                                <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    swapifhy.app
                                </span>
                            </div>

                            {/* Interactive Showcase Stage */}
                            <div className="relative z-10 p-5 sm:p-8 min-h-[275px] flex items-center">
                                <AnimatePresence mode="wait">
                                    {previewTab === "match" && (
                                        <motion.div
                                            key="match"
                                            initial={{ opacity: 0, y: 6 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -6 }}
                                            transition={{ duration: 0.2, ease: APPLE_EASE }}
                                            className="w-full space-y-4"
                                        >
                                            {/* Interactive Quick Peer Switcher */}
                                            <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                                                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                                    Preview live matches:
                                                </span>
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    {DEMO_MATCHES.map((m, idx) => (
                                                        <button
                                                            key={m.id}
                                                            type="button"
                                                            onClick={() => setActiveMatchIdx(idx)}
                                                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                                                                activeMatchIdx === idx
                                                                    ? "bg-slate-950 dark:bg-white text-white dark:text-slate-950 shadow-xs"
                                                                    : "bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-white/10"
                                                            }`}
                                                        >
                                                            {m.name.split(" ")[0]} · {m.sync}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="w-full grid grid-cols-1 md:grid-cols-11 gap-4 items-center">
                                                {/* Left Peer Card */}
                                                <div className="md:col-span-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.03] p-5">
                                                    <div className="flex items-center justify-between mb-3.5">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-white font-bold flex items-center justify-center text-sm shadow-sm">
                                                                Y
                                                            </div>
                                                            <div>
                                                                <p className="text-sm font-bold text-slate-900 dark:text-white">Your Profile</p>
                                                                <p className="text-[11px] text-slate-500 dark:text-slate-400">Swap Member</p>
                                                            </div>
                                                        </div>
                                                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                                                            Ready
                                                        </span>
                                                    </div>
                                                    <div className="space-y-2 text-xs">
                                                        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/8">
                                                            <span className="text-slate-500 dark:text-slate-400 font-medium">Teaches</span>
                                                            <span className="font-bold text-slate-900 dark:text-white">{currentDemoMatch.yourTeach}</span>
                                                        </div>
                                                        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/8">
                                                            <span className="text-slate-500 dark:text-slate-400 font-medium">Learning</span>
                                                            <span className="font-bold text-sky-600 dark:text-sky-400">{currentDemoMatch.yourLearn}</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Center Animated Exchange Beam */}
                                                <div className="md:col-span-1 flex flex-col items-center justify-center py-1 relative">
                                                    <div className="hidden md:block relative w-full h-0.5 bg-slate-200 dark:bg-white/10 rounded-full overflow-hidden mb-2">
                                                        <span className="block w-1/2 h-full bg-gradient-to-r from-transparent via-sky-500 to-transparent animate-beam-travel" />
                                                    </div>
                                                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-600 text-white shadow-lg shadow-sky-500/25 flex items-center justify-center">
                                                        <HeartHandshake className="w-5 h-5" />
                                                    </div>
                                                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-1.5 whitespace-nowrap">
                                                        {currentDemoMatch.sync}
                                                    </span>
                                                </div>

                                                {/* Right Matched Peer Card */}
                                                <div className="md:col-span-5 rounded-2xl border border-sky-200/80 dark:border-sky-500/25 bg-gradient-to-br from-sky-50/75 via-white to-indigo-50/55 dark:from-sky-500/[0.08] dark:via-slate-900/60 dark:to-indigo-500/[0.08] p-5">
                                                    <div className="flex items-center justify-between mb-3.5">
                                                        <div className="flex items-center gap-3">
                                                            <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${currentDemoMatch.avatarGradient} text-white font-bold flex items-center justify-center text-sm shadow-sm`}>
                                                                {currentDemoMatch.initial}
                                                            </div>
                                                            <div>
                                                                <p className="text-sm font-bold text-slate-900 dark:text-white">{currentDemoMatch.name}</p>
                                                                <p className="text-[11px] text-slate-500 dark:text-slate-400">{currentDemoMatch.role}</p>
                                                            </div>
                                                        </div>
                                                        <span className="px-2 py-0.5 rounded-full bg-sky-500/12 text-sky-600 dark:text-sky-300 text-[10px] font-bold">
                                                            {currentDemoMatch.badge}
                                                        </span>
                                                    </div>
                                                    <div className="space-y-2 text-xs">
                                                        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/95 dark:bg-white/[0.05] border border-slate-200/70 dark:border-white/8">
                                                            <span className="text-slate-500 dark:text-slate-400 font-medium">Teaches</span>
                                                            <span className="font-bold text-emerald-600 dark:text-emerald-400">{currentDemoMatch.teach}</span>
                                                        </div>
                                                        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/95 dark:bg-white/[0.05] border border-slate-200/70 dark:border-white/8">
                                                            <span className="text-slate-500 dark:text-slate-400 font-medium">Learning</span>
                                                            <span className="font-bold text-slate-900 dark:text-white">{currentDemoMatch.learn}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}

                                    {previewTab === "chat" && (
                                        <motion.div
                                            key="chat"
                                            initial={{ opacity: 0, y: 6 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -6 }}
                                            transition={{ duration: 0.2, ease: APPLE_EASE }}
                                            className="w-full max-w-2xl mx-auto space-y-3.5"
                                        >
                                            <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-white/10">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-bold flex items-center justify-center text-xs">
                                                        R
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-bold text-slate-900 dark:text-white leading-none">Rohan Verma</p>
                                                        <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-1">Online · Figma ⇄ Python</p>
                                                    </div>
                                                </div>
                                                <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                                                    Swap Active
                                                </span>
                                            </div>

                                            <div className="space-y-2.5 text-xs sm:text-sm">
                                                <div className="flex justify-start">
                                                    <div className="max-w-[82%] px-4 py-2.5 rounded-2xl rounded-tl-sm bg-slate-100 dark:bg-white/[0.07] text-slate-800 dark:text-slate-100">
                                                        Loved your component library post! Down to swap a 45-min Python session for Figma auto-layout tonight?
                                                    </div>
                                                </div>
                                                <div className="flex flex-col items-end gap-1.5">
                                                    <div className="max-w-[82%] px-4 py-2.5 rounded-2xl rounded-tr-sm bg-slate-950 dark:bg-sky-500 text-white shadow-sm">
                                                        100%! 7:30 PM works cleanly — sending our Figma board link right here.
                                                        <span className="ml-2 text-[10px] opacity-70">✓✓</span>
                                                    </div>
                                                    {/* Interactive Tap Reactions */}
                                                    <div className="flex items-center gap-1">
                                                        {(["🔥", "🙌", "✨"] as const).map((emoji) => {
                                                            const active = chatReactions.includes(emoji);
                                                            return (
                                                                <button
                                                                    key={emoji}
                                                                    type="button"
                                                                    onClick={() => toggleDemoReaction(emoji)}
                                                                    className={`px-2 py-0.5 rounded-full text-[11px] border transition-transform active:scale-90 cursor-pointer ${
                                                                        active
                                                                            ? "bg-sky-50 dark:bg-sky-500/20 border-sky-300 dark:border-sky-400/40 font-semibold"
                                                                            : "bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 opacity-60 hover:opacity-100"
                                                                    }`}
                                                                >
                                                                    {emoji} {active ? "1" : ""}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}

                                    {previewTab === "progress" && (
                                        <motion.div
                                            key="progress"
                                            initial={{ opacity: 0, y: 6 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -6 }}
                                            transition={{ duration: 0.2, ease: APPLE_EASE }}
                                            className="w-full grid grid-cols-1 sm:grid-cols-3 gap-4"
                                        >
                                            <div className="sm:col-span-2 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.03] p-5 flex flex-col justify-between gap-4">
                                                <div className="flex items-center justify-between">
                                                    <div>
                                                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Skill Momentum</p>
                                                        <h4 className="text-xl font-bold text-slate-900 dark:text-white">Level 4 · Rising Mentor</h4>
                                                    </div>
                                                    <span className="px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-300 text-xs font-bold">780 / 1000 XP</span>
                                                </div>

                                                {/* GPU-composited scaleX progress bar (zero layout reflow) */}
                                                <div className="w-full h-2.5 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                                                    <motion.div
                                                        initial={{ scaleX: 0 }}
                                                        animate={{ scaleX: 0.78 }}
                                                        transition={{ duration: 0.7, ease: APPLE_EASE }}
                                                        style={{ transformOrigin: "left" }}
                                                        className="h-full w-full rounded-full bg-gradient-to-r from-sky-500 via-cyan-400 to-indigo-500"
                                                    />
                                                </div>

                                                <div className="flex items-center justify-between gap-2 pt-1">
                                                    <div className="flex items-center gap-1.5">
                                                        {["M", "T", "W", "T", "F", "S", "S"].map((day, idx) => (
                                                            <span
                                                                key={idx}
                                                                className={`w-6 h-6 rounded-full text-[10px] font-bold flex items-center justify-center ${
                                                                    idx < 6
                                                                        ? "bg-emerald-500 text-white"
                                                                        : "bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-400"
                                                                }`}
                                                            >
                                                                {day}
                                                            </span>
                                                        ))}
                                                    </div>
                                                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium hidden sm:inline">6/7 days active</span>
                                                </div>
                                            </div>

                                            <div className="rounded-2xl border border-amber-200/80 dark:border-amber-500/20 bg-gradient-to-br from-amber-50/85 to-orange-50/70 dark:from-amber-500/10 dark:to-orange-500/10 p-5 flex flex-col items-center justify-center text-center">
                                                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md mb-2">
                                                    <Flame className="w-5 h-5" />
                                                </div>
                                                <p className="text-2xl font-extrabold text-slate-900 dark:text-white leading-none">12 Days</p>
                                                <p className="text-xs font-medium text-amber-700 dark:text-amber-300 mt-1">Active Streak</p>
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </section>

            {/* ── COMPOSITOR-ONLY SLIM SKILL PILL MARQUEE RIBBON ── */}
            <div className="group w-full overflow-hidden py-3.5 border-y border-slate-200/80 dark:border-white/8 bg-white/60 dark:bg-white/[0.02] [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
                <div className="animate-marquee-gpu gap-3 items-center">
                    {[...SKILL_PILLS, ...SKILL_PILLS, ...SKILL_PILLS].map((skill, idx) => (
                        <Link
                            key={idx}
                            href={isSignedIn ? "/explore" : "/auth"}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-900/85 border border-slate-200/85 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-sky-400 hover:text-slate-950 dark:hover:text-white transition-colors shrink-0"
                        >
                            <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                            {skill}
                        </Link>
                    ))}
                </div>
            </div>

            {/* ── EDITORIAL ABOUT + LIVE METRICS BENTO ── */}
            <section id="about" className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-16 md:py-24 relative z-20">
                <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.5, ease: APPLE_EASE }}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center"
                >
                    <div className="lg:col-span-6 space-y-5">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/20 text-sky-600 dark:text-sky-400 text-xs font-semibold">
                            About Swapifhy
                        </span>
                        <h2 className="text-3xl sm:text-4xl md:text-[2.75rem] font-heading font-extrabold tracking-[-0.03em] text-slate-950 dark:text-white leading-[1.08]">
                            Trading skills,{" "}
                            <span className="bg-gradient-to-r from-sky-500 to-indigo-600 dark:from-sky-400 dark:to-indigo-400 bg-clip-text text-transparent">
                                reimagined.
                            </span>
                        </h2>
                        <p className="text-base md:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                            Swapifhy is a peer-to-peer skill exchange network — think trading notes with a sharp classmate, upgraded for real-world creative, technical, and career skills.
                        </p>
                        <div className="flex items-center gap-2.5 pt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            <span>Live in Open Beta — Free for early builders and learners</span>
                        </div>
                    </div>

                    <div className="lg:col-span-6 grid grid-cols-2 gap-4">
                        <SurfaceCard className="p-6 md:p-7 flex flex-col justify-between">
                            <div className="flex items-center justify-between mb-4">
                                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Community Reach</span>
                                <TrendingUp className="w-4 h-4 text-sky-500" />
                            </div>
                            <span className="text-3xl md:text-4xl font-heading font-extrabold tracking-tight text-slate-950 dark:text-white">200K+</span>
                            <span className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">Network Impressions</span>
                        </SurfaceCard>

                        <SurfaceCard className="p-6 md:p-7 flex flex-col justify-between">
                            <div className="flex items-center justify-between mb-4">
                                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Early Network</span>
                                <Users className="w-4 h-4 text-indigo-500" />
                            </div>
                            <span className="text-3xl md:text-4xl font-heading font-extrabold tracking-tight bg-gradient-to-r from-sky-500 to-indigo-600 bg-clip-text text-transparent">350+</span>
                            <span className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">Waitlist &amp; Active Members</span>
                        </SurfaceCard>

                        <SurfaceCard className="col-span-2 p-5 md:p-6 flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                    <Sparkles className="w-5 h-5" />
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-slate-900 dark:text-white">Popular Live Trades</p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">Matched cleanly with zero middlemen</p>
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {["React ⇄ Figma", "Python ⇄ Spanish", "Guitar ⇄ Marketing"].map((pair) => (
                                    <span key={pair} className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/[0.06] text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                                        {pair}
                                    </span>
                                ))}
                            </div>
                        </SurfaceCard>
                    </div>
                </motion.div>
            </section>

            {/* ── FOUNDER VISION PULL-QUOTE (#story) ── */}
            <section id="story" className="max-w-5xl w-full mx-auto px-4 sm:px-6 pb-16 md:pb-24 relative z-20">
                <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.5, ease: APPLE_EASE }}
                    className="rounded-[2rem] border border-slate-200/85 dark:border-white/10 bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-900/90 dark:to-slate-950/95 px-6 py-10 sm:px-12 sm:py-14 text-center shadow-[0_20px_60px_-24px_rgba(15,23,42,0.1)]"
                >
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-semibold mb-5">
                        <Heart className="w-3.5 h-3.5 fill-current" /> Why We Built This
                    </div>
                    <blockquote className="text-xl sm:text-2xl md:text-[1.85rem] font-heading font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-snug max-w-3xl mx-auto">
                        &ldquo;Swapifhy was conceived as a bridge for the{" "}
                        <span className="bg-gradient-to-r from-sky-500 to-indigo-600 dark:from-sky-400 dark:to-indigo-400 bg-clip-text text-transparent">
                            Global Learning Network
                        </span>{" "}
                        — making real mentorship accessible so everyone can share what they know.&rdquo;
                    </blockquote>
                    <p className="text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400 mt-6">
                        Anwesha Ganji <span className="mx-1.5 opacity-40">·</span> Founder, Swapifhy
                    </p>
                </motion.div>
            </section>

            {/* ── SLIM PRO BENTO FEATURES (#features) ── */}
            <section id="features" className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 md:py-14 relative z-20">
                <div className="text-center max-w-2xl mx-auto mb-10 md:mb-12">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-semibold mb-3">
                        Capabilities
                    </span>
                    <h2 className="text-3xl sm:text-4xl md:text-[2.6rem] font-heading font-extrabold tracking-[-0.03em] text-slate-950 dark:text-white leading-tight">
                        Built for{" "}
                        <span className="bg-gradient-to-r from-sky-500 to-indigo-600 dark:from-sky-400 dark:to-indigo-400 bg-clip-text text-transparent">
                            real exchange.
                        </span>
                    </h2>
                    <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-3">
                        Every detail is intentionally clean — engineered so skills flow naturally between builders.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Bento Feature 1: Interactive Mini Visual Matrix */}
                    <SurfaceCard className="md:col-span-2 p-7 md:p-8 flex flex-col justify-between">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
                            <div>
                                <div className="w-11 h-11 rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-5 transition-transform duration-300 group-hover:scale-105">
                                    <Zap className="w-5 h-5" />
                                </div>
                                <h3 className="text-xl md:text-2xl font-heading font-bold tracking-tight text-slate-950 dark:text-white mb-2.5">
                                    Instant Skill Matching
                                </h3>
                                <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
                                    Our Swap DNA engine pairs teaching strengths with what you want to learn next — across engineering, design, music, and languages.
                                </p>
                            </div>

                            {/* Sleek Micro Skill Bridge Visual */}
                            <div className="hidden sm:flex flex-col gap-2 shrink-0 p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/75 dark:border-white/8 min-w-[205px] transition-transform duration-300 group-hover:translate-x-0.5">
                                {[
                                    { pair: "React ⇄ UI/UX", pct: "96%" },
                                    { pair: "Python ⇄ Pitch", pct: "92%" },
                                    { pair: "Guitar ⇄ Video", pct: "89%" },
                                ].map((row) => (
                                    <div key={row.pair} className="flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/5 text-[11px]">
                                        <span className="font-semibold text-slate-800 dark:text-slate-200">{row.pair}</span>
                                        <span className="font-bold text-emerald-600 dark:text-emerald-400">{row.pct}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="mt-6 pt-4 border-t border-slate-200/70 dark:border-white/8 flex items-center justify-between text-xs font-semibold text-sky-600 dark:text-sky-400">
                            <span>Mutual compatibility scoring</span>
                            <Link href={isSignedIn ? "/matches" : "/auth"} className="inline-flex items-center gap-1 hover:gap-2 transition-all">
                                Try matching <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                    </SurfaceCard>

                    {/* Bento Feature 2 */}
                    <SurfaceCard className="p-7 flex flex-col">
                        <div className="w-11 h-11 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-5 transition-transform duration-300 group-hover:scale-105">
                            <Users className="w-5 h-5" />
                        </div>
                        <h3 className="text-lg font-heading font-bold tracking-tight text-slate-950 dark:text-white mb-2">
                            Peer Circle
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed flex-1">
                            Grow a thoughtful circle of collaborators and mentors you actually exchange sessions with — without social noise.
                        </p>
                    </SurfaceCard>

                    {/* Bento Feature 3 with Structured Flow Pills */}
                    <SurfaceCard className="p-7 flex flex-col justify-between">
                        <div>
                            <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-5 transition-transform duration-300 group-hover:scale-105">
                                <Shield className="w-5 h-5" />
                            </div>
                            <h3 className="text-lg font-heading font-bold tracking-tight text-slate-950 dark:text-white mb-2">
                                Structured Swaps
                            </h3>
                            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                                Clear upfront trade goals and milestone tracking inside Swap Hub.
                            </p>
                        </div>
                        <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-white/8 flex flex-wrap gap-1.5">
                            {["Goals Set", "Live Chat", "XP Logged"].map((step) => (
                                <span key={step} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                                    <Check className="w-2.5 h-2.5" /> {step}
                                </span>
                            ))}
                        </div>
                    </SurfaceCard>

                    {/* Bento Feature 4 with Micro Visitor Card Preview */}
                    <SurfaceCard className="p-7 flex flex-col justify-between">
                        <div>
                            <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-5 transition-transform duration-300 group-hover:scale-105">
                                <Code className="w-5 h-5" />
                            </div>
                            <h3 className="text-lg font-heading font-bold tracking-tight text-slate-950 dark:text-white mb-2">
                                Visitor Trading Cards
                            </h3>
                            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                                Preview your public card and track live profile reach &amp; analytics.
                            </p>
                        </div>
                        <div className="mt-4 px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/8 flex items-center justify-between transition-transform duration-300 group-hover:-rotate-1">
                            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                                <Eye className="w-3.5 h-3.5 text-sky-500" /> Public Visitor Mode
                            </span>
                            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">98% Trust</span>
                        </div>
                    </SurfaceCard>

                    {/* Bento Feature 5 */}
                    <SurfaceCard className="p-7 flex flex-col">
                        <div className="w-11 h-11 rounded-2xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mb-5 transition-transform duration-300 group-hover:scale-105">
                            <Globe className="w-5 h-5" />
                        </div>
                        <h3 className="text-lg font-heading font-bold tracking-tight text-slate-950 dark:text-white mb-2">
                            Every Discipline
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed flex-1">
                            Engineering, Figma, languages, music, marketing, finance — if you can practice it, you can trade it.
                        </p>
                    </SurfaceCard>
                </div>
            </section>

            {/* ── SLIM 3-STEP FLOW (#how-it-works) ── */}
            <section id="how-it-works" className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-16 md:py-24 relative z-20">
                <div className="text-center max-w-2xl mx-auto mb-10 md:mb-12">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-semibold mb-3">
                        Simple Workflow
                    </span>
                    <h2 className="text-3xl sm:text-4xl font-heading font-extrabold tracking-[-0.03em] text-slate-950 dark:text-white">
                        How Swapifhy works
                    </h2>
                </div>

                <div className="relative grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div className="hidden md:block absolute top-11 left-[16%] right-[16%] h-px bg-gradient-to-r from-sky-500/30 via-cyan-500/30 to-indigo-500/30 z-0" />
                    {[
                        {
                            step: "01",
                            title: "Set your Skill Card",
                            desc: "Add what you love teaching and pick the skills you're excited to learn next.",
                            color: "from-sky-500 to-cyan-500"
                        },
                        {
                            step: "02",
                            title: "Discover your Matches",
                            desc: "Browse peers sorted by compatibility score and connect with one tap.",
                            color: "from-cyan-500 to-indigo-500"
                        },
                        {
                            step: "03",
                            title: "Chat, Swap & Level Up",
                            desc: "Message freely in Swap Hub, schedule sessions, and build your daily streak.",
                            color: "from-indigo-500 to-violet-500"
                        }
                    ].map((item) => (
                        <SurfaceCard key={item.step} className="relative z-10 p-6 md:p-7 text-center flex flex-col items-center">
                            <div className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${item.color} text-white font-bold text-sm flex items-center justify-center shadow-md mb-4 transition-transform duration-300 group-hover:scale-105`}>
                                {item.step}
                            </div>
                            <h3 className="text-lg font-heading font-bold tracking-tight text-slate-950 dark:text-white mb-2">
                                {item.title}
                            </h3>
                            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-xs">
                                {item.desc}
                            </p>
                        </SurfaceCard>
                    ))}
                </div>
            </section>

            {/* ── CORE ARCHITECTS / TEAM (#team) ── */}
            <section id="team" className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-12 md:py-20 relative z-20 border-t border-slate-200/70 dark:border-white/10">
                <div className="text-center max-w-xl mx-auto mb-10 md:mb-12">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-200/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 text-xs font-semibold mb-3">
                        The Team
                    </span>
                    <h2 className="text-3xl sm:text-4xl font-heading font-extrabold tracking-[-0.03em] text-slate-950 dark:text-white">
                        Core Architects
                    </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                    {sortedTeam.map((member, i) => {
                        const isFounder = (member.level ?? 3) === 0;
                        return (
                            <motion.div
                                key={i}
                                initial={{ opacity: 0, y: 12 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, amount: 0.15 }}
                                transition={{ duration: 0.35, delay: Math.min(i * 0.04, 0.16), ease: APPLE_EASE }}
                                className={`h-full ${isFounder ? "lg:col-span-2" : ""}`}
                            >
                                <SurfaceCard className={`h-full p-6 flex flex-col ${isFounder ? "md:p-7" : ""}`}>
                                    {/* Social Links */}
                                    <div className="flex items-center justify-between gap-2 mb-5">
                                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-primary">
                                            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                                            {member.role}
                                        </span>
                                        <div className="flex items-center gap-1.5">
                                            {member.linkedin && (
                                                <a
                                                    href={member.linkedin}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    aria-label={`${member.name} LinkedIn`}
                                                    className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/[0.06] hover:bg-primary/10 flex items-center justify-center text-slate-500 hover:text-primary transition-colors"
                                                >
                                                    <Linkedin className="w-3.5 h-3.5" />
                                                </a>
                                            )}
                                            {member.xSocial && (
                                                <a
                                                    href={member.xSocial}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    aria-label={`${member.name} X`}
                                                    className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/[0.06] hover:bg-sky-500/10 flex items-center justify-center text-slate-500 hover:text-sky-500 transition-colors"
                                                >
                                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                                                        <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932 6.064-6.932zm-1.292 19.489h2.039L6.486 3.24H4.298l13.311 17.403z" />
                                                    </svg>
                                                </a>
                                            )}
                                        </div>
                                    </div>

                                    {/* Avatar + Name */}
                                    <div className={`flex ${isFounder ? "flex-col sm:flex-row sm:items-center gap-5" : "flex-col items-center text-center gap-3.5"} mb-4`}>
                                        {member.image ? (
                                            <div className={`${isFounder ? "w-20 h-20 rounded-2xl" : "w-16 h-16 rounded-2xl"} overflow-hidden shrink-0 border border-slate-200 dark:border-white/10 shadow-sm bg-surface`}>
                                                <img src={member.image} alt={member.name} className="w-full h-full object-cover" />
                                            </div>
                                        ) : (
                                            <div
                                                className={`${isFounder ? "w-20 h-20 rounded-2xl" : "w-16 h-16 rounded-2xl"} flex items-center justify-center text-xl font-heading font-bold shrink-0 border border-slate-200 dark:border-white/10 shadow-sm`}
                                                style={{ background: member.color, color: member.text }}
                                            >
                                                {member.avatar}
                                            </div>
                                        )}
                                        <div>
                                            <h3 className={`${isFounder ? "text-xl md:text-2xl" : "text-lg"} font-heading font-bold tracking-tight text-slate-950 dark:text-white leading-tight`}>
                                                {member.name}
                                            </h3>
                                        </div>
                                    </div>

                                    {/* Description */}
                                    <p className={`text-sm text-slate-600 dark:text-slate-400 leading-relaxed flex-1 ${isFounder ? "text-left" : "text-center"}`}>
                                        {member.description}
                                    </p>
                                </SurfaceCard>
                            </motion.div>
                        );
                    })}
                </div>
            </section>

            {/* ── SLIM EARLY ACCESS CTA STRIP ── */}
            <section className="w-full max-w-5xl mx-auto px-4 sm:px-6 pb-16 md:pb-20 relative z-20">
                <div className="rounded-[2rem] bg-slate-950 dark:bg-gradient-to-br dark:from-slate-900 dark:via-[#0e1729] dark:to-slate-900 text-white p-7 sm:p-10 md:p-12 border border-slate-800 dark:border-white/12 shadow-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-7">
                    <div className="space-y-2 max-w-xl">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400">
                            <Sparkles className="w-3.5 h-3.5" /> Ready to trade a skill?
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-heading font-extrabold tracking-tight text-white">
                            Join Swapifhy in under 60 seconds.
                        </h2>
                        <p className="text-sm text-slate-300 leading-relaxed">
                            Jump straight into the community feed or drop your email to receive product updates.
                        </p>
                    </div>

                    <div className="w-full lg:w-auto flex flex-col gap-3 min-w-0 sm:min-w-[320px]">
                        {submitted ? (
                            <div className="px-4 py-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-sm font-semibold flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                                <span>You&apos;re on the list! We&apos;ll keep you posted.</span>
                            </div>
                        ) : (
                            <form onSubmit={handleWaitlist} className="flex flex-col sm:flex-row gap-2">
                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="you@domain.com"
                                    className="flex-1 px-4 py-2.5 rounded-full bg-white/10 border border-white/15 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
                                />
                                <button
                                    type="submit"
                                    disabled={waitlistLoading}
                                    className="px-5 py-2.5 rounded-full bg-white text-slate-950 text-sm font-semibold hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
                                >
                                    {waitlistLoading ? "Saving..." : "Notify Me"}
                                </button>
                            </form>
                        )}
                        <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                            <span>Already curious?</span>
                            <Link href={isSignedIn ? "/feed" : "/auth"} className="text-sky-400 font-semibold hover:underline inline-flex items-center gap-1">
                                {isSignedIn ? "Open Feed" : "Create Free Account"} <ArrowRight className="w-3 h-3" />
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* ── CLEAN APPLE-MINIMAL FOOTER ── */}
            <footer className="w-full bg-background relative z-10 pt-14 md:pt-16 pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:pb-12 border-t border-slate-200/80 dark:border-white/10 overflow-x-clip">
                <div className="max-w-6xl mx-auto px-4 sm:px-6">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-16 mb-12 md:mb-16">
                        {/* Brand + Quick Inquiry */}
                        <div className="md:col-span-5 flex flex-col">
                            <Link href="/" className="flex items-center gap-3 mb-5 group w-fit cursor-pointer">
                                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 flex items-center justify-center p-1.5 group-hover:border-primary/40 transition-all">
                                    <img src="/images/swapifhy-mark.png" alt="Swapifhy Logo" className="w-full h-full object-contain" />
                                </div>
                                <div className="flex flex-col">
                                    <span className="text-base font-heading font-bold tracking-tight text-foreground leading-none">Swapifhy</span>
                                    <span className="text-[11px] text-muted-foreground mt-0.5">Peer-to-Peer Skill Exchange</span>
                                </div>
                            </Link>

                            <p className="text-sm text-muted-foreground leading-relaxed mb-6 max-w-xs">
                                Building collaborative peer learning where skills flow freely between builders and curious minds.
                            </p>

                            <div className="border border-slate-200/85 dark:border-white/10 rounded-2xl p-4 bg-white/70 dark:bg-white/[0.02]">
                                <h5 className="text-foreground font-semibold text-sm mb-0.5">Get in Touch</h5>
                                <p className="text-xs text-muted-foreground mb-3">Press, partnerships, or general questions.</p>

                                <form
                                    onSubmit={async (e) => {
                                        e.preventDefault();
                                        const form = e.currentTarget;
                                        const emailVal = (form.querySelector("#footer-email") as HTMLInputElement)?.value;
                                        const subjectVal = (form.querySelector("#footer-subject") as HTMLInputElement)?.value;
                                        const btn = form.querySelector("#footer-btn") as HTMLButtonElement;

                                        if (emailVal) {
                                            btn.textContent = "Sending...";
                                            btn.disabled = true;
                                            try {
                                                const baseUrl = process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === "production" ? "" : "http://localhost:3001");
                                                const res = await fetch(`${baseUrl}/api/auth/inquiries`, {
                                                    method: "POST",
                                                    headers: { "Content-Type": "application/json" },
                                                    body: JSON.stringify({ email: emailVal, subject: subjectVal })
                                                });
                                                if (res.ok) {
                                                    btn.textContent = "Sent successfully!";
                                                    form.reset();
                                                    setTimeout(() => { btn.textContent = "Send Inquiry"; btn.disabled = false; }, 3000);
                                                } else {
                                                    btn.textContent = "Failed. Try again.";
                                                    btn.disabled = false;
                                                }
                                            } catch (error) {
                                                btn.textContent = "Error. Try again.";
                                                btn.disabled = false;
                                            }
                                        }
                                    }}
                                    className="flex flex-col gap-2"
                                >
                                    <input
                                        id="footer-email"
                                        type="email"
                                        required
                                        placeholder="Your email address"
                                        className="w-full bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/10 rounded-xl py-2 px-3.5 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 transition-all"
                                    />
                                    <input
                                        id="footer-subject"
                                        type="text"
                                        placeholder="Subject (optional)"
                                        className="w-full bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/10 rounded-xl py-2 px-3.5 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 transition-all"
                                    />
                                    <button id="footer-btn" type="submit" className="w-full py-2.5 rounded-xl bg-slate-950 dark:bg-primary text-white font-semibold text-xs hover:bg-slate-800 dark:hover:bg-primary/90 transition-all cursor-pointer">
                                        Send Inquiry
                                    </button>
                                </form>
                            </div>
                        </div>

                        {/* Navigation Links */}
                        <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8 pt-1">
                            <div className="flex flex-col gap-3.5">
                                <h4 className="font-semibold text-foreground text-xs uppercase tracking-wider opacity-50">Product</h4>
                                <Link href="/#about" className="text-sm text-muted-foreground hover:text-foreground transition-colors">About</Link>
                                <Link href="/#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Features</Link>
                                <Link href="/#how-it-works" className="text-sm text-muted-foreground hover:text-foreground transition-colors">How it Works</Link>
                                <Link href="/auth" className="text-sm text-primary font-semibold hover:underline">Sign In</Link>
                            </div>
                            <div className="flex flex-col gap-3.5">
                                <h4 className="font-semibold text-foreground text-xs uppercase tracking-wider opacity-50">Company</h4>
                                <Link href="/#story" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Our Story</Link>
                                <Link href="/#team" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Team</Link>
                                <a href="https://tally.so/r/Ek5KZr" target="_blank" rel="noreferrer" className="text-sm text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1">
                                    Careers <ExternalLink className="w-3 h-3" />
                                </a>
                                <Link href="/press-kit" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Press Kit</Link>
                            </div>
                            <div className="flex flex-col gap-3.5 col-span-2 sm:col-span-1">
                                <h4 className="font-semibold text-foreground text-xs uppercase tracking-wider opacity-50">Connect</h4>
                                <a
                                    href="https://www.instagram.com/swapifhy/"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors group"
                                >
                                    <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center border border-slate-200 dark:border-white/10">
                                        <Instagram className="w-3.5 h-3.5" />
                                    </div>
                                    <span>Instagram</span>
                                </a>
                                <a
                                    href="https://www.linkedin.com/company/swapifhy/posts/?feedView=all"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors group"
                                >
                                    <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center border border-slate-200 dark:border-white/10">
                                        <Linkedin className="w-3.5 h-3.5" />
                                    </div>
                                    <span>LinkedIn</span>
                                </a>
                                <a
                                    href="https://mail.google.com/mail/?view=cm&fs=1&to=swapifhy.official@gmail.com"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors group"
                                >
                                    <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center border border-slate-200 dark:border-white/10">
                                        <Mail className="w-3.5 h-3.5" />
                                    </div>
                                    <span>Contact Us</span>
                                </a>
                            </div>
                        </div>
                    </div>

                    <div className="pt-6 border-t border-slate-200/80 dark:border-white/10 flex flex-col md:flex-row justify-between items-center gap-4">
                        <p className="text-xs text-muted-foreground">
                            &copy; {new Date().getFullYear()} Swapifhy, Inc. All rights reserved.
                        </p>
                        <div className="flex items-center gap-6 text-xs text-muted-foreground">
                            <button onClick={() => setActiveModal("privacy")} className="hover:text-foreground transition-colors cursor-pointer">Privacy Policy</button>
                            <a
                                href="https://docs.google.com/document/d/1Uf0Hi_jALhHCsqFYGgMLaId8E3Yn-igFSsdQ5QeCd9U/edit?usp=sharing"
                                target="_blank"
                                rel="noreferrer"
                                className="hover:text-foreground transition-colors"
                            >
                                Terms of Service
                            </a>
                            <button onClick={() => setActiveModal("cookie")} className="hover:text-foreground transition-colors cursor-pointer">Cookie Policy</button>
                        </div>
                    </div>
                </div>
            </footer>

            {/* POLICY MODALS */}
            <PolicyModal
                isOpen={activeModal === "privacy"}
                onClose={() => setActiveModal(null)}
                title="Privacy Policy"
                sections={privacyPolicySections}
            />
            <PolicyModal
                isOpen={activeModal === "cookie"}
                onClose={() => setActiveModal(null)}
                title="Cookie Policy"
                sections={cookiePolicySections}
            />
        </div>
    );
}
