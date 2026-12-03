import prisma from '../prisma';
import { Response } from 'express';

import { AuthRequest } from '../middleware/auth.middleware';



export const getExplore = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            res.status(401).json({ error: "Unauthorized" });
            return;
        }

        const users = await prisma.user.findMany({
            where: {
                id: { not: userId },
                email: { not: "swapifhy.official@gmail.com" },
                OR: [
                    { privacy: "PUBLIC" },
                    { followers: { some: { followerId: userId } } }
                ]
            },
            include: {
                skillsTeaching: { include: { skill: true } },
                skillsLearning: { include: { skill: true } },
                followers: { where: { followerId: userId } }
            },
            take: 50,
            orderBy: { createdAt: 'desc' }
        });

        const formattedUsers = users.map((user: any) => ({
            id: user.id,
            name: user.name,
            bio: user.bio,
            avatarUrl: user.avatarUrl,
            github: user.github,
            linkedin: user.linkedin,
            instagram: user.instagram,
            otherLink: user.otherLink,
            reputation: user.reputation,
            privacy: user.privacy,
            isFollowing: user.followers.length > 0,
            teaching: user.skillsTeaching.map((st: any) => st.skill.name),
            learning: user.skillsLearning.map((sl: any) => sl.skill.name),
            teachingCategories: user.skillsTeaching.map((st: any) => st.skill.category),
            learningCategories: user.skillsLearning.map((sl: any) => sl.skill.category),
            matchScore: 0,
            isPerfectMatch: false
        }));

        res.setHeader('Cache-Control', 'private, max-age=15, stale-while-revalidate=30');
        res.status(200).json({ matches: formattedUsers });
    } catch (error) {
        console.error("Explore Error:", error);
        res.status(500).json({ error: "Failed to explore identity nodes" });
    }
};

export const getMatches = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            res.status(401).json({ error: "Unauthorized" });
            return;
        }

        const currentUser = await prisma.user.findUnique({
            where: { id: userId },
            include: {
                skillsTeaching: { include: { skill: true } },
                skillsLearning: { include: { skill: true } }
            }
        });

        if (!currentUser) {
            res.status(404).json({ error: "User not found" });
            return;
        }

        const teachingSkillIds = currentUser.skillsTeaching.map(s => s.skillId);
        const learningSkillIds = currentUser.skillsLearning.map(s => s.skillId);
        const emptySkills = teachingSkillIds.length === 0 && learningSkillIds.length === 0;

        const matches = await prisma.user.findMany({
            where: {
                id: { not: userId },
                email: { not: "swapifhy.official@gmail.com" },
                isBanned: false,
                OR: [
                    { privacy: "PUBLIC" },
                    { followers: { some: { followerId: userId } } }
                ],
                ...(emptySkills ? {} : {
                    OR: [
                        { skillsTeaching: { some: { skillId: { in: learningSkillIds } } } },
                        { skillsLearning: { some: { skillId: { in: teachingSkillIds } } } }
                    ]
                })
            },
            include: {
                skillsTeaching: { include: { skill: true } },
                skillsLearning: { include: { skill: true } },
                followers: { where: { followerId: userId } },
                _count: { select: { followers: true, posts: true, swapsProposed: true, swapsReceived: true } }
            },
            take: 40
        });

        const nowMs = Date.now();
        const fiveMinMs = 5 * 60 * 1000;

        const formatMatchUser = (user: any) => {
            const theirTeachingIds = user.skillsTeaching.map((s: any) => s.skillId);
            const theirLearningIds = user.skillsLearning.map((s: any) => s.skillId);

            const matchedTeachForYou = user.skillsTeaching
                .filter((st: any) => learningSkillIds.includes(st.skillId))
                .map((st: any) => st.skill.name);
            const matchedLearnFromYou = user.skillsLearning
                .filter((sl: any) => teachingSkillIds.includes(sl.skillId))
                .map((sl: any) => sl.skill.name);

            const canTeachUs = matchedTeachForYou.length;
            const wantsToLearnFromUs = matchedLearnFromYou.length;
            const isPerfectMatch = canTeachUs > 0 && wantsToLearnFromUs > 0;

            let compatibilityPct = 0;
            if (isPerfectMatch) {
                compatibilityPct = Math.min(99, 88 + Math.min(11, (canTeachUs + wantsToLearnFromUs) * 3));
            } else if (canTeachUs > 0 || wantsToLearnFromUs > 0) {
                compatibilityPct = Math.min(89, 72 + Math.min(17, (canTeachUs + wantsToLearnFromUs) * 6));
            }

            const lastSeenMs = user.lastActiveAt ? new Date(user.lastActiveAt).getTime() : 0;
            const isOnline = lastSeenMs > 0 && (nowMs - lastSeenMs) <= fiveMinMs;

            return {
                id: user.id,
                name: user.name,
                headline: user.headline,
                location: user.location,
                bio: user.bio,
                avatarUrl: user.avatarUrl,
                coverTheme: user.coverTheme,
                coverImageUrl: user.coverImageUrl,
                github: user.github,
                linkedin: user.linkedin,
                instagram: user.instagram,
                otherLink: user.otherLink,
                reputation: user.reputation,
                xp: user.xp,
                currentStreak: user.currentStreak,
                lastActiveAt: user.lastActiveAt,
                isOnline,
                followersCount: user._count?.followers || 0,
                postsCount: user._count?.posts || 0,
                privacy: user.privacy,
                isFollowing: user.followers.length > 0,
                teaching: user.skillsTeaching.map((st: any) => st.skill.name),
                learning: user.skillsLearning.map((sl: any) => sl.skill.name),
                teachingCategories: user.skillsTeaching.map((st: any) => st.skill.category),
                learningCategories: user.skillsLearning.map((sl: any) => sl.skill.category),
                matchedTeachForYou,
                matchedLearnFromYou,
                matchScore: (canTeachUs * 12) + (wantsToLearnFromUs * 12) + (isPerfectMatch ? 25 : 0),
                compatibilityPct,
                isPerfectMatch
            };
        };

        const formattedMatches = matches.map(formatMatchUser).sort((a, b) => {
            if (b.isPerfectMatch !== a.isPerfectMatch) return Number(b.isPerfectMatch) - Number(a.isPerfectMatch);
            if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
            return (b.xp || 0) - (a.xp || 0);
        });

        const matchIds = formattedMatches.map(m => m.id);
        const recUsers = await prisma.user.findMany({
            where: {
                id: { notIn: [userId, ...matchIds] },
                email: { not: "swapifhy.official@gmail.com" },
                isBanned: false,
                privacy: "PUBLIC",
                skillsTeaching: { some: {} }
            },
            include: {
                skillsTeaching: { include: { skill: true } },
                skillsLearning: { include: { skill: true } },
                followers: { where: { followerId: userId } },
                _count: { select: { followers: true, posts: true } }
            },
            orderBy: [
                { xp: 'desc' },
                { reputation: 'desc' },
                { lastActiveAt: 'desc' }
            ],
            take: 16
        });

        const recommendations = recUsers.map(formatMatchUser);

        res.setHeader('Cache-Control', 'private, max-age=15, stale-while-revalidate=30');
        res.status(200).json({
            matches: formattedMatches,
            recommendations,
            hasSkills: !emptySkills,
            mySkills: {
                teach: currentUser.skillsTeaching.map(st => st.skill.name),
                learn: currentUser.skillsLearning.map(sl => sl.skill.name)
            }
        });
    } catch (error) {
        console.error("Match Error:", error);
        res.status(500).json({ error: "Failed to fetch matches" });
    }
};

// ✅ Returns active/all community members (excluding self & official system account) with live activity signals
export const getAllUsers = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            res.status(401).json({ error: "Unauthorized" });
            return;
        }

        const [users, activeSwapsCount] = await Promise.all([
            prisma.user.findMany({
                where: {
                    id: { not: userId },
                    email: { not: "swapifhy.official@gmail.com" },
                    isBanned: false
                },
                include: {
                    skillsTeaching: { include: { skill: true } },
                    skillsLearning: { include: { skill: true } },
                    followers: { where: { followerId: userId } },
                    _count: {
                        select: {
                            followers: true,
                            posts: true,
                            swapsProposed: true,
                            swapsReceived: true
                        }
                    }
                },
                orderBy: [
                    { lastActiveAt: 'desc' },
                    { xp: 'desc' },
                    { createdAt: 'desc' }
                ]
            }),
            prisma.swap.count({
                where: { status: { in: ["ACCEPTED", "COMPLETED"] } }
            })
        ]);

        const nowMs = Date.now();
        const fiveMinMs = 5 * 60 * 1000;
        const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

        let onlineNow = 0;
        let activeThisWeek = 0;
        const uniqueSkills = new Set<string>();

        const formatted = users.map((user: any) => {
            const lastSeenMs = user.lastActiveAt ? new Date(user.lastActiveAt).getTime() : 0;
            const createdMs = user.createdAt ? new Date(user.createdAt).getTime() : 0;
            const latestTouchMs = Math.max(lastSeenMs, createdMs);

            const isOnline = lastSeenMs > 0 && (nowMs - lastSeenMs) <= fiveMinMs;
            const isActiveRecently = latestTouchMs > 0 && (nowMs - latestTouchMs) <= sevenDaysMs;

            if (isOnline) onlineNow += 1;
            if (isActiveRecently) activeThisWeek += 1;

            const teaching = user.skillsTeaching.map((st: any) => st.skill.name);
            const learning = user.skillsLearning.map((sl: any) => sl.skill.name);
            teaching.forEach((s: string) => uniqueSkills.add(s.toLowerCase()));
            learning.forEach((s: string) => uniqueSkills.add(s.toLowerCase()));

            return {
                id: user.id,
                name: user.name,
                headline: user.headline,
                location: user.location,
                bio: user.bio,
                hobbies: user.hobbies,
                avatarUrl: user.avatarUrl,
                coverTheme: user.coverTheme,
                coverImageUrl: user.coverImageUrl,
                github: user.github,
                linkedin: user.linkedin,
                instagram: user.instagram,
                otherLink: user.otherLink,
                reputation: user.reputation,
                xp: user.xp,
                currentStreak: user.currentStreak,
                lastActiveAt: user.lastActiveAt,
                isOnline,
                isActiveRecently,
                followersCount: user._count?.followers || 0,
                postsCount: user._count?.posts || 0,
                swapsCount: (user._count?.swapsProposed || 0) + (user._count?.swapsReceived || 0),
                createdAt: user.createdAt,
                privacy: user.privacy,
                isFollowing: user.followers.length > 0,
                teaching,
                learning,
                teachingCategories: user.skillsTeaching.map((st: any) => st.skill.category),
                learningCategories: user.skillsLearning.map((sl: any) => sl.skill.category),
            };
        });

        res.setHeader('Cache-Control', 'private, max-age=15, stale-while-revalidate=30');
        res.status(200).json({
            matches: formatted,
            networkStats: {
                totalMembers: formatted.length + 1,
                onlineNow,
                activeThisWeek,
                activeSwaps: activeSwapsCount,
                uniqueSkillsCount: uniqueSkills.size
            }
        });
    } catch (error) {
        console.error("getAllUsers Error:", error);
        res.status(500).json({ error: "Failed to fetch all users" });
    }
};
