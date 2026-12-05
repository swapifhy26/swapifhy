import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import {
    Eye,
    EyeOff,
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    AlertTriangle,
    ShieldAlert,
    Lock,
    Sparkles,
    HelpCircle,
    Mail,
    HeartHandshake,
    ChevronDown,
    FingerprintPattern,
    KeyRound,
    ShieldCheck
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
    startAuthentication,
    startRegistration,
    browserSupportsWebAuthn,
    platformAuthenticatorIsAvailable
} from "@simplewebauthn/browser";
import { API_URL, parseApiResponse } from "../lib/api";

const APPLE_EASE = [0.22, 1, 0.36, 1] as const;

const LIVE_PAIR_DEMOS = [
    {
        tag: "Design ⇄ Tech",
        teach: "Figma UI Systems",
        learn: "Python & AI",
        match: "96% Sync",
        peer: "Rohan V."
    },
    {
        tag: "Frontend ⇄ Music",
        teach: "React & Next.js",
        learn: "Acoustic Guitar",
        match: "94% Sync",
        peer: "Mira K."
    },
    {
        tag: "Language ⇄ Growth",
        teach: "Product Pitching",
        learn: "Spanish",
        match: "92% Sync",
        peer: "Kabir S."
    }
];

function detectDevicePasskeyName(): string {
    if (typeof navigator === "undefined") return "My Device Passkey";
    const ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/i.test(ua)) return "iPhone / iPad Face ID";
    if (/Android/i.test(ua)) return "Android Fingerprint";
    if (/Mac/i.test(ua)) return "Mac Touch ID";
    if (/Windows/i.test(ua)) return "Windows Hello";
    return "Device Passkey";
}

export default function Auth() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [passkeyLoading, setPasskeyLoading] = useState(false);
    const [rememberMe, setRememberMe] = useState(false);

    // WebAuthn Passkey capabilities & post-login quick setup prompt
    const [supportsPasskeys, setSupportsPasskeys] = useState(false);
    const [supportsBiometrics, setSupportsBiometrics] = useState(false);
    const [postLoginEnroll, setPostLoginEnroll] = useState<{ token: string; redirectTo: string; email: string } | null>(null);
    const [enrollingPasskey, setEnrollingPasskey] = useState(false);
    const [enrollNotice, setEnrollNotice] = useState("");

    // Interactive UI enhancements (lightweight GPU transitions)
    const [activePairIdx, setActivePairIdx] = useState(0);
    const [showSupportCard, setShowSupportCard] = useState(false);
    const [hasExistingSession, setHasExistingSession] = useState(false);

    // Platform control states driven by admin SystemSettings
    const [isMaintenance, setIsMaintenance] = useState(false);
    const [allowRegistrations, setAllowRegistrations] = useState(true);

    const router = useRouter();

    useEffect(() => {
        try {
            const savedEmail = localStorage.getItem("swapifhy_saved_email");
            if (savedEmail) {
                setEmail(savedEmail);
                setRememberMe(true);
            }
            setHasExistingSession(Boolean(localStorage.getItem("swapifhy_token")));
        } catch {
            // Storage unavailable
        }

        const supported = browserSupportsWebAuthn();
        setSupportsPasskeys(supported);
        if (supported) {
            platformAuthenticatorIsAvailable()
                .then(avail => setSupportsBiometrics(avail))
                .catch(() => setSupportsBiometrics(false));
        }

        const checkPlatformStatus = async () => {
            try {
                const res = await fetch(`${API_URL}/api/auth/status`);
                if (res.ok) {
                    const status = await res.json();
                    setIsMaintenance(status.maintenanceMode);
                    setAllowRegistrations(status.allowNewRegistrations ?? true);
                }
            } catch (err) {
                console.error("Could not fetch platform status:", err);
            }
        };
        checkPlatformStatus();
    }, []);

    const resolvePostLoginRoute = async (token: string): Promise<string> => {
        try {
            const profRes = await fetch(`${API_URL}/api/user/profile`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const prof = await parseApiResponse(profRes);
            const hasSkills = (prof?.user?.teachSkills?.length || 0) > 0 || (prof?.user?.learnSkills?.length || 0) > 0;
            return hasSkills ? "/feed" : "/onboarding";
        } catch {
            return "/feed";
        }
    };

    const handlePasskeySignIn = async () => {
        if (!supportsPasskeys || passkeyLoading || loading) return;
        setError("");
        setPasskeyLoading(true);
        try {
            const optRes = await fetch(`${API_URL}/api/auth/passkey/login/options`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: email.trim().toLowerCase() || undefined })
            });
            const optData = await parseApiResponse(optRes);
            if (!optRes.ok || !optData.options) {
                throw new Error(optData.error || "Unable to start passkey sign-in.");
            }

            const assertion = await startAuthentication({ optionsJSON: optData.options });

            const verifyRes = await fetch(`${API_URL}/api/auth/passkey/login/verify`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    challengeId: optData.challengeId,
                    response: assertion
                })
            });
            const verifyData = await parseApiResponse(verifyRes);
            if (!verifyRes.ok) {
                throw new Error(verifyData.message || verifyData.error || "Passkey sign-in failed.");
            }

            localStorage.setItem("swapifhy_token", verifyData.token);
            localStorage.setItem("swapifhy_user", JSON.stringify(verifyData.user));
            if (verifyData.user?.email) {
                localStorage.setItem("swapifhy_saved_email", verifyData.user.email);
            }
            const nextRoute = await resolvePostLoginRoute(verifyData.token);
            router.push(nextRoute);
        } catch (err: any) {
            if (err?.name === "NotAllowedError") {
                setError("Biometric prompt cancelled or no passkey saved on this device yet. Tap Passkey again or sign in with your email below.");
            } else {
                setError(err?.message || "No passkey linked yet — sign in once with email to enable Fingerprint / Passkey.");
            }
        } finally {
            setPasskeyLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        const normalizedEmail = email.trim().toLowerCase();

        try {
            if (rememberMe && normalizedEmail) {
                localStorage.setItem("swapifhy_saved_email", normalizedEmail);
            } else {
                localStorage.removeItem("swapifhy_saved_email");
            }
        } catch {}

        try {
            const res = await fetch(`${API_URL}/api/auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: normalizedEmail, password })
            });

            const data = await parseApiResponse(res);

            if (res.ok) {
                localStorage.setItem("swapifhy_token", data.token);
                localStorage.setItem("swapifhy_user", JSON.stringify(data.user));
                const nextRoute = await resolvePostLoginRoute(data.token);

                // If browser supports platform biometrics and they haven't dismissed quick setup for this email, offer 1-tap setup
                let offerEnroll = false;
                try {
                    const skipped = localStorage.getItem(`swapifhy_pk_skip_${normalizedEmail}`) === "1";
                    if (supportsPasskeys && supportsBiometrics && !skipped) {
                        const pkRes = await fetch(`${API_URL}/api/user/passkeys`, {
                            headers: { Authorization: `Bearer ${data.token}` }
                        });
                        if (pkRes.ok) {
                            const pkData = await parseApiResponse(pkRes);
                            if (Array.isArray(pkData.passkeys) && pkData.passkeys.length === 0) {
                                offerEnroll = true;
                            }
                        }
                    }
                } catch {}

                if (offerEnroll) {
                    setPostLoginEnroll({ token: data.token, redirectTo: nextRoute, email: normalizedEmail });
                } else {
                    router.push(nextRoute);
                }
            } else {
                setError(data.message || data.error || "Invalid credentials. Please double-check your email and password.");
                if (res.status === 503) setIsMaintenance(true);
            }
        } catch (err: any) {
            setError(err?.message || "Connection error. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const handleQuickEnrollPasskey = async () => {
        if (!postLoginEnroll || enrollingPasskey) return;
        setEnrollingPasskey(true);
        setEnrollNotice("");
        try {
            const optRes = await fetch(`${API_URL}/api/user/passkeys/register/options`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${postLoginEnroll.token}`
                }
            });
            const optData = await parseApiResponse(optRes);
            if (!optRes.ok || !optData.options) {
                throw new Error(optData.error || "Could not prepare passkey setup.");
            }

            const attestation = await startRegistration({ optionsJSON: optData.options });

            const verifyRes = await fetch(`${API_URL}/api/user/passkeys/register/verify`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${postLoginEnroll.token}`
                },
                body: JSON.stringify({
                    challengeId: optData.challengeId,
                    response: attestation,
                    friendlyName: detectDevicePasskeyName()
                })
            });
            const verifyData = await parseApiResponse(verifyRes);
            if (!verifyRes.ok) {
                throw new Error(verifyData.error || "Failed to save passkey.");
            }

            router.push(postLoginEnroll.redirectTo);
        } catch (err: any) {
            if (err?.name === "NotAllowedError") {
                setEnrollNotice("Setup cancelled — you can enable Passkey anytime in Settings.");
            } else {
                setEnrollNotice(err?.message || "Could not add passkey right now. Redirecting...");
            }
        } finally {
            setEnrollingPasskey(false);
        }
    };

    // ── RENDER A: MAINTENANCE LOCKSCREEN ──
    if (isMaintenance) {
        return (
            <div className="min-h-screen w-full bg-background flex items-center justify-center p-6 font-sans">
                <motion.div
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.3, ease: APPLE_EASE }}
                    className="w-full max-w-md bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-white/10 rounded-3xl p-8 text-center shadow-2xl space-y-5"
                >
                    <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/12 flex items-center justify-center text-amber-500">
                        <AlertTriangle size={28} />
                    </div>
                    <div className="space-y-2">
                        <h2 className="text-2xl font-heading font-bold tracking-tight text-foreground">
                            Under Scheduled Maintenance
                        </h2>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                            Swapifhy is upgrading systems to give you a faster skill-exchange workspace. We&apos;ll be right back.
                        </p>
                    </div>
                    <div className="bg-slate-100 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 rounded-2xl p-3 text-xs text-muted-foreground font-medium">
                        Please check back in a few minutes.
                    </div>
                </motion.div>
            </div>
        );
    }

    const activePair = LIVE_PAIR_DEMOS[activePairIdx];

    // ── RENDER B: APPLE-INSPIRED SPLIT AUTH WORKSPACE ──
    return (
        <div className="min-h-screen w-full bg-background flex flex-col lg:flex-row font-sans overflow-x-clip">
            {/* Optional 1-Tap Passkey Enrollment Modal After Password Login */}
            <AnimatePresence>
                {postLoginEnroll && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[150] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 12 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.96, y: 8 }}
                            transition={{ duration: 0.24, ease: APPLE_EASE }}
                            className="w-full max-w-md rounded-[28px] bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-white/12 p-7 shadow-2xl space-y-5 text-center"
                        >
                            <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-sky-500 to-indigo-600 text-white flex items-center justify-center mx-auto shadow-lg shadow-sky-500/25">
                                <FingerprintPattern className="w-8 h-8" />
                            </div>
                            <div className="space-y-1.5">
                                <h3 className="text-xl font-heading font-extrabold text-slate-950 dark:text-white">
                                    Skip typing your password next time
                                </h3>
                                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                                    Save a Passkey for <span className="font-semibold text-slate-800 dark:text-slate-200">{postLoginEnroll.email}</span> so you can unlock Swapifhy in 1 tap with Fingerprint, Face ID, or Windows Hello.
                                </p>
                            </div>

                            {enrollNotice && (
                                <p className="text-xs font-medium text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 rounded-xl px-3 py-2">
                                    {enrollNotice}
                                </p>
                            )}

                            <div className="space-y-2.5 pt-1">
                                <button
                                    type="button"
                                    onClick={handleQuickEnrollPasskey}
                                    disabled={enrollingPasskey}
                                    className="w-full h-12 rounded-2xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 text-sm font-semibold shadow-lg hover:bg-slate-800 dark:hover:bg-slate-100 transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                                >
                                    <ShieldCheck className="w-4 h-4 text-emerald-400 dark:text-emerald-600" />
                                    <span>{enrollingPasskey ? "Waiting for device prompt..." : "Enable Passkey / Fingerprint"}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        try {
                                            localStorage.setItem(`swapifhy_pk_skip_${postLoginEnroll.email}`, "1");
                                        } catch {}
                                        router.push(postLoginEnroll.redirectTo);
                                    }}
                                    className="w-full py-2.5 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                                >
                                    Not now · Continue to Swapifhy
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ── LEFT EDITORIAL & INTERACTIVE SHOWCASE PANEL (DESKTOP) ── */}
            <div className="hidden lg:flex w-[44%] relative bg-slate-50/90 dark:bg-[#090f1d] flex-col justify-between p-10 xl:p-12 border-r border-slate-200/80 dark:border-white/10 overflow-hidden">
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_15%,rgba(56,189,248,0.14),transparent_45%),radial-gradient(circle_at_85%_85%,rgba(99,102,241,0.12),transparent_48%)]" />

                <div className="relative z-10 flex items-center justify-between">
                    <Link href="/" className="flex items-center gap-3 group">
                        <div className="w-10 h-10 rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-white/[0.06] flex items-center justify-center p-1.5 shadow-xs group-hover:scale-105 transition-transform">
                            <img
                                src="/images/swapifhy-mark.png"
                                alt="Swapifhy Logo"
                                className="w-full h-full object-contain"
                            />
                        </div>
                        <span className="text-lg font-heading font-bold tracking-tight text-slate-950 dark:text-white">
                            Swapifhy
                        </span>
                    </Link>

                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 text-[11px] font-semibold text-slate-600 dark:text-slate-300 shadow-2xs">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Open Beta
                    </span>
                </div>

                <div className="relative z-10 flex-1 flex flex-col justify-center py-8 max-w-md">
                    <motion.div
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.45, ease: APPLE_EASE }}
                    >
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400 text-xs font-semibold mb-4">
                            Learn · Swap · Grow
                        </span>

                        <h1 className="text-4xl xl:text-[2.65rem] font-heading font-extrabold tracking-[-0.03em] text-slate-950 dark:text-white leading-[1.08] mb-3.5">
                            Learn{" "}
                            <span className="bg-gradient-to-r from-sky-500 via-cyan-500 to-indigo-600 dark:from-sky-400 dark:via-cyan-300 dark:to-indigo-400 bg-clip-text text-transparent">
                                from people.
                            </span>
                            <br />
                            Not just videos.
                        </h1>

                        <p className="text-sm xl:text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed mb-7">
                            Trade skills 1-on-1 with real builders, chat seamlessly in Swap Hub, and sign in effortlessly with Passkey biometrics.
                        </p>
                    </motion.div>

                    {/* Interactive Mini Match Switcher Card */}
                    <motion.div
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1, duration: 0.5, ease: APPLE_EASE }}
                        className="rounded-3xl bg-white/95 dark:bg-slate-900/90 border border-slate-200/85 dark:border-white/10 p-5 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.14)]"
                    >
                        <div className="flex items-center justify-between gap-2 mb-3.5">
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                                <HeartHandshake className="w-3.5 h-3.5 text-sky-500" />
                                Sample Live Swaps
                            </span>
                            <div className="flex items-center gap-1">
                                {LIVE_PAIR_DEMOS.map((pair, idx) => (
                                    <button
                                        key={pair.tag}
                                        type="button"
                                        onClick={() => setActivePairIdx(idx)}
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold transition-colors cursor-pointer ${
                                            activePairIdx === idx
                                                ? "bg-slate-950 dark:bg-white text-white dark:text-slate-950"
                                                : "bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                        }`}
                                    >
                                        {pair.tag.split(" ")[0]}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <AnimatePresence mode="wait">
                            <motion.div
                                key={activePair.tag}
                                initial={{ opacity: 0, y: 5 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -5 }}
                                transition={{ duration: 0.18, ease: APPLE_EASE }}
                                className="rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/8 p-3.5 space-y-2"
                            >
                                <div className="flex items-center justify-between text-xs">
                                    <span className="font-bold text-slate-900 dark:text-white">
                                        {activePair.teach} <span className="text-sky-500 mx-1">⇄</span> {activePair.learn}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                                        {activePair.match}
                                    </span>
                                </div>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    Matched with <span className="font-semibold text-slate-700 dark:text-slate-200">{activePair.peer}</span> · Ready to chat in Swap Hub
                                </p>
                            </motion.div>
                        </AnimatePresence>

                        <div className="mt-4 pt-3.5 border-t border-slate-200/70 dark:border-white/8 grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                            <div className="flex items-center gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                <span className="truncate">Passkey &amp; Touch ID ready</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                                <span className="truncate">{allowRegistrations ? "Invite beta open" : "Invite-only mode"}</span>
                            </div>
                        </div>
                    </motion.div>
                </div>

                <div className="relative z-10 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5" /> Your data stays private &amp; encrypted
                    </span>
                    <span>Zero paywalls</span>
                </div>
            </div>

            {/* ── RIGHT PANEL (PASSKEY FIRST + CASE-INSENSITIVE LOGIN) ── */}
            <div className="w-full lg:w-[56%] min-h-screen flex flex-col justify-between px-4 sm:px-8 md:px-12 py-5 md:py-8 pt-[max(1.1rem,env(safe-area-inset-top,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] relative">
                {/* Clean Top Bar */}
                <div className="w-full max-w-[440px] lg:max-w-xl mx-auto flex items-center justify-between gap-3">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white dark:bg-white/[0.06] border border-slate-200/90 dark:border-white/10 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:border-slate-300 transition-all shadow-2xs active:scale-95 group"
                    >
                        <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
                        <span>Home</span>
                    </Link>

                    <Link href="/" className="flex lg:hidden items-center gap-2">
                        <img src="/images/swapifhy-mark.png" alt="Swapifhy Logo" className="h-6 w-auto" />
                        <span className="font-heading font-bold text-base text-foreground">Swapifhy</span>
                    </Link>

                    <Link
                        href="/help"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                    >
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Help Center</span>
                        <span className="sm:hidden">Help</span>
                    </Link>
                </div>

                {/* Centered Apple Ceramic Login Card */}
                <div className="flex-1 flex items-center justify-center w-full py-6">
                    <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.36, ease: APPLE_EASE }}
                        className="w-full max-w-[420px]"
                    >
                        {/* Active Session Quick Continue Banner */}
                        {hasExistingSession && (
                            <div className="mb-4 px-4 py-3 rounded-2xl bg-emerald-50 dark:bg-emerald-500/12 border border-emerald-200/80 dark:border-emerald-500/25 flex items-center justify-between gap-3">
                                <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                                    You&apos;re already signed in
                                </span>
                                <Link
                                    href="/feed"
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors shrink-0"
                                >
                                    Go to Feed <ArrowRight className="w-3 h-3" />
                                </Link>
                            </div>
                        )}

                        <div className="rounded-[28px] bg-white/95 dark:bg-[#0f172a]/92 border border-slate-200/90 dark:border-white/10 p-6 sm:p-8 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.12)] dark:shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)]">
                            <div className="mb-5">
                                <h2 className="text-2xl sm:text-[1.65rem] font-heading font-extrabold tracking-tight text-slate-950 dark:text-white">
                                    Welcome back
                                </h2>
                                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                                    Unlock with your Passkey / Fingerprint or email
                                </p>
                            </div>

                            {/* Registration-closed notice */}
                            {!allowRegistrations && (
                                <div className="mb-4 flex items-start gap-2.5 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/25 rounded-2xl p-3.5 text-amber-800 dark:text-amber-300 text-xs">
                                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                                    <div>
                                        <span className="font-bold block">New registrations paused</span>
                                        Existing members can still sign in normally.
                                    </div>
                                </div>
                            )}

                            {/* 1-TAP BIOMETRIC / PASSKEY BUTTON */}
                            {supportsPasskeys && (
                                <div className="mb-5">
                                    <button
                                        type="button"
                                        onClick={handlePasskeySignIn}
                                        disabled={passkeyLoading || loading}
                                        className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-sky-500/12 via-cyan-500/10 to-indigo-500/12 dark:from-sky-500/20 dark:via-cyan-500/15 dark:to-indigo-500/20 border border-sky-300/80 dark:border-sky-400/30 hover:border-sky-400 dark:hover:border-sky-400/60 text-slate-900 dark:text-white flex items-center justify-between gap-3 transition-all active:scale-[0.99] cursor-pointer disabled:opacity-60 group shadow-2xs"
                                    >
                                        <div className="flex items-center gap-3 min-w-0 text-left">
                                            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-sky-500/20">
                                                <FingerprintPattern className="w-5 h-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold leading-tight truncate">
                                                    {passkeyLoading ? "Waiting for biometrics..." : "Sign in with Passkey / Fingerprint"}
                                                </p>
                                                <p className="text-[11px] text-slate-500 dark:text-slate-300 truncate mt-0.5">
                                                    Touch ID, Face ID, Fingerprint or Windows Hello
                                                </p>
                                            </div>
                                        </div>
                                        <KeyRound className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                                    </button>

                                    <div className="relative flex items-center justify-center my-4">
                                        <span className="w-full h-px bg-slate-200/80 dark:bg-white/10" />
                                        <span className="px-3 text-[11px] font-semibold text-slate-400 dark:text-slate-500 bg-white dark:bg-[#0f172a] whitespace-nowrap">
                                            or continue with email
                                        </span>
                                        <span className="w-full h-px bg-slate-200/80 dark:bg-white/10" />
                                    </div>
                                </div>
                            )}

                            <form onSubmit={handleSubmit} className="space-y-4">
                                {/* Email (Case-insensitive normalized) */}
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between px-1">
                                        <label htmlFor="auth-email" className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                            Email address
                                        </label>
                                        <span className="text-[10px] font-medium text-slate-400">Not case-sensitive</span>
                                    </div>
                                    <input
                                        id="auth-email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        type="email"
                                        autoComplete="username webauthn"
                                        autoCapitalize="none"
                                        autoCorrect="off"
                                        spellCheck={false}
                                        placeholder="you@gmail.com"
                                        required
                                        className="w-full bg-slate-50/80 dark:bg-white/[0.04] text-slate-950 dark:text-white border border-slate-200 dark:border-white/10 rounded-2xl py-3 px-4 text-sm placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10 transition-all"
                                    />
                                </div>

                                {/* Password */}
                                <div className="space-y-1.5">
                                    <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 pl-1">
                                        Password
                                    </label>
                                    <div className="relative">
                                        <input
                                            id="auth-password"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            type={showPassword ? "text" : "password"}
                                            autoComplete="current-password webauthn"
                                            placeholder="Enter your password"
                                            required
                                            className="w-full bg-slate-50/80 dark:bg-white/[0.04] text-slate-950 dark:text-white border border-slate-200 dark:border-white/10 rounded-2xl py-3 px-4 pr-11 text-sm placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10 transition-all"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword((v) => !v)}
                                            aria-label={showPassword ? "Hide password" : "Show password"}
                                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                                        >
                                            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                                        </button>
                                    </div>
                                </div>

                                {/* Remember Me */}
                                <div className="flex items-center justify-between pt-0.5">
                                    <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={rememberMe}
                                            onChange={() => setRememberMe((v) => !v)}
                                            className="w-4 h-4 rounded accent-sky-600 cursor-pointer"
                                        />
                                        <span>Remember email on this device</span>
                                    </label>
                                </div>

                                {/* Error banner */}
                                <AnimatePresence>
                                    {error && (
                                        <motion.div
                                            initial={{ opacity: 0, y: -4 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -4 }}
                                            transition={{ duration: 0.16 }}
                                            className="text-rose-600 dark:text-rose-300 text-xs font-medium bg-rose-50 dark:bg-rose-500/12 px-3.5 py-2.5 rounded-2xl border border-rose-200/80 dark:border-rose-500/25"
                                        >
                                            {error}
                                        </motion.div>
                                    )}
                                </AnimatePresence>

                                {/* Primary + Beta Access Buttons */}
                                <div className="space-y-2.5 pt-1">
                                    <button
                                        type="submit"
                                        disabled={loading || passkeyLoading}
                                        className="w-full h-12 rounded-2xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 text-sm font-semibold shadow-[0_12px_28px_-10px_rgba(15,23,42,0.4)] hover:bg-slate-800 dark:hover:bg-slate-100 active:scale-[0.99] transition-all disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
                                    >
                                        <span>{loading ? "Signing in…" : "Sign in"}</span>
                                        {!loading && <ArrowRight className="w-4 h-4" />}
                                    </button>

                                    <a
                                        href="https://forms.gle/QGkAaG99uTxUre7T7"
                                        target="_blank"
                                        rel="noreferrer"
                                        className="w-full h-11 rounded-2xl bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200/90 dark:border-white/10 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-semibold hover:bg-slate-100 dark:hover:bg-white/10 transition-colors flex items-center justify-center gap-1.5"
                                    >
                                        <Sparkles className="w-3.5 h-3.5 text-sky-500" />
                                        <span>Request Beta Invite</span>
                                    </a>
                                </div>
                            </form>

                            <p className="text-center text-[11px] text-slate-400 dark:text-slate-500 mt-5">
                                {allowRegistrations
                                    ? "Once signed in, add a Passkey in Settings for 1-tap fingerprint sign-in."
                                    : "Public registration is currently closed."}
                            </p>
                        </div>

                        {/* Quiet Support Accordion */}
                        <div className="mt-4 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/75 dark:bg-white/[0.03] px-4 py-3">
                            <button
                                type="button"
                                onClick={() => setShowSupportCard((s) => !s)}
                                className="w-full flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                                <span className="inline-flex items-center gap-2">
                                    <HelpCircle className="w-3.5 h-3.5 text-sky-500" />
                                    Having trouble signing in?
                                </span>
                                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${showSupportCard ? "rotate-180" : ""}`} />
                            </button>

                            <AnimatePresence initial={false}>
                                {showSupportCard && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: "auto" }}
                                        exit={{ opacity: 0, height: 0 }}
                                        transition={{ duration: 0.2, ease: APPLE_EASE }}
                                        className="overflow-hidden"
                                    >
                                        <div className="pt-3 mt-3 border-t border-slate-200/70 dark:border-white/8 space-y-2.5 text-xs text-slate-500 dark:text-slate-400">
                                            <p>
                                                Reset issues or account help? Contact our support team (<span className="font-medium text-slate-700 dark:text-slate-200">Anwesha Ganji &amp; Ishani Sharma</span>).
                                            </p>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Link
                                                    href="/help"
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-950 dark:bg-white text-white dark:text-slate-950 font-semibold"
                                                >
                                                    Open Help Center
                                                </Link>
                                                <a
                                                    href="mailto:swapifhy.official@gmail.com"
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 font-semibold"
                                                >
                                                    <Mail className="w-3.5 h-3.5 text-sky-500" />
                                                    swapifhy.official@gmail.com
                                                </a>
                                            </div>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </motion.div>
                </div>

                <p className="text-center lg:hidden text-[11px] text-slate-400">
                    Your data stays private · Swapifhy Open Beta
                </p>
                <div className="hidden lg:block h-2" />
            </div>
        </div>
    );
}
