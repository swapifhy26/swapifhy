import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { LogOut, User, Users, Compass, Zap, MessageSquare, Gamepad2, Bell, HelpCircle, Eye, LayoutGrid, Flame, Sparkles, SlidersHorizontal, X, Sun, Moon, ChevronRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { API_URL } from "../lib/api";
import { haptic } from "../lib/haptics";



export default function Navbar({ isDark, setIsDark, toggleChatList }: { isDark: boolean, setIsDark: (val: boolean) => void, toggleChatList: () => void }) {
    const [scrolled, setScrolled] = useState(false);
    const [userName, setUserName] = useState<string | null>(null);
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
    const [userXp, setUserXp] = useState<number>(0);
    
    // Dropdown & Mobile Sheet States
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [isNotificationOpen, setIsNotificationOpen] = useState(false);
    const [isHubOpen, setIsHubOpen] = useState(false);
    const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
    
    // Notifications State
    const [notifications, setNotifications] = useState<any[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);

    // Fetch Notifications
    useEffect(() => {
        if (userName) {
            const fetchNotifs = () => {
                const token = localStorage.getItem("swapifhy_token");
                if (!token) return;
                fetch(`${API_URL}/api/notifications`, {
                    headers: { "Authorization": `Bearer ${token}` }
                })
                .then(r => r.json())
                .then(d => {
                    if (d.notifications) setNotifications(d.notifications);
                    if (d.unreadCount !== undefined) setUnreadCount(d.unreadCount);
                })
                .catch(() => {});
            };
            fetchNotifs();
            const interval = setInterval(fetchNotifs, 30000); // 30s poll
            return () => clearInterval(interval);
        }
    }, [userName]);

    const markAllRead = () => {
        const token = localStorage.getItem("swapifhy_token");
        if (!token) return;
        fetch(`${API_URL}/api/notifications/read-all`, {
            method: "PUT",
            headers: { "Authorization": `Bearer ${token}` }
        }).then(() => {
            setUnreadCount(0);
            setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
        });
    };

    const handleNotificationClick = (n: any) => {
        if (!n.isRead) {
            const token = localStorage.getItem("swapifhy_token");
            fetch(`${API_URL}/api/notifications/${n.id}/read`, {
                method: "PUT",
                headers: { "Authorization": `Bearer ${token}` }
            }).then(() => {
                setUnreadCount(prev => Math.max(0, prev - 1));
                setNotifications(prev => prev.map(x => x.id === n.id ? { ...x, isRead: true } : x));
            });
        }
        setIsNotificationOpen(false);
        if (n.link) {
            window.location.href = n.link;
        }
    };
    
    // Refs for outside click detection
    const dropdownRef = useRef<HTMLDivElement>(null);
    const notificationRef = useRef<HTMLDivElement>(null);
    
    const router = useRouter();

    // Close dropdowns on outside click
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsDropdownOpen(false);
            }
            if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
                setIsNotificationOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        const handleScroll = () => {
            const isScrolled = window.scrollY > 10;
            setScrolled(prev => (prev !== isScrolled ? isScrolled : prev));
        };
        window.addEventListener("scroll", handleScroll, { passive: true });
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    useEffect(() => {
        const token = localStorage.getItem("swapifhy_token");
        if (token) {
            // Instantly hydrate from localStorage without network lag
            try {
                const saved = JSON.parse(localStorage.getItem("swapifhy_user") || "{}");
                if (saved.name) setUserName(saved.name);
                if (saved.avatarUrl) setAvatarUrl(saved.avatarUrl);
                if (saved.xp !== undefined) setUserXp(saved.xp);
            } catch (e) {}

            // Only fetch from network if user data is missing in state and storage
            const saved = JSON.parse(localStorage.getItem("swapifhy_user") || "{}");
            if (!saved.name) {
                const API_URL = process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === "production" ? "" : "http://localhost:3001");
                fetch(`${API_URL}/api/user/profile`, { headers: { "Authorization": `Bearer ${token}` } })
                    .then(res => res.ok ? res.json() : null)
                    .then(data => { 
                        if (data?.user) {
                            setUserName(data.user.name);
                            setAvatarUrl(data.user.avatarUrl);
                            setUserXp(data.user.xp || 0);
                            localStorage.setItem("swapifhy_user", JSON.stringify({ ...saved, ...data.user }));
                        }
                    })
                    .catch(() => {});
            }
        } else {
            setUserName(null);
        }
    }, [router.pathname]);

    // Automatically collapse mobile sheets & popovers after route navigation
    useEffect(() => {
        setIsHubOpen(false);
        setIsDropdownOpen(false);
        setIsNotificationOpen(false);
    }, [router.asPath]);

    // Auto-hide mobile bottom dock while typing in inputs/textareas so virtual keyboards stay uncluttered
    useEffect(() => {
        const isEditable = (el: EventTarget | null) => {
            if (!(el instanceof HTMLElement)) return false;
            const tag = el.tagName;
            return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
        };
        const onFocusIn = (e: FocusEvent) => {
            if (window.innerWidth < 768 && isEditable(e.target)) {
                setIsKeyboardOpen(true);
            }
        };
        const onFocusOut = () => {
            setTimeout(() => {
                if (!isEditable(document.activeElement)) {
                    setIsKeyboardOpen(false);
                }
            }, 80);
        };
        document.addEventListener("focusin", onFocusIn);
        document.addEventListener("focusout", onFocusOut);
        return () => {
            document.removeEventListener("focusin", onFocusIn);
            document.removeEventListener("focusout", onFocusOut);
        };
    }, []);

    // Lock background body scroll while Mobile Hub bottom sheet is open
    useEffect(() => {
        if (!isHubOpen) return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = prevOverflow;
        };
    }, [isHubOpen]);

    const handleLogout = () => {
        localStorage.removeItem("swapifhy_token");
        setUserName(null);
        setAvatarUrl(null);
        setIsHubOpen(false);
        router.push("/");
    };

    const hubRoutes = ["/matches", "/progress", "/profile", "/settings", "/help"];
    const isHubRoute = hubRoutes.some((route) => router.pathname === route);

    return (
        <>
        <nav className={`fixed top-0 w-full z-[100] pt-[env(safe-area-inset-top,0px)] transition-colors duration-200 ${scrolled ? "bg-surface/92 md:bg-surface/90 backdrop-blur-md border-b border-border/80 shadow-md" : "bg-surface/82 md:bg-transparent backdrop-blur-md md:backdrop-blur-none border-b border-border/40 md:border-b-0"}`}>
            <div className={`max-w-7xl mx-auto px-3.5 md:px-6 flex items-center justify-between py-2.5 transition-[padding] duration-200 ${scrolled ? "md:py-4" : "md:py-6"}`}>
                <Link href="/" className="flex items-center gap-2 md:gap-3 transition-transform hover:scale-[1.02] group shrink-0">
                    <img src="/images/swapifhy-mark.png" alt="Swapifhy Logo" className="h-7 md:h-8 w-auto shrink-0 drop-shadow-sm dark:brightness-110 transition-transform duration-500 group-hover:rotate-6" />
                    <span className="md:hidden text-[15px] font-heading font-bold tracking-[-0.02em] text-foreground whitespace-nowrap">Swapifhy</span>
                    <span className="hidden lg:block text-lg md:text-xl font-heading font-semibold tracking-[-0.02em] text-foreground whitespace-nowrap">Swapifhy</span>
                </Link>

                <div className="hidden md:flex items-center gap-3.5 lg:gap-6 xl:gap-8 text-sm font-semibold text-foreground tracking-tight whitespace-nowrap">
                    {userName ? (
                        <>
                            <Link href="/feed" className={`${router.pathname === "/feed" ? "text-primary" : "text-muted-foreground hover:text-foreground"} transition-all duration-300 relative after:absolute after:w-full after:scale-x-0 after:h-[2px] after:bottom-[-4px] after:left-0 after:bg-primary hover:after:scale-x-100 after:origin-bottom-right hover:after:origin-bottom-left after:transition-transform after:duration-300`}>Feed</Link>
                            <Link href="/network" className={`${router.pathname === "/network" ? "text-primary" : "text-muted-foreground hover:text-foreground"} transition-all duration-300 relative after:absolute after:w-full after:scale-x-0 after:h-[2px] after:bottom-[-4px] after:left-0 after:bg-primary hover:after:scale-x-100 after:origin-bottom-right hover:after:origin-bottom-left after:transition-transform after:duration-300`}>Network</Link>
                            <Link href="/explore" className={`${router.pathname === "/explore" ? "text-primary" : "text-muted-foreground hover:text-foreground"} transition-all duration-300 relative after:absolute after:w-full after:scale-x-0 after:h-[2px] after:bottom-[-4px] after:left-0 after:bg-primary hover:after:scale-x-100 after:origin-bottom-right hover:after:origin-bottom-left after:transition-transform after:duration-300`}>Explore</Link>
                            <Link href="/progress" className={`${router.pathname === "/progress" ? "text-primary" : "text-muted-foreground hover:text-foreground"} transition-all duration-300 relative after:absolute after:w-full after:scale-x-0 after:h-[2px] after:bottom-[-4px] after:left-0 after:bg-primary hover:after:scale-x-100 after:origin-bottom-right hover:after:origin-bottom-left after:transition-transform after:duration-300`}>Progress</Link>
                            <Link href="/matches" className={`${router.pathname === "/matches" ? "text-primary" : "text-muted-foreground hover:text-foreground"} transition-all duration-300 relative after:absolute after:w-full after:scale-x-0 after:h-[2px] after:bottom-[-4px] after:left-0 after:bg-primary hover:after:scale-x-100 after:origin-bottom-right hover:after:origin-bottom-left after:transition-transform after:duration-300`}>Matches</Link>
                            <button 
                                onClick={() => { haptic.light(); toggleChatList(); }}
                                className="text-muted-foreground hover:text-primary transition-all duration-300 flex items-center gap-2 relative group"
                            >
                                <MessageSquare className="w-4.5 h-4.5" />
                                <span>Messages</span>
                                <div className="absolute -top-1 -right-1 w-2 h-2 bg-primary rounded-full animate-pulse shadow-[0_0_8px_rgba(75,100,250,0.8)] opacity-0 group-hover:opacity-100 transition-opacity" />
                            </button>
                            <Link
                                href="/games"
                                onClick={() => haptic.light()}
                                className={`${router.pathname === "/games" ? "text-primary" : "text-muted-foreground hover:text-primary"} transition-all duration-300 flex items-center gap-1.5 relative group after:absolute after:w-full after:h-[2px] after:bottom-[-4px] after:left-0 after:bg-primary after:transition-transform after:duration-300 ${router.pathname === "/games" ? "after:scale-x-100 after:origin-bottom-left" : "after:scale-x-0 hover:after:scale-x-100 after:origin-bottom-right hover:after:origin-bottom-left"}`}
                            >
                                <Gamepad2 className="w-4 h-4" />
                                <span>Games</span>
                            </Link>
                        </>
                    ) : (
                        <>
                            <Link href="/#about" className="text-muted-foreground hover:text-foreground transition-all duration-300 relative after:absolute after:w-full after:scale-x-0 after:h-[2px] after:bottom-[-4px] after:left-0 after:bg-primary hover:after:scale-x-100 after:origin-bottom-right hover:after:origin-bottom-left after:transition-transform after:duration-300">About</Link>
                            <Link href="/#story" className="text-muted-foreground hover:text-foreground transition-all duration-300 relative after:absolute after:w-full after:scale-x-0 after:h-[2px] after:bottom-[-4px] after:left-0 after:bg-primary hover:after:scale-x-100 after:origin-bottom-right hover:after:origin-bottom-left after:transition-transform after:duration-300">Story</Link>
                            <Link href="/#features" className="text-muted-foreground hover:text-foreground transition-all duration-300 relative after:absolute after:w-full after:scale-x-0 after:h-[2px] after:bottom-[-4px] after:left-0 after:bg-primary hover:after:scale-x-100 after:origin-bottom-right hover:after:origin-bottom-left after:transition-transform after:duration-300">Architectures</Link>
                            <Link href="/#how-it-works" className="text-muted-foreground hover:text-foreground transition-all duration-300 relative after:absolute after:w-full after:scale-x-0 after:h-[2px] after:bottom-[-4px] after:left-0 after:bg-primary hover:after:scale-x-100 after:origin-bottom-right hover:after:origin-bottom-left after:transition-transform after:duration-300">How it Works</Link>
                            <Link href="/#team" className="text-muted-foreground hover:text-foreground transition-all duration-300 relative after:absolute after:w-full after:scale-x-0 after:h-[2px] after:bottom-[-4px] after:left-0 after:bg-primary hover:after:scale-x-100 after:origin-bottom-right hover:after:origin-bottom-left after:transition-transform after:duration-300">Core Network</Link>
                            <Link href="/help" className="text-muted-foreground hover:text-foreground transition-all duration-300 relative after:absolute after:w-full after:scale-x-0 after:h-[2px] after:bottom-[-4px] after:left-0 after:bg-primary hover:after:scale-x-100 after:origin-bottom-right hover:after:origin-bottom-left after:transition-transform after:duration-300">Help</Link>
                        </>
                    )}

                    
                </div> {/* End of desktop links */}

                <div className="flex items-center gap-2 md:gap-5 shrink-0"> {/* Start of right side controls */}
                    {/* Theme Toggle Button */}
                    <button 
                        onClick={() => { haptic.light(); setIsDark(!isDark); }}
                        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
                        title={isDark ? "Switch to light mode" : "Switch to dark mode"}
                        className="w-[42px] h-[22px] md:w-[48px] md:h-[24px] rounded-full bg-foreground/5 border border-border relative cursor-pointer transition-all duration-500 flex items-center px-1 group shadow-inner hover:border-foreground/20"
                    >
                        <div className={`w-[14px] h-[14px] md:w-[16px] md:h-[16px] rounded-full bg-foreground transition-all duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] shadow-md ${isDark ? 'translate-x-[18px] md:translate-x-[22px]' : 'translate-x-0'}`} />
                    </button>

                    {userName ? (
                        <>
                        
                        <div className="flex items-center gap-1.5 md:gap-0 pl-1.5 md:pl-6 ml-0.5 md:ml-2 md:border-l border-border/50 relative">
                            
                            {/* ── NOTIFICATION BELL INTEGRATION ── */}
                            <div ref={notificationRef} className="relative mr-0.5 md:mr-5">
                                <button
                                    onClick={() => {
                                        haptic.light();
                                        setIsNotificationOpen(!isNotificationOpen);
                                        setIsDropdownOpen(false); // Close profile if open
                                        setIsHubOpen(false);
                                    }}
                                    className="relative p-2 text-muted-foreground hover:text-primary transition-[color,transform] duration-150 focus:outline-none rounded-full hover:bg-foreground/5 active:scale-90"
                                    aria-label="Notifications"
                                >
                                    <Bell className="w-[18px] h-[18px]" />
                                    {/* Active Unread Badge */}
                                    {unreadCount > 0 && (
                                        <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center shadow-sm ring-2 ring-surface">
                                            {unreadCount > 9 ? "9+" : unreadCount}
                                        </span>
                                    )}
                                </button>

                                <AnimatePresence>
                                    {isNotificationOpen && (
                                        <motion.div 
                                            initial={{ opacity: 0, y: 8, scale: 0.96 }}
                                            animate={{ opacity: 1, y: 0, scale: 1 }}
                                            exit={{ opacity: 0, y: 8, scale: 0.96 }}
                                            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                                            className="fixed md:absolute top-[calc(3.8rem+env(safe-area-inset-top,0px))] md:top-12 left-2.5 right-2.5 md:left-auto md:right-[-80px] md:w-80 glass-elite bg-surface/96 md:bg-surface/95 backdrop-blur-lg md:backdrop-blur-xl rounded-2xl shadow-xl border border-border/50 py-3 z-50 flex flex-col will-change-transform"
                                        >
                                            <div className="px-4 pb-3 border-b border-border/50 flex justify-between items-center mb-2">
                                                <h3 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Notifications</h3>
                                                <button onClick={markAllRead} className="text-[10px] font-bold text-primary hover:underline transition-all">Mark read</button>
                                            </div>
                                            <div className="max-h-[300px] overflow-y-auto px-2 space-y-1">
                                                {notifications.length === 0 ? (
        <div className="p-4 text-center text-xs text-muted-foreground">No notifications yet.</div>
    ) : (
        notifications.map((n) => (
            <div key={n.id} onClick={() => handleNotificationClick(n)} className={`p-3 rounded-xl transition-colors cursor-pointer ${n.isRead ? 'opacity-60 hover:bg-foreground/5' : 'bg-primary/5 hover:bg-primary/10 border border-primary/10'}`}>
                <p className="text-xs font-medium text-foreground leading-snug">{n.message}</p>
                <p className="text-[9px] text-muted-foreground mt-1.5 uppercase tracking-widest font-bold opacity-70">
                    {new Date(n.createdAt).toLocaleDateString()} {new Date(n.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                </p>
            </div>
        ))
    )}
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>

                            {/* ── PROFILE DROPDOWN ── */}
                            <div ref={dropdownRef} className="relative">
                                <button 
                                    onClick={() => {
                                        setIsDropdownOpen(!isDropdownOpen);
                                        setIsNotificationOpen(false); // Close notifications if open
                                        setIsHubOpen(false);
                                    }}
                                    className="flex items-center gap-3 group focus:outline-none"
                                    aria-label="Account menu"
                                >
                                    <div className={`w-8 h-8 md:w-9 md:h-9 rounded-full bg-gradient-to-br from-primary/30 to-secondary/30 overflow-hidden border transition-all duration-300 shadow-sm ${isDropdownOpen ? 'border-primary shadow-[0_0_15px_rgba(75,100,250,0.3)] ring-2 ring-primary/20 scale-105' : 'border-border/50 group-hover:border-primary/50 group-hover:scale-105'}`}>
                                        {avatarUrl ? (
                                            <img src={avatarUrl} alt={userName} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-foreground text-xs font-bold">
                                                {userName.charAt(0)}
                                            </div>
                                        )}
                                    </div>
                                    <span className={`hidden md:inline text-sm tracking-tight font-semibold transition-colors ${isDropdownOpen ? 'text-primary' : 'text-foreground group-hover:text-primary'}`}>
                                        {userName.split(' ')[0]}
                                    </span>
                                </button>

                                <AnimatePresence>
                                    {isDropdownOpen && (
                                        <motion.div 
                                            initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                            animate={{ opacity: 1, y: 0, scale: 1 }}
                                            exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                            transition={{ duration: 0.2, ease: "easeOut" }}
                                            className="absolute top-14 right-0 w-56 glass-elite rounded-2xl shadow-xl border border-border/50 overflow-hidden py-2 z-50 flex flex-col"
                                        >
                                            <Link 
                                                href="/profile" 
                                                onClick={() => setIsDropdownOpen(false)}
                                                className="px-4 py-2.5 text-sm font-medium text-foreground hover:bg-surface/80 hover:text-primary transition-colors flex items-center gap-3 w-full text-left"
                                            >
                                                <User className="w-4 h-4 text-primary" /> Profile & Analytics
                                            </Link>
                                            <Link 
                                                href="/profile?preview=visitor" 
                                                onClick={() => setIsDropdownOpen(false)}
                                                className="px-4 py-2.5 text-sm font-medium text-foreground hover:bg-surface/80 hover:text-cyan-500 transition-colors flex items-center gap-3 w-full text-left"
                                            >
                                                <Eye className="w-4 h-4 text-cyan-500" /> Visitor Preview
                                            </Link>
                                            <Link 
                                                href="/settings" 
                                                onClick={() => setIsDropdownOpen(false)}
                                                className="px-4 py-2.5 text-sm font-medium text-foreground hover:bg-surface/80 hover:text-primary transition-colors flex items-center gap-3 w-full text-left"
                                            >
                                                <Zap className="w-4 h-4 text-accent" /> Preferences
                                            </Link>
                                            <Link 
                                                href="/help" 
                                                onClick={() => setIsDropdownOpen(false)}
                                                className="px-4 py-2.5 text-sm font-medium text-foreground hover:bg-surface/80 hover:text-emerald-400 transition-colors flex items-center gap-3 w-full text-left"
                                            >
                                                <HelpCircle className="w-4 h-4 text-emerald-400" /> Help & Support
                                            </Link>
                                            
                                            <hr className="border-t border-border/40 my-1 mx-2" />
                                            
                                            <button 
                                                onClick={() => { setIsDropdownOpen(false); handleLogout(); }}
                                                className="px-4 py-2.5 text-sm font-bold text-muted-foreground hover:bg-red-500/10 hover:text-red-500 transition-colors flex items-center gap-3 w-full text-left"
                                            >
                                                <LogOut className="w-4 h-4" /> Terminate Session
                                            </button>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                                                        </div>
                        </div>
                        </>
                    ) : (
                        <Link href="/auth" className="ml-1 md:ml-2 px-3.5 py-1.5 md:px-5 md:py-2 rounded-full bg-primary text-white font-bold hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 text-xs md:text-sm tracking-tight shadow-md whitespace-nowrap">
                            Log In
                        </Link>
                    )}
                </div>
            </div>
        </nav>

        {/* MOBILE APP HUB BOTTOM SHEET (EXCLUDED ON PC >= 768px) */}
        <AnimatePresence>
            {userName && isHubOpen && (
                <>
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.16 }}
                        onClick={() => setIsHubOpen(false)}
                        className="md:hidden fixed inset-0 z-[104] bg-slate-950/55"
                    />
                    <motion.div
                        initial={{ opacity: 0, y: 36, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 36, scale: 0.97 }}
                        transition={{ type: "spring", damping: 30, stiffness: 380, mass: 0.85 }}
                        drag="y"
                        dragConstraints={{ top: 0, bottom: 200 }}
                        dragElastic={{ top: 0.04, bottom: 0.45 }}
                        onDragEnd={(_, info) => {
                            if (info.offset.y > 65 || info.velocity.y > 320) {
                                haptic.light();
                                setIsHubOpen(false);
                            }
                        }}
                        className="md:hidden fixed left-2.5 right-2.5 bottom-[calc(5.2rem+env(safe-area-inset-bottom,0px))] z-[110] max-w-[440px] mx-auto rounded-[2rem] bg-white/95 dark:bg-[#0d1424]/95 backdrop-blur-lg border border-slate-200/90 dark:border-white/14 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.35)] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85)] p-4 max-h-[76dvh] overflow-y-auto no-scrollbar will-change-transform touch-pan-y"
                    >
                        <div className="w-11 h-1.5 rounded-full bg-slate-300/90 dark:bg-white/25 mx-auto mb-3.5 cursor-grab active:cursor-grabbing" />

                        {/* Identity + Quick Theme Switch */}
                        <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 mb-3.5">
                            <Link
                                href="/profile"
                                onClick={() => { haptic.light(); setIsHubOpen(false); }}
                                className="flex items-center gap-3 min-w-0 flex-1"
                            >
                                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 p-0.5 shrink-0 shadow-sm">
                                    <div className="w-full h-full rounded-[14px] overflow-hidden bg-surface flex items-center justify-center">
                                        {avatarUrl ? (
                                            <img src={avatarUrl} alt={userName} className="w-full h-full object-cover" />
                                        ) : (
                                            <span className="text-sm font-black text-foreground">{userName.charAt(0)}</span>
                                        )}
                                    </div>
                                </div>
                                <div className="min-w-0">
                                    <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">{userName}</p>
                                    <div className="flex items-center gap-1.5 mt-0.5">
                                        <span className="px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-300 text-[10px] font-extrabold uppercase tracking-wider">
                                            {userXp} XP
                                        </span>
                                        <span className="text-[11px] font-semibold text-muted-foreground flex items-center gap-0.5">
                                            Profile <ChevronRight className="w-3 h-3" />
                                        </span>
                                    </div>
                                </div>
                            </Link>

                            <button
                                type="button"
                                onClick={() => { haptic.light(); setIsDark(!isDark); }}
                                className="px-3 py-2 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 shrink-0 active:scale-95 transition-transform"
                            >
                                {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-500" />}
                                <span>{isDark ? "Light" : "Dark"}</span>
                            </button>
                        </div>

                        {/* 2-Column Mobile Hub Tiles */}
                        <div className="grid grid-cols-2 gap-2.5 mb-3.5">
                            <Link
                                href="/matches"
                                onClick={() => { haptic.light(); setIsHubOpen(false); }}
                                className={`flex items-center gap-2.5 p-3 rounded-2xl border transition-all active:scale-[0.98] ${
                                    router.pathname === "/matches"
                                        ? "bg-emerald-500/12 border-emerald-500/40"
                                        : "bg-slate-50/75 dark:bg-white/[0.03] border-slate-200/70 dark:border-white/10"
                                }`}
                            >
                                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shadow-sm shrink-0">
                                    <Sparkles className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">Matches</p>
                                    <p className="text-[10px] font-medium text-muted-foreground truncate">Swap DNA</p>
                                </div>
                            </Link>

                            <Link
                                href="/progress"
                                onClick={() => { haptic.light(); setIsHubOpen(false); }}
                                className={`flex items-center gap-2.5 p-3 rounded-2xl border transition-all active:scale-[0.98] ${
                                    router.pathname === "/progress"
                                        ? "bg-amber-500/12 border-amber-500/40"
                                        : "bg-slate-50/75 dark:bg-white/[0.03] border-slate-200/70 dark:border-white/10"
                                }`}
                            >
                                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-sm shrink-0">
                                    <Flame className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">Progress</p>
                                    <p className="text-[10px] font-medium text-muted-foreground truncate">XP &amp; Streaks</p>
                                </div>
                            </Link>

                            <Link
                                href="/profile"
                                onClick={() => { haptic.light(); setIsHubOpen(false); }}
                                className={`flex items-center gap-2.5 p-3 rounded-2xl border transition-all active:scale-[0.98] ${
                                    router.pathname === "/profile" && router.query.preview !== "visitor"
                                        ? "bg-sky-500/12 border-sky-500/40"
                                        : "bg-slate-50/75 dark:bg-white/[0.03] border-slate-200/70 dark:border-white/10"
                                }`}
                            >
                                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
                                    <User className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">My Profile</p>
                                    <p className="text-[10px] font-medium text-muted-foreground truncate">Reach &amp; Bio</p>
                                </div>
                            </Link>

                            <Link
                                href="/profile?preview=visitor"
                                onClick={() => { haptic.light(); setIsHubOpen(false); }}
                                className={`flex items-center gap-2.5 p-3 rounded-2xl border transition-all active:scale-[0.98] ${
                                    router.pathname === "/profile" && router.query.preview === "visitor"
                                        ? "bg-violet-500/12 border-violet-500/40"
                                        : "bg-slate-50/75 dark:bg-white/[0.03] border-slate-200/70 dark:border-white/10"
                                }`}
                            >
                                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white flex items-center justify-center shadow-sm shrink-0">
                                    <Eye className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">Visitor View</p>
                                    <p className="text-[10px] font-medium text-muted-foreground truncate">Public Card</p>
                                </div>
                            </Link>

                            <Link
                                href="/settings"
                                onClick={() => { haptic.light(); setIsHubOpen(false); }}
                                className={`flex items-center gap-2.5 p-3 rounded-2xl border transition-all active:scale-[0.98] ${
                                    router.pathname === "/settings"
                                        ? "bg-cyan-500/12 border-cyan-500/40"
                                        : "bg-slate-50/75 dark:bg-white/[0.03] border-slate-200/70 dark:border-white/10"
                                }`}
                            >
                                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 dark:from-slate-600 dark:to-slate-800 text-white flex items-center justify-center shadow-sm shrink-0">
                                    <SlidersHorizontal className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">Preferences</p>
                                    <p className="text-[10px] font-medium text-muted-foreground truncate">Skills &amp; App</p>
                                </div>
                            </Link>

                            <Link
                                href="/help"
                                onClick={() => { haptic.light(); setIsHubOpen(false); }}
                                className={`flex items-center gap-2.5 p-3 rounded-2xl border transition-all active:scale-[0.98] ${
                                    router.pathname === "/help"
                                        ? "bg-teal-500/12 border-teal-500/40"
                                        : "bg-slate-50/75 dark:bg-white/[0.03] border-slate-200/70 dark:border-white/10"
                                }`}
                            >
                                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-emerald-500 text-white flex items-center justify-center shadow-sm shrink-0">
                                    <HelpCircle className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">Help</p>
                                    <p className="text-[10px] font-medium text-muted-foreground truncate">Support &amp; Tips</p>
                                </div>
                            </Link>

                            <Link
                                href="/games"
                                onClick={() => { haptic.light(); setIsHubOpen(false); }}
                                className={`col-span-2 flex items-center justify-between gap-2.5 p-3 rounded-2xl border transition-all active:scale-[0.98] ${
                                    router.pathname === "/games"
                                        ? "bg-amber-500/12 border-amber-500/40"
                                        : "bg-slate-50/75 dark:bg-white/[0.03] border-slate-200/70 dark:border-white/10"
                                }`}
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 text-white flex items-center justify-center shadow-sm shrink-0">
                                        <Gamepad2 className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">Mini-Games &amp; Leaderboard</p>
                                        <p className="text-[10px] font-medium text-muted-foreground truncate">Squirrel Smash, Sudoku, Connect 4 &amp; 2048</p>
                                    </div>
                                </div>
                                <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                            </Link>
                        </div>

                        {/* Quick Swap Hub & Log Out Row */}
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    haptic.light();
                                    setIsHubOpen(false);
                                    toggleChatList();
                                }}
                                className="flex-1 py-2.5 px-4 rounded-2xl bg-gradient-to-r from-sky-500 via-cyan-500 to-indigo-600 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md shadow-sky-500/20 active:scale-[0.98] transition-transform"
                            >
                                <MessageSquare className="w-4 h-4" />
                                <span>Open Swap Hub</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="py-2.5 px-4 rounded-2xl bg-rose-500/10 hover:bg-rose-500/15 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-extrabold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                            >
                                <LogOut className="w-3.5 h-3.5" />
                                <span>Log Out</span>
                            </button>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>

        {/* ADAPTIVE MOBILE BOTTOM NAVIGATION DOCK (iOS & ANDROID, EXCLUDED ON PC >= 768px) */}
        {userName && (
            <div
                className={`md:hidden fixed bottom-[max(0.55rem,env(safe-area-inset-bottom,0px))] left-2.5 right-2.5 z-[105] pointer-events-none transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isKeyboardOpen ? "translate-y-24 opacity-0" : "translate-y-0 opacity-100"
                }`}
            >
                <div className={`${isKeyboardOpen ? "pointer-events-none" : "pointer-events-auto"} max-w-[440px] mx-auto flex items-center justify-between gap-0.5 px-1.5 py-1.5 rounded-[1.85rem] bg-white/94 dark:bg-[#0d1424]/94 backdrop-blur-lg border border-slate-200/90 dark:border-white/14 shadow-[0_12px_36px_-10px_rgba(15,23,42,0.22),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_16px_44px_-8px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.12)] will-change-transform [transform:translateZ(0)]`}>
                    
                    <Link
                        href="/feed"
                        onClick={() => haptic.light()}
                        className="relative flex-1 min-w-0 flex flex-col items-center justify-center h-[52px] rounded-[1.35rem] active:scale-90 transition-transform duration-150"
                    >
                        {router.pathname === "/feed" && !isHubOpen && (
                            <motion.span
                                layoutId="mobileDockActivePill"
                                transition={{ type: "spring", stiffness: 520, damping: 36 }}
                                className="absolute inset-0 rounded-[1.35rem] bg-sky-500/14 dark:bg-sky-400/16 border border-sky-500/20 dark:border-sky-400/20"
                            />
                        )}
                        <LayoutGrid className={`relative z-10 w-[19px] h-[19px] transition-all duration-200 ${router.pathname === "/feed" && !isHubOpen ? "text-sky-600 dark:text-sky-400 -translate-y-0.5 scale-105" : "text-muted-foreground"}`} />
                        <span className={`relative z-10 text-[9.5px] sm:text-[10px] font-bold mt-1 leading-none truncate max-w-full px-0.5 transition-colors ${router.pathname === "/feed" && !isHubOpen ? "text-sky-600 dark:text-sky-400 font-extrabold" : "text-muted-foreground"}`}>Feed</span>
                        {router.pathname === "/feed" && !isHubOpen && <span className="relative z-10 w-1 h-1 rounded-full bg-sky-500 mt-0.5" />}
                    </Link>

                    <Link
                        href="/explore"
                        onClick={() => haptic.light()}
                        className="relative flex-1 min-w-0 flex flex-col items-center justify-center h-[52px] rounded-[1.35rem] active:scale-90 transition-transform duration-150"
                    >
                        {router.pathname === "/explore" && !isHubOpen && (
                            <motion.span
                                layoutId="mobileDockActivePill"
                                transition={{ type: "spring", stiffness: 520, damping: 36 }}
                                className="absolute inset-0 rounded-[1.35rem] bg-sky-500/14 dark:bg-sky-400/16 border border-sky-500/20 dark:border-sky-400/20"
                            />
                        )}
                        <Compass className={`relative z-10 w-[19px] h-[19px] transition-all duration-200 ${router.pathname === "/explore" && !isHubOpen ? "text-sky-600 dark:text-sky-400 -translate-y-0.5 scale-105" : "text-muted-foreground"}`} />
                        <span className={`relative z-10 text-[9.5px] sm:text-[10px] font-bold mt-1 leading-none truncate max-w-full px-0.5 transition-colors ${router.pathname === "/explore" && !isHubOpen ? "text-sky-600 dark:text-sky-400 font-extrabold" : "text-muted-foreground"}`}>Explore</span>
                        {router.pathname === "/explore" && !isHubOpen && <span className="relative z-10 w-1 h-1 rounded-full bg-sky-500 mt-0.5" />}
                    </Link>

                    <button
                        type="button"
                        onClick={() => {
                            haptic.medium();
                            setIsHubOpen(false);
                            toggleChatList();
                        }}
                        className="relative flex-1 min-w-0 flex flex-col items-center justify-center h-[52px] mx-0.5 rounded-[1.35rem] bg-gradient-to-tr from-sky-500 via-cyan-500 to-indigo-600 text-white shadow-[0_8px_20px_-4px_rgba(14,165,233,0.45),inset_0_1px_0_rgba(255,255,255,0.35)] transition-transform duration-150 active:scale-90"
                        aria-label="Open Swap Hub Chats"
                    >
                        <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-emerald-300 ring-2 ring-sky-500 animate-pulse" />
                        <MessageSquare className="w-[18px] h-[18px] text-white" />
                        <span className="text-[9.5px] sm:text-[10px] font-extrabold mt-0.5 leading-none tracking-tight text-white">Chats</span>
                    </button>

                    <Link
                        href="/games"
                        onClick={() => { haptic.light(); setIsHubOpen(false); }}
                        className="relative flex-1 min-w-0 flex flex-col items-center justify-center h-[52px] rounded-[1.35rem] active:scale-90 transition-transform duration-150"
                        aria-label="Mini-Games Arcade"
                    >
                        {router.pathname === "/games" && !isHubOpen && (
                            <motion.span
                                layoutId="mobileDockActivePill"
                                transition={{ type: "spring", stiffness: 520, damping: 36 }}
                                className="absolute inset-0 rounded-[1.35rem] bg-amber-500/15 dark:bg-amber-400/16 border border-amber-500/25"
                            />
                        )}
                        <Gamepad2 className={`relative z-10 w-[19px] h-[19px] transition-all duration-200 ${router.pathname === "/games" && !isHubOpen ? "text-amber-600 dark:text-amber-400 -translate-y-0.5 scale-105" : "text-muted-foreground"}`} />
                        <span className={`relative z-10 text-[9.5px] sm:text-[10px] font-bold mt-1 leading-none truncate max-w-full px-0.5 transition-colors ${router.pathname === "/games" && !isHubOpen ? "text-amber-600 dark:text-amber-400 font-extrabold" : "text-muted-foreground"}`}>Games</span>
                        {router.pathname === "/games" && !isHubOpen && <span className="relative z-10 w-1 h-1 rounded-full bg-amber-500 mt-0.5" />}
                    </Link>

                    <Link
                        href="/network"
                        onClick={() => haptic.light()}
                        className="relative flex-1 min-w-0 flex flex-col items-center justify-center h-[52px] rounded-[1.35rem] active:scale-90 transition-transform duration-150"
                    >
                        {router.pathname === "/network" && !isHubOpen && (
                            <motion.span
                                layoutId="mobileDockActivePill"
                                transition={{ type: "spring", stiffness: 520, damping: 36 }}
                                className="absolute inset-0 rounded-[1.35rem] bg-sky-500/14 dark:bg-sky-400/16 border border-sky-500/20 dark:border-sky-400/20"
                            />
                        )}
                        <Users className={`relative z-10 w-[19px] h-[19px] transition-all duration-200 ${router.pathname === "/network" && !isHubOpen ? "text-sky-600 dark:text-sky-400 -translate-y-0.5 scale-105" : "text-muted-foreground"}`} />
                        <span className={`relative z-10 text-[9.5px] sm:text-[10px] font-bold mt-1 leading-none truncate max-w-full px-0.5 transition-colors ${router.pathname === "/network" && !isHubOpen ? "text-sky-600 dark:text-sky-400 font-extrabold" : "text-muted-foreground"}`}>Network</span>
                        {router.pathname === "/network" && !isHubOpen && <span className="relative z-10 w-1 h-1 rounded-full bg-sky-500 mt-0.5" />}
                    </Link>

                    <button
                        type="button"
                        onClick={() => {
                            haptic.light();
                            setIsNotificationOpen(false);
                            setIsDropdownOpen(false);
                            setIsHubOpen((prev) => !prev);
                        }}
                        className="relative flex-1 min-w-0 flex flex-col items-center justify-center h-[52px] rounded-[1.35rem] active:scale-90 transition-transform duration-150"
                        aria-label="Open Mobile Hub Menu"
                    >
                        {(isHubOpen || isHubRoute) && (
                            <motion.span
                                layoutId="mobileDockActivePill"
                                transition={{ type: "spring", stiffness: 520, damping: 36 }}
                                className="absolute inset-0 rounded-[1.35rem] bg-sky-500/14 dark:bg-sky-400/16 border border-sky-500/20 dark:border-sky-400/20"
                            />
                        )}
                        {isHubOpen ? (
                            <X className="relative z-10 w-[19px] h-[19px] text-sky-600 dark:text-sky-400 -translate-y-0.5" />
                        ) : (
                            <Sparkles className={`relative z-10 w-[19px] h-[19px] transition-all duration-200 ${isHubRoute ? "text-sky-600 dark:text-sky-400 -translate-y-0.5 scale-105" : "text-muted-foreground"}`} />
                        )}
                        <span className={`relative z-10 text-[9.5px] sm:text-[10px] font-bold mt-1 leading-none truncate max-w-full px-0.5 transition-colors ${isHubOpen || isHubRoute ? "text-sky-600 dark:text-sky-400 font-extrabold" : "text-muted-foreground"}`}>
                            {isHubOpen ? "Close" : "Hub"}
                        </span>
                        {(isHubOpen || isHubRoute) && <span className="relative z-10 w-1 h-1 rounded-full bg-sky-500 mt-0.5" />}
                    </button>

                </div>
            </div>
        )}

        </>
    );
}
