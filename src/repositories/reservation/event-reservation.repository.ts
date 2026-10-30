import { EventReservationModel } from '../../models/reservation/event-reservation.model';

import type { EventReservationStatus, IEventReservation } from '../../models/reservation/event-reservation.model';
import type { RepositoryOptions } from '../repository.types';

interface EventReservationQueryOptions extends RepositoryOptions {
  status?: EventReservationStatus | EventReservationStatus[];
  startDate?: Date;
  endDate?: Date;
  search?: string;
  skip?: number;
  limit?: number;
  sort?: Record<string, 1 | -1>;
}

const create = async ({
  data,
  options,
}: {
  data: Partial<IEventReservation>;
  options?: RepositoryOptions;
}): Promise<IEventReservation> => {
  return EventReservationModel.create([data], options?.session ? { session: options.session } : undefined).then((res) => res[0]);
};

const update = async ({
  id,
  data,
  options,
}: {
  id: string;
  data: Partial<IEventReservation>;
  options?: RepositoryOptions;
}): Promise<IEventReservation | null> => {
  return EventReservationModel.findByIdAndUpdate(id, data, { new: true, session: options?.session });
};

const getById = async ({ id, options }: { id: string; options?: RepositoryOptions }): Promise<IEventReservation | null> => {
  return EventReservationModel.findById(id, undefined, { session: options?.session });
};

const getByPaymentId = async ({
  paymentId,
  options,
}: {
  paymentId: string;
  options?: RepositoryOptions;
}): Promise<IEventReservation | null> => {
  return EventReservationModel.findOne({ paymentId }, undefined, { session: options?.session });
};

const getByConfirmationCode = async ({
  confirmationCode,
  options,
}: {
  confirmationCode: string;
  options?: RepositoryOptions;
}): Promise<IEventReservation | null> => {
  return EventReservationModel.findOne({ confirmationCode }, undefined, { session: options?.session });
};

const getAll = async ({ options }: { options?: EventReservationQueryOptions } = {}): Promise<IEventReservation[]> => {
  const filter: Record<string, unknown> = {};

  if (options?.status) {
    filter.status = Array.isArray(options.status) ? { $in: options.status } : options.status;
  }

  if (options?.startDate || options?.endDate) {
    filter.reservationDate = {};
    const reservationDateFilter = filter.reservationDate as Record<string, Date>;
    if (options?.startDate) {
      reservationDateFilter.$gte = options.startDate;
    }
    if (options?.endDate) {
      reservationDateFilter.$lte = options.endDate;
    }
  }

  if (options?.search) {
    const searchRegex = new RegExp(options.search, 'i');
    filter.$or = [
      { name: searchRegex },
      { email: searchRegex },
      { contactNumber: searchRegex },
      { confirmationCode: searchRegex },
      { paymentId: searchRegex },
    ];
  }

  let query = EventReservationModel.find(filter, undefined, { session: options?.session }).sort(
    options?.sort || { reservationDate: 1, createdAt: -1 },
  );

  if (options?.skip) {
    query = query.skip(options.skip);
  }
  if (options?.limit) {
    query = query.limit(options.limit);
  }

  return query.exec();
};

const count = async ({ options }: { options?: EventReservationQueryOptions } = {}): Promise<number> => {
  const filter: Record<string, unknown> = {};

  if (options?.status) {
    filter.status = Array.isArray(options.status) ? { $in: options.status } : options.status;
  }

  if (options?.startDate || options?.endDate) {
    filter.reservationDate = {};
    const reservationDateFilter = filter.reservationDate as Record<string, Date>;
    if (options?.startDate) {
      reservationDateFilter.$gte = options.startDate;
    }
    if (options?.endDate) {
      reservationDateFilter.$lte = options.endDate;
    }
  }

  if (options?.search) {
    const searchRegex = new RegExp(options.search, 'i');
    filter.$or = [
      { name: searchRegex },
      { email: searchRegex },
      { contactNumber: searchRegex },
      { confirmationCode: searchRegex },
      { paymentId: searchRegex },
    ];
  }

  return EventReservationModel.countDocuments(filter, { session: options?.session });
};

export const EventReservationRepository = {
  create,
  update,
  getById,
  getByPaymentId,
  getByConfirmationCode,
  getAll,
  count,
};
