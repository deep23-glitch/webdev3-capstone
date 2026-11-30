import { Router } from 'express';
import * as reviews from '../controllers/review.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createReviewSchema, reviewListQuerySchema } from '../validators/schemas.js';

const router = Router();

router.use(authenticate, authorize('PATIENT'));

router.post('/', validate({ body: createReviewSchema }), reviews.createReview);
router.get('/my', validate({ query: reviewListQuerySchema }), reviews.listMyReviews);

export default router;
