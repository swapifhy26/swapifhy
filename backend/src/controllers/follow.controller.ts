import prisma from '../prisma';
import { Response } from 'express';

import { AuthRequest } from '../middleware/auth.middleware';



export const followUser = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const followerId = req.user?.id;
        const { followingId } = req.body;

        if (!followerId || !followingId) {
            res.status(400).json({ error: "Identity mismatch or target unspecified" });
            return;
        }

        if (followerId === followingId) {
            res.status(400).json({ error: "Self-sync not supported" });
            return;
        }

        await prisma.follow.upsert({
            where: {
                followerId_followingId: { followerId, followingId }
            },
            update: {},
            create: { followerId, followingId }
        });

        res.status(200).json({ message: "Network handshake established" });
    } catch (error) {
        console.error("Follow Error:", error);
        res.status(500).json({ error: "Failed to establish follow handshake" });
    }
};

export const unfollowUser = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const followerId = req.user?.id;
        const { followingId } = req.body;

        if (!followerId || !followingId) {
            res.status(400).json({ error: "Identity mismatch or target unspecified" });
            return;
        }

        await prisma.follow.deleteMany({
            where: { followerId, followingId }
        });

        res.status(200).json({ message: "Network connection severed" });
    } catch (error) {
        console.error("Unfollow Error:", error);
        res.status(500).json({ error: "Failed to sever follow bridge" });
    }
};

const NETWORK_USER_SELECT = {
    id: true,
    name: true,
    headline: true,
    location: true,
    bio: true,
    avatarUrl: true,
    coverTheme: true,
    coverImageUrl: true,
    reputation: true,
    xp: true,
    currentStreak: true,
    lastActiveAt: true,
    skillsTeaching: { include: { skill: true } },
    skillsLearning: { include: { skill: true } }
};

const formatNetworkNode = (user: any, extra: Record<string, any> = {}) => {
    const isOnline = user.lastActiveAt ? Date.now() - new Date(user.lastActiveAt).getTime() < 120000 : false;
    return {
        id: user.id,
        name: user.name,
        headline: user.headline,
        location: user.location,
        bio: user.bio,
        avatarUrl: user.avatarUrl,
        coverTheme: user.coverTheme,
        coverImageUrl: user.coverImageUrl,
        reputation: user.reputation,
        xp: user.xp,
        currentStreak: user.currentStreak,
        lastActiveAt: user.lastActiveAt,
        isOnline,
        teaching: (user.skillsTeaching || []).map((st: any) => st.skill.name),
        learning: (user.skillsLearning || []).map((sl: any) => sl.skill.name),
        ...extra
    };
};

export const getFollowers = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            res.status(401).json({ error: "Unauthorized" });
            return;
        }

        const [followers, myFollowingIds] = await Promise.all([
            prisma.follow.findMany({
                where: { followingId: userId },
                orderBy: { createdAt: 'desc' },
                select: {
                    follower: { select: NETWORK_USER_SELECT }
                }
            }),
            prisma.follow.findMany({
                where: { followerId: userId },
                select: { followingId: true }
            })
        ]);

        const followingSet = new Set(myFollowingIds.map(f => f.followingId));

        res.setHeader('Cache-Control', 'private, max-age=10, stale-while-revalidate=30');
        res.status(200).json({
            followers: followers
                .filter(f => f.follower.id !== userId)
                .map(f => formatNetworkNode(f.follower, { isFollowingBack: followingSet.has(f.follower.id) }))
        });
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch follower cloud" });
    }
};

export const getFollowing = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            res.status(401).json({ error: "Unauthorized" });
            return;
        }

        const [following, myFollowerIds] = await Promise.all([
            prisma.follow.findMany({
                where: { followerId: userId },
                orderBy: { createdAt: 'desc' },
                select: {
                    following: { select: NETWORK_USER_SELECT }
                }
            }),
            prisma.follow.findMany({
                where: { followingId: userId },
                select: { followerId: true }
            })
        ]);

        const followerSet = new Set(myFollowerIds.map(f => f.followerId));

        res.setHeader('Cache-Control', 'private, max-age=10, stale-while-revalidate=30');
        res.status(200).json({
            following: following
                .filter(f => f.following.id !== userId)
                .map(f => formatNetworkNode(f.following, { isMutual: followerSet.has(f.following.id) }))
        });
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch following cloud" });
    }
};

export const getFollowStats = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const rawUserId = req.params.userId || req.user?.id;
        const userId = Array.isArray(rawUserId) ? rawUserId[0] : rawUserId;
        
        if (!userId) {
            res.status(400).json({ error: "Target identity unspecified" });
            return;
        }

        const [followerCount, followingCount] = await Promise.all([
            prisma.follow.count({ where: { followingId: userId } }),
            prisma.follow.count({ where: { followerId: userId } })
        ]);

        res.setHeader('Cache-Control', 'private, max-age=10, stale-while-revalidate=30');
        res.status(200).json({ followerCount, followingCount });
    } catch (error) {
        res.status(500).json({ error: "Failed to calculate network telemetry" });
    }
};

export const getNetworkOverview = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            res.status(401).json({ error: "Unauthorized" });
            return;
        }

        const [me, myFollowingRows, myFollowerRows, incomingSwaps] = await Promise.all([
            prisma.user.findUnique({
                where: { id: userId },
                select: {
                    skillsTeaching: { select: { skillId: true, skill: { select: { name: true } } } },
                    skillsLearning: { select: { skillId: true, skill: { select: { name: true } } } }
                }
            }),
            prisma.follow.findMany({ where: { followerId: userId }, select: { followingId: true } }),
            prisma.follow.findMany({ where: { followingId: userId }, select: { followerId: true } }),
            prisma.swap.findMany({
                where: { receiverId: userId, status: "PENDING" },
                orderBy: { createdAt: 'desc' },
                take: 10,
                include: {
                    proposer: { select: NETWORK_USER_SELECT }
                }
            })
        ]);

        const followingIds = myFollowingRows.map(f => f.followingId);
        const followerIds = myFollowerRows.map(f => f.followerId);
        const followerSet = new Set(followerIds);
        const mutualCount = followingIds.filter(id => followerSet.has(id)).length;

        const myTeachIds = new Set((me?.skillsTeaching || []).map(s => s.skillId));
        const myLearnIds = new Set((me?.skillsLearning || []).map(s => s.skillId));

        // LinkedIn-style "People You May Know" excluding self, already-following, banned & official system account
        const candidates = await prisma.user.findMany({
            where: {
                id: { notIn: [userId, ...followingIds] },
                email: { not: "swapifhy.official@gmail.com" },
                isBanned: false,
                privacy: "PUBLIC"
            },
            select: NETWORK_USER_SELECT,
            orderBy: [
                { lastActiveAt: 'desc' },
                { xp: 'desc' },
                { reputation: 'desc' }
            ],
            take: 36
        });

        const peopleYouMayKnow = candidates
            .map(c => {
                const overlapLearn = c.skillsTeaching.filter(st => myLearnIds.has(st.skillId)).map(st => st.skill.name);
                const overlapTeach = c.skillsLearning.filter(sl => myTeachIds.has(sl.skillId)).map(sl => sl.skill.name);
                const sharedCount = overlapLearn.length + overlapTeach.length;
                const followsMe = followerSet.has(c.id);
                const richness =
                    sharedCount * 25 +
                    (followsMe ? 20 : 0) +
                    (c.avatarUrl ? 12 : 0) +
                    (c.headline ? 10 : 0) +
                    (c.bio && !/^bio pending/i.test(c.bio) ? 10 : 0) +
                    Math.min(15, Math.floor((c.xp || 0) / 50));

                const reason =
                    overlapLearn.length > 0 && overlapTeach.length > 0
                        ? `Mutual skill swap in ${overlapLearn[0]}`
                        : overlapLearn.length > 0
                            ? `Teaches ${overlapLearn[0]}`
                            : overlapTeach.length > 0
                                ? `Learning ${overlapTeach[0]}`
                                : followsMe
                                    ? "Follows you"
                                    : c.skillsTeaching.length > 0
                                        ? `Active ${c.skillsTeaching[0].skill.name} mentor`
                                        : "Active Swapifhy peer";

                return {
                    ...formatNetworkNode(c, { followsMe, sharedCount, reason }),
                    _rank: richness
                };
            })
            .sort((a, b) => b._rank - a._rank)
            .slice(0, 12)
            .map(({ _rank, ...rest }) => rest);

        res.setHeader('Cache-Control', 'private, max-age=10, stale-while-revalidate=30');
        res.status(200).json({
            stats: {
                followerCount: followerIds.length,
                followingCount: followingIds.length,
                mutualCount,
                pendingInvitesCount: incomingSwaps.length
            },
            pendingSwapInvites: incomingSwaps.map(inv => ({
                swapId: inv.id,
                createdAt: inv.createdAt,
                proposer: formatNetworkNode(inv.proposer)
            })),
            peopleYouMayKnow
        });
    } catch (error) {
        console.error("Network Overview Error:", error);
        res.status(500).json({ error: "Failed to load network overview" });
    }
};
