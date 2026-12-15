import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createWaiver,
  createWaiverVersion,
  getWaivers,
  getWaiverVersions,
  waiverBody,
  waiverTitle,
  WaiverUnchangedError,
  type NewWaiver,
  type Waiver,
  type WaiverVersion,
} from '@/pages/client-management/waiver/waiversApi';

// API Client calling WaiverController (/api/v1/waivers). Waivers are immutable:
// an edit is a POST that saves the next version.

const waiver: Waiver = {
  waiverId: 3,
  active: true,
  versionNumber: 2,
  titleFr: 'Extensions de cils',
  titleEn: 'Eyelash extensions',
  bodyFr: 'Je comprends les risques.',
  bodyEn: 'I understand the risks.',
  createdAt: '2026-12-01T12:00:00Z',
  updatedAt: '2026-12-10T12:00:00Z',
};

const request: NewWaiver = {
  titleFr: 'Extensions de cils',
  titleEn: 'Eyelash extensions',
  bodyFr: 'Je comprends les risques.',
  bodyEn: 'I understand the risks.',
};

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('waiversApi', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('getWaivers sends GET /api/v1/waivers and returns the waivers', async () => {
    const fetchMock = mockFetch(200, [waiver]);

    await expect(getWaivers()).resolves.toEqual([waiver]);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/waivers');
    expect(init.method).toBe('GET');
  });

  it('getWaivers rejects with a readable error when the API fails', async () => {
    mockFetch(500, {});

    await expect(getWaivers()).rejects.toThrow('Failed to load waivers (HTTP 500).');
  });

  it('getWaiverVersions sends GET /api/v1/waivers/{id}/versions', async () => {
    const version: WaiverVersion = {
      waiverVersionId: 31,
      waiverId: 3,
      versionNumber: 1,
      titleFr: 'Cils',
      titleEn: 'Lashes',
      bodyFr: 'Texte',
      bodyEn: 'Text',
      createdAt: '2026-12-01T12:00:00Z',
    };
    const fetchMock = mockFetch(200, [version]);

    await expect(getWaiverVersions(3)).resolves.toEqual([version]);

    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/waivers/3/versions');
  });

  it('getWaiverVersions rejects with a readable error when the API fails', async () => {
    mockFetch(404, {});

    await expect(getWaiverVersions(3)).rejects.toThrow('Failed to load the waiver history (HTTP 404).');
  });

  it('createWaiver sends POST /api/v1/waivers with the waiver and returns it', async () => {
    const fetchMock = mockFetch(201, waiver);

    await expect(createWaiver(request)).resolves.toEqual(waiver);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/waivers');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual(request);
  });

  it('createWaiver rejects with a readable error when the API refuses it', async () => {
    mockFetch(400, { errors: { TitleEn: ['Required'] } });

    await expect(createWaiver(request)).rejects.toThrow('Failed to create waiver (HTTP 400).');
  });

  it('createWaiverVersion sends POST /api/v1/waivers/{id}/versions and returns the waiver', async () => {
    const fetchMock = mockFetch(201, waiver);

    await expect(createWaiverVersion(3, request)).resolves.toEqual(waiver);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/waivers/3/versions');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual(request);
  });

  it('createWaiverVersion tells when the text is the same as the current version', async () => {
    mockFetch(400, { errors: { waiver: ['The text is the same as the current version.'] } });

    await expect(createWaiverVersion(3, request)).rejects.toBeInstanceOf(WaiverUnchangedError);
  });

  it.each([
    [400, { errors: { TitleEn: ['Required'] } }],
    [400, 'not json'],
    [404, {}],
  ])('createWaiverVersion rejects with a readable error for HTTP %s', async (status, body) => {
    mockFetch(status, body);

    await expect(createWaiverVersion(3, request)).rejects.toThrow(
      `Failed to save the waiver version (HTTP ${status}).`
    );
  });

  it.each([
    ['getWaivers', () => getWaivers()],
    ['getWaiverVersions', () => getWaiverVersions(3)],
    ['createWaiver', () => createWaiver(request)],
    ['createWaiverVersion', () => createWaiverVersion(3, request)],
  ])('%s passes on errors that are not API errors', async (_, call) => {
    const offline = new TypeError('Failed to fetch');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(offline));

    await expect(call()).rejects.toBe(offline);
  });

  it('gives the title and text in the page language', () => {
    expect(waiverTitle(waiver, 'fr-CA')).toBe('Extensions de cils');
    expect(waiverTitle(waiver, 'en')).toBe('Eyelash extensions');
    expect(waiverBody(waiver, 'FR')).toBe('Je comprends les risques.');
    expect(waiverBody(waiver, 'en-CA')).toBe('I understand the risks.');
  });
});
