import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import Navbar from './Navbar';
import Head from 'next/head';
import { Loader } from './ui/Loader';
import { ChatListPanel } from './ChatListPanel';
import { ChatPanel } from './ChatPanel';
import { InstallPwaBanner } from './InstallPwaBanner';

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
        <div className="min-h-screen w-full relative bg-background text-foreground selection:bg-primary/40 selection:text-white font-sans antialiased overflow-x-clip transition-colors duration-500">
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
            {!isStandalone && <Navbar isDark={isDark} setIsDark={handleSetIsDark} toggleChatList={() => setIsChatListOpen(!isChatListOpen)} />}

            <main className="relative z-10 w-full min-w-0 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] md:pb-0">
                {!mounted && <Loader />}
                <div className="relative w-full min-w-0">
                    {children}
                </div>
            </main>

            {/* GLOBAL CHAT INTERFACES */}
            {isChatListOpen && (
                <ChatListPanel 
                    onClose={() => setIsChatListOpen(false)} 
                    onSelectChat={(swapId) => {
                        setActiveSwapId(swapId);
                        setIsChatOpen(true);
                        setIsChatListOpen(false);
                    }}
                    />
            )}

            {isChatOpen && activeSwapId && (
                <ChatPanel 
                    swapId={activeSwapId}
                    currentUserId={currentUserId || undefined}
                    onBackToHub={() => {
                        setIsChatOpen(false);
                        setIsChatListOpen(true);
                    }}
                    onClose={() => setIsChatOpen(false)} 
                    />
            )}
        </div>
    );
};
