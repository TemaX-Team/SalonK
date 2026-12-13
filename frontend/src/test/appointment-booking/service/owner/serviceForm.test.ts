import { describe, expect, it } from 'vitest';
import {
  EMPTY_SERVICE_FORM,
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
    });
  });
});
