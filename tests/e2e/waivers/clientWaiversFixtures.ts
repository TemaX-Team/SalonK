import type { Page } from '@playwright/test';

// Fill out waiver end to end. The shared Development data has no service that
// requires a waiver, and signing or booking would change it for every other test,
// so these helpers give the first service a test waiver and answer the client's
// waiver and booking calls in the browser. Nothing is saved.

export const testWaiver = {
  waiverId: 9001,
  versionNumber: 1,
  titleFr: 'Décharge de test E2E',
  titleEn: 'E2E test waiver',
  bodyFr: 'Je comprends les risques du service de test.',
  bodyEn: 'I understand the risks of the test service.',
};

export interface SignedRequest {
  waiverId: number;
  templateVersion: number;
  signature: string;
  agreed: boolean;
  language: string;
}

/** The first service in the catalogue now requires the test waiver. */
export async function mockFirstServiceNeedsWaiver(page: Page) {
  await page.route(/\/api\/v1\/services$/, async route => {
    if (route.request().method() !== 'GET') {
      await route.continue();
      return;
    }

    const response = await route.fetch();
    const services = (await response.json()) as { waivers?: unknown[] }[];
    if (services.length > 0) {
      services[0] = {
        ...services[0],
        waivers: [{ waiverId: testWaiver.waiverId, titleFr: testWaiver.titleFr, titleEn: testWaiver.titleEn }],
      };
    }
    await route.fulfill({ response, json: services });
  });
}

/**
 * Answers the client's calls to /api/v1/waivers (required, signed): the test
 * waiver is required, starts unsigned (unless alreadySigned), and becomes signed
 * once POSTed. Returns the signed waivers the page sent.
 */
export async function mockClientWaivers(page: Page, alreadySigned = false): Promise<SignedRequest[]> {
  const sent: SignedRequest[] = [];
  let signedDate: string | null = alreadySigned ? '2026-12-01T15:00:00Z' : null;

  const signedWaiver = (request: { signature: string; language: string }) => ({
    signedWaiverId: 1,
    waiverId: testWaiver.waiverId,
    templateVersion: testWaiver.versionNumber,
    titleFr: testWaiver.titleFr,
    titleEn: testWaiver.titleEn,
    bodyFr: testWaiver.bodyFr,
    bodyEn: testWaiver.bodyEn,
    signature: request.signature,
    language: request.language,
    signedDate: signedDate!,
  });

  await page.route(/\/api\/v1\/waivers\/required\?/, route =>
    route.fulfill({ json: [{ ...testWaiver, signed: signedDate !== null, signedDate }] }),
  );

  await page.route(/\/api\/v1\/waivers\/signed$/, async route => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON() as SignedRequest;
      sent.push(body);
      signedDate = new Date().toISOString();
      await route.fulfill({ status: 201, json: signedWaiver(body) });
      return;
    }

    await route.fulfill({
      json: signedDate ? [signedWaiver({ signature: 'Client E2E', language: 'fr' })] : [],
    });
  });

  return sent;
}

/** Answers the booking POST without saving anything. Returns how many were sent. */
export async function mockBooking(page: Page): Promise<{ count: number }> {
  const posts = { count: 0 };

  await page.route(/\/api\/v\d\/clients\/[^/]+\/appointments$/, async route => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }

    posts.count += 1;
    const { startTime } = route.request().postDataJSON() as { startTime: string };
    await route.fulfill({
      status: 201,
      json: {
        appointmentId: '999999',
        startTime,
        endTime: startTime,
        durationMinutes: 60,
        totalPrice: 100,
        status: 'Booked',
        services: [],
        notes: null,
        confirmationSent: true,
      },
    });
  });

  return posts;
}
