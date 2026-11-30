import { Router } from 'express';
import * as slots from '../controllers/slot.controller.js';
import { authenticate, authorize, requireVerifiedDoctor } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  bulkSlotSchema,
  createSlotSchema,
  mySlotsQuerySchema,
  slotIdParamSchema,
} from '../validators/schemas.js';

const router = Router();

// Every slot endpoint belongs to the logged-in doctor.
router.use(authenticate, authorize('DOCTOR'), requireVerifiedDoctor);

router.post('/', validate({ body: createSlotSchema }), slots.createSlot);
router.post('/bulk', validate({ body: bulkSlotSchema }), slots.createBulkSlots);
router.get('/mine', validate({ query: mySlotsQuerySchema }), slots.listMySlots);
router.patch('/:id/block', validate({ params: slotIdParamSchema }), slots.blockSlot);
router.patch('/:id/unblock', validate({ params: slotIdParamSchema }), slots.unblockSlot);
router.delete('/:id', validate({ params: slotIdParamSchema }), slots.deleteSlot);

export default router;
