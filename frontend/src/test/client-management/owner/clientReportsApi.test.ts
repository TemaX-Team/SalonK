import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/shared/api/apiClient';
import { ownerClientApi } from '@/pages/client-management/owner/helpers/ownerClientApi';
import { ClientReportReason } from '@/pages/client-management/owner/helpers/ownerClientTypes';

vi.mock('@/shared/api/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    put: vi.fn(),
    post: vi.fn(),
  },
}));

describe('Client reports API', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  const report = {
    clientReportId: '1',
    reason: 'NoShow',
    notes: 'Missed appointment',
    createdAt: '2026-12-14T20:00:00Z',
  };

  it('retrieves the report history', async () => {
    const response = {
      clientId: '1',
      totalReports: 1,
      reports: [report],
    };

    vi.mocked(apiClient.get).mockResolvedValue(response);

    const result = await ownerClientApi.getClientReports('1');

    expect(apiClient.get).toHaveBeenCalledWith('/api/v2/clients/1/reports', {
      signal: undefined,
    });

    expect(result).toEqual(response);
  });

  it('passes the abort signal when retrieving reports', async () => {
    const controller = new AbortController();

    vi.mocked(apiClient.get).mockResolvedValue({
      clientId: '1',
      totalReports: 0,
      reports: [],
    });

    await ownerClientApi.getClientReports('1', controller.signal);

    expect(apiClient.get).toHaveBeenCalledWith('/api/v2/clients/1/reports', {
      signal: controller.signal,
    });
  });

  it('encodes the client ID when retrieving reports', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      clientId: 'client/1',
      totalReports: 0,
      reports: [],
    });

    await ownerClientApi.getClientReports('client/1');

    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/v2/clients/client%2F1/reports',
      { signal: undefined }
    );
  });

  it('creates a report with notes', async () => {
    const request = {
      reason: ClientReportReason.NoShow,
      notes: 'Missed appointment',
    };

    vi.mocked(apiClient.post).mockResolvedValue(report);

    const result = await ownerClientApi.createClientReport('1', request);

    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v2/clients/1/reports',
      request
    );

    expect(result).toEqual(report);
  });

  it.each([
    ClientReportReason.NoShow,
    ClientReportReason.RequestedModification,
    ClientReportReason.DifficultClient,
  ])('creates a report with reason %s without notes', async reason => {
    const request = {
      reason,
      notes: null,
    };

    vi.mocked(apiClient.post).mockResolvedValue({
      ...report,
      reason: ClientReportReason[reason],
      notes: null,
    });

    await ownerClientApi.createClientReport('1', request);

    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v2/clients/1/reports',
      request
    );
  });

  it('encodes the client ID when creating reports', async () => {
    const request = {
      reason: ClientReportReason.NoShow,
      notes: null,
    };

    vi.mocked(apiClient.post).mockResolvedValue(report);

    await ownerClientApi.createClientReport('client/1', request);

    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v2/clients/client%2F1/reports',
      request
    );
  });

  it('propagates report retrieval errors', async () => {
    vi.mocked(apiClient.get).mockRejectedValue(
      new Error('Unable to load reports')
    );

    await expect(ownerClientApi.getClientReports('1')).rejects.toThrow(
      'Unable to load reports'
    );
  });

  it('propagates report creation errors', async () => {
    vi.mocked(apiClient.post).mockRejectedValue(
      new Error('Unable to create report')
    );

    await expect(
      ownerClientApi.createClientReport('1', {
        reason: ClientReportReason.NoShow,
        notes: null,
      })
    ).rejects.toThrow('Unable to create report');
  });
});
