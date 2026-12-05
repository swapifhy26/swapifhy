import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import {
    generateRegistrationOptions,
    verifyRegistrationResponse,
    generateAuthenticationOptions,
    verifyAuthenticationResponse
} from '@simplewebauthn/server';
import prisma from '../prisma';
import { JWT_SECRET } from '../config/env';
import { AuthRequest } from '../middleware/auth.middleware';

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const SHARED_SUFFIXES = ['.vercel.app', '.onrender.com', '.netlify.app', '.fly.dev', '.github.io', '.pages.dev'];

function getAllowedOrigins(): Set<string> {
    const raw = (process.env.FRONTEND_URL || 'http://localhost:3000')
        .split(',')
        .map(o => o.trim().replace(/\/+$/, ''))
        .filter(Boolean);

    const expanded = new Set<string>(raw);
    for (const origin of raw) {
        if (origin.startsWith('https://www.')) {
            expanded.add(origin.replace('https://www.', 'https://'));
        } else if (origin.startsWith('https://')) {
            expanded.add(origin.replace('https://', 'https://www.'));
        }
    }
    if (process.env.NODE_ENV !== 'production') {
        expanded.add('http://localhost:3000');
        expanded.add('http://127.0.0.1:3000');
    }
    return expanded;
}

function resolveWebAuthnContext(req: Request): { origin: string; rpId: string } {
    const allowed = getAllowedOrigins();
    const fallbackOrigin = Array.from(allowed)[0] || 'http://localhost:3000';
    const headerOrigin = String(req.headers.origin || '').trim().replace(/\/+$/, '');
    const origin = headerOrigin && allowed.has(headerOrigin) ? headerOrigin : fallbackOrigin;

    const hostname = new URL(origin).hostname.toLowerCase();
    const isSharedSuffix = SHARED_SUFFIXES.some(suffix => hostname.endsWith(suffix));
    const rpId = hostname === '127.0.0.1'
        ? 'localhost'
        : isSharedSuffix
            ? hostname
            : hostname.replace(/^www\./, '');

    return { origin, rpId };
}

function parseTransports(raw?: string | null): string[] | undefined {
    if (!raw) return undefined;
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === 'string') : undefined;
    } catch {
        return undefined;
    }
}

async function cleanupExpiredChallenges() {
    await prisma.passkeyChallenge.deleteMany({
        where: { expiresAt: { lt: new Date() } }
    }).catch(() => {});
}

// ── 1. AUTHENTICATED USER: LIST REGISTERED PASSKEYS ──
export const listPasskeys = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const passkeys = await prisma.passkey.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                friendlyName: true,
                deviceType: true,
                backedUp: true,
                createdAt: true,
                lastUsedAt: true
            }
        });

        res.json({ passkeys });
    } catch (error) {
        console.error('List Passkeys Error:', error);
        res.status(500).json({ error: 'Failed to load passkeys' });
    }
};

// ── 2. AUTHENTICATED USER: BEGIN PASSKEY / FINGERPRINT REGISTRATION ──
export const beginPasskeyRegistration = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const user = await prisma.user.findUnique({
            where: { id: userId },
            include: { passkeys: true }
        });

        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        const { origin, rpId } = resolveWebAuthnContext(req);
        await cleanupExpiredChallenges();

        const options = await generateRegistrationOptions({
            rpName: 'Swapifhy',
            rpID: rpId,
            userName: user.email,
            userDisplayName: user.name || user.email,
            attestationType: 'none',
            excludeCredentials: user.passkeys.map(pk => ({
                id: pk.credentialId,
                transports: parseTransports(pk.transports)
            })),
            authenticatorSelection: {
                residentKey: 'required',
                userVerification: 'preferred'
            }
        });

        const challengeRow = await prisma.passkeyChallenge.create({
            data: {
                challenge: options.challenge,
                userId: user.id,
                type: 'registration',
                rpId,
                origin,
                expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS)
            }
        });

        res.json({ options, challengeId: challengeRow.id });
    } catch (error) {
        console.error('Begin Passkey Registration Error:', error);
        res.status(500).json({ error: 'Failed to prepare passkey registration' });
    }
};

// ── 3. AUTHENTICATED USER: VERIFY & STORE PASSKEY ──
export const verifyPasskeyRegistration = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { challengeId, response, friendlyName } = req.body || {};
        if (!challengeId || !response) {
            res.status(400).json({ error: 'Passkey registration response is required' });
            return;
        }

        const challengeRow = await prisma.passkeyChallenge.findUnique({
            where: { id: String(challengeId) }
        });

        if (!challengeRow || challengeRow.type !== 'registration' || challengeRow.userId !== userId || challengeRow.expiresAt < new Date()) {
            res.status(400).json({ error: 'Passkey session expired. Please try again.' });
            return;
        }

        await prisma.passkeyChallenge.delete({ where: { id: challengeRow.id } }).catch(() => {});

        const verification = await verifyRegistrationResponse({
            response,
            expectedChallenge: challengeRow.challenge,
            expectedOrigin: challengeRow.origin,
            expectedRPID: challengeRow.rpId,
            requireUserVerification: false
        });

        if (!verification.verified || !verification.registrationInfo) {
            res.status(400).json({ error: 'Could not verify passkey signature' });
            return;
        }

        const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;

        const saved = await prisma.passkey.upsert({
            where: { credentialId: credential.id },
            update: {
                publicKey: Buffer.from(credential.publicKey),
                counter: credential.counter,
                deviceType: credentialDeviceType,
                backedUp: credentialBackedUp,
                transports: credential.transports ? JSON.stringify(credential.transports) : null,
                friendlyName: String(friendlyName || 'Device Passkey').trim().slice(0, 60)
            },
            create: {
                userId,
                credentialId: credential.id,
                publicKey: Buffer.from(credential.publicKey),
                counter: credential.counter,
                deviceType: credentialDeviceType,
                backedUp: credentialBackedUp,
                transports: credential.transports ? JSON.stringify(credential.transports) : null,
                friendlyName: String(friendlyName || 'Device Passkey').trim().slice(0, 60)
            },
            select: {
                id: true,
                friendlyName: true,
                deviceType: true,
                backedUp: true,
                createdAt: true,
                lastUsedAt: true
            }
        });

        res.status(201).json({
            message: 'Passkey enabled successfully',
            passkey: saved
        });
    } catch (error) {
        console.error('Verify Passkey Registration Error:', error);
        res.status(500).json({ error: 'Failed to save passkey' });
    }
};

// ── 4. AUTHENTICATED USER: REMOVE PASSKEY ──
export const deletePasskey = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;
        const passkeyId = String(req.params?.id || '');
        if (!userId || !passkeyId) {
            res.status(400).json({ error: 'Invalid request' });
            return;
        }

        const existing = await prisma.passkey.findUnique({ where: { id: passkeyId } });
        if (!existing || existing.userId !== userId) {
            res.status(404).json({ error: 'Passkey not found' });
            return;
        }

        await prisma.passkey.delete({ where: { id: passkeyId } });
        res.json({ success: true });
    } catch (error) {
        console.error('Delete Passkey Error:', error);
        res.status(500).json({ error: 'Failed to delete passkey' });
    }
};

// ── 5. PUBLIC: BEGIN PASSWORDLESS / FINGERPRINT LOGIN ──
export const beginPasskeyLogin = async (req: Request, res: Response): Promise<void> => {
    try {
        const rawEmail = String(req.body?.email || '').trim().toLowerCase();
        const { origin, rpId } = resolveWebAuthnContext(req);
        await cleanupExpiredChallenges();

        let allowCredentials: { id: string; transports?: string[] }[] | undefined;

        if (rawEmail) {
            const user = await prisma.user.findFirst({
                where: { email: { equals: rawEmail, mode: 'insensitive' } },
                include: { passkeys: true }
            });

            if (user && user.passkeys.length > 0) {
                allowCredentials = user.passkeys.map(pk => ({
                    id: pk.credentialId,
                    transports: parseTransports(pk.transports)
                }));
            }
        }

        // If allowCredentials is omitted (or empty when email wasn't entered), browser prompts any discoverable passkey / fingerprint
        const options = await generateAuthenticationOptions({
            rpID: rpId,
            ...(allowCredentials && allowCredentials.length > 0 ? { allowCredentials } : {}),
            userVerification: 'preferred'
        });

        const challengeRow = await prisma.passkeyChallenge.create({
            data: {
                challenge: options.challenge,
                type: 'authentication',
                rpId,
                origin,
                expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS)
            }
        });

        res.json({ options, challengeId: challengeRow.id });
    } catch (error) {
        console.error('Begin Passkey Login Error:', error);
        res.status(500).json({ error: 'Failed to start passkey login' });
    }
};

// ── 6. PUBLIC: VERIFY PASSKEY / FINGERPRINT & ISSUE JWT ──
export const verifyPasskeyLogin = async (req: Request, res: Response): Promise<void> => {
    try {
        const { challengeId, response } = req.body || {};
        if (!challengeId || !response?.id) {
            res.status(400).json({ error: 'Invalid passkey login payload' });
            return;
        }

        const challengeRow = await prisma.passkeyChallenge.findUnique({
            where: { id: String(challengeId) }
        });

        if (!challengeRow || challengeRow.type !== 'authentication' || challengeRow.expiresAt < new Date()) {
            res.status(400).json({ error: 'Passkey challenge expired. Please try again.' });
            return;
        }

        await prisma.passkeyChallenge.delete({ where: { id: challengeRow.id } }).catch(() => {});

        const passkey = await prisma.passkey.findUnique({
            where: { credentialId: String(response.id) },
            include: { user: true }
        });

        if (!passkey || !passkey.user) {
            res.status(401).json({ error: 'No Swapifhy account linked to this passkey yet. Sign in once with email to enable Passkeys in Settings.' });
            return;
        }

        if (passkey.user.isBanned) {
            res.status(403).json({ error: 'This account has been suspended.' });
            return;
        }

        const verification = await verifyAuthenticationResponse({
            response,
            expectedChallenge: challengeRow.challenge,
            expectedOrigin: challengeRow.origin,
            expectedRPID: challengeRow.rpId,
            requireUserVerification: false,
            credential: {
                id: passkey.credentialId,
                publicKey: new Uint8Array(passkey.publicKey),
                counter: passkey.counter,
                transports: parseTransports(passkey.transports)
            }
        });

        if (!verification.verified) {
            res.status(401).json({ error: 'Passkey verification failed' });
            return;
        }

        await prisma.passkey.update({
            where: { id: passkey.id },
            data: {
                counter: verification.authenticationInfo.newCounter,
                deviceType: verification.authenticationInfo.credentialDeviceType,
                backedUp: verification.authenticationInfo.credentialBackedUp,
                lastUsedAt: new Date()
            }
        });

        const token = jwt.sign(
            { id: passkey.user.id, email: passkey.user.email },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.status(200).json({
            message: 'Signed in with passkey',
            token,
            user: {
                id: passkey.user.id,
                name: passkey.user.name,
                email: passkey.user.email
            }
        });
    } catch (error) {
        console.error('Verify Passkey Login Error:', error);
        res.status(500).json({ error: 'Passkey verification failed' });
    }
};
