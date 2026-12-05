import { API_URL } from "./api";

export interface CoverThemeOption {
    id: string;
    label: string;
    gradient: string;
    imageUrl?: string;
    accentColor: string;
}

export const COVER_THEMES: CoverThemeOption[] = [
    {
        id: "aurora",
        label: "Swapifhy Aurora",
        gradient: "linear-gradient(125deg, #5BC4C0 0%, #6B8FD4 52%, #F07060 100%)",
        accentColor: "#5BC4C0"
    },
    {
        id: "ocean",
        label: "Cobalt Flow",
        gradient: "linear-gradient(135deg, #0ea5e9 0%, #6366f1 60%, #8b5cf6 100%)",
        accentColor: "#6366f1"
    },
    {
        id: "sunset",
        label: "Warm Coral",
        gradient: "linear-gradient(135deg, #F07060 0%, #ec4899 55%, #f59e0b 100%)",
        accentColor: "#F07060"
    },
    {
        id: "emerald",
        label: "Mint Studio",
        gradient: "linear-gradient(135deg, #10b981 0%, #14b8a6 55%, #0ea5e9 100%)",
        accentColor: "#10b981"
    },
    {
        id: "warm-honey",
        label: "Golden Hour",
        gradient: "linear-gradient(135deg, #fbbf24 0%, #fb7185 52%, #f97316 100%)",
        accentColor: "#f59e0b"
    },
    {
        id: "lavender",
        label: "Lavender Haze",
        gradient: "linear-gradient(135deg, #c084fc 0%, #818cf8 55%, #38bdf8 100%)",
        accentColor: "#8b5cf6"
    },
    {
        id: "sakura",
        label: "Blossom Glow",
        gradient: "linear-gradient(135deg, #f472b6 0%, #fb7185 55%, #fda4af 100%)",
        accentColor: "#ec4899"
    },
    {
        id: "forest",
        label: "Nordic Pine",
        gradient: "linear-gradient(135deg, #065f46 0%, #0d9488 55%, #2dd4bf 100%)",
        accentColor: "#0d9488"
    },
    {
        id: "apple-pearl",
        label: "Ceramic Pearl",
        gradient: "linear-gradient(135deg, #cbd5e1 0%, #94a3b8 50%, #64748b 100%)",
        accentColor: "#64748b"
    },
    {
        id: "midnight",
        label: "Midnight Cosmos",
        gradient: "linear-gradient(135deg, #0f172a 0%, #312e81 55%, #0284c7 100%)",
        accentColor: "#38bdf8"
    },
    {
        id: "obsidian",
        label: "Executive Slate",
        gradient: "linear-gradient(135deg, #090d16 0%, #1e293b 55%, #334155 100%)",
        accentColor: "#6B8FD4"
    },
    {
        id: "collab",
        label: "Build Together",
        gradient: "linear-gradient(135deg, #6B8FD4 0%, #5BC4C0 100%)",
        imageUrl: "/images/features/buildtogether.png",
        accentColor: "#5BC4C0"
    },
    {
        id: "exchange",
        label: "Skill Swap Art",
        gradient: "linear-gradient(135deg, #F07060 0%, #5BC4C0 100%)",
        imageUrl: "/images/features/learnandteachatthesametime.png",
        accentColor: "#F07060"
    },
    {
        id: "global",
        label: "Global Network",
        gradient: "linear-gradient(135deg, #0ea5e9 0%, #10b981 100%)",
        imageUrl: "/images/features/aroundtheworld.png",
        accentColor: "#0ea5e9"
    },
    {
        id: "convo",
        label: "Real Convos",
        gradient: "linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)",
        imageUrl: "/images/features/realconvo.png",
        accentColor: "#8b5cf6"
    }
];

export const FEATURED_POST_VISUALS = [
    {
        id: "build",
        title: "Build Together",
        subtitle: "Showcase a collaborative project",
        url: "/images/features/buildtogether.png",
        defaultType: "OFFER",
        defaultPrompt: "Offering hands-on collaboration on design & engineering projects! Drop what you are building below so we can swap skills."
    },
    {
        id: "exchange",
        title: "Peer Mentoring",
        subtitle: "Teach & learn side-by-side",
        url: "/images/features/learnandteachatthesametime.png",
        defaultType: "UPDATE",
        defaultPrompt: "Ready for 1-on-1 interactive skill swaps this week! Excited to share what I know and pick up something new."
    },
    {
        id: "convo",
        title: "Study Buddy",
        subtitle: "Find a practice partner",
        url: "/images/features/realconvo.png",
        defaultType: "REQUEST",
        defaultPrompt: "Looking for a consistent study & conversation partner to swap practice sessions twice a week!"
    },
    {
        id: "global",
        title: "Global Peers",
        subtitle: "Connect across timezones",
        url: "/images/features/aroundtheworld.png",
        defaultType: "UPDATE",
        defaultPrompt: "Connecting with learners worldwide on Swapifhy! Always open to cross-disciplinary skill trades."
    },
    {
        id: "swap-offer",
        title: "Skill Trade Offer",
        subtitle: "1-for-1 skill barter template",
        url: "/images/features/learnandteachatthesametime.png",
        defaultType: "OFFER",
        defaultPrompt: "Skill Trade Open! I can guide you in UI/UX, React, or Python — in exchange for help practicing languages, music, or strategy."
    },
    {
        id: "milestone",
        title: "Milestone Win",
        subtitle: "Celebrate learning progress",
        url: "/images/features/buildtogether.png",
        defaultType: "ACHIEVEMENT",
        defaultPrompt: "Just wrapped up an awesome swap session and shipped a new milestone! Grateful for the supportive peers in this community."
    },
    {
        id: "workshop",
        title: "Weekend Jam",
        subtitle: "Host an open group session",
        url: "/images/features/realconvo.png",
        defaultType: "BOUNTY",
        defaultPrompt: "Hosting a friendly 45-minute weekend jam session to jam on portfolio feedback and code reviews. Comment if you want to join!"
    },
    {
        id: "shoutout",
        title: "Warm Shoutout",
        subtitle: "Thank a mentor or peer",
        url: "/images/features/aroundtheworld.png",
        defaultType: "UPDATE",
        defaultPrompt: "Big appreciation shoutout to everyone taking time to teach and cheer others on here. Learning feels way better together!"
    }
];

export function cleanDisplayText(value?: string | null): string {
    if (!value) return "";
    return value
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, "\"")
        .replace(/&#39;/g, "'");
}

export function getCoverTheme(themeId?: string | null): CoverThemeOption {
    return COVER_THEMES.find(t => t.id === themeId) || COVER_THEMES[0];
}

export function resolveMediaUrl(url?: string | null): string | undefined {
    if (!url) return undefined;
    if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("/images/") || url.startsWith("/icon-")) {
        return url;
    }
    if (url.startsWith("/uploads/")) {
        return `${API_URL}${url}`;
    }
    return url;
}

export function getSkillBadgeColor(skill: string): string {
    const s = skill.toLowerCase();
    if (/python|js|next|react|node|code|web|ai|ml|data|sql|dev/.test(s)) {
        return "bg-[#5BC4C0]/12 text-[#0f766e] dark:text-[#5BC4C0] border-[#5BC4C0]/25";
    }
    if (/ui|ux|design|figma|art|video|photo/.test(s)) {
        return "bg-[#F07060]/12 text-[#be123c] dark:text-[#F07060] border-[#F07060]/25";
    }
    if (/music|guitar|piano|spanish|french|writing|language/.test(s)) {
        return "bg-[#6B8FD4]/12 text-[#1d4ed8] dark:text-[#6B8FD4] border-[#6B8FD4]/25";
    }
    return "bg-primary/10 text-primary border-primary/20";
}
