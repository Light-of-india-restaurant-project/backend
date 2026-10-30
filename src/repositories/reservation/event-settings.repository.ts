import { EventSettingsModel } from '../../models/reservation/event-settings.model';

import type { IEventSettings } from '../../models/reservation/event-settings.model';
import type { RepositoryOptions } from '../repository.types';

const defaultEventSettings = {
  titleEn: 'Dinner Night with Ustad Faiyaz Hussain',
  titleNl: 'Dinner Night met Ustad Faiyaz Hussain',
  subtitleEn: 'Geet, Ghazal & Bollywood Songs',
  subtitleNl: 'Geet, Ghazal & Bollywood Songs',
  descriptionEn:
    'An elegant live-music dinner evening inspired by our featured event poster. Enjoy an authentic Indian buffet and a vibrant stage performance in a refined setting.',
  descriptionNl:
    'Een elegante live-muziek dineravond, geinspireerd op onze eventposter. Geniet van een authentiek Indiaas buffet en een levendige podiumshow in een verfijnde setting.',
  timeEn: 'Buffet 18:00 - 20:30 | Restaurant 16:00 - 22:00',
  timeNl: 'Buffet 18:00 - 20:30 | Restaurant 16:00 - 22:00',
  locationEn: 'Kortekade 1, Kralingen, Rotterdam',
  locationNl: 'Kortekade 1, Kralingen, Rotterdam',
  host: 'Gastheer Zafar',
  contactPhonePrimary: '06-38970292',
  contactPhoneSecondary: '010-3072299',
  contactEmail: 'zafar@lightofindia.nl',
  pricePerPerson: 32.5,
  currency: 'EUR',
  eventDay: 'sunday',
  maxAdvanceDays: 90,
  minGuestsPerReservation: 1,
  maxGuestsPerReservation: 20,
  skippedDates: [],
  openDates: [],
  restaurantClosedDates: [],
  isActive: true,
} as const;

const get = async ({ options }: { options?: RepositoryOptions } = {}): Promise<IEventSettings | null> => {
  return EventSettingsModel.findOne({}, undefined, { session: options?.session });
};

const getOrCreate = async ({ options }: { options?: RepositoryOptions } = {}): Promise<IEventSettings> => {
  let settings = await get({ options });

  if (!settings) {
    const created = await EventSettingsModel.create(
      [defaultEventSettings],
      options?.session ? { session: options.session } : undefined,
    );
    settings = created[0];
  }

  return settings;
};

const update = async ({
  data,
  options,
}: {
  data: Partial<IEventSettings>;
  options?: RepositoryOptions;
}): Promise<IEventSettings | null> => {
  return EventSettingsModel.findOneAndUpdate({}, data, {
    new: true,
    upsert: true,
    session: options?.session,
  });
};

export const EventSettingsRepository = {
  get,
  getOrCreate,
  update,
};
