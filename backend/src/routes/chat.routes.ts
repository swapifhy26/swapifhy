import { Router } from 'express';
import { 
    initiateSync, getConversations, getMessages, 
    sendMessage, revokeMessage, reactToMessage, heartbeat, getPresence, revokeSwap 
} from '../controllers/chat.controller';
import { authenticateToken } from '../middleware/auth.middleware';

const router = Router();
router.use(authenticateToken);

router.post('/sync', initiateSync);
router.get('/conversations', getConversations);
router.get('/messages/:swapId', getMessages);
router.post('/send', sendMessage);
router.put('/revoke/:messageId', revokeMessage);
router.put('/react/:messageId', reactToMessage);

// ✅ Presence
router.post('/heartbeat', heartbeat);
router.post('/presence', getPresence);
router.delete('/swap/:swapId', revokeSwap);

export default router;
