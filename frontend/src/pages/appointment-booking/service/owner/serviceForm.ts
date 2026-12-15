import type { NewService, ResourceType } from '../servicesApi';

/**
 * Add Service: the Owner's form, checked with the same rules as the API
 * (CreateServiceDTO) so mistakes are explained before anything is sent.
 * Duration and price are kept as typed; a comma is accepted as the decimal
 * separator in the price, as French speakers write it.
 */
export interface ServiceFormValues {
  nameFr: string;
  nameEn: string;
  descriptionFr: string;
  descriptionEn: string;
  duration: string;
  price: string;
  resourcesNeeded: ResourceType[];
  /** Assign waiver to service: whether clients must sign a waiver, and which ones. */
  waiverRequired: boolean;
  waiverIds: number[];
}

export type ServiceFormField = keyof ServiceFormValues;

export type ServiceFormError =
  | 'required'
  | 'tooLong'
  | 'invalidDuration'
  | 'invalidPrice'
  | 'chooseWaiver';

export type ServiceFormErrors = Partial<Record<ServiceFormField, ServiceFormError>>;

export const NAME_MAX_LENGTH = 150;
export const DESCRIPTION_MAX_LENGTH = 2000;
// Durations go in 15-minute steps, from 15 minutes to one day.
export const DURATION_STEP_MINUTES = 15;
export const MAX_DURATION_MINUTES = 1440;
const MAX_PRICE = 99_999_999.99;

export const EMPTY_SERVICE_FORM: ServiceFormValues = {
  nameFr: '',
  nameEn: '',
  descriptionFr: '',
  descriptionEn: '',
  duration: '',
  price: '',
  resourcesNeeded: [],
  waiverRequired: false,
  waiverIds: [],
};

function checkName(value: string): ServiceFormError | undefined {
  const name = value.trim();
  if (!name) return 'required';
  return name.length > NAME_MAX_LENGTH ? 'tooLong' : undefined;
}

function checkDescription(value: string): ServiceFormError | undefined {
  return value.trim().length > DESCRIPTION_MAX_LENGTH ? 'tooLong' : undefined;
}

function checkDuration(value: string): ServiceFormError | undefined {
  const text = value.trim();
  if (!text) return 'required';
  if (!/^\d+$/.test(text)) return 'invalidDuration';

  const minutes = Number(text);
  const inRange = minutes >= DURATION_STEP_MINUTES && minutes <= MAX_DURATION_MINUTES;
  return inRange && minutes % DURATION_STEP_MINUTES === 0 ? undefined : 'invalidDuration';
}

function checkPrice(value: string): ServiceFormError | undefined {
  const text = value.trim();
  if (!text) return 'required';
  if (!/^\d+([.,]\d{1,2})?$/.test(text)) return 'invalidPrice';

  return readPrice(text) <= MAX_PRICE ? undefined : 'invalidPrice';
}

function readPrice(text: string): number {
  return Number(text.trim().replace(',', '.'));
}

export function validateServiceForm(values: ServiceFormValues): ServiceFormErrors {
  const checks: [ServiceFormField, ServiceFormError | undefined][] = [
    ['nameFr', checkName(values.nameFr)],
    ['nameEn', checkName(values.nameEn)],
    ['descriptionFr', checkDescription(values.descriptionFr)],
    ['descriptionEn', checkDescription(values.descriptionEn)],
    ['duration', checkDuration(values.duration)],
    ['price', checkPrice(values.price)],
    ['waiverIds', values.waiverRequired && values.waiverIds.length === 0 ? 'chooseWaiver' : undefined],
  ];

  return Object.fromEntries(checks.filter(([, error]) => error !== undefined));
}

function blankToNull(text: string): string | null {
  const trimmed = text.trim();
  return trimmed ? trimmed : null;
}

/** Turns a form that passed validateServiceForm into the API request. */
export function toNewService(values: ServiceFormValues): NewService {
  return {
    nameFr: values.nameFr.trim(),
    nameEn: values.nameEn.trim(),
    descriptionFr: blankToNull(values.descriptionFr),
    descriptionEn: blankToNull(values.descriptionEn),
    duration: Number(values.duration.trim()),
    price: readPrice(values.price),
    resourcesNeeded: values.resourcesNeeded,
    // Waivers ticked before "requires a waiver" was unticked are not sent.
    waiverIds: values.waiverRequired ? values.waiverIds : [],
  };
}
