import { DynamicMessages } from '../../constant/error';
import { EventSettingsService } from '../../services/reservation/event-settings.service';

import type { Request, Response, NextFunction } from 'express';

const get = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const settings = await EventSettingsService.get();
    res.status(200).json({
      message: DynamicMessages.fetched('Event settings'),
      success: true,
      data: settings,
    });
  } catch (error) {
    next(error);
  }
};

const update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const settings = await EventSettingsService.update({ payload: req.body });
    res.status(200).json({
      message: DynamicMessages.updateMessage('Event settings'),
      success: true,
      data: settings,
    });
  } catch (error) {
    next(error);
  }
};

export const EventSettingsController = {
  get,
  update,
};
