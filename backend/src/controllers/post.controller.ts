import prisma from '../prisma';
import { Response } from 'express';

import { AuthRequest } from '../middleware/auth.middleware';



export const createPost = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        const { content, type, originalPostId, mediaUrl, tags } = req.body;

        if (!userId || !content) {
            res.status(400).json({ error: "Identity mismatch or empty broadcast content" });
            return;
        }

        // Extract comma-separated tags or fallback to inline #hashtags
        let normalizedTags: string | null = null;
        if (typeof tags === "string" && tags.trim()) {
            normalizedTags = tags
                .split(",")
                .map(t => t.replace(/^#/, "").trim().toLowerCase())
                .filter(Boolean)
                .slice(0, 6)
                .join(",");
        } else {
            const hashMatches = content.match(/#([a-zA-Z0-9+_.-]+)/g);
            if (hashMatches?.length) {
                normalizedTags = Array.from(new Set(hashMatches.map((m: string) => m.slice(1).toLowerCase()))).slice(0, 6).join(",");
            }
        }

        const post = await prisma.post.create({
            data: {
                userId,
                content,
                type: type || "UPDATE",
                mediaUrl: typeof mediaUrl === "string" && mediaUrl.trim() ? mediaUrl.trim() : null,
                tags: normalizedTags
            },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        avatarUrl: true,
                        headline: true,
                        bio: true,
                        reputation: true,
                        skillsTeaching: { include: { skill: true } },
                        skillsLearning: { include: { skill: true } }
                    }
                },
                likes: true,
                comments: true
            }
        });

        if (originalPostId) { try { await prisma.post.update({ where: { id: originalPostId }, data: { repostCount: { increment: 1 } } }); } catch (e) {} }

        res.status(201).json(post);
    } catch (error) {
        console.error("Post Creation Error:", error);
        res.status(500).json({ error: "Failed to broadcast synergy update" });
    }
};

export const getFeed = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            res.status(401).json({ error: "Unauthorized" });
            return;
        }

        // Professional Feed Stratum (Synergy-Aware Filtering)
        const posts: any = await prisma.post.findMany({
            where: { isArchived: false } as any,
            orderBy: { createdAt: 'desc' },
            take: 40,
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        avatarUrl: true,
                        headline: true,
                        bio: true,
                        coverTheme: true,
                        reputation: true,
                        skillsTeaching: { include: { skill: true } },
                        skillsLearning: { include: { skill: true } }
                    }
                },
                likes: true,
                comments: {
                    include: {
                        user: {
                            select: { id: true, name: true, avatarUrl: true, headline: true }
                        }
                    },
                    orderBy: { createdAt: 'asc' },
                    take: 10
                },
                _count: { select: { comments: true, likes: true } }
            }
        });

        // Add 'isLiked' metadata
        const feedWithMeta = posts.map((post: any) => ({
            ...post,
            isLiked: post.likes.some((like: any) => like.userId === userId)
        }));

        // Track real feed impressions in background without delaying response
        const postIds = posts.map((p: any) => p.id);
        if (postIds.length > 0) {
            prisma.post.updateMany({
                where: { id: { in: postIds }, userId: { not: userId } },
                data: { views: { increment: 1 } }
            }).catch(() => {});
        }

        res.setHeader('Cache-Control', 'private, max-age=5, stale-while-revalidate=15');
        res.status(200).json(feedWithMeta);
    } catch (error) {
        console.error("Get Feed Error:", error);
        res.status(500).json({ error: "Failed to fetch neural stream" });
    }
};

export const getTrendingStats = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const [teachCounts, learnCounts, skills, recentPosts, totalMembers, activeSwaps] = await Promise.all([
            prisma.skillTeaching.groupBy({
                by: ['skillId'],
                _count: { skillId: true },
                orderBy: { _count: { skillId: 'desc' } },
                take: 15
            }),
            prisma.skillLearning.groupBy({
                by: ['skillId'],
                _count: { skillId: true },
                orderBy: { _count: { skillId: 'desc' } },
                take: 15
            }),
            prisma.skill.findMany({ select: { id: true, name: true, category: true } }),
            prisma.post.findMany({
                where: { isArchived: false },
                select: { tags: true },
                take: 30,
                orderBy: { createdAt: 'desc' }
            }),
            prisma.user.count({ where: { email: { not: "swapifhy.official@gmail.com" } } }),
            prisma.swap.count({ where: { status: { in: ["ACCEPTED", "COMPLETED"] } } })
        ]);

        const skillMap = new Map(skills.map(s => [s.id, s]));
        const scoreMap = new Map<string, { name: string; category: string; mentors: number; learners: number; score: number }>();

        teachCounts.forEach(tc => {
            const s = skillMap.get(tc.skillId);
            if (!s) return;
            scoreMap.set(s.name, {
                name: s.name,
                category: s.category || 'General',
                mentors: tc._count.skillId,
                learners: 0,
                score: tc._count.skillId
            });
        });

        learnCounts.forEach(lc => {
            const s = skillMap.get(lc.skillId);
            if (!s) return;
            const prev = scoreMap.get(s.name) || { name: s.name, category: s.category || 'General', mentors: 0, learners: 0, score: 0 };
            prev.learners += lc._count.skillId;
            prev.score += lc._count.skillId;
            scoreMap.set(s.name, prev);
        });

        recentPosts.forEach(p => {
            if (!p.tags) return;
            p.tags.split(',').map(t => t.trim()).filter(Boolean).forEach(tag => {
                const prev = scoreMap.get(tag) || { name: tag, category: 'Trending Topic', mentors: 0, learners: 0, score: 0 };
                prev.score += 2;
                scoreMap.set(tag, prev);
            });
        });

        const trendingSkills = Array.from(scoreMap.values())
            .sort((a, b) => b.score - a.score)
            .slice(0, 8);

        res.setHeader('Cache-Control', 'private, max-age=30, stale-while-revalidate=60');
        res.status(200).json({
            trendingSkills,
            totalMembers,
            activeSwaps
        });
    } catch (error) {
        console.error("Trending Stats Error:", error);
        res.status(500).json({ error: "Failed to load trending skills" });
    }
};

export const updatePost = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        const id = req.params.id as string;
        const { content, type } = req.body;

        const post = await prisma.post.findUnique({ where: { id } });

        if (!post || post.userId !== userId) {
            res.status(403).json({ error: "Access denied or post not found" });
            return;
        }

        const updatedPost = await prisma.post.update({
            where: { id },
            data: { content, type: type || post.type },
            include: { user: true }
        });

        res.status(200).json(updatedPost);
    } catch (error) {
        res.status(500).json({ error: "Failed to update broadcast" });
    }
};

export const archivePost = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        const id = req.params.id as string;

        const post = await prisma.post.findUnique({ where: { id } });

        if (!post || post.userId !== userId) {
            res.status(403).json({ error: "Access denied or post not found" });
            return;
        }

        await prisma.post.update({
            where: { id },
            data: { isArchived: true } as any
        });

        res.status(200).json({ message: "Synergy post archived permanently" });
    } catch (error) {
        res.status(500).json({ error: "Failed to archive post" });
    }
};

export const deletePost = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        const id = req.params.id as string;

        const post = await prisma.post.findUnique({ where: { id } });

        if (!post || post.userId !== userId) {
            res.status(403).json({ error: "Access denied or post not found" });
            return;
        }

        await prisma.post.delete({ where: { id } });
        res.status(200).json({ message: "Synergy post decommissioned" });
    } catch (error) {
        res.status(500).json({ error: "Failed to delete post" });
    }
};
