import { EventSettingsRepository } from '../../repositories/reservation/event-settings.repository';
import { getDayOfWeek, toDateKey } from './date-availability.util';

import type { IEventSettings } from '../../models/reservation/event-settings.model';
import type { IRestaurantClosedDate } from '../../models/reservation/restaurant-settings.model';

const normalizeDateKey = (date: Date | string): string => {
  return toDateKey(new Date(date));
};

const normalizeDateArray = (dates: Array<Date | string> | undefined): Date[] | undefined => {
  if (!dates) {
    return undefined;
  }

  return Array.from(new Set(dates.map((date) => normalizeDateKey(date)))).map((key) => new Date(`${key}T12:00:00`));
};

const normalizeRestaurantClosedDates = (
  restaurantClosedDates: Array<{ date: Date | string; reason: string }> | undefined,
): IRestaurantClosedDate[] | undefined => {
  if (!restaurantClosedDates) {
    return undefined;
  }

  const map = new Map<string, IRestaurantClosedDate>();
  for (const item of restaurantClosedDates) {
    const key = normalizeDateKey(item.date);
    map.set(key, {
      date: new Date(`${key}T12:00:00`),
      reason: item.reason.trim(),
    } as IRestaurantClosedDate);
  }

  return Array.from(map.values());
};

const get = async (): Promise<IEventSettings> => {
  return EventSettingsRepository.getOrCreate();
};

const update = async ({ payload }: { payload: Partial<IEventSettings> }): Promise<IEventSettings> => {
  const normalizedSkippedDates = normalizeDateArray(payload.skippedDates as unknown as Array<Date | string> | undefined);
  const normalizedOpenDates = normalizeDateArray(payload.openDates as unknown as Array<Date | string> | undefined);
  const normalizedRestaurantClosedDates = normalizeRestaurantClosedDates(
    payload.restaurantClosedDates as unknown as Array<{ date: Date | string; reason: string }> | undefined,
  );

  const nextPayload: Partial<IEventSettings> = {
    ...payload,
  };

  if (normalizedSkippedDates !== undefined) {
    nextPayload.skippedDates = normalizedSkippedDates;
  }

  if (normalizedOpenDates !== undefined) {
    nextPayload.openDates = normalizedOpenDates;
  }

  if (normalizedRestaurantClosedDates !== undefined) {
    nextPayload.restaurantClosedDates = normalizedRestaurantClosedDates;
  }

  const updated = await EventSettingsRepository.update({ data: nextPayload });
  if (!updated) {
    return EventSettingsRepository.getOrCreate();
  }

  return updated;
};

const getOpenDates = async (): Promise<
  Array<{
    date: Date;
    dayName: string;
    isOpen: boolean;
    closureReason: string | null;
  }>
> => {
  const settings = await EventSettingsRepository.getOrCreate();

  const skippedDateSet = new Set(settings.skippedDates.map((date) => normalizeDateKey(date)));
  const openDateSet = new Set(settings.openDates.map((date) => normalizeDateKey(date)));
  const restaurantClosedMap = new Map<string, string>();

  for (const item of settings.restaurantClosedDates) {
    restaurantClosedMap.set(normalizeDateKey(item.date), item.reason);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const result: Array<{
    date: Date;
    dayName: string;
    isOpen: boolean;
    closureReason: string | null;
  }> = [];

  for (let i = 0; i < settings.maxAdvanceDays; i += 1) {
    const date = new Date(today);
    date.setDate(date.getDate() + i);

    const dateKey = normalizeDateKey(date);
    const dayName = getDayOfWeek(date);
    const isWeeklyEventDay = dayName === settings.eventDay;
    const isOpenOverride = openDateSet.has(dateKey);

    if (!isWeeklyEventDay && !isOpenOverride) {
      continue;
    }

    const isSkipped = skippedDateSet.has(dateKey);
    const restaurantClosedReason = restaurantClosedMap.get(dateKey) || null;
    const isOpen = settings.isActive && !isSkipped && !restaurantClosedReason;

    result.push({
      date,
      dayName,
      isOpen,
      closureReason: !settings.isActive
        ? 'Event reservations are currently disabled.'
        : restaurantClosedReason || (isSkipped ? 'This weekly event is skipped on this date.' : null),
    });
  }

  return result;
};

export const EventSettingsService = {
  get,
  update,
  getOpenDates,
};
