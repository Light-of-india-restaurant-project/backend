import { DynamicMessages } from '../../constant/error';
import { EventReservationService } from '../../services/reservation/event-reservation.service';

import type { NextFunction, Request, Response } from 'express';
import type { EventReservationStatus } from '../../models/reservation/event-reservation.model';

const getOpenDates = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const eventKey = req.query.eventKey === 'secondary' ? 'secondary' : 'primary';
    const dates = await EventReservationService.getOpenDates(eventKey);
    res.status(200).json({
      message: DynamicMessages.fetched('Event open dates'),
      success: true,
      data: dates,
    });
  } catch (error) {
    next(error);
  }
};

const getPublicSettings = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const settings = await EventReservationService.getPublicSettings();
    res.status(200).json({
      message: DynamicMessages.fetched('Event settings'),
      success: true,
      data: settings,
    });
  } catch (error) {
    next(error);
  }
};

const getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { status, eventKey, startDate, endDate, skip, limit, search } = req.query;

    const result = await EventReservationService.getAll({
      status: status as EventReservationStatus | undefined,
      eventKey: eventKey as 'primary' | 'secondary' | undefined,
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined,
      skip: skip ? parseInt(skip as string, 10) : undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
      search: search ? String(search) : undefined,
    });

    res.status(200).json({
      message: DynamicMessages.fetched('Event reservations'),
      success: true,
      data: result.reservations,
      total: result.total,
    });
  } catch (error) {
    next(error);
  }
};

const getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const reservation = await EventReservationService.getById(req.params.id as string);
    res.status(200).json({
      message: DynamicMessages.fetched('Event reservation'),
      success: true,
      data: reservation,
    });
  } catch (error) {
    next(error);
  }
};

const cancel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const reservation = await EventReservationService.updateStatus(req.params.id as string, {
      status: 'cancelled',
      cancellationReason: req.body.cancellationReason,
      adminNote: req.body.adminNote,
    });

    res.status(200).json({
      message: 'Event reservation cancelled',
      success: true,
      data: reservation,
    });
  } catch (error) {
    next(error);
  }
};

export const EventReservationController = {
  getOpenDates,
  getPublicSettings,
  getAll,
  getById,
  cancel,
};
