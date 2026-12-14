import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const repositoryRoot = resolve(__dirname, '../../..');

export function deleteTestReservation(
  reservationId: number
): void {
  if (
    !Number.isSafeInteger(reservationId) ||
    reservationId <= 0
  ) {
    throw new Error('Invalid reservation ID for cleanup.');
  }

  const sql = `
    DELETE FROM "Reservations"
    WHERE "reservationId" = ${reservationId};
  `;

  const result = execFileSync(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      'database',
      'psql',
      '-U',
      'salonk',
      '-d',
      'salonk',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      sql,
    ],
    {
      cwd: repositoryRoot,
      encoding: 'utf8',
      timeout: 15_000,
    }
  );

  console.log(
    `[Cleanup] Reservation #${reservationId}: ${result.trim()}`
  );
}