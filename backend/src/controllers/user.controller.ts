import prisma from '../prisma';
import { Response } from 'express';

import bcrypt from 'bcryptjs';
import { AuthRequest } from '../middleware/auth.middleware';



async function getSwapStats(userId: string) {
    const [totalSwapsCount, completedSwapsCount, taughtClasses, learnedClasses, ratings, followersCount, followingCount] = await Promise.all([
        prisma.swap.count({
            where: { OR: [{ proposerId: userId }, { receiverId: userId }], status: { in: ["ACCEPTED", "COMPLETED"] } }
        }),
        prisma.swap.count({
            where: { OR: [{ proposerId: userId }, { receiverId: userId }], status: "COMPLETED" }
        }),
        prisma.mentorshipClass.aggregate({
            where: { mentorship: { teacherId: userId }, isCompleted: true },
            _sum: { durationMinutes: true }
        }),
        prisma.mentorshipClass.aggregate({
            where: { mentorship: { studentId: userId }, isCompleted: true },
            _sum: { durationMinutes: true }
        }),
        prisma.mentorshipRating.aggregate({
            where: { mentorship: { teacherId: userId } },
            _avg: { rating: true }
        }),
        prisma.follow.count({ where: { followingId: userId } }),
        prisma.follow.count({ where: { followerId: userId } })
    ]);

    return {
        totalSwaps: totalSwapsCount,
        completedSwaps: completedSwapsCount,
        hoursTaught: Math.round((taughtClasses._sum.durationMinutes || 0) / 60 * 10) / 10,
        hoursLearned: Math.round((learnedClasses._sum.durationMinutes || 0) / 60 * 10) / 10,
        avgRating: ratings._avg.rating ? Math.round(ratings._avg.rating * 10) / 10 : 0,
        followersCount,
        followingCount
    };
}

export const getProfile = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            res.status(401).json({ error: "Unauthorized" });
            return;
        }

        const [user, stats] = await Promise.all([
            prisma.user.findUnique({
                where: { id: userId },
                include: {
                    skillsTeaching: { include: { skill: true } },
                    skillsLearning: { include: { skill: true } }
                }
            }),
            getSwapStats(userId)
        ]);

        if (!user) {
            res.status(404).json({ error: "User not found" });
            return;
        }

        res.setHeader('Cache-Control', 'private, max-age=10, stale-while-revalidate=30');
        res.status(200).json({
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                headline: user.headline,
                location: user.location,
                bio: user.bio,
                hobbies: user.hobbies,
                avatarUrl: user.avatarUrl,
                coverTheme: user.coverTheme,
                coverImageUrl: user.coverImageUrl,
                profileViews: user.profileViews,
                reputation: user.reputation,
                
                xp: user.xp,
                currentStreak: user.currentStreak,
                highestStreak: user.highestStreak,
                lastStreakDate: user.lastStreakDate,
                ...stats,

                // PROFESSIONAL FOOTPRINT (PII)
                phoneNumber: user.phoneNumber,
                github: user.github,
                linkedin: user.linkedin,
                instagram: user.instagram,
                otherLink: user.otherLink,
                privacy: user.privacy,
                teachSkills: user.skillsTeaching.map(st => ({ name: st.skill.name })),
                learnSkills: user.skillsLearning.map(sl => ({ name: sl.skill.name }))
            }
        });
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch profile" });
    }
};

export const updateProfile = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            res.status(401).json({ error: "Unauthorized" });
            return;
        }

        const {
            name, headline, location, bio, hobbies, avatarUrl,
            coverTheme, coverImageUrl, teach, learn,
            phoneNumber, github, linkedin, instagram, otherLink, privacy
        } = req.body;

        // 1. Update basic user info & Professional Footprint
        await prisma.user.update({
            where: { id: userId },
            data: { 
                ...(name !== undefined && { name }),
                ...(headline !== undefined && { headline }),
                ...(location !== undefined && { location }),
                ...(bio !== undefined && { bio }),
                ...(hobbies !== undefined && { hobbies }),
                ...(avatarUrl !== undefined && { avatarUrl }),
                ...(coverTheme !== undefined && { coverTheme }),
                ...(coverImageUrl !== undefined && { coverImageUrl }),
                ...(phoneNumber !== undefined && { phoneNumber }),
                ...(github !== undefined && { github }),
                ...(linkedin !== undefined && { linkedin }),
                ...(instagram !== undefined && { instagram }),
                ...(otherLink !== undefined && { otherLink }),
                ...(privacy !== undefined && { privacy })
            }
        });

        // Helper function to process comma-separated skills
        const processSkills = async (skillsString: string, type: 'TEACH' | 'LEARN') => {
            if (skillsString === undefined) return;
            const skillNames = skillsString.split(',').map(s => s.trim().toLowerCase()).filter(s => s !== "");

            // Clear existing skills for this type
            if (type === 'TEACH') {
                await prisma.skillTeaching.deleteMany({ where: { userId } });
            } else {
                await prisma.skillLearning.deleteMany({ where: { userId } });
            }

            for (const name of skillNames) {
                // Upsert the generic Skill record
                const skill = await prisma.skill.upsert({
                    where: { name },
                    update: {},
                    create: { name, category: "General" }
                });

                // Link the skill to the User
                if (type === 'TEACH') {
                    await prisma.skillTeaching.create({
                        data: { userId, skillId: skill.id, level: "Intermediate" }
                    });
                } else {
                    await prisma.skillLearning.create({
                        data: { userId, skillId: skill.id }
                    });
                }
            }
        };

        // 2. Process Skills (Ensuring we can clear them)
        if (teach !== undefined) await processSkills(teach, 'TEACH');
        if (learn !== undefined) await processSkills(learn, 'LEARN');

        const updatedUser = await prisma.user.findUnique({
            where: { id: userId },
            include: {
                skillsTeaching: { include: { skill: true } },
                skillsLearning: { include: { skill: true } }
            }
        });

        res.status(200).json({
            message: "Profile footprint synchronized successfully",
            user: {
                name: updatedUser?.name,
                headline: updatedUser?.headline,
                location: updatedUser?.location,
                bio: updatedUser?.bio,
                hobbies: updatedUser?.hobbies,
                avatarUrl: updatedUser?.avatarUrl,
                coverTheme: updatedUser?.coverTheme,
                coverImageUrl: updatedUser?.coverImageUrl,
                phoneNumber: updatedUser?.phoneNumber,
                github: updatedUser?.github,
                linkedin: updatedUser?.linkedin,
                instagram: updatedUser?.instagram,
                privacy: updatedUser?.privacy,
                otherLink: updatedUser?.otherLink,
                teachSkills: updatedUser?.skillsTeaching.map(st => ({ name: st.skill.name })),
                learnSkills: updatedUser?.skillsLearning.map(sl => ({ name: sl.skill.name }))
            }
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to update profile heartbeat" });
    }
};

export const changePassword = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            res.status(401).json({ error: "Unauthorized" });
            return;
        }

        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            res.status(400).json({ error: "Current and new password are required" });
            return;
        }

        if (newPassword.length < 8) {
            res.status(400).json({ error: "New password must be at least 8 characters" });
            return;
        }

        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (!user) {
            res.status(404).json({ error: "User not found" });
            return;
        }

        const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!isValid) {
            res.status(401).json({ error: "Current password is incorrect" });
            return;
        }

        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(newPassword, salt);

        await prisma.user.update({
            where: { id: userId },
            data: { passwordHash }
        });

        res.status(200).json({ message: "Password updated successfully" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to update password" });
    }
};


export const markStreak = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }

        const user = await prisma.user.findUnique({ where: { id: userId }});
        if (!user) { res.status(404).json({ error: "User not found" }); return; }

        const { timezoneOffset } = req.body;
        const tzOffsetMs = (timezoneOffset || 0) * 60 * 1000;
        
        // Shift time by user's timezone to get local date strings via ISO
        const localNow = new Date(Date.now() - tzOffsetMs);
        const todayStr = localNow.toISOString().split('T')[0];
        
        let { currentStreak, highestStreak, lastStreakDate } = user;
        const lastLocal = lastStreakDate ? new Date(lastStreakDate.getTime() - tzOffsetMs) : null;
        const lastStr = lastLocal ? lastLocal.toISOString().split('T')[0] : null;

        if (lastStr === todayStr) {
            res.status(400).json({ error: "Streak already marked for today!" });
            return;
        }

        const localYesterday = new Date(localNow.getTime() - 24 * 60 * 60 * 1000);
        const yesterdayStr = localYesterday.toISOString().split('T')[0];

        if (lastStr === yesterdayStr) {
            currentStreak += 1;
        } else {
            currentStreak = 1;
        }

        if (currentStreak > highestStreak) highestStreak = currentStreak;

        const now = new Date();
        const xpAwarded = 25;
        const updatedUser = await prisma.user.update({
            where: { id: userId },
            data: {
                currentStreak,
                highestStreak,
                lastStreakDate: now,
                xp: { increment: xpAwarded }
            },
            select: {
                currentStreak: true,
                highestStreak: true,
                lastStreakDate: true,
                xp: true
            }
        });

        res.status(200).json({
            currentStreak: updatedUser.currentStreak,
            highestStreak: updatedUser.highestStreak,
            lastStreakDate: updatedUser.lastStreakDate,
            xp: updatedUser.xp,
            xpAwarded
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Failed to mark streak" });
    }
};

import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config/env';

export const submitTicket = async (req: any, res: any): Promise<void> => {
    try {
        let userId = null;
        
        // Try to optionally extract the user ID if they happen to be logged in
        const authHeader = req.headers['authorization'];
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.split(' ')[1];
            try {
                const decoded = jwt.verify(token, JWT_SECRET) as any;
                userId = decoded.id;
            } catch(e) {}
        }

        const { ticketId, type, category, content, email } = req.body;

        const ticket = await prisma.supportTicket.create({
            data: {
                ticketId,
                type,
                category,
                content,
                email: email || null,
                userId: userId || null
            }
        });

        res.status(201).json(ticket);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Failed to create ticket" });
    }
};


export const savePushSubscription = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user!.id;
        const { subscription } = req.body;
        
        if (!subscription) {
            res.status(400).json({ error: "Missing subscription object" });
            return;
        }
        
        await prisma.user.update({
            where: { id: userId },
            data: { pushSubscription: subscription }
        });
        
        res.status(200).json({ success: true, message: "Push subscription saved." });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Failed to save push subscription" });
    }
};

export const deleteAccount = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            res.status(401).json({ error: "Unauthorized" });
            return;
        }

        await prisma.$transaction(async (tx) => {
            await tx.swap.deleteMany({
                where: { OR: [{ proposerId: userId }, { receiverId: userId }] }
            });
            await tx.mentorship.deleteMany({
                where: { OR: [{ teacherId: userId }, { studentId: userId }] }
            });
            await tx.user.delete({
                where: { id: userId }
            });
        });

        res.status(200).json({ success: true, message: "Account deleted successfully." });
    } catch (err) {
        console.error("Delete Account Error:", err);
        res.status(500).json({ error: "Failed to delete account. Please try again." });
    }
};

export const getUserAnalytics = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            res.status(401).json({ error: "Unauthorized" });
            return;
        }

        const [user, swapStats, myPosts, likedRows, myComments, mySwaps, myMentorships, myTeachIds, myLearnIds] = await Promise.all([
            prisma.user.findUnique({
                where: { id: userId },
                select: {
                    id: true,
                    profileViews: true,
                    xp: true,
                    reputation: true,
                    currentStreak: true,
                    highestStreak: true,
                    skillsTeaching: { select: { skillId: true } },
                    skillsLearning: { select: { skillId: true } }
                }
            }),
            getSwapStats(userId),
            prisma.post.findMany({
                where: { userId, isArchived: false },
                orderBy: { createdAt: 'desc' },
                take: 25,
                include: {
                    _count: { select: { likes: true, comments: true } }
                }
            }),
            prisma.like.findMany({
                where: { userId },
                orderBy: { createdAt: 'desc' },
                take: 25,
                include: {
                    post: {
                        select: {
                            id: true,
                            content: true,
                            type: true,
                            mediaUrl: true,
                            createdAt: true,
                            user: { select: { id: true, name: true, avatarUrl: true, headline: true } }
                        }
                    }
                }
            }),
            prisma.comment.findMany({
                where: { userId },
                orderBy: { createdAt: 'desc' },
                take: 25,
                include: {
                    post: {
                        select: {
                            id: true,
                            content: true,
                            type: true,
                            user: { select: { id: true, name: true } }
                        }
                    }
                }
            }),
            prisma.swap.findMany({
                where: { OR: [{ proposerId: userId }, { receiverId: userId }] },
                orderBy: { updatedAt: 'desc' },
                take: 25,
                include: {
                    proposer: { select: { id: true, name: true, avatarUrl: true, headline: true } },
                    receiver: { select: { id: true, name: true, avatarUrl: true, headline: true } }
                }
            }),
            prisma.mentorship.findMany({
                where: { OR: [{ teacherId: userId }, { studentId: userId }] },
                orderBy: { updatedAt: 'desc' },
                take: 25,
                include: {
                    skill: { select: { name: true, category: true } },
                    teacher: { select: { id: true, name: true, avatarUrl: true } },
                    student: { select: { id: true, name: true, avatarUrl: true } },
                    classes: { where: { isCompleted: true }, select: { durationMinutes: true } },
                    ratings: { select: { rating: true } }
                }
            }),
            prisma.skillTeaching.findMany({ where: { userId }, select: { skillId: true } }),
            prisma.skillLearning.findMany({ where: { userId }, select: { skillId: true } })
        ]);

        if (!user) {
            res.status(404).json({ error: "User not found" });
            return;
        }

        const teachSet = myTeachIds.map(s => s.skillId);
        const learnSet = myLearnIds.map(s => s.skillId);
        const matchingPeersCount = (teachSet.length > 0 || learnSet.length > 0)
            ? await prisma.user.count({
                where: {
                    id: { not: userId },
                    privacy: "PUBLIC",
                    OR: [
                        ...(learnSet.length > 0 ? [{ skillsTeaching: { some: { skillId: { in: learnSet } } } }] : []),
                        ...(teachSet.length > 0 ? [{ skillsLearning: { some: { skillId: { in: teachSet } } } }] : [])
                    ]
                }
            })
            : 0;

        const postImpressions = myPosts.reduce((sum, p) => sum + (p.views || 0), 0);
        const totalLikesReceived = myPosts.reduce((sum, p) => sum + (p._count?.likes || 0), 0);
        const totalCommentsReceived = myPosts.reduce((sum, p) => sum + (p._count?.comments || 0), 0);
        const totalRepostsReceived = myPosts.reduce((sum, p) => sum + (p.repostCount || 0), 0);

        // Build 7-day activity histogram from real timestamps
        const days = Array.from({ length: 7 }, (_, i) => {
            const d = new Date(Date.now() - (6 - i) * 86400000);
            return {
                key: d.toISOString().slice(0, 10),
                label: d.toLocaleDateString('en-US', { weekday: 'short' }),
                actions: 0
            };
        });
        const dayIndex = new Map(days.map((d, idx) => [d.key, idx]));
        const recordTs = (dt: Date) => {
            const idx = dayIndex.get(new Date(dt).toISOString().slice(0, 10));
            if (idx !== undefined) days[idx].actions += 1;
        };
        myPosts.forEach(p => recordTs(p.createdAt));
        myComments.forEach(c => recordTs(c.createdAt));
        likedRows.forEach(l => recordTs(l.createdAt));
        mySwaps.forEach(s => recordTs(s.updatedAt));

        // Format combined swap history with skill lookup
        const allSkills = await prisma.skill.findMany({ select: { id: true, name: true } });
        const skillNameMap = new Map(allSkills.map(s => [s.id, s.name]));

        const swapHistory = mySwaps.map(s => {
            const isUserProposer = s.proposerId === userId;
            const partner = isUserProposer ? s.receiver : s.proposer;
            const relatedMentorships = myMentorships.filter(m => m.swapId === s.id);
            const totalMinutes = relatedMentorships.reduce(
                (acc, m) => acc + m.classes.reduce((cAcc, c) => cAcc + (c.durationMinutes || 0), 0),
                0
            );
            const resolvedSkills = [
                ...(s.proposerSkillId ? s.proposerSkillId.split(',').map(id => skillNameMap.get(id.trim())).filter(Boolean) : []),
                ...(s.receiverSkillId ? s.receiverSkillId.split(',').map(id => skillNameMap.get(id.trim())).filter(Boolean) : []),
                ...relatedMentorships.map(m => m.skill?.name).filter(Boolean)
            ];
            return {
                id: s.id,
                partnerId: partner.id,
                partnerName: partner.name,
                partnerAvatar: partner.avatarUrl,
                partnerHeadline: partner.headline,
                status: s.status,
                skills: Array.from(new Set(resolvedSkills)),
                hoursLogged: Math.round((totalMinutes / 60) * 10) / 10,
                role: isUserProposer ? "PROPOSED" : "RECEIVED",
                date: s.updatedAt
            };
        });

        res.status(200).json({
            analytics: {
                profileViews: user.profileViews,
                postImpressions,
                matchingPeersCount,
                totalPosts: myPosts.length,
                totalLikesReceived,
                totalCommentsReceived,
                totalRepostsReceived,
                totalLikesGiven: likedRows.length,
                totalCommentsGiven: myComments.length,
                xp: user.xp,
                reputation: user.reputation,
                currentStreak: user.currentStreak,
                highestStreak: user.highestStreak,
                ...swapStats,
                weeklyActivity: days
            },
            activity: {
                myPosts,
                likedPosts: likedRows.filter(l => l.post).map(l => ({
                    likedAt: l.createdAt,
                    ...l.post
                })),
                myComments,
                swapHistory
            }
        });
    } catch (error) {
        console.error("Analytics Error:", error);
        res.status(500).json({ error: "Failed to load user analytics" });
    }
};

export const getPublicProfile = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const visitorId = req.user?.id;
        const targetId = req.params.id as string;
        const isPreviewMode = req.query.preview === "1";

        if (!visitorId) {
            res.status(401).json({ error: "Unauthorized" });
            return;
        }

        const targetUser = await prisma.user.findUnique({
            where: { id: targetId },
            include: {
                skillsTeaching: { include: { skill: true } },
                skillsLearning: { include: { skill: true } }
            }
        });

        if (!targetUser) {
            res.status(404).json({ error: "Profile not found" });
            return;
        }

        const isOwner = visitorId === targetId;

        // Increment genuine visitor views when another member views this profile
        if (!isOwner && !isPreviewMode) {
            prisma.user.update({
                where: { id: targetId },
                data: { profileViews: { increment: 1 } }
            }).catch(() => {});
        }

        const [followRecord, swapRecord, swapStats, posts, comments, likes, swaps] = await Promise.all([
            prisma.follow.findUnique({
                where: { followerId_followingId: { followerId: visitorId, followingId: targetId } }
            }),
            prisma.swap.findFirst({
                where: {
                    OR: [
                        { proposerId: visitorId, receiverId: targetId },
                        { proposerId: targetId, receiverId: visitorId }
                    ]
                },
                orderBy: { updatedAt: 'desc' }
            }),
            getSwapStats(targetId),
            prisma.post.findMany({
                where: { userId: targetId, isArchived: false },
                orderBy: { createdAt: 'desc' },
                take: 15,
                include: {
                    _count: { select: { likes: true, comments: true } }
                }
            }),
            prisma.comment.findMany({
                where: { userId: targetId },
                orderBy: { createdAt: 'desc' },
                take: 10,
                include: {
                    post: { select: { id: true, content: true, user: { select: { id: true, name: true } } } }
                }
            }),
            prisma.like.findMany({
                where: { userId: targetId },
                orderBy: { createdAt: 'desc' },
                take: 10,
                include: {
                    post: {
                        select: {
                            id: true,
                            content: true,
                            createdAt: true,
                            user: { select: { id: true, name: true, avatarUrl: true } }
                        }
                    }
                }
            }),
            prisma.swap.findMany({
                where: {
                    OR: [{ proposerId: targetId }, { receiverId: targetId }],
                    status: { in: ["ACCEPTED", "COMPLETED"] }
                },
                orderBy: { updatedAt: 'desc' },
                take: 10,
                include: {
                    proposer: { select: { id: true, name: true, avatarUrl: true } },
                    receiver: { select: { id: true, name: true, avatarUrl: true } }
                }
            })
        ]);

        const canViewDetails =
            isOwner ||
            targetUser.privacy === "PUBLIC" ||
            (targetUser.privacy === "FOLLOWERS_ONLY" && Boolean(followRecord));

        const allSkills = await prisma.skill.findMany({ select: { id: true, name: true } });
        const skillNameMap = new Map(allSkills.map(s => [s.id, s.name]));

        res.status(200).json({
            profile: {
                id: targetUser.id,
                name: targetUser.name,
                headline: targetUser.headline,
                location: targetUser.location,
                bio: canViewDetails ? targetUser.bio : "This profile is private. Connect or follow to view full details.",
                hobbies: canViewDetails ? targetUser.hobbies : null,
                avatarUrl: targetUser.avatarUrl,
                coverTheme: targetUser.coverTheme,
                coverImageUrl: targetUser.coverImageUrl,
                reputation: targetUser.reputation,
                xp: targetUser.xp,
                currentStreak: targetUser.currentStreak,
                profileViews: targetUser.profileViews + (!isOwner && !isPreviewMode ? 1 : 0),
                privacy: targetUser.privacy,
                isRestricted: !canViewDetails,
                isOwner,
                isFollowing: Boolean(followRecord),
                existingSwapId: swapRecord?.id || null,
                existingSwapStatus: swapRecord?.status || null,
                teachSkills: targetUser.skillsTeaching.map(st => ({ name: st.skill.name })),
                learnSkills: targetUser.skillsLearning.map(sl => ({ name: sl.skill.name })),
                github: canViewDetails ? targetUser.github : null,
                linkedin: canViewDetails ? targetUser.linkedin : null,
                instagram: canViewDetails ? targetUser.instagram : null,
                otherLink: canViewDetails ? targetUser.otherLink : null,
                ...swapStats
            },
            activity: canViewDetails ? {
                myPosts: posts,
                myComments: comments,
                likedPosts: likes.filter(l => l.post).map(l => ({ likedAt: l.createdAt, ...l.post })),
                swapHistory: swaps.map(s => {
                    const partner = s.proposerId === targetId ? s.receiver : s.proposer;
                    const resolvedSkills = [
                        ...(s.proposerSkillId ? s.proposerSkillId.split(',').map(id => skillNameMap.get(id.trim())).filter(Boolean) : []),
                        ...(s.receiverSkillId ? s.receiverSkillId.split(',').map(id => skillNameMap.get(id.trim())).filter(Boolean) : [])
                    ];
                    return {
                        id: s.id,
                        partnerId: partner.id,
                        partnerName: partner.name,
                        partnerAvatar: partner.avatarUrl,
                        status: s.status,
                        skills: Array.from(new Set(resolvedSkills)),
                        date: s.updatedAt
                    };
                })
            } : { myPosts: [], myComments: [], likedPosts: [], swapHistory: [] }
        });
    } catch (error) {
        console.error("Public Profile Error:", error);
        res.status(500).json({ error: "Failed to load visitor profile" });
    }
};

