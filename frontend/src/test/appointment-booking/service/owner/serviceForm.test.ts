import { describe, expect, it } from 'vitest';
import {
  EMPTY_SERVICE_FORM,
  fromService,
  toNewService,
  validateServiceForm,
  type ServiceFormValues,
} from '@/pages/appointment-booking/service/owner/serviceForm';
import { RESOURCE_TYPES } from '@/pages/appointment-booking/service/servicesApi';

// Add Service: the owner's form follows the same rules as the API (CreateServiceDTO).

const valid: ServiceFormValues = {
  nameFr: 'Maquillage complet',
  nameEn: 'Full makeup',
  descriptionFr: 'Maquillage pour toute occasion',
  descriptionEn: 'Makeup for any occasion',
  duration: '60',
  price: '45.50',
  resourcesNeeded: [RESOURCE_TYPES.Chair],
  waiverRequired: false,
  waiverIds: [],
};

describe('validateServiceForm', () => {
  it('accepts a complete service', () => {
    expect(validateServiceForm(valid)).toEqual({});
  });

  it('accepts a service without descriptions or resources', () => {
    expect(
      validateServiceForm({ ...valid, descriptionFr: '', descriptionEn: ' ', resourcesNeeded: [] })
    ).toEqual({});
  });

  it('starts from an empty form that needs names, duration and price', () => {
    expect(validateServiceForm(EMPTY_SERVICE_FORM)).toEqual({
      nameFr: 'required',
      nameEn: 'required',
      duration: 'required',
      price: 'required',
    });
  });

  it('treats names made of spaces as missing', () => {
    expect(validateServiceForm({ ...valid, nameFr: '   ', nameEn: '  ' })).toEqual({
      nameFr: 'required',
      nameEn: 'required',
    });
  });

  it('limits names to 150 characters and descriptions to 2000', () => {
    expect(
      validateServiceForm({
        ...valid,
        nameFr: 'a'.repeat(151),
        nameEn: 'a'.repeat(150),
        descriptionFr: 'a'.repeat(2001),
        descriptionEn: 'a'.repeat(2000),
      })
    ).toEqual({ nameFr: 'tooLong', descriptionFr: 'tooLong' });
  });

  it.each(['0', '1', '10', '50', '61', '1439', '1441', '1455', '-15', '12.5', 'abc', '1e2'])('rejects a duration of "%s"', duration => {
    expect(validateServiceForm({ ...valid, duration })).toEqual({ duration: 'invalidDuration' });
  });

  it.each(['15', '45', '1440', ' 90 '])('accepts a duration of "%s"', duration => {
    expect(validateServiceForm({ ...valid, duration })).toEqual({});
  });

  it.each(['-1', '45.555', 'abc', '100000000', '1,2,3', '.5'])('rejects a price of "%s"', price => {
    expect(validateServiceForm({ ...valid, price })).toEqual({ price: 'invalidPrice' });
  });

  it.each(['0', '45', '45.5', '45,50', '99999999.99'])('accepts a price of "%s"', price => {
    expect(validateServiceForm({ ...valid, price })).toEqual({});
  });

  // Assign waiver to service: ticking "requires a waiver" means choosing at least one.
  it('asks for a waiver when the service requires one but none is chosen', () => {
    expect(validateServiceForm({ ...valid, waiverRequired: true, waiverIds: [] })).toEqual({
      waiverIds: 'chooseWaiver',
    });
  });

  it('accepts a service that requires the waivers chosen', () => {
    expect(validateServiceForm({ ...valid, waiverRequired: true, waiverIds: [3, 1] })).toEqual({});
  });

  it('starts with no waiver required', () => {
    expect(EMPTY_SERVICE_FORM.waiverRequired).toBe(false);
    expect(EMPTY_SERVICE_FORM.waiverIds).toEqual([]);
  });
});

describe('toNewService', () => {
  it('trims text, turns blank descriptions into null and reads numbers', () => {
    expect(
      toNewService({
        ...valid,
        nameFr: '  Manucure ',
        nameEn: ' Manicure ',
        descriptionFr: '   ',
        descriptionEn: ' Classic manicure ',
        duration: ' 45 ',
        price: '30,25',
        resourcesNeeded: [RESOURCE_TYPES.Bed, RESOURCE_TYPES.Chair],
      })
    ).toEqual({
      nameFr: 'Manucure',
      nameEn: 'Manicure',
      descriptionFr: null,
      descriptionEn: 'Classic manicure',
      duration: 45,
      price: 30.25,
      resourcesNeeded: [RESOURCE_TYPES.Bed, RESOURCE_TYPES.Chair],
      waiverIds: [],
    });
  });

  it('sends the chosen waivers when the service requires one', () => {
    expect(toNewService({ ...valid, waiverRequired: true, waiverIds: [2, 5] }).waiverIds).toEqual([2, 5]);
  });

  // Waivers ticked and then "requires a waiver" unticked are not sent.
  it('sends no waivers when the service does not require one', () => {
    expect(toNewService({ ...valid, waiverRequired: false, waiverIds: [2] }).waiverIds).toEqual([]);
  });
});

// OWN-SLK-75 Edit service: the form opens filled with the service as it is.
describe('fromService', () => {
  const lashes = {
    serviceId: 2,
    nameFr: 'Pose de cils',
    nameEn: 'Lash extensions',
    descriptionFr: null,
    descriptionEn: 'Classic extensions',
    duration: 90,
    price: 120.5,
    resourcesNeeded: [RESOURCE_TYPES.Bed],
    waivers: [{ waiverId: 3, titleFr: 'Cils', titleEn: 'Lashes' }],
    active: true,
  };

  it('fills every field, with a missing description left empty', () => {
    expect(fromService(lashes, 'en')).toEqual({
      nameFr: 'Pose de cils',
      nameEn: 'Lash extensions',
      descriptionFr: '',
      descriptionEn: 'Classic extensions',
      duration: '90',
      price: '120.50',
      resourcesNeeded: [RESOURCE_TYPES.Bed],
      waiverRequired: true,
      waiverIds: [3],
    });
  });

  it('writes the price with a decimal comma in French, and whole prices without decimals', () => {
    expect(fromService(lashes, 'fr').price).toBe('120,50');
    expect(fromService({ ...lashes, price: 45 }, 'fr').price).toBe('45');
  });

  it('starts with no resources and no waiver when the service has none', () => {
    const plain = fromService({ ...lashes, resourcesNeeded: undefined, waivers: undefined }, 'fr');

    expect(plain.resourcesNeeded).toEqual([]);
    expect(plain.waiverRequired).toBe(false);
    expect(plain.waiverIds).toEqual([]);
  });

  it('gives a form that passes validation and sends the service back unchanged', () => {
    const values = fromService(lashes, 'fr');

    expect(validateServiceForm(values)).toEqual({});
    expect(toNewService(values)).toEqual({
      nameFr: 'Pose de cils',
      nameEn: 'Lash extensions',
      descriptionFr: null,
      descriptionEn: 'Classic extensions',
      duration: 90,
      price: 120.5,
      resourcesNeeded: [RESOURCE_TYPES.Bed],
      waiverIds: [3],
    });
  });
});
