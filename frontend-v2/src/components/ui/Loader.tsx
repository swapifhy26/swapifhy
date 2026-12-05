import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";

const LOADING_PHRASES = [
    "Warming up your skill graph...",
    "Connecting peers & active swaps...",
    "Preparing your workspace..."
];

interface LoaderProps {
    inline?: boolean;
    message?: string;
    subtitle?: string;
}

export const Loader = ({ inline = false, message, subtitle }: LoaderProps) => {
    const [phraseIdx, setPhraseIdx] = useState(0);

    useEffect(() => {
        if (message) return;
        const timer = setInterval(() => {
            setPhraseIdx(i => (i + 1) % LOADING_PHRASES.length);
        }, 1800);
        return () => clearInterval(timer);
    }, [message]);

    const displayMessage = message || LOADING_PHRASES[phraseIdx];

    const core = (
        <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center text-center"
        >
            {/* Branded Orbital Spinner */}
            <div className="relative w-18 h-18 flex items-center justify-center">
                {/* Soft Studio Aura (Zero heavy blur filter) */}
                <div className="absolute -inset-4 rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.22)_0%,transparent_70%)] pointer-events-none" />

                {/* Fast Compositor Ring */}
                <div
                    className="absolute inset-0 rounded-full border-[2.5px] border-slate-200/80 dark:border-white/10 border-t-sky-500 border-r-indigo-500 animate-spin"
                    style={{ animationDuration: "0.95s" }}
                />

                {/* Secondary Counter Ring */}
                <div
                    className="absolute inset-1.5 rounded-full border border-slate-200/40 dark:border-white/5 border-b-emerald-400/80 animate-spin"
                    style={{ animationDuration: "1.6s", animationDirection: "reverse" }}
                />

                {/* Center Swapifhy Mark */}
                <div className="relative w-10 h-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-white/12 shadow-sm flex items-center justify-center p-1.5">
                    <img
                        src="/images/swapifhy-mark.png"
                        alt="Swapifhy"
                        className="w-full h-full object-contain"
                    />
                </div>
            </div>

            {/* Brand Wordmark & Smooth Status Line */}
            <div className="mt-5 space-y-1.5">
                <p className="text-sm font-heading font-extrabold tracking-tight text-slate-900 dark:text-white">
                    Swapifhy
                </p>
                <p className="text-xs sm:text-[13px] font-medium text-slate-500 dark:text-slate-400 min-h-[18px] transition-opacity">
                    {displayMessage}
                </p>
                {subtitle && (
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                        {subtitle}
                    </p>
                )}
            </div>

            {/* Sleek Apple Progress Track */}
            <div className="mt-4 w-36 h-1 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden relative">
                <span className="block w-1/2 h-full rounded-full bg-gradient-to-r from-sky-500 via-cyan-400 to-indigo-500 animate-beam-travel" />
            </div>
        </motion.div>
    );

    if (inline) {
        return (
            <div className="w-full py-14 sm:py-20 px-6 rounded-3xl bg-white/90 dark:bg-slate-900/75 border border-slate-200/85 dark:border-white/10 shadow-xs flex flex-col items-center justify-center">
                {core}
            </div>
        );
    }

    return (
        <div className="fixed inset-0 z-[150] flex flex-col items-center justify-center bg-slate-50/95 dark:bg-[#090d16]/95 backdrop-blur-md px-6">
            {core}
        </div>
    );
};
