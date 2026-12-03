import prisma from '../prisma';
import { sendWebPush } from "../utils/push";
import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';

// ── In-memory presence store paired with DB lastActiveAt across workers ──
const onlineUsers = new Map<string, number>(); // userId -> last heartbeat timestamp

const streakCache = new Map<string, string>(); // userId -> "YYYY-MM-DD"

const isUserRecentlyOnline = (userId: string, lastActiveAt?: Date | null): boolean => {
    const now = Date.now();
    const memTs = onlineUsers.get(userId);
    if (memTs !== undefined && now - memTs < 45000) return true;
    if (lastActiveAt && now - new Date(lastActiveAt).getTime() < 120000) return true;
    return false;
};

export const heartbeat = async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = req.user?.id;
    if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }

    onlineUsers.set(userId, Date.now());
    prisma.user.update({
        where: { id: userId },
        data: { lastActiveAt: new Date() }
    }).catch(() => {});

    // --- DUOLINGO STREAK LOGIC (HEARTBEAT BASED) ---
    try {
        const todayStr = new Date().toISOString().split('T')[0]; // UTC YYYY-MM-DD
        const lastUpdated = streakCache.get(userId);
        
        // If we haven't checked their streak today in this server instance
        if (lastUpdated !== todayStr) {
            const user = await prisma.user.findUnique({ 
                where: { id: userId }, 
                select: { currentStreak: true, highestStreak: true, lastStreakDate: true }
            });
            
            if (user) {
                const today = new Date();
                today.setUTCHours(0, 0, 0, 0);
                
                let newStreak = user.currentStreak;
                let highest = user.highestStreak;
                let shouldUpdate = false;

                if (!user.lastStreakDate) {
                    newStreak = 1;
                    highest = Math.max(highest, 1);
                    shouldUpdate = true;
                } else {
                    const lastDate = new Date(user.lastStreakDate);
                    lastDate.setUTCHours(0, 0, 0, 0);
                    
                    const diffTime = today.getTime() - lastDate.getTime();
                    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                    
                    if (diffDays === 1) { // They were active yesterday
                        newStreak += 1;
                        highest = Math.max(highest, newStreak);
                        shouldUpdate = true;
                    } else if (diffDays > 1) { // They missed a day!
                        newStreak = 1;
                        shouldUpdate = true;
                    } else if (diffDays === 0 && newStreak === 0) { // Edge case: date is today but streak is 0
                        newStreak = 1;
                        shouldUpdate = true;
                    }
                }

                if (shouldUpdate) {
                    await prisma.user.update({
                        where: { id: userId },
                        data: { currentStreak: newStreak, highestStreak: highest, lastStreakDate: today }
                    });
                }
                
                streakCache.set(userId, todayStr);
            }
        }
    } catch (err) {
        console.error("Streak processing error:", err);
    }

    res.status(200).json({ ok: true });
};

export const getPresence = async (req: AuthRequest, res: Response): Promise<void> => {
    const { userIds } = req.body; // array of userIds to check
    if (!Array.isArray(userIds)) { res.status(400).json({ error: "userIds required" }); return; }
    const now = Date.now();
    const presence: Record<string, boolean> = {};
    userIds.forEach((id: string) => {
        const last = onlineUsers.get(id);
        presence[id] = last !== undefined && (now - last) < 35000; // 35s threshold
    });
    res.status(200).json({ presence });
};

export const initiateSync = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const proposerId = req.user?.id;
        const { receiverId, skillsToLearn } = req.body;

        let receiverSkillIds = null;
        if (skillsToLearn && Array.isArray(skillsToLearn) && skillsToLearn.length > 0) {
            const skills = await prisma.skill.findMany({
                where: { name: { in: skillsToLearn } }
            });
            receiverSkillIds = skills.map(s => s.id).join(',');
        }
        if (!proposerId || !receiverId) { res.status(400).json({ error: "Participants not identified" }); return; }

        // Removed barrier: Unlimited pending requests

        let swap = await prisma.swap.findFirst({
            where: {
                OR: [
                    { proposerId, receiverId },
                    { proposerId: receiverId, receiverId: proposerId }
                ]
            }
        });

        if (!swap) {
            swap = await prisma.swap.create({
                data: { proposerId, receiverId, status: "PENDING", receiverSkillId: receiverSkillIds }
            });
            // Award XP for initiating a swap chat
            await prisma.user.update({ where: { id: proposerId }, data: { xp: { increment: 50 } } });
            await prisma.chatMessage.create({
                data: {
                    swapId: swap.id,
                    senderId: "SYSTEM",
                    content: "Swap chat started — say hello and introduce yourself!",
                    type: "TEXT"
                }
            });
        } else if (swap.status === "ACCEPTED" || swap.status === "COMPLETED") {
            // Re-initiate swap using existing channel
            swap = await prisma.swap.update({
                where: { id: swap.id },
                data: { proposerId, receiverId, status: "PENDING", receiverSkillId: receiverSkillIds }
            });
            await prisma.chatMessage.create({
                data: {
                    swapId: swap.id,
                    senderId: "SYSTEM",
                    content: "A new swap has been requested!",
                    type: "TEXT"
                }
            });
        }

        res.status(200).json({ swapId: swap.id });
    } catch (error) {
        res.status(500).json({ error: "Failed to initiate sync" });
    }
};

export const getConversations = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }

        const swaps = await prisma.swap.findMany({
            where: { OR: [{ proposerId: userId }, { receiverId: userId }] },
            include: {
                proposer: { select: { id: true, name: true, avatarUrl: true, headline: true, lastActiveAt: true } },
                receiver: { select: { id: true, name: true, avatarUrl: true, headline: true, lastActiveAt: true } },
                messages: { orderBy: { createdAt: 'desc' }, take: 5 },
                _count: {
                    select: {
                        messages: { where: { senderId: { not: userId }, isRead: false } }
                    }
                }
            },
            orderBy: { updatedAt: 'desc' },
            take: 50
        });

        const formattedConversations = swaps.map(s => {
            const partner = s.proposerId === userId ? s.receiver : s.proposer;
            const isOnline = isUserRecentlyOnline(partner.id, partner.lastActiveAt);

            const validMessages = s.messages.filter(
                m => !m.senderId.startsWith("SYSTEM_WARNING") && !m.isRevoked
            );
            const latest = validMessages[0];
            const preview =
                latest?.type === "IMAGE"
                    ? "📷 Photo"
                    : latest?.type === "CONTACT_SHARE"
                        ? "📇 Shared contact info"
                        : latest?.content || "Tap to start chatting";

            return {
                swapId: s.id,
                partnerId: partner.id,
                partnerName: partner.name,
                partnerAvatar: partner.avatarUrl,
                partnerHeadline: partner.headline,
                lastActiveAt: partner.lastActiveAt,
                lastMessage: preview,
                status: s.status,
                updatedAt: s.updatedAt,
                isOnline,
                isProposer: s.proposerId === userId,
                unreadCount: s._count?.messages || 0
            };
        });

        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.status(200).json({ conversations: formattedConversations });
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch conversations" });
    }
};

export const getMessages = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const swapId = req.params.swapId as string;
        const userId = req.user?.id;
        if (!swapId || !userId) { res.status(400).json({ error: "Invalid request" }); return; }

        const swap = await prisma.swap.findUnique({
            where: { id: swapId },
            include: {
                proposer: { select: { id: true, name: true, avatarUrl: true, bio: true, headline: true, lastActiveAt: true } },
                receiver: { select: { id: true, name: true, avatarUrl: true, bio: true, headline: true, lastActiveAt: true } }
            }
        });

        if (!swap) { res.status(404).json({ error: "Swap not found" }); return; }
        if (swap.proposerId !== userId && swap.receiverId !== userId) {
            res.status(403).json({ error: "Unauthorized" }); return;
        }

        // Mark unread messages from the partner as read
        await prisma.chatMessage.updateMany({
            where: { swapId, senderId: { not: userId }, isRead: false },
            data: { isRead: true }
        });

        const activeMessages = await prisma.chatMessage.findMany({
            where: { swapId },
            orderBy: { createdAt: 'asc' }
        });
        
        let messages = activeMessages;
        if (swap.archivedChat) {
            try {
                const archivedMessages = JSON.parse(swap.archivedChat);
                messages = [...archivedMessages, ...activeMessages];
            } catch (e) {
                console.error("Failed to parse archived chat for swap", swapId);
            }
        }

        const partner = swap.proposerId === userId ? swap.receiver : swap.proposer;
        const isOnline = isUserRecentlyOnline(partner.id, partner.lastActiveAt);

        const scrubbedMessages = messages
            .filter(msg => !msg.senderId?.startsWith("SYSTEM_WARNING"))
            .map(msg => {
                if (msg.isRevoked) {
                    return { ...msg, details: null, content: "Message deleted." };
                }
                let parsedDetails = msg.details;
                try {
                    if (typeof msg.details === 'string') parsedDetails = JSON.parse(msg.details);
                } catch { /* leave as-is */ }
                return { ...msg, details: parsedDetails };
            });

        res.status(200).json({ messages: scrubbedMessages, partner: { ...partner, isOnline }, status: swap.status, isProposer: swap.proposerId === userId });
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch messages" });
    }
};

export const sendMessage = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const senderId = req.user?.id;
        const { swapId, content, type, details } = req.body;
        if (!senderId || !swapId) { res.status(400).json({ error: "Missing parameters" }); return; }

        const swap = await prisma.swap.findUnique({ where: { id: swapId } });
        if (!swap) { res.status(404).json({ error: "Swap not found" }); return; }
        if (swap.proposerId !== senderId && swap.receiverId !== senderId) {
            res.status(403).json({ error: "Unauthorized" }); return;
        }

        const defaultContent =
            type === "IMAGE"
                ? "📷 Photo"
                : type === "CONTACT_SHARE"
                    ? "Contact info shared"
                    : "Link shared";

        const message = await prisma.chatMessage.create({
            data: {
                swapId,
                senderId,
                content: content || defaultContent,
                type: type || "TEXT",
                details: details ? JSON.stringify(details) : undefined
            }
        });
        await prisma.swap.update({ where: { id: swapId }, data: { updatedAt: new Date() } });

        let parsedDetails = message.details;
        try {
            if (typeof message.details === 'string') parsedDetails = JSON.parse(message.details);
        } catch { /* ignore */ }

        // Respond immediately so messaging feels instant; handle notifications & web-push asynchronously
        res.status(201).json({ message: { ...message, details: parsedDetails } });

        if (type !== "SYSTEM") {
            const partnerId = swap.proposerId === senderId ? swap.receiverId : swap.proposerId;
            void (async () => {
                try {
                    await prisma.notification.create({
                        data: {
                            userId: partnerId,
                            title: "New Message",
                            message: type === "IMAGE" ? "Sent you a photo" : `You received a new message.`,
                            type: "NEW_MESSAGE",
                            link: "/feed"
                        }
                    });

                    const partner = await prisma.user.findUnique({
                        where: { id: partnerId },
                        select: { pushSubscription: true, name: true }
                    });

                    if (partner?.pushSubscription) {
                        const sender = await prisma.user.findUnique({ where: { id: senderId }, select: { name: true }});
                        const pushRes = await sendWebPush(partner.pushSubscription, {
                            title: `New Message from ${sender?.name || 'Someone'}`,
                            body: type === "TEXT" ? content : type === "IMAGE" ? "📷 Shared a photo" : "Shared contact info with you",
                            url: "https://swapifhy.com/feed"
                        });

                        if (pushRes === 'EXPIRED') {
                            await prisma.user.update({
                                where: { id: partnerId },
                                data: { pushSubscription: null as any }
                            });
                        }
                    }
                } catch (bgErr) {
                    console.error("Async chat notification error:", bgErr);
                }
            })();
        }
    } catch (error) {
        res.status(500).json({ error: "Failed to send message" });
    }
};

export const reactToMessage = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        const messageId = req.params.messageId as string;
        const { emoji } = req.body;
        if (!userId || !messageId || !emoji || typeof emoji !== "string") {
            res.status(400).json({ error: "Invalid reaction payload" });
            return;
        }

        const msg = await prisma.chatMessage.findUnique({
            where: { id: messageId },
            include: { swap: { select: { proposerId: true, receiverId: true } } }
        });
        if (!msg || (msg.swap.proposerId !== userId && msg.swap.receiverId !== userId)) {
            res.status(403).json({ error: "Unauthorized" });
            return;
        }

        let detailsObj: Record<string, any> = {};
        try {
            detailsObj = typeof msg.details === 'string' ? JSON.parse(msg.details) : (msg.details || {});
        } catch {
            detailsObj = {};
        }

        const reactions: Record<string, string[]> = detailsObj.reactions && typeof detailsObj.reactions === 'object'
            ? { ...detailsObj.reactions }
            : {};
        const usersForEmoji = Array.isArray(reactions[emoji]) ? reactions[emoji] : [];

        if (usersForEmoji.includes(userId)) {
            const filtered = usersForEmoji.filter(id => id !== userId);
            if (filtered.length > 0) reactions[emoji] = filtered;
            else delete reactions[emoji];
        } else {
            reactions[emoji] = [...usersForEmoji, userId];
        }

        detailsObj.reactions = reactions;
        await prisma.chatMessage.update({
            where: { id: messageId },
            data: { details: JSON.stringify(detailsObj) }
        });

        res.status(200).json({ success: true, reactions });
    } catch (error) {
        res.status(500).json({ error: "Failed to update reaction" });
    }
};

export const revokeMessage = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const senderId = req.user?.id;
        const messageId = req.params.messageId as string;
        if (!senderId || !messageId) { res.status(400).json({ error: "Invalid request" }); return; }

        const message = await prisma.chatMessage.findUnique({ where: { id: messageId } });
        if (!message || message.senderId !== senderId) {
            res.status(403).json({ error: "Unauthorized" }); return;
        }

        await prisma.chatMessage.update({
            where: { id: messageId },
            // ✅ Use null not undefined — Prisma requires null to clear a field
            data: { isRevoked: true, details: null }
        });

        res.status(200).json({ success: true });
    } catch (error) {
        res.status(500).json({ error: "Failed to revoke message" });
    }
};


export const revokeSwap = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        const swapId = req.params.swapId as string;
        if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }

        const swap = await prisma.swap.findUnique({ where: { id: swapId } });
        if (!swap || (swap.proposerId !== userId && swap.receiverId !== userId) || swap.status !== "PENDING") {
            res.status(400).json({ error: "Invalid swap request to remove" });
            return;
        }

        // Delete the swap (cascade deletes messages)
        await prisma.swap.delete({ where: { id: swapId } });

        // Clamp XP so it never drops below 0
        const proposer = await prisma.user.findUnique({
            where: { id: swap.proposerId },
            select: { xp: true }
        });
        if (proposer) {
            await prisma.user.update({
                where: { id: swap.proposerId },
                data: { xp: Math.max(0, proposer.xp - 50) }
            });
        }

        res.status(200).json({ success: true, swapId });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Failed to remove swap" });
    }
};
