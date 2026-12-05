import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import Navbar from './Navbar';
import Head from 'next/head';
import { Loader } from './ui/Loader';
import { ChatListPanel } from './ChatListPanel';
import { ChatPanel } from './ChatPanel';
import { InstallPwaBanner } from './InstallPwaBanner';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, Lock, X } from 'lucide-react';

// Pages that manage their own full-page layout (no global navbar)
const STANDALONE_ROUTES = ['/auth', '/onboarding'];
const STANDALONE_PREFIXES = ['/admin'];


export const Layout = ({ children }: { children: React.ReactNode }) => {
    const [mounted, setMounted] = useState(false);
    const [isDark, setIsDark] = useState(false); // Light-first default
    const themeHydratedRef = useRef(false);
    
    // Global Chat State
    const [isChatListOpen, setIsChatListOpen] = useState(false);
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [activeSwapId, setActiveSwapId] = useState<string | null>(null);
    const [currentUserId, setCurrentUserId] = useState<string>("");

    const router = useRouter();

    const isStandalone = (router.pathname && STANDALONE_ROUTES.includes(router.pathname)) ||
        (router.pathname && STANDALONE_PREFIXES.some((prefix) => router.pathname.startsWith(prefix)));


    useEffect(() => {
        setMounted(true);
        const savedTheme = localStorage.getItem('swapifhy_theme');
        themeHydratedRef.current = true;
        setIsDark(savedTheme === 'dark');

        const user = JSON.parse(localStorage.getItem("swapifhy_user") || "{}");
        if (user.id) setCurrentUserId(user.id);

        const handleThemeEvent = (e: Event) => {
            const detail = (e as CustomEvent<{ isDark: boolean }>).detail;
            if (typeof detail?.isDark === 'boolean') {
                setIsDark(detail.isDark);
            }
        };
        const handleStorage = (e: StorageEvent) => {
            if (e.key === 'swapifhy_theme') {
                setIsDark(e.newValue === 'dark');
            }
        };
        window.addEventListener('swapifhy-theme-change', handleThemeEvent);
        window.addEventListener('storage', handleStorage);
        return () => {
            window.removeEventListener('swapifhy-theme-change', handleThemeEvent);
            window.removeEventListener('storage', handleStorage);
        };
    }, []);

    const isChatHubOpen = isChatListOpen || isChatOpen;

    const closeChatHub = () => {
        setIsChatOpen(false);
        setIsChatListOpen(false);
    };

    const toggleChatHub = () => {
        if (isChatHubOpen) {
            closeChatHub();
        } else {
            setIsChatListOpen(true);
        }
    };

    useEffect(() => {
        if (!isChatHubOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') closeChatHub();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isChatHubOpen]);

    useEffect(() => {
        const onOpenDirectChat = (e: Event) => {
            const detail = (e as CustomEvent<{ swapId?: string }>).detail;
            if (detail?.swapId) {
                setActiveSwapId(detail.swapId);
                setIsChatListOpen(true);
                setIsChatOpen(true);
            }
        };
        window.addEventListener('swapifhy-open-chat', onOpenDirectChat);
        return () => window.removeEventListener('swapifhy-open-chat', onOpenDirectChat);
    }, []);

    const handleSetIsDark = (nextDark: boolean) => {
        localStorage.setItem('swapifhy_theme', nextDark ? 'dark' : 'light');
        setIsDark(nextDark);
        window.dispatchEvent(new CustomEvent('swapifhy-theme-change', { detail: { isDark: nextDark } }));
    };

    useEffect(() => {
        if (!themeHydratedRef.current) return;

        if (isDark) {
            document.documentElement.classList.add('dark');
            document.documentElement.classList.remove('light');
        } else {
            document.documentElement.classList.remove('dark');
            document.documentElement.classList.add('light');
        }

        // Dynamically update theme-color so the Android & iOS status bar blends with dark & light theme
        const themeColor = isDark ? '#090d16' : '#f8fafc';
        const metaTags = document.querySelectorAll('meta[name="theme-color"]');
        metaTags.forEach(tag => tag.setAttribute('content', themeColor));
    }, [isDark]);

    return (
        <div className="min-h-screen w-full relative bg-background text-foreground selection:bg-primary/40 selection:text-white font-sans antialiased overflow-x-clip transition-colors duration-200">
            <Head>
                <title>Swapifhy | Learn with people. Not from them.</title>
                <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover" />
            </Head>

            {/* Ambient Brand Color Grading Background - Zero-Lag CSS-accelerated */}
            <div className="fixed inset-0 overflow-hidden pointer-events-none z-0 ambient-bg">
                {/* Gentle, larger grid overlay */}
                <div className="absolute inset-0 bg-[linear-gradient(to_right,currentColor_1px,transparent_1px),linear-gradient(to_bottom,currentColor_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-[0.02] dark:opacity-[0.015]"></div>
            </div>

            {/* Mobile PWA Install Glass Banner */}
            <InstallPwaBanner />

            {/* Global navbar — hidden on standalone pages like /auth */}
            {!isStandalone && <Navbar isDark={isDark} setIsDark={handleSetIsDark} toggleChatList={toggleChatHub} />}

            <main className="relative z-10 w-full min-w-0 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] md:pb-0">
                {!mounted && <Loader />}
                <motion.div
                    key={router.pathname}
                    initial={{ opacity: 0.92, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="relative w-full min-w-0"
                >
                    {children}
                </motion.div>
            </main>

            {/* UNIFIED WHATSAPP WEB (PC) + WHATSAPP MOBILE CHAT WORKSPACE */}
            <AnimatePresence>
                {isChatHubOpen && (
                    <div className="fixed inset-0 z-[200] flex items-center justify-center md:p-5 lg:p-8">
                        {/* Clean Full-Viewport Dimmed Backdrop (blur only on PC to keep mobile 120fps) */}
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.16 }}
                            onClick={closeChatHub}
                            className="fixed inset-0 bg-slate-950/60 md:backdrop-blur-[3px]"
                        />

                        {/* Unified Responsive Shell */}
                        <motion.div
                            initial={{ opacity: 0, scale: 0.985, y: 8 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.985, y: 8 }}
                            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                            className="relative z-10 w-full h-[100dvh] md:h-[min(86vh,820px)] md:max-w-[1260px] mx-auto md:rounded-[24px] overflow-hidden border-0 md:border border-slate-200/90 dark:border-white/15 bg-white dark:bg-[#0b141a] shadow-[0_32px_90px_-20px_rgba(15,23,42,0.5)] flex"
                        >
                            {/* LEFT PANE: Persistent Conversation Sidebar (always visible on PC, base layer on mobile) */}
                            <div
                                className={`w-full md:w-[345px] lg:w-[385px] shrink-0 h-full border-r border-slate-200/85 dark:border-white/10 bg-white dark:bg-[#111b21] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
                                    isChatOpen && activeSwapId
                                        ? "-translate-x-[22%] md:translate-x-0 pointer-events-none md:pointer-events-auto"
                                        : "translate-x-0"
                                }`}
                            >
                                <ChatListPanel
                                    embedded
                                    activeSwapId={activeSwapId}
                                    onClose={closeChatHub}
                                    onSelectChat={swapId => {
                                        setActiveSwapId(swapId);
                                        setIsChatOpen(true);
                                    }}
                                />
                            </div>

                            {/* RIGHT PANE: WhatsApp Web Conversation Area (slides seamlessly over on mobile) */}
                            <div
                                className={`absolute inset-0 md:static flex-1 min-w-0 h-full bg-[#efeae2]/70 dark:bg-[#0b141a] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
                                    isChatOpen && activeSwapId
                                        ? "translate-x-0"
                                        : "translate-x-full md:translate-x-0 pointer-events-none md:pointer-events-auto"
                                }`}
                            >
                                {activeSwapId ? (
                                    <ChatPanel
                                        key={activeSwapId}
                                        embedded
                                        swapId={activeSwapId}
                                        currentUserId={currentUserId || undefined}
                                        onBackToHub={() => setIsChatOpen(false)}
                                        onClose={closeChatHub}
                                    />
                                ) : (
                                    <div className="hidden md:flex flex-col items-center justify-center h-full w-full p-10 text-center relative bg-slate-50/85 dark:bg-[#0b141a]">
                                        <button
                                            type="button"
                                            onClick={closeChatHub}
                                            aria-label="Close Swap Hub"
                                            className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
                                        >
                                            <X className="w-5 h-5" />
                                        </button>

                                        <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-xl shadow-emerald-500/20 mb-5">
                                            <MessageSquare className="w-9 h-9" />
                                        </div>
                                        <h3 className="text-2xl font-heading font-extrabold tracking-tight text-slate-900 dark:text-white mb-2">
                                            Swap Hub for Web
                                        </h3>
                                        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm leading-relaxed mb-6">
                                            Select a conversation on the left to chat freely, share photos, react with emojis, and coordinate skill swaps seamlessly.
                                        </p>
                                        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-500 dark:text-slate-400 shadow-2xs">
                                            <Lock className="w-3.5 h-3.5 text-emerald-500" />
                                            <span>Private peer-to-peer messages · Press Esc to close</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};
