import prisma from './prisma';
// 📂 src/app.ts
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';

import helmet from 'helmet';
import compression from 'compression';
import { xssSanitizer } from './middleware/xss';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/auth.routes';
import userRoutes from './routes/user.routes';
import matchRoutes from './routes/match.routes';
import chatRoutes from './routes/chat.routes';
import followRoutes from './routes/follow.routes';
import postRoutes from './routes/post.routes';
import engagementRoutes from './routes/engagement.routes';
import uploadRoutes from './routes/upload.routes';
import adminRoutes from './routes/admin.routes';
import mentorshipRoutes from './routes/mentorship.routes';
import notificationRoutes from './routes/notification.routes';
import gameRoutes from './routes/game.routes';

import swaggerUi from 'swagger-ui-express';
import { swaggerDocument } from './swagger';
import { UPLOADS_DIR } from './config/env';

// Import PrismaClient to check platform states


const app = express();


// Render/Cloud Run sit behind one proxy hop; required for express-rate-limit
// to see real client IPs instead of the proxy's.
app.set('trust proxy', 1);

// CORS is pinned to known frontend origins. Without FRONTEND_URL the cors()
// default is '*', so refuse to start in production rather than silently un-pin.
if (process.env.NODE_ENV === 'production' && !process.env.FRONTEND_URL) {
    throw new Error('FATAL: FRONTEND_URL is not defined. Set it to a comma-separated list of allowed origins.');
}
const rawOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000')
    .split(',')
    .map(origin => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const expandedOrigins = new Set<string>(rawOrigins);
for (const origin of rawOrigins) {
    if (origin.startsWith('https://www.')) {
        expandedOrigins.add(origin.replace('https://www.', 'https://'));
    } else if (origin.startsWith('https://')) {
        expandedOrigins.add(origin.replace('https://', 'https://www.'));
    }
}
const allowedOrigins = Array.from(expandedOrigins);

// Always mount CORS before rate limiters and security middleware so error/429 responses still carry CORS headers
app.use(cors({ origin: allowedOrigins, credentials: true }));

// Security Middleware (allow cross-origin images/uploads from frontend domain)
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 1000,
    message: { error: "Too many requests, sync failed." }
});
app.use('/api/', limiter);

// Much stricter limit on credential endpoints (login/register/passkey brute-force)
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    message: { error: "Too many attempts, please try again later." }
});
app.use('/api/auth', authLimiter);

// Global Body & Security Parsers
app.use(express.json());
app.use(compression());
app.use(xssSanitizer);
app.use('/uploads', express.static(UPLOADS_DIR));

// Basic health check endpoint
app.get('/api/health', async (req: Request, res: Response) => {
    try {
        const settings = await prisma.systemSettings.findFirst();
        let maintenanceMode = settings?.maintenanceMode || false;
        let maintenanceEndTime = settings?.maintenanceEndTime || null;
        let maintenanceRemark = settings?.maintenanceRemark || null;

        // Auto-disable if expired
        if (maintenanceMode && maintenanceEndTime && new Date() > new Date(maintenanceEndTime)) {
            if (settings && settings.id) {
                await prisma.systemSettings.update({
                    where: { id: settings.id },
                    data: { maintenanceMode: false, maintenanceEndTime: null, maintenanceRemark: null }
                });
                maintenanceMode = false;
                maintenanceEndTime = null;
                maintenanceRemark = null;
            }
        }

        res.json({ 
            status: 'ok', 
            message: 'Swapifhy MVP API is running locally (TypeScript)',
            maintenanceMode,
            maintenanceEndTime,
            maintenanceRemark
        });
    } catch (e) {
        res.json({ status: 'ok', message: 'Swapifhy MVP API is running locally (TypeScript)', maintenanceMode: false });
    }
});

// Swagger API Documentation Endpoint
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// ── SYSTEM ARCHITECTURE CONTROL INTERCEPTOR ──
// Checks database toggles before executing public routing pipelines
app.use(async (req: Request, res: Response, next: NextFunction) => {
    // 1. Bypass filters for admin control vectors, health configurations, and API documentation
    if (
        req.path.startsWith('/api/admin') || 
        req.path === '/api/health' || 
        req.path.startsWith('/api/docs')
    ) {
        return next();
    }

    try {
        // ✨ FIXED: Aligned model query to prisma.settings
        const settings = await prisma.systemSettings.findFirst();

        if (settings) {
            // 2. Enforce Maintenance Mode Barrier
            if (settings.maintenanceMode) {
                if (settings.maintenanceEndTime && new Date() > new Date(settings.maintenanceEndTime)) {
                    await prisma.systemSettings.update({
                        where: { id: settings.id },
                        data: { maintenanceMode: false, maintenanceEndTime: null, maintenanceRemark: null }
                    });
                } else {
                    return res.status(503).json({
                        error: 'Service Unavailable',
                        message: settings.maintenanceRemark || 'Swapifhy is currently undergoing scheduled backend updates. Please try again shortly.'
                    });
                }
            }

            // 3. Enforce Registration Lock Barrier
            // Intercepts account creation pipeline targets (covers common naming standards)
            const isRegisterRoute = req.path === '/api/auth/register' || req.path === '/api/auth/signup';
            
            // ✨ FIXED: Aligned field constraint to allowNewRegistrations
            if (!settings.allowRegistrations && req.method === 'POST' && isRegisterRoute) {
                return res.status(403).json({
                    error: 'Registration Locked',
                    message: 'Public registration pipelines are temporarily frozen. Please join the waitlist.'
                });
            }
        }
    } catch (error) {
        // Fall-safe trace log context so database hiccups don't crash core user traffic handling completely
        console.error('System settings validation verification failure:', error);
    }

    next();
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes); // User & Profile management
app.use('/api/match', matchRoutes); // Matchmaking queries
app.use('/api/chat', chatRoutes); // Chat & Sync Protocol
app.use('/api/follow', followRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/engagement', engagementRoutes);
app.use('/api/upload', uploadRoutes); // Identity Node Upload
app.use('/api/admin', adminRoutes);   // Admin Command Center
app.use('/api/mentorships', mentorshipRoutes); // Learning & Teaching Hub
app.use('/api/notifications', notificationRoutes);
app.use('/api/games', gameRoutes);

// Global Error Handler
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Internal Server Error', message: err.message });
});

export default app;
