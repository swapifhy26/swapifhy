import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../prisma';
import { JWT_SECRET } from '../config/env';
import { AuthRequest } from '../middleware/auth.middleware';

const VALID_GAMES = ['squirrel', 'sudoku', 'connect4', 'game2048'] as const;
type GameId = (typeof VALID_GAMES)[number];

function isValidGame(game: string): game is GameId {
    return (VALID_GAMES as readonly string[]).includes(game);
}

function getOptionalUserId(req: Request): string | null {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    if (!token) return null;
    try {
        const decoded = jwt.verify(token, JWT_SECRET) as { id?: string };
        return decoded?.id || null;
    } catch {
        return null;
    }
}

export const submitGameScore = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const game = String(req.body?.game || '').trim();
        const rawScore = Number(req.body?.score);
        const meta = req.body?.meta ? String(req.body.meta).trim().slice(0, 60) : null;

        if (!isValidGame(game)) {
            res.status(400).json({ error: 'Invalid game identifier' });
            return;
        }
        if (!Number.isFinite(rawScore) || rawScore < 0 || rawScore > 1_000_000) {
            res.status(400).json({ error: 'Invalid score value' });
            return;
        }

        const score = Math.round(rawScore);

        const existing = await prisma.gameScore.findUnique({
            where: { userId_game: { userId, game } }
        });

        let isNewBest = false;
        let personalBest = score;

        if (!existing) {
            isNewBest = true;
            await prisma.gameScore.create({
                data: { userId, game, score, meta }
            });
            await prisma.user.update({
                where: { id: userId },
                data: { xp: { increment: 15 } }
            }).catch(() => {});
        } else if (score > existing.score) {
            isNewBest = true;
            await prisma.gameScore.update({
                where: { id: existing.id },
                data: { score, meta: meta || existing.meta }
            });
            await prisma.user.update({
                where: { id: userId },
                data: { xp: { increment: 10 } }
            }).catch(() => {});
        } else {
            personalBest = existing.score;
        }

        const higherCount = await prisma.gameScore.count({
            where: { game, score: { gt: personalBest } }
        });

        res.status(200).json({
            game,
            score,
            personalBest,
            isNewBest,
            rank: higherCount + 1
        });
    } catch (error) {
        console.error('Submit Game Score Error:', error);
        res.status(500).json({ error: 'Failed to save game score' });
    }
};

export const getLeaderboard = async (req: Request, res: Response): Promise<void> => {
    try {
        const gameParam = String(req.query?.game || 'overall').trim();
        const currentUserId = getOptionalUserId(req);

        if (gameParam === 'overall') {
            const allScores = await prisma.gameScore.findMany({
                include: {
                    user: {
                        select: { id: true, name: true, avatarUrl: true, headline: true, xp: true, isBanned: true }
                    }
                }
            });

            const totals = new Map<string, {
                userId: string;
                name: string;
                avatarUrl: string | null;
                headline: string | null;
                xp: number;
                score: number;
                gamesPlayed: number;
                updatedAt: Date;
            }>();

            for (const row of allScores) {
                if (!row.user || row.user.isBanned) continue;
                const prev = totals.get(row.userId);
                if (!prev) {
                    totals.set(row.userId, {
                        userId: row.user.id,
                        name: row.user.name,
                        avatarUrl: row.user.avatarUrl,
                        headline: row.user.headline,
                        xp: row.user.xp,
                        score: row.score,
                        gamesPlayed: 1,
                        updatedAt: row.updatedAt
                    });
                } else {
                    prev.score += row.score;
                    prev.gamesPlayed += 1;
                    if (row.updatedAt > prev.updatedAt) prev.updatedAt = row.updatedAt;
                }
            }

            const ranked = Array.from(totals.values())
                .sort((a, b) => b.score - a.score)
                .map((entry, idx) => ({
                    rank: idx + 1,
                    userId: entry.userId,
                    name: entry.name,
                    avatarUrl: entry.avatarUrl,
                    headline: entry.headline,
                    xp: entry.xp,
                    score: entry.score,
                    meta: `${entry.gamesPlayed} ${entry.gamesPlayed === 1 ? 'game' : 'games'}`,
                    updatedAt: entry.updatedAt
                }));

            const myEntry = currentUserId ? ranked.find(r => r.userId === currentUserId) || null : null;

            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
            res.json({
                game: 'overall',
                entries: ranked.slice(0, 25),
                myRank: myEntry?.rank ?? null,
                myBest: myEntry?.score ?? 0
            });
            return;
        }

        if (!isValidGame(gameParam)) {
            res.status(400).json({ error: 'Invalid game filter' });
            return;
        }

        const rows = await prisma.gameScore.findMany({
            where: { game: gameParam, user: { isBanned: false } },
            orderBy: [{ score: 'desc' }, { updatedAt: 'asc' }],
            take: 25,
            include: {
                user: {
                    select: { id: true, name: true, avatarUrl: true, headline: true, xp: true }
                }
            }
        });

        const entries = rows.map((row, idx) => ({
            rank: idx + 1,
            userId: row.user.id,
            name: row.user.name,
            avatarUrl: row.user.avatarUrl,
            headline: row.user.headline,
            xp: row.user.xp,
            score: row.score,
            meta: row.meta,
            updatedAt: row.updatedAt
        }));

        let myBest = 0;
        let myRank: number | null = null;
        if (currentUserId) {
            const mine = await prisma.gameScore.findUnique({
                where: { userId_game: { userId: currentUserId, game: gameParam } }
            });
            if (mine) {
                myBest = mine.score;
                const higher = await prisma.gameScore.count({
                    where: { game: gameParam, score: { gt: mine.score }, user: { isBanned: false } }
                });
                myRank = higher + 1;
            }
        }

        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.json({
            game: gameParam,
            entries,
            myRank,
            myBest
        });
    } catch (error) {
        console.error('Get Leaderboard Error:', error);
        res.status(500).json({ error: 'Failed to load leaderboard' });
    }
};
