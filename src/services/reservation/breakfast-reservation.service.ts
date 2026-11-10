import createMollieClient, { PaymentMethod } from '@mollie/api-client';
import createError from 'http-errors';

import { MOLLIE_CONFIG } from '../../config/mollie.config';
import { BreakfastReservationRepository } from '../../repositories/reservation/breakfast-reservation.repository';
import { BreakfastSettingsRepository } from '../../repositories/reservation/breakfast-settings.repository';
import { resolveDateAvailability } from './date-availability.util';
import EmailService from '../email/email.service';
import logger from '../../utils/logger';

import type {
  IBreakfastReservation,
  BreakfastReservationStatus,
} from '../../models/reservation/breakfast-reservation.model';

interface CreateBreakfastReservationPayload {
  name: string;
  email: string;
  contactNumber: string;
  numberOfGuests: number;
  reservationDate: Date;
}

interface InitiateBreakfastPaymentPayload {
  name: string;
  email: string;
  contactNumber: string;
  numberOfGuests: number;
  reservationDate: string;
  selectedPaymentMode?: 'online' | 'offline';
}

interface BreakfastPaymentMetadata {
  type: 'breakfast_reservation';
  name: string;
  email: string;
  contactNumber: string;
  numberOfGuests: number;
  reservationDate: string;
  amountPaid: number;
  currency: string;
}

interface UpdateStatusPayload {
  status: BreakfastReservationStatus;
  rejectionReason?: string;
  cancellationReason?: string;
  adminNote?: string;
}

let mollieClient: ReturnType<typeof createMollieClient> | null = null;

const getMollieClient = () => {
  if (!mollieClient) {
    if (!MOLLIE_CONFIG.apiKey) {
      throw createError(500, 'Mollie API key is not configured. Set MOLLIE_API_KEY in your .env file.');
    }
    mollieClient = createMollieClient({ apiKey: MOLLIE_CONFIG.apiKey });
  }
  return mollieClient;
};

const getBreakfastWebhookUrl = (): string => {
  if (MOLLIE_CONFIG.webhookUrl.endsWith('/webhook')) {
    return MOLLIE_CONFIG.webhookUrl.replace(/\/webhook$/, '/breakfast/webhook');
  }
  return `${MOLLIE_CONFIG.webhookUrl.replace(/\/$/, '')}/breakfast/webhook`;
};

const generateConfirmationCode = (): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 8; i += 1) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

const generateUniqueConfirmationCode = async (): Promise<string> => {
  let confirmationCode = generateConfirmationCode();
  let existingCode = await BreakfastReservationRepository.getByConfirmationCode({ confirmationCode });

  while (existingCode) {
    confirmationCode = generateConfirmationCode();
    existingCode = await BreakfastReservationRepository.getByConfirmationCode({ confirmationCode });
  }

  return confirmationCode;
};

const parsePaymentMetadata = (metadata: unknown): BreakfastPaymentMetadata | null => {
  if (!metadata) return null;

  let parsed: unknown = metadata;
  if (typeof metadata === 'string') {
    try {
      parsed = JSON.parse(metadata);
    } catch {
      return null;
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return null;
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.type !== 'breakfast_reservation') {
    return null;
  }

  return {
    type: 'breakfast_reservation',
    name: String(obj.name || ''),
    email: String(obj.email || ''),
    contactNumber: String(obj.contactNumber || ''),
    numberOfGuests: Number(obj.numberOfGuests || 0),
    reservationDate: String(obj.reservationDate || ''),
    amountPaid: Number(obj.amountPaid || 0),
    currency: String(obj.currency || 'EUR'),
  };
};

const formatDateForEmail = (date: Date): string => {
  return new Date(date).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

const formatDateTimeForEmail = (date: Date): string => {
  return new Date(date).toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const validateAndNormalizeReservation = async ({
  reservationDateInput,
  numberOfGuests,
}: {
  reservationDateInput: Date | string;
  numberOfGuests: number;
}) => {
  const reservationDate = new Date(reservationDateInput);
  reservationDate.setUTCHours(0, 0, 0, 0);

  if (Number.isNaN(reservationDate.getTime())) {
    throw createError(400, 'Invalid reservation date');
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  if (reservationDate < today) {
    throw createError(400, 'Breakfast reservation date cannot be in the past');
  }

  const settings = await BreakfastSettingsRepository.getOrCreate();
  if (!settings.isActive) {
    throw createError(400, 'Nashta/Brunch reservations are currently disabled');
  }

  const availability = resolveDateAvailability(settings, reservationDate);

  if (availability.isClosedByRestaurant) {
    throw createError(400, availability.closureReason || 'Restaurant is closed on this date');
  }

  if (availability.isClosedSpecifically) {
    throw createError(400, 'Restaurant is closed on this specific date');
  }

  if (!availability.isOpen) {
    throw createError(400, `Restaurant is closed on ${availability.dayOfWeek}s`);
  }

  const maxDate = new Date(today);
  maxDate.setDate(maxDate.getDate() + settings.maxAdvanceDays);
  if (reservationDate > maxDate) {
    throw createError(400, `Reservations can only be made up to ${settings.maxAdvanceDays} days in advance`);
  }

  if (numberOfGuests < settings.minGuestsPerReservation) {
    throw createError(400, `Minimum ${settings.minGuestsPerReservation} guest(s) required`);
  }

  if (numberOfGuests > settings.maxGuestsPerReservation) {
    throw createError(400, `Maximum ${settings.maxGuestsPerReservation} guests allowed per reservation`);
  }

  return { reservationDate, settings };
};

const getAvailableDates = async (): Promise<{ date: Date; isOpen: boolean; dayName: string; closureReason: string | null }[]> => {
  const settings = await BreakfastSettingsRepository.getOrCreate();
  const dates: { date: Date; isOpen: boolean; dayName: string; closureReason: string | null }[] = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  for (let i = 0; i < settings.maxAdvanceDays; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() + i);
    const availability = resolveDateAvailability(settings, date);

    dates.push({
      date,
      isOpen: availability.isOpen,
      dayName: availability.dayOfWeek,
      closureReason: availability.closureReason,
    });
  }

  return dates;
};

const getOpenDates = async (): Promise<{ date: Date; dayName: string; isOpen: boolean; closureReason: string | null }[]> => {
  const allDates = await getAvailableDates();
  return allDates.map(({ date, dayName, isOpen, closureReason }) => ({ date, dayName, isOpen, closureReason }));
};

const create = async (payload: CreateBreakfastReservationPayload): Promise<IBreakfastReservation> => {
  void payload;
  throw createError(400, 'Pay at restaurant is disabled. Please pay online to reserve your Nashta/Brunch booking.');
};

const initiatePayment = async ({
  payload,
}: {
  payload: InitiateBreakfastPaymentPayload;
}): Promise<{ paymentUrl: string; paymentId: string }> => {
  const { reservationDate, settings } = await validateAndNormalizeReservation({
    reservationDateInput: payload.reservationDate,
    numberOfGuests: payload.numberOfGuests,
  });

  if (payload.selectedPaymentMode && payload.selectedPaymentMode !== 'online') {
    throw createError(400, 'Only online payment is allowed for Nashta/Brunch.');
  }

  const amountPaid = Number((settings.pricePerPerson * payload.numberOfGuests).toFixed(2));
  const metadata: BreakfastPaymentMetadata = {
    type: 'breakfast_reservation',
    name: payload.name.trim(),
    email: payload.email.trim().toLowerCase(),
    contactNumber: payload.contactNumber.trim(),
    numberOfGuests: payload.numberOfGuests,
    reservationDate: reservationDate.toISOString(),
    amountPaid,
    currency: settings.currency,
  };

  const payment = await getMollieClient().payments.create({
    amount: {
      currency: settings.currency,
      value: amountPaid.toFixed(2),
    },
    description: `Light of India - Nashta/Brunch (${payload.numberOfGuests} guests)`,
    redirectUrl: `${MOLLIE_CONFIG.redirectUrl}/nashta-brunch/payment/success`,
    webhookUrl: getBreakfastWebhookUrl(),
    metadata: JSON.stringify(metadata),
    method: [PaymentMethod.ideal, PaymentMethod.creditcard, PaymentMethod.bancontact, PaymentMethod.eps],
  });

  const paymentUrl = payment._links.checkout?.href;
  if (!paymentUrl) {
    throw createError(500, 'Failed to create breakfast payment session');
  }

  await getMollieClient().payments.update(payment.id, {
    redirectUrl: `${MOLLIE_CONFIG.redirectUrl}/nashta-brunch/payment/success?paymentId=${payment.id}`,
  });

  return {
    paymentUrl,
    paymentId: payment.id,
  };
};

const createReservationFromPaidPayment = async (paymentId: string): Promise<IBreakfastReservation | null> => {
  const existing = await BreakfastReservationRepository.getByPaymentId({ paymentId });
  if (existing) {
    return existing;
  }

  const payment = await getMollieClient().payments.get(paymentId);
  if (payment.status !== 'paid') {
    return null;
  }

  const metadata = parsePaymentMetadata(payment.metadata);
  if (!metadata) {
    return null;
  }

  const { reservationDate } = await validateAndNormalizeReservation({
    reservationDateInput: metadata.reservationDate,
    numberOfGuests: metadata.numberOfGuests,
  });

  const confirmationCode = await generateUniqueConfirmationCode();

  const reservation = await BreakfastReservationRepository.create({
    data: {
      name: metadata.name,
      email: metadata.email,
      contactNumber: metadata.contactNumber,
      numberOfGuests: metadata.numberOfGuests,
      reservationDate,
      status: 'accepted',
      paymentMode: 'online',
      paymentStatus: 'paid',
      paymentId,
      paymentMethod: payment.method?.toString(),
      amountPaid: metadata.amountPaid,
      currency: metadata.currency,
      confirmationCode,
    },
  });

  const emailData = {
    name: reservation.name,
    email: reservation.email,
    contactNumber: reservation.contactNumber,
    numberOfGuests: reservation.numberOfGuests,
    reservationDate: formatDateForEmail(reservation.reservationDate),
    reservationId: String(reservation._id),
    createdAt: formatDateTimeForEmail(reservation.createdAt),
  };

  EmailService.sendBreakfastReservationAcceptedEmail(emailData).catch((err) => {
    logger.error('Failed to send breakfast reservation confirmation email to customer:', err);
  });

  EmailService.sendBreakfastReservationAdminNotification(emailData).catch((err) => {
    logger.error('Failed to send breakfast reservation notification email to admin:', err);
  });

  return reservation;
};

const handlePaymentWebhook = async (paymentId: string): Promise<void> => {
  try {
    await createReservationFromPaidPayment(paymentId);
  } catch (error) {
    logger.error('Failed to process breakfast payment webhook', error);
  }
};

const getPaymentStatus = async (
  paymentId: string,
): Promise<{
  status: string;
  isPaid: boolean;
  reservation?: {
    reservationId: string;
    confirmationCode: string;
  };
}> => {
  let reservation = await BreakfastReservationRepository.getByPaymentId({ paymentId });

  if (!reservation) {
    await createReservationFromPaidPayment(paymentId);
    reservation = await BreakfastReservationRepository.getByPaymentId({ paymentId });
  }

  if (reservation) {
    return {
      status: reservation.paymentStatus,
      isPaid: reservation.paymentStatus === 'paid',
      reservation: {
        reservationId: String(reservation._id),
        confirmationCode: reservation.confirmationCode,
      },
    };
  }

  const payment = await getMollieClient().payments.get(paymentId);
  return {
    status: payment.status,
    isPaid: payment.status === 'paid',
  };
};

const getAll = async (options?: {
  status?: BreakfastReservationStatus | BreakfastReservationStatus[];
  startDate?: Date;
  endDate?: Date;
  skip?: number;
  limit?: number;
  sort?: Record<string, 1 | -1>;
}): Promise<{ reservations: IBreakfastReservation[]; total: number }> => {
  const [reservations, total] = await Promise.all([
    BreakfastReservationRepository.getAll({ options }),
    BreakfastReservationRepository.count({ options }),
  ]);

  return { reservations, total };
};

const getById = async (id: string): Promise<IBreakfastReservation> => {
  const reservation = await BreakfastReservationRepository.getById({ id });
  if (!reservation) {
    throw createError(404, 'Breakfast reservation not found');
  }
  return reservation;
};

const updateStatus = async (id: string, payload: UpdateStatusPayload): Promise<IBreakfastReservation> => {
  const reservation = await BreakfastReservationRepository.getById({ id });
  if (!reservation) {
    throw createError(404, 'Breakfast reservation not found');
  }

  const { status } = payload;
  const currentStatus = reservation.status;

  if ((status === 'accepted' || status === 'rejected') && currentStatus !== 'pending') {
    throw createError(400, `Cannot ${status} a reservation that is not pending`);
  }

  if (status === 'cancelled' && !['pending', 'accepted'].includes(currentStatus)) {
    throw createError(400, 'Cannot cancel this reservation');
  }

  if (status === 'rejected' && !payload.rejectionReason) {
    throw createError(400, 'Rejection reason is required');
  }

  if (status === 'cancelled' && !payload.cancellationReason) {
    throw createError(400, 'Cancellation reason is required');
  }

  const updateData: Partial<IBreakfastReservation> = { status };
  if (payload.rejectionReason) updateData.rejectionReason = payload.rejectionReason;
  if (payload.cancellationReason) updateData.cancellationReason = payload.cancellationReason;
  if (payload.adminNote) updateData.adminNote = payload.adminNote;

  const updated = await BreakfastReservationRepository.update({ id, data: updateData });
  if (!updated) {
    throw createError(500, 'Failed to update breakfast reservation');
  }

  if (status === 'cancelled') {
    const emailData = {
      name: updated.name,
      email: updated.email,
      contactNumber: updated.contactNumber,
      numberOfGuests: updated.numberOfGuests,
      reservationDate: formatDateForEmail(updated.reservationDate),
      reservationId: String(updated._id),
      cancellationReason: payload.cancellationReason || '',
    };

    EmailService.sendBreakfastReservationCancelledEmail(emailData).catch((err) => {
      logger.error('Failed to send breakfast reservation cancelled email:', err);
    });
  }

  return updated;
};

const getByEmail = async (email: string): Promise<IBreakfastReservation[]> => {
  return BreakfastReservationRepository.getAll({ options: { email } });
};

export const BreakfastReservationService = {
  create,
  initiatePayment,
  handlePaymentWebhook,
  getPaymentStatus,
  getAll,
  getById,
  updateStatus,
  getByEmail,
  getAvailableDates,
  getOpenDates,
};
