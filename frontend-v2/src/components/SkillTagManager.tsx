import React, { useState } from "react";
import { motion } from "framer-motion";

export const SkillTagManager = ({ tags, onUpdate, title, color }: { tags: string[], onUpdate: (tags: string[]) => void, title: string, color: string }) => {
    const [input, setInput] = useState("");

    const commitTag = () => {
        const cleaned = input.replace(/,/g, "").trim();
        if (cleaned && !tags.includes(cleaned)) {
            onUpdate([...tags, cleaned]);
        }
        setInput("");
    };

    const addTag = (e: React.KeyboardEvent) => {
        if ((e.key === "Enter" || e.key === ",") && input.trim()) {
            e.preventDefault();
            commitTag();
        }
    };

    const removeTag = (tagToRemove: string) => {
        onUpdate(tags.filter(t => t !== tagToRemove));
    };

    return (
        <div className="space-y-2.5">
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider ml-1">{title}</label>
            <div className="flex flex-wrap gap-2 p-3 min-h-[88px] bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl shadow-inner content-start focus-within:border-cyan-500/60 transition-colors">
                {tags.map((tag, idx) => (
                    <motion.span 
                        initial={{ scale: 0.85, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        key={idx} 
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-all ${color}`}
                    >
                        {tag}
                        <button onClick={() => removeTag(tag)} type="button" className="opacity-70 hover:opacity-100 hover:text-rose-500 transition-colors leading-none ml-0.5">×</button>
                    </motion.span>
                ))}
                <div className="flex items-center gap-1.5 flex-1 min-w-[140px]">
                    <input 
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        onKeyDown={addTag}
                        placeholder="Type skill & press Enter..."
                        className="flex-1 bg-transparent border-none outline-none text-slate-900 dark:text-white text-xs sm:text-sm py-1 px-1 placeholder:text-slate-400 dark:placeholder:text-white/30"
                    />
                    {input.trim() && (
                        <button
                            type="button"
                            onClick={commitTag}
                            className="px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-[11px] font-bold hover:bg-cyan-500/25 transition-colors shrink-0"
                        >
                            + Add
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};
