import { Router } from 'express';
import { getLeaderboard, submitGameScore } from '../controllers/game.controller';
import { authenticateToken } from '../middleware/auth.middleware';

const router = Router();

router.get('/leaderboard', getLeaderboard);
router.post('/score', authenticateToken as any, submitGameScore);

export default router;
