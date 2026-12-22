import { Router } from 'express';
import { authenticateToken, requireRole } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/requestValidator.js';
import { UserRole } from '../../constants/roles.js';
import { TicketController } from './ticket.controller.js';
import { createStudentTicketSchema, updateTicketStatusSchema } from './ticket.validator.js';

const router = Router();

router.use(authenticateToken);

// Student creates a new ticket
router.post(
  '/',
  requireRole([UserRole.STUDENT]),
  validateRequest(createStudentTicketSchema),
  TicketController.createTicket
);

// Student retrieves their own tickets
router.get('/my', requireRole([UserRole.STUDENT]), TicketController.getMyTickets);

// Admin lists all tickets
router.get('/', requireRole([UserRole.ADMIN]), TicketController.getAllTickets);

// Student owner or Admin retrieves ticket detail
router.get('/:id', TicketController.getTicketById);

// Admin updates ticket status and optional adminNote
router.patch(
  '/:id/status',
  requireRole([UserRole.ADMIN]),
  validateRequest(updateTicketStatusSchema),
  TicketController.updateTicketStatus
);

export const ticketRoutes = router;
