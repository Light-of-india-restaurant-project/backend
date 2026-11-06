import { z } from 'zod';

const initiatePaymentSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name cannot exceed 100 characters'),
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  contactNumber: z
    .string()
    .trim()
    .min(8, 'Contact number must be at least 8 characters')
    .max(20, 'Contact number cannot exceed 20 characters'),
  numberOfGuests: z
    .number()
    .int()
    .min(1, 'At least 1 guest required')
    .max(100, 'Maximum 100 guests allowed'),
  reservationDate: z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid reservation date'),
  selectedEventKey: z.enum(['primary', 'secondary']).optional(),
});

const cancelSchema = z.object({
  cancellationReason: z.string().trim().min(1, 'Cancellation reason is required').max(500).optional(),
  adminNote: z.string().trim().max(1000).optional(),
});

const EventReservationValidator = {
  initiatePaymentSchema,
  cancelSchema,
};

export default EventReservationValidator;
