import { Router } from 'express';
import { getProfile, updateProfile, changePassword, markStreak, submitTicket, savePushSubscription, deleteAccount, getUserAnalytics, getPublicProfile } from '../controllers/user.controller';
import { listPasskeys, beginPasskeyRegistration, verifyPasskeyRegistration, deletePasskey } from '../controllers/passkey.controller';
import { authenticateToken } from '../middleware/auth.middleware';

const router = Router();

// PUBLIC ROUTES (Unauthenticated users can submit tickets)
router.post('/ticket', submitTicket);

// Apply JWT authentication to all user routes below
router.use(authenticateToken as any);

router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.get('/analytics', getUserAnalytics);
router.get('/public/:id', getPublicProfile);
router.put('/password', changePassword);
router.post('/streak/mark', markStreak);
router.post('/push-subscribe', savePushSubscription);
router.get('/passkeys', listPasskeys);
router.post('/passkeys/register/options', beginPasskeyRegistration);
router.post('/passkeys/register/verify', verifyPasskeyRegistration);
router.delete('/passkeys/:id', deletePasskey);
router.delete('/account', deleteAccount);

export default router;
