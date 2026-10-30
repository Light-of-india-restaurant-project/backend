import { EventReservationService } from '../../services/reservation/event-reservation.service';

import type { NextFunction, Request, Response } from 'express';

const initiateEventPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const result = await EventReservationService.initiatePayment({ payload: req.body });

    res.status(200).json({
      success: true,
      message: 'Event payment session created',
      paymentUrl: result.paymentUrl,
      paymentId: result.paymentId,
    });
  } catch (error) {
    next(error);
  }
};

const handleEventWebhook = async (req: Request, res: Response): Promise<void> => {
  const paymentId = req.body?.id as string | undefined;
  if (!paymentId) {
    res.status(400).json({ success: false, message: 'Payment ID required' });
    return;
  }

  await EventReservationService.handlePaymentWebhook(paymentId);
  res.status(200).send('OK');
};

const getEventPaymentStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const paymentId = req.params.paymentId as string;
    const result = await EventReservationService.getPaymentStatus(paymentId);
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

export const EventPaymentController = {
  initiateEventPayment,
  handleEventWebhook,
  getEventPaymentStatus,
};
