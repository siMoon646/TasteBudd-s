import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import * as uploads from '../controllers/uploadController.js';

const router = express.Router();

router.post('/signature', requireAuth, uploads.signUpload);

export default router;
