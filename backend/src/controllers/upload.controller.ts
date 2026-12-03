import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';

export const uploadImage = (req: AuthRequest, res: Response): void => {
    try {
        if (!req.file) {
            res.status(400).json({ error: "No identity node detected for synchronization." });
            return;
        }

        const PUBLIC_API_URL = process.env.PUBLIC_API_URL;
        const hostBase = `${req.protocol}://${req.get('host')}`;
        const filePath = `/uploads/${req.file.filename}`;
        const url = PUBLIC_API_URL ? `${PUBLIC_API_URL}${filePath}` : `${hostBase}${filePath}`;

        res.status(200).json({ 
            message: "Identity node synchronized.",
            url
        });
    } catch (error) {
        res.status(500).json({ error: "Internal processing error during sync." });
    }
};
