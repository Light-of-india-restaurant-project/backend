import { BreakfastReservationService } from '../../services/reservation/breakfast-reservation.service';

import type { NextFunction, Request, Response } from 'express';

const initiateBreakfastPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const result = await BreakfastReservationService.initiatePayment({ payload: req.body });

    res.status(200).json({
      success: true,
      message: 'Breakfast payment session created',
      paymentUrl: result.paymentUrl,
      paymentId: result.paymentId,
    });
  } catch (error) {
    next(error);
  }
};

const handleBreakfastWebhook = async (req: Request, res: Response): Promise<void> => {
  const paymentId = req.body?.id as string | undefined;
  if (!paymentId) {
    res.status(400).json({ success: false, message: 'Payment ID required' });
    return;
  }

  await BreakfastReservationService.handlePaymentWebhook(paymentId);
  res.status(200).send('OK');
};

const getBreakfastPaymentStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const paymentId = req.params.paymentId as string;
    const result = await BreakfastReservationService.getPaymentStatus(paymentId);
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

export const BreakfastPaymentController = {
  initiateBreakfastPayment,
  handleBreakfastWebhook,
  getBreakfastPaymentStatus,
};
