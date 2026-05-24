import express from 'express';
import {
  createLead,
  getLeads,
  getLeadById,
  updateLead,
  deleteLead,
  exportLeads
} from '../controllers/leadController.js';
import { verifyToken, authorize } from '../middleware/authMiddleware.js';
import { validate, leadSchema } from '../middleware/validation.js';

const router = express.Router();

// All lead routes require authentication
router.use(verifyToken);

// Create lead (Admin & Sales)
router.post('/', validate(leadSchema), createLead);

// Get all leads (Admin sees all, Sales sees only their own)
router.get('/', getLeads);

// Get single lead
router.get('/:id', getLeadById);

// Update lead
router.patch('/:id', validate(leadSchema.partial()), updateLead);

// Delete lead (soft delete)
router.delete('/:id', deleteLead);

// Export leads as CSV
router.get('/export', exportLeads);

export default router;