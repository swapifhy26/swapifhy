import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
    Bell,
    Shield,
    Key,
    Trash2,
    User,
    AlertTriangle,
    X,
    CheckCircle2,
    FingerprintPattern,
    Plus,
    Palette,
    Sun,
    Moon,
    Globe,
    Lock,
    Users,
    Download,
    Sparkles,
    Check,
    ExternalLink
} from "lucide-react";
import {
    startRegistration,
    browserSupportsWebAuthn
} from "@simplewebauthn/browser";
import { API_URL, parseApiResponse } from "../lib/api";
import { COVER_THEMES, getCoverTheme, cleanDisplayText, resolveMediaUrl } from "../lib/profileThemes";

interface RegisteredPasskey {
    id: string;
    friendlyName: string | null;
    deviceType: string;
    backedUp: boolean;
    createdAt: string;
    lastUsedAt: string | null;
}

const CHAT_MOOD_OPTIONS = [
    { id: "warm-ivory", label: "Warm Ivory", swatch: "#f5ebd6" },
    { id: "morning-mint", label: "Morning Mint", swatch: "#bbf7d0" },
    { id: "sunset-glow", label: "Golden Glow", swatch: "#fed7aa" },
    { id: "cozy-lavender", label: "Cozy Cloud", swatch: "#ddd6fe" }
];

function detectDevicePasskeyName(): string {
    if (typeof navigator === "undefined") return "My Device Passkey";
    const ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/i.test(ua)) return "iPhone / iPad Passkey";
    if (/Android/i.test(ua)) return "Android Fingerprint";
    if (/Mac/i.test(ua)) return "Mac Touch ID";
    if (/Windows/i.test(ua)) return "Windows Hello";
    return "Device Passkey";
}

const SkillTagManager = ({
    tags,
    onUpdate,
    title,
    pillClass
}: {
    tags: string[];
    onUpdate: (tags: string[]) => void;
    title: string;
    pillClass: string;
}) => {
    const [input, setInput] = useState("");

    const addTag = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && input.trim()) {
            e.preventDefault();
            const cleaned = cleanDisplayText(input.trim());
            if (!tags.some(t => t.toLowerCase() === cleaned.toLowerCase())) {
                onUpdate([...tags, cleaned]);
            }
            setInput("");
        }
    };

    const removeTag = (tagToRemove: string) => {
        onUpdate(tags.filter(t => t !== tagToRemove));
    };

    return (
        <div className="space-y-2.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                {title}
            </label>
            <div className="flex flex-wrap gap-2 p-3.5 min-h-[108px] bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 rounded-2xl content-start transition-colors focus-within:border-sky-500">
                {tags.map((tag, idx) => (
                    <span
                        key={`${tag}-${idx}`}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${pillClass}`}
                    >
                        <span>{cleanDisplayText(tag)}</span>
                        <button
                            onClick={() => removeTag(tag)}
                            type="button"
                            className="hover:opacity-70 transition-opacity leading-none text-sm cursor-pointer"
                            aria-label={`Remove ${tag}`}
                        >
                            ×
                        </button>
                    </span>
                ))}

                {tags.length === 0 && !input && (
                    <p className="text-xs text-slate-400 dark:text-slate-500 self-center w-full text-center pt-2">
                        Type a skill below and press Enter
                    </p>
                )}

                <input
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={addTag}
                    placeholder="Add skill & press Enter..."
                    className="flex-1 min-w-[150px] bg-transparent border-none outline-none text-slate-900 dark:text-white text-xs p-1.5 placeholder:text-slate-400"
                />
            </div>
        </div>
    );
};

const VAPID_PUBLIC_KEY = "BEOJSVZHbTW5emyIBcvb9zEFaSAPjYniGwSDDOOV_3JX7CxPTlD4B1WKo8WmZT3-PR0TYglb1HSyTNdmxun-ed8";

function urlBase64ToUint8Array(base64String: string) {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

const subscribeUserToPush = async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
    try {
        const registration = await navigator.serviceWorker.register("/sw.js");
        const subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
        });

        const token = localStorage.getItem("swapifhy_token");
        if (token) {
            await fetch(`${API_URL}/api/user/push-subscribe`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ subscription })
            });
        }
    } catch (err) {
        console.error("Push subscription failed", err);
    }
};

export default function Settings() {
    const [notificationsEnabled, setNotificationsEnabled] = useState(true);
    const [marketingEmails, setMarketingEmails] = useState(false);

    // Appearance & Chat Vibes state
    const [isDark, setIsDark] = useState(false);
    const [chatMood, setChatMood] = useState("warm-ivory");

    // Passkey / Biometric State
    const [passkeysSupported, setPasskeysSupported] = useState(false);
    const [passkeys, setPasskeys] = useState<RegisteredPasskey[]>([]);
    const [passkeysLoading, setPasskeysLoading] = useState(true);
    const [passkeyLabel, setPasskeyLabel] = useState("");
    const [addingPasskey, setAddingPasskey] = useState(false);
    const [passkeyNotice, setPasskeyNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

    // Profile fields
    const [fullProfile, setFullProfile] = useState<any>({});
    const [displayName, setDisplayName] = useState("");
    const [headline, setHeadline] = useState("");
    const [location, setLocation] = useState("");
    const [bio, setBio] = useState("");
    const [hobbies, setHobbies] = useState("");
    const [coverTheme, setCoverTheme] = useState("aurora");
    const [privacy, setPrivacy] = useState("PUBLIC");
    const [teachSkills, setTeachSkills] = useState<string[]>([]);
    const [learnSkills, setLearnSkills] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);
    const [saveSuccess, setSaveSuccess] = useState(false);

    // Change password
    const [showPasswordForm, setShowPasswordForm] = useState(false);
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [pwSaving, setPwSaving] = useState(false);
    const [pwMessage, setPwMessage] = useState("");
    const [pwError, setPwError] = useState("");

    // Delete account modal
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState("");

    const fetchPasskeys = async () => {
        const token = localStorage.getItem("swapifhy_token");
        if (!token) {
            setPasskeysLoading(false);
            return;
        }
        try {
            const res = await fetch(`${API_URL}/api/user/passkeys`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setPasskeys(data.passkeys || []);
            }
        } catch {
            // Silent fail
        } finally {
            setPasskeysLoading(false);
        }
    };

    useEffect(() => {
        setIsDark(localStorage.getItem("swapifhy_theme") === "dark");
        setChatMood(localStorage.getItem("swapifhy_chat_mood") || "warm-ivory");
        setPasskeysSupported(browserSupportsWebAuthn());
        setPasskeyLabel(detectDevicePasskeyName());

        const onThemeEvent = (e: Event) => {
            const d = (e as CustomEvent<{ isDark: boolean }>).detail;
            if (typeof d?.isDark === "boolean") setIsDark(d.isDark);
        };
        window.addEventListener("swapifhy-theme-change", onThemeEvent);

        const token = localStorage.getItem("swapifhy_token");
        if (token) {
            fetch(`${API_URL}/api/user/profile`, { headers: { Authorization: `Bearer ${token}` } })
                .then(res => res.json())
                .then(data => {
                    if (data.user) {
                        const u = data.user;
                        setFullProfile(u);
                        setDisplayName(u.name || "");
                        setHeadline(cleanDisplayText(u.headline || ""));
                        setLocation(cleanDisplayText(u.location || ""));
                        setBio(cleanDisplayText(u.bio || ""));
                        setHobbies(cleanDisplayText(u.hobbies || ""));
                        setCoverTheme(u.coverTheme || "aurora");
                        setPrivacy(u.privacy || "PUBLIC");

                        const rawTeach =
                            u.skillsTeaching?.map((st: any) => st.skill?.name || st.name) ||
                            u.teachSkills?.map((ts: any) => ts.name) ||
                            u.teaching ||
                            [];
                        const rawLearn =
                            u.skillsLearning?.map((sl: any) => sl.skill?.name || sl.name) ||
                            u.learnSkills?.map((ls: any) => ls.name) ||
                            u.learning ||
                            [];

                        setTeachSkills(rawTeach.map((s: string) => cleanDisplayText(s)));
                        setLearnSkills(rawLearn.map((s: string) => cleanDisplayText(s)));
                    }
                })
                .catch(console.error);

            fetchPasskeys();
        } else {
            setPasskeysLoading(false);
        }

        return () => window.removeEventListener("swapifhy-theme-change", onThemeEvent);
    }, []);

    const handleToggleTheme = (nextDark: boolean) => {
        localStorage.setItem("swapifhy_theme", nextDark ? "dark" : "light");
        setIsDark(nextDark);
        window.dispatchEvent(new CustomEvent("swapifhy-theme-change", { detail: { isDark: nextDark } }));
    };

    const handleSelectChatMood = (moodId: string) => {
        setChatMood(moodId);
        localStorage.setItem("swapifhy_chat_mood", moodId);
        window.dispatchEvent(new CustomEvent("swapifhy-chat-mood-change", { detail: { mood: moodId } }));
    };

    const handleRegisterPasskey = async () => {
        const token = localStorage.getItem("swapifhy_token");
        if (!token || addingPasskey) return;
        setAddingPasskey(true);
        setPasskeyNotice(null);
        try {
            const optRes = await fetch(`${API_URL}/api/user/passkeys/register/options`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                }
            });
            const optData = await parseApiResponse(optRes);
            if (!optRes.ok || !optData.options) {
                throw new Error(optData.error || "Unable to prepare passkey registration.");
            }

            const attestation = await startRegistration({ optionsJSON: optData.options });

            const verifyRes = await fetch(`${API_URL}/api/user/passkeys/register/verify`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    challengeId: optData.challengeId,
                    response: attestation,
                    friendlyName: passkeyLabel.trim() || detectDevicePasskeyName()
                })
            });
            const verifyData = await parseApiResponse(verifyRes);
            if (!verifyRes.ok) {
                throw new Error(verifyData.error || "Failed to save passkey.");
            }

            setPasskeyNotice({ type: "ok", text: "Passkey / Fingerprint added! You can now sign in with 1 tap." });
            await fetchPasskeys();
        } catch (err: any) {
            if (err?.name === "NotAllowedError") {
                setPasskeyNotice({ type: "err", text: "Device verification prompt cancelled." });
            } else {
                setPasskeyNotice({ type: "err", text: err?.message || "Failed to register passkey." });
            }
        } finally {
            setAddingPasskey(false);
        }
    };

    const handleDeletePasskey = async (id: string) => {
        const token = localStorage.getItem("swapifhy_token");
        if (!token) return;
        const prev = passkeys;
        setPasskeys(cur => cur.filter(pk => pk.id !== id));
        try {
            const res = await fetch(`${API_URL}/api/user/passkeys/${id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (!res.ok) setPasskeys(prev);
        } catch {
            setPasskeys(prev);
        }
    };

    const handleSave = async () => {
        setSaving(true);
        setSaveSuccess(false);
        try {
            const token = localStorage.getItem("swapifhy_token");
            const res = await fetch(`${API_URL}/api/user/profile`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                    ...fullProfile,
                    name: displayName.trim() || fullProfile.name,
                    headline,
                    location,
                    bio,
                    hobbies,
                    coverTheme,
                    privacy,
                    teach: teachSkills.join(","),
                    learn: learnSkills.join(","),
                    teachSkills,
                    learnSkills
                })
            });

            if (res.ok) {
                const updated = await parseApiResponse(res);
                try {
                    const existing = JSON.parse(localStorage.getItem("swapifhy_user") || "{}");
                    localStorage.setItem("swapifhy_user", JSON.stringify({ ...existing, ...(updated.user || {}) }));
                } catch {}
                setSaveSuccess(true);
                setTimeout(() => setSaveSuccess(false), 3000);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setSaving(false);
        }
    };

    const handleChangePassword = async () => {
        setPwError("");
        setPwMessage("");
        if (newPassword.length < 8) {
            setPwError("New password must be at least 8 characters.");
            return;
        }
        if (newPassword !== confirmPassword) {
            setPwError("New passwords do not match.");
            return;
        }
        setPwSaving(true);
        try {
            const token = localStorage.getItem("swapifhy_token");
            const res = await fetch(`${API_URL}/api/user/password`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ currentPassword, newPassword })
            });
            const data = await parseApiResponse(res);
            if (res.ok) {
                setPwMessage("Password updated successfully.");
                setCurrentPassword("");
                setNewPassword("");
                setConfirmPassword("");
            } else {
                setPwError(data.error || "Failed to update password.");
            }
        } catch (err: any) {
            setPwError(err?.message || "Connection error. Try again.");
        } finally {
            setPwSaving(false);
        }
    };

    const handleExportData = () => {
        const exportObj = {
            exportedAt: new Date().toISOString(),
            name: displayName,
            email: fullProfile.email,
            headline,
            location,
            bio,
            hobbies,
            privacy,
            coverTheme,
            teachSkills,
            learnSkills
        };
        const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `swapifhy-profile-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleDeleteAccount = async () => {
        setDeleting(true);
        setDeleteError("");
        try {
            const token = localStorage.getItem("swapifhy_token");
            const res = await fetch(`${API_URL}/api/user/account`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                localStorage.removeItem("swapifhy_token");
                localStorage.removeItem("swapifhy_user");
                window.location.href = "/";
            } else {
                const data = await res.json();
                setDeleteError(data.error || "Failed to delete account.");
            }
        } catch {
            setDeleteError("Connection error. Try again.");
        } finally {
            setDeleting(false);
        }
    };

    const activeCoverObj = getCoverTheme(coverTheme);
    const resolvedAvatar = resolveMediaUrl(fullProfile.avatarUrl);

    return (
        <div className="w-full min-h-screen bg-slate-50/70 dark:bg-background relative overflow-x-clip pt-[calc(5rem+env(safe-area-inset-top,0px))] md:pt-28 pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] md:pb-28">
            {/* Delete Confirmation Modal */}
            <AnimatePresence>
                {showDeleteModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/65 backdrop-blur-sm"
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 12 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.96, y: 10 }}
                            transition={{ duration: 0.22 }}
                            className="relative w-full max-w-md rounded-3xl p-6 sm:p-8 bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-500/25 shadow-2xl"
                        >
                            <button
                                onClick={() => { setShowDeleteModal(false); setDeleteError(""); }}
                                className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>

                            <div className="w-14 h-14 rounded-2xl bg-rose-500/12 text-rose-500 flex items-center justify-center mx-auto mb-5">
                                <AlertTriangle className="w-7 h-7" />
                            </div>

                            <h3 className="text-xl font-heading font-extrabold text-center text-slate-900 dark:text-white mb-2">
                                Delete your Swapifhy account?
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 text-center mb-6 leading-relaxed">
                                This action is <span className="text-rose-500 font-bold">permanent and irreversible</span>. All your swaps, messages, and streaks will be removed forever.
                            </p>

                            {deleteError && <p className="text-rose-500 text-xs text-center mb-4 font-semibold">{deleteError}</p>}

                            <div className="flex flex-col gap-2.5">
                                <button
                                    onClick={() => { setShowDeleteModal(false); setDeleteError(""); }}
                                    className="w-full py-3 rounded-2xl font-bold text-sm bg-slate-950 dark:bg-white text-white dark:text-slate-950 cursor-pointer"
                                >
                                    Keep My Account
                                </button>
                                <button
                                    onClick={handleDeleteAccount}
                                    disabled={deleting}
                                    className="w-full py-3 rounded-2xl font-bold text-xs bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 hover:bg-rose-600 hover:text-white transition-all cursor-pointer"
                                >
                                    {deleting ? "Deleting..." : "Yes, Delete Forever"}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            <div className="max-w-4xl mx-auto px-4 sm:px-6 relative z-10 space-y-6">
                {/* Page Header + Identity Quick Card */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                        <h1 className="text-3xl sm:text-4xl font-heading font-extrabold tracking-tight text-slate-950 dark:text-white">
                            Account{" "}
                            <span className="bg-gradient-to-r from-sky-500 via-cyan-500 to-indigo-600 bg-clip-text text-transparent">
                                Settings
                            </span>
                        </h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                            Manage passkey biometrics, page covers, skills, privacy, and theme preferences.
                        </p>
                    </div>
                    <Link
                        href="/profile"
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-sky-400 transition-colors shadow-2xs self-start sm:self-auto"
                    >
                        <span>View My Profile</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                </div>

                {/* Live Banner Mini Preview */}
                <div className="rounded-3xl bg-white dark:bg-[#0f172a] border border-slate-200/90 dark:border-white/10 overflow-hidden shadow-xs">
                    <div className="h-20 sm:h-24 w-full relative" style={{ background: activeCoverObj.gradient }}>
                        {activeCoverObj.imageUrl && (
                            <img src={activeCoverObj.imageUrl} alt={activeCoverObj.label} className="w-full h-full object-cover opacity-85" />
                        )}
                        <span className="absolute bottom-2.5 right-3 px-2.5 py-1 rounded-full bg-slate-950/65 text-white text-[10px] font-bold backdrop-blur-sm">
                            Cover: {activeCoverObj.label}
                        </span>
                    </div>
                    <div className="px-5 py-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-white/10 overflow-hidden flex items-center justify-center text-base font-extrabold text-sky-600 shrink-0">
                                {resolvedAvatar ? (
                                    <img src={resolvedAvatar} alt={displayName} className="w-full h-full object-cover" />
                                ) : (
                                    displayName?.charAt(0)?.toUpperCase() || "S"
                                )}
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">{displayName || "Swapifhy Member"}</p>
                                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{fullProfile.email || "Signed in"}</p>
                            </div>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold shrink-0">
                            {privacy === "PUBLIC" ? "Public Profile" : privacy === "FOLLOWERS_ONLY" ? "Followers Only" : "Private"}
                        </span>
                    </div>
                </div>

                {/* ── 1. PASSKEYS & FINGERPRINT BIOMETRICS ── */}
                <section className="rounded-3xl bg-white dark:bg-[#0f172a] border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 shadow-xs space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-3.5">
                            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-sky-500/20">
                                <FingerprintPattern className="w-5 h-5" />
                            </div>
                            <div>
                                <h2 className="text-base sm:text-lg font-heading font-extrabold text-slate-950 dark:text-white">
                                    Passkeys &amp; Fingerprint Login
                                </h2>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                    Sign in with 1 tap using Touch ID, Face ID, Android Fingerprint, or Windows Hello — no Gmail or password typing needed.
                                </p>
                            </div>
                        </div>
                    </div>

                    {passkeysSupported ? (
                        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 flex flex-col sm:flex-row gap-2.5">
                            <input
                                type="text"
                                value={passkeyLabel}
                                onChange={e => setPasskeyLabel(e.target.value)}
                                placeholder="Device label (e.g. My iPhone / Laptop)"
                                maxLength={50}
                                className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                            />
                            <button
                                type="button"
                                onClick={handleRegisterPasskey}
                                disabled={addingPasskey}
                                className="px-5 py-2.5 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 text-xs sm:text-sm font-bold hover:bg-slate-800 dark:hover:bg-slate-100 transition-all inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-60"
                            >
                                <Plus className="w-4 h-4" />
                                <span>{addingPasskey ? "Waiting for device..." : "Add Passkey / Fingerprint"}</span>
                            </button>
                        </div>
                    ) : (
                        <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 rounded-xl p-3">
                            Passkeys require HTTPS or a modern browser supporting WebAuthn.
                        </p>
                    )}

                    {passkeyNotice && (
                        <div
                            className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold ${
                                passkeyNotice.type === "ok"
                                    ? "bg-emerald-50 dark:bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/25"
                                    : "bg-rose-50 dark:bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/25"
                            }`}
                        >
                            {passkeyNotice.text}
                        </div>
                    )}

                    {/* Saved Passkeys List */}
                    <div className="space-y-2">
                        {passkeysLoading ? (
                            <p className="text-xs text-slate-400">Checking registered passkeys...</p>
                        ) : passkeys.length === 0 ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                No passkeys saved yet. Add one above to unlock instant biometric sign-in!
                            </p>
                        ) : (
                            passkeys.map(pk => (
                                <div
                                    key={pk.id}
                                    className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10"
                                >
                                    <div className="min-w-0">
                                        <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                                            {pk.friendlyName || "Device Passkey"}
                                        </p>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                            Added {new Date(pk.createdAt).toLocaleDateString()}
                                            {pk.lastUsedAt ? ` · Last used ${new Date(pk.lastUsedAt).toLocaleDateString()}` : " · Ready to use"}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleDeletePasskey(pk.id)}
                                        className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                                    >
                                        Remove
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </section>

                {/* ── 2. PROFILE, SKILLS, PRIVACY & PAGE COVER ── */}
                <section className="rounded-3xl bg-white dark:bg-[#0f172a] border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 shadow-xs space-y-6">
                    <div className="flex items-center gap-2.5">
                        <User className="w-5 h-5 text-sky-500" />
                        <h2 className="text-base sm:text-lg font-heading font-extrabold text-slate-950 dark:text-white">
                            Profile, Skills &amp; Cover Customization
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-1.5">
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Display Name</label>
                            <input
                                type="text"
                                value={displayName}
                                onChange={e => setDisplayName(e.target.value)}
                                className="w-full bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Headline</label>
                            <input
                                type="text"
                                value={headline}
                                onChange={e => setHeadline(e.target.value)}
                                placeholder="e.g. Designer learning Python"
                                className="w-full bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Location</label>
                            <input
                                type="text"
                                value={location}
                                onChange={e => setLocation(e.target.value)}
                                placeholder="e.g. Bengaluru / Remote"
                                className="w-full bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="space-y-2">
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Your Bio</label>
                            <textarea
                                value={bio}
                                onChange={e => setBio(e.target.value)}
                                placeholder="Summarize what you build, learn, or love teaching..."
                                rows={3}
                                className="w-full bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 rounded-2xl p-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-500 resize-none"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Hobbies &amp; Interests</label>
                            <textarea
                                value={hobbies}
                                onChange={e => setHobbies(e.target.value)}
                                placeholder="Music, photography, coffee chats, hackathons..."
                                rows={3}
                                className="w-full bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 rounded-2xl p-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-500 resize-none"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <SkillTagManager
                            title="Skills to Teach"
                            tags={teachSkills}
                            onUpdate={setTeachSkills}
                            pillClass="bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/30 text-sky-700 dark:text-sky-300"
                        />
                        <SkillTagManager
                            title="Skills to Learn"
                            tags={learnSkills}
                            onUpdate={setLearnSkills}
                            pillClass="bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300"
                        />
                    </div>

                    {/* Page Cover Theme Picker */}
                    <div className="space-y-2.5 pt-2 border-t border-slate-200/75 dark:border-white/10">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                <Palette className="w-3.5 h-3.5 text-sky-500" /> Profile Page Cover Theme ({COVER_THEMES.length} styles)
                            </label>
                        </div>
                        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                            {COVER_THEMES.map(theme => {
                                const selected = coverTheme === theme.id;
                                return (
                                    <button
                                        key={theme.id}
                                        type="button"
                                        onClick={() => setCoverTheme(theme.id)}
                                        style={{ background: theme.gradient }}
                                        className={`relative h-14 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                                            selected
                                                ? "border-slate-950 dark:border-white scale-[1.02] shadow-md"
                                                : "border-transparent opacity-90 hover:opacity-100"
                                        }`}
                                    >
                                        {theme.imageUrl && (
                                            <img src={theme.imageUrl} alt={theme.label} className="w-full h-full object-cover opacity-80" />
                                        )}
                                        {selected && (
                                            <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-white text-slate-950 flex items-center justify-center shadow-xs">
                                                <Check className="w-2.5 h-2.5" />
                                            </span>
                                        )}
                                        <span className="absolute inset-x-0 bottom-0 bg-slate-950/65 text-white text-[9px] font-bold py-0.5 px-1 truncate">
                                            {theme.label}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Profile Privacy Selector */}
                    <div className="space-y-2 pt-2 border-t border-slate-200/75 dark:border-white/10">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Profile Visibility</label>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            {([
                                { id: "PUBLIC", label: "Public", desc: "Anyone in Explore can view & swap", icon: Globe },
                                { id: "FOLLOWERS_ONLY", label: "Connections Only", desc: "Only peers following you", icon: Users },
                                { id: "PRIVATE", label: "Private", desc: "Hidden from public directory", icon: Lock }
                            ] as const).map(opt => {
                                const Icon = opt.icon;
                                const active = privacy === opt.id;
                                return (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() => setPrivacy(opt.id)}
                                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                                            active
                                                ? "bg-sky-50 dark:bg-sky-500/12 border-sky-400 dark:border-sky-400/50"
                                                : "bg-slate-50/70 dark:bg-white/[0.03] border-slate-200 dark:border-white/10 hover:border-slate-300"
                                        }`}
                                    >
                                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                                            <Icon className={`w-3.5 h-3.5 ${active ? "text-sky-500" : "text-slate-400"}`} />
                                            <span>{opt.label}</span>
                                        </div>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{opt.desc}</p>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* High-Contrast Visible Save Action */}
                    <div className="pt-4 border-t border-slate-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-h-[24px]">
                            <AnimatePresence>
                                {saveSuccess && (
                                    <motion.div
                                        initial={{ opacity: 0, x: -8 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0 }}
                                        className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 text-xs font-bold"
                                    >
                                        <CheckCircle2 className="w-4 h-4" />
                                        <span>Preferences saved cleanly!</span>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        <button
                            type="button"
                            onClick={handleSave}
                            disabled={saving}
                            className="w-full sm:w-auto px-7 py-3 rounded-full bg-gradient-to-r from-sky-500 via-cyan-500 to-indigo-600 text-white text-xs sm:text-sm font-bold shadow-lg shadow-sky-500/20 hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
                        >
                            {saving ? "Saving..." : "Save Profile Preferences"}
                        </button>
                    </div>
                </section>

                {/* ── 3. APPEARANCE, CHAT VIBES & NOTIFICATIONS ── */}
                <section className="rounded-3xl bg-white dark:bg-[#0f172a] border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 shadow-xs space-y-5">
                    <div className="flex items-center gap-2.5">
                        <Sparkles className="w-5 h-5 text-amber-500" />
                        <h2 className="text-base sm:text-lg font-heading font-extrabold text-slate-950 dark:text-white">
                            Appearance, Chat Vibes &amp; Alerts
                        </h2>
                    </div>

                    {/* Light / Dark Mode Switch */}
                    <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10">
                        <div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Display Theme</h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400">Synced across refreshes and Swap Hub night mode</p>
                        </div>
                        <div className="inline-flex p-1 rounded-full bg-slate-200/80 dark:bg-white/10 gap-1">
                            <button
                                type="button"
                                onClick={() => handleToggleTheme(false)}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                                    !isDark ? "bg-white text-slate-950 shadow-xs" : "text-slate-400 hover:text-white"
                                }`}
                            >
                                <Sun className="w-3.5 h-3.5 text-amber-500" /> Light
                            </button>
                            <button
                                type="button"
                                onClick={() => handleToggleTheme(true)}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                                    isDark ? "bg-slate-900 text-white shadow-xs" : "text-slate-600 hover:text-slate-950"
                                }`}
                            >
                                <Moon className="w-3.5 h-3.5 text-sky-400" /> Night
                            </button>
                        </div>
                    </div>

                    {/* Chat Mood Wallpaper */}
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 space-y-3">
                        <div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Swap Hub Chat Mood</h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400">Choose a warm backdrop mood for your conversations</p>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {CHAT_MOOD_OPTIONS.map(mood => (
                                <button
                                    key={mood.id}
                                    type="button"
                                    onClick={() => handleSelectChatMood(mood.id)}
                                    className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                                        chatMood === mood.id
                                            ? "bg-white dark:bg-slate-800 border-sky-500 text-slate-950 dark:text-white shadow-xs"
                                            : "bg-white/60 dark:bg-white/[0.03] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300"
                                    }`}
                                >
                                    <span className="w-4 h-4 rounded-full border border-black/10 shrink-0" style={{ backgroundColor: mood.swatch }} />
                                    <span className="truncate">{mood.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Push & Marketing Toggles */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 rounded-2xl">
                            <div className="pr-3">
                                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Push Alerts</h4>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Matches &amp; live chats</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => { setNotificationsEnabled(!notificationsEnabled); if (!notificationsEnabled) subscribeUserToPush(); }}
                                className={`w-12 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                                    notificationsEnabled ? "bg-emerald-500" : "bg-slate-300 dark:bg-white/20"
                                }`}
                            >
                                <div className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${notificationsEnabled ? "translate-x-6" : "translate-x-0"}`} />
                            </button>
                        </div>

                        <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 rounded-2xl">
                            <div className="pr-3">
                                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Product Updates</h4>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Feature drops &amp; highlights</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => { setMarketingEmails(!marketingEmails); if (!marketingEmails) subscribeUserToPush(); }}
                                className={`w-12 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                                    marketingEmails ? "bg-emerald-500" : "bg-slate-300 dark:bg-white/20"
                                }`}
                            >
                                <div className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${marketingEmails ? "translate-x-6" : "translate-x-0"}`} />
                            </button>
                        </div>
                    </div>
                </section>

                {/* ── 4. PASSWORD, DATA EXPORT & DANGER ZONE ── */}
                <section className="rounded-3xl bg-white dark:bg-[#0f172a] border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 shadow-xs space-y-4">
                    <div className="flex items-center gap-2.5 mb-2">
                        <Shield className="w-5 h-5 text-indigo-500" />
                        <h2 className="text-base sm:text-lg font-heading font-extrabold text-slate-950 dark:text-white">
                            Password &amp; Account Controls
                        </h2>
                    </div>

                    <button
                        type="button"
                        onClick={() => setShowPasswordForm(!showPasswordForm)}
                        className="w-full flex items-center justify-between p-4 bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 rounded-2xl hover:border-sky-400 transition-colors text-left cursor-pointer"
                    >
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                                <Key className="w-4 h-4" />
                            </div>
                            <div>
                                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Change Password</h4>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Update your email sign-in password</p>
                            </div>
                        </div>
                        <span className="text-xs font-bold text-sky-600 dark:text-sky-400">{showPasswordForm ? "Hide" : "Update"}</span>
                    </button>

                    <AnimatePresence>
                        {showPasswordForm && (
                            <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                className="overflow-hidden"
                            >
                                <div className="p-4 sm:p-5 bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 rounded-2xl space-y-3">
                                    <input
                                        type="password"
                                        value={currentPassword}
                                        onChange={e => setCurrentPassword(e.target.value)}
                                        placeholder="Current password"
                                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl py-2.5 px-4 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-500 text-sm"
                                    />
                                    <input
                                        type="password"
                                        value={newPassword}
                                        onChange={e => setNewPassword(e.target.value)}
                                        placeholder="New password (min 8 characters)"
                                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl py-2.5 px-4 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-500 text-sm"
                                    />
                                    <input
                                        type="password"
                                        value={confirmPassword}
                                        onChange={e => setConfirmPassword(e.target.value)}
                                        placeholder="Confirm new password"
                                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl py-2.5 px-4 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-500 text-sm"
                                    />
                                    {pwError && <p className="text-rose-600 dark:text-rose-400 text-xs font-semibold">{pwError}</p>}
                                    {pwMessage && <p className="text-emerald-600 dark:text-emerald-400 text-xs font-bold">{pwMessage}</p>}
                                    <div className="flex justify-end">
                                        <button
                                            type="button"
                                            onClick={handleChangePassword}
                                            disabled={pwSaving}
                                            className="px-6 py-2.5 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-60"
                                        >
                                            {pwSaving ? "Updating..." : "Save New Password"}
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                        <button
                            type="button"
                            onClick={handleExportData}
                            className="flex items-center justify-between p-4 bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 rounded-2xl hover:border-slate-300 transition-colors text-left cursor-pointer"
                        >
                            <div>
                                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Export Profile Data</h4>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Download skills &amp; bio as JSON</p>
                            </div>
                            <Download className="w-4 h-4 text-slate-500" />
                        </button>

                        <button
                            type="button"
                            onClick={() => setShowDeleteModal(true)}
                            className="flex items-center justify-between p-4 bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 rounded-2xl hover:bg-rose-100/80 dark:hover:bg-rose-500/20 transition-colors text-left cursor-pointer"
                        >
                            <div>
                                <h4 className="text-sm font-bold text-rose-700 dark:text-rose-400">Delete Account</h4>
                                <p className="text-xs text-rose-600/80 dark:text-rose-300/70">Permanently erase all account data</p>
                            </div>
                            <Trash2 className="w-4 h-4 text-rose-500" />
                        </button>
                    </div>
                </section>
            </div>
        </div>
    );
}
