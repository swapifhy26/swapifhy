import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Github, Linkedin, Instagram, Phone, Mail, Link as LinkIcon, Check, Share2 } from "lucide-react";

interface SyncBridgeModalProps {
    isOpen: boolean;
    onClose: () => void;
    onShare: (details: any) => void;
    userProfile: any;
}

export const SyncBridgeModal = ({ isOpen, onClose, onShare, userProfile }: SyncBridgeModalProps) => {
    const [selected, setSelected] = useState<string[]>([]);
    const [customLink, setCustomLink] = useState("");
    const [customLabel, setCustomLabel] = useState("");
    const [localValues, setLocalValues] = useState<Record<string, string>>({});
    const [editingId, setEditingId] = useState<string | null>(null);

    useEffect(() => {
        if (userProfile) {
            setLocalValues({
                email: userProfile.email || "",
                phone: userProfile.phoneNumber || "",
                github: userProfile.github || "",
                linkedin: userProfile.linkedin || "",
                instagram: userProfile.instagram || "",
                other: userProfile.otherLink || ""
            });
        }
    }, [userProfile]);

    const options = [
        { id: "email", label: "Email Address", value: userProfile?.email, icon: <Mail className="w-4 h-4" /> },
        { id: "phone", label: "Phone / WhatsApp", value: userProfile?.phoneNumber, icon: <Phone className="w-4 h-4" /> },
        { id: "github", label: "GitHub", value: userProfile?.github, icon: <Github className="w-4 h-4" /> },
        { id: "linkedin", label: "LinkedIn", value: userProfile?.linkedin, icon: <Linkedin className="w-4 h-4" /> },
        { id: "instagram", label: "Instagram", value: userProfile?.instagram, icon: <Instagram className="w-4 h-4" /> },
        { id: "other", label: "Website / Portfolio", value: userProfile?.otherLink, icon: <LinkIcon className="w-4 h-4" /> }
    ];

    const toggleOption = (id: string) => {
        setSelected(prev => (prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]));
    };

    const handleConfirm = () => {
        const sharedDetails: any = {};
        selected.forEach(id => {
            const opt = options.find(o => o.id === id);
            const val = localValues[id] || (opt && opt.value);
            if (val) sharedDetails[id] = val;
        });
        if (customLink.trim()) {
            sharedDetails.custom = { label: customLabel.trim() || "Meeting Link", url: customLink.trim() };
        }
        onShare(sharedDetails);
        setSelected([]);
        setCustomLink("");
        setCustomLabel("");
        onClose();
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 sm:p-6">
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
                        onClick={onClose}
                    />

                    <motion.div
                        initial={{ opacity: 0, scale: 0.96, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96, y: 15 }}
                        transition={{ type: "spring", damping: 24, stiffness: 260 }}
                        className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-3xl shadow-2xl overflow-hidden relative max-h-[90dvh] flex flex-col"
                    >
                        <div className="p-5 sm:p-7 relative z-10 flex flex-col h-full overflow-y-auto custom-scrollbar space-y-5">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3.5">
                                    <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                                        <Share2 className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                                            Share Contact & Meeting Links
                                        </h2>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            Pick any details you&apos;d like to drop in chat
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="p-2 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-xl text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {options.map(opt => {
                                    const val = localValues[opt.id] || opt.value;
                                    const isSelected = selected.includes(opt.id);
                                    const isEditing = editingId === opt.id;

                                    return (
                                        <div
                                            key={opt.id}
                                            onClick={() => {
                                                if (isEditing) return;
                                                if (val) toggleOption(opt.id);
                                                else setEditingId(opt.id);
                                            }}
                                            className={`flex items-center gap-3 p-3.5 rounded-2xl border transition-all relative cursor-pointer ${
                                                isSelected
                                                    ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500 text-slate-900 dark:text-white"
                                                    : "bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:border-emerald-400"
                                            }`}
                                        >
                                            <div
                                                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                                    isSelected
                                                        ? "bg-emerald-500 text-white"
                                                        : "bg-white dark:bg-white/5 text-slate-500 dark:text-slate-400"
                                                }`}
                                            >
                                                {opt.icon}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                                    {opt.label}
                                                </p>
                                                {isEditing ? (
                                                    <input
                                                        autoFocus
                                                        value={localValues[opt.id] || ""}
                                                        onChange={e => setLocalValues({ ...localValues, [opt.id]: e.target.value })}
                                                        onBlur={() => {
                                                            setEditingId(null);
                                                            if (localValues[opt.id] && !selected.includes(opt.id)) {
                                                                toggleOption(opt.id);
                                                            }
                                                        }}
                                                        onKeyDown={e => {
                                                            if (e.key === "Enter") {
                                                                setEditingId(null);
                                                                if (localValues[opt.id] && !selected.includes(opt.id)) toggleOption(opt.id);
                                                            }
                                                        }}
                                                        className="w-full bg-transparent border-b border-emerald-500 text-slate-900 dark:text-white text-xs font-medium mt-0.5 focus:outline-none"
                                                        placeholder={`Enter ${opt.label}...`}
                                                    />
                                                ) : (
                                                    <p className={`text-xs truncate font-semibold mt-0.5 ${val ? "text-slate-800 dark:text-slate-200" : "text-emerald-600 dark:text-emerald-400"}`}>
                                                        {val || "+ Tap to add"}
                                                    </p>
                                                )}
                                            </div>
                                            {isSelected && <Check className="w-4 h-4 text-emerald-500 shrink-0" />}
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-2.5">
                                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    Or Share a Meet / Zoom / Calendar Link
                                </label>
                                <div className="flex flex-col sm:flex-row gap-2.5">
                                    <input
                                        value={customLabel}
                                        onChange={e => setCustomLabel(e.target.value)}
                                        placeholder="Label (e.g. Google Meet)"
                                        className="w-full sm:w-44 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl py-2.5 px-3.5 text-slate-900 dark:text-white placeholder:text-slate-400 text-xs focus:outline-none focus:border-emerald-500"
                                    />
                                    <input
                                        value={customLink}
                                        onChange={e => setCustomLink(e.target.value)}
                                        placeholder="https://meet.google.com/..."
                                        className="flex-1 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl py-2.5 px-3.5 text-slate-900 dark:text-white placeholder:text-slate-400 text-xs focus:outline-none focus:border-emerald-500"
                                    />
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={handleConfirm}
                                disabled={selected.length === 0 && !customLink.trim()}
                                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs sm:text-sm font-extrabold shadow-md hover:opacity-95 transition-opacity disabled:opacity-40 cursor-pointer"
                            >
                                Send Contact Card
                            </button>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
};
