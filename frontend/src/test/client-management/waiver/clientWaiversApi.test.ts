import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getMyWaiverSignatures,
  getPendingWaivers,
  getRequiredWaivers,
  signWaiver,
  WaiverOutdatedError,
  type RequiredWaiver,
  type SignWaiverRequest,
  type WaiverSignature,
} from '@/pages/client-management/waiver/waiversApi';

// Fill out waiver: the API Client calling ClientWaiversController
// (/api/v1/clients/me/waivers) for the signed-in client.

const required: RequiredWaiver = {
  waiverId: 3,
  waiverVersionId: 32,
  versionNumber: 2,
  titleFr: 'Extensions de cils',
  titleEn: 'Eyelash extensions',
  bodyFr: 'Je comprends les risques de la colle.',
  bodyEn: 'I understand the risks of the glue.',
  signed: false,
  signedAt: null,
};

const signature: WaiverSignature = {
  waiverSignatureId: 500,
  waiverId: 3,
  waiverVersionId: 32,
  versionNumber: 2,
  titleFr: 'Extensions de cils',
  titleEn: 'Eyelash extensions',
  bodyFr: 'Je comprends les risques de la colle.',
  bodyEn: 'I understand the risks of the glue.',
  signedName: 'Maria Garcia',
  language: 'fr',
  signedAt: '2026-12-16T15:00:00Z',
};

const request: SignWaiverRequest = {
  waiverId: 3,
  waiverVersionId: 32,
  signedName: 'Maria Garcia',
  agreed: true,
  language: 'fr',
};

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('client waivers API', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('getRequiredWaivers asks for the waivers of every selected service', async () => {
    const fetchMock = mockFetch(200, [required]);

    await expect(getRequiredWaivers([1, 4])).resolves.toEqual([required]);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/clients/me/waivers/required?serviceIds=1&serviceIds=4');
    expect(init.method).toBe('GET');
  });

  it('getRequiredWaivers rejects with a readable error when the API fails', async () => {
    mockFetch(500, {});

    await expect(getRequiredWaivers([1])).rejects.toThrow('Failed to load the required waivers (HTTP 500).');
  });

  it('signWaiver posts the signature and returns it', async () => {
    const fetchMock = mockFetch(201, signature);

    await expect(signWaiver(request)).resolves.toEqual(signature);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/clients/me/waivers/signatures');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual(request);
  });

  // Signing twice keeps the first signature: the API answers 200 with it.
  it('signWaiver accepts a waiver that was already signed', async () => {
    mockFetch(200, signature);

    await expect(signWaiver(request)).resolves.toEqual(signature);
  });

  it('signWaiver rejects with WaiverOutdatedError when the owner saved a new version', async () => {
    mockFetch(409, { code: 'WAIVER_VERSION_OUTDATED' });

    await expect(signWaiver(request)).rejects.toBeInstanceOf(WaiverOutdatedError);
  });

  it('signWaiver rejects with a readable error for any other failure', async () => {
    mockFetch(400, { errors: { SignedName: ['Required'] } });

    await expect(signWaiver(request)).rejects.toThrow('Failed to sign the waiver (HTTP 400).');
  });

  it('getMyWaiverSignatures returns every waiver the client signed', async () => {
    const fetchMock = mockFetch(200, [signature]);

    await expect(getMyWaiverSignatures()).resolves.toEqual([signature]);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/clients/me/waivers/signatures');
    expect(init.method).toBe('GET');
  });

  it('getMyWaiverSignatures rejects with a readable error when the API fails', async () => {
    mockFetch(500, {});

    await expect(getMyWaiverSignatures()).rejects.toThrow('Failed to load your waivers (HTTP 500).');
  });

  // An appointment the owner booked by phone: the client signs from their profile.
  it('getPendingWaivers returns the waivers to sign before upcoming appointments, as not signed', async () => {
    const { signed: _signed, signedAt: _signedAt, ...fields } = required;
    const fetchMock = mockFetch(200, [{ ...fields, neededBy: '2026-12-22T19:00:00Z' }]);

    await expect(getPendingWaivers()).resolves.toEqual([
      { ...required, neededBy: '2026-12-22T19:00:00Z' },
    ]);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/clients/me/waivers/pending');
    expect(init.method).toBe('GET');
  });

  it('getPendingWaivers rejects with a readable error when the API fails', async () => {
    mockFetch(500, {});

    await expect(getPendingWaivers()).rejects.toThrow('Failed to load your waivers to sign (HTTP 500).');
  });
});
