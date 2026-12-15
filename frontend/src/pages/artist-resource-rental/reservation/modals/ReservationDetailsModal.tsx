import { useEffect, useState } from 'react';
import { Modal, Button, Spinner } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { getReservationDetails } from '../helpers/resourceScheduleApi';
import type { ReservationDetails } from '../helpers/resourceScheduleTypes';
import {
  formatDate,
  formatTime,
  localDate,
} from '../helpers/resourceScheduleUtils';
import './ReservationDetailModal.css';

interface ReservationDetailsModalProps {
  reservationId: number;
  onClose: () => void;
}

export default function ReservationDetailsModal({
  reservationId,
  onClose,
}: ReservationDetailsModalProps) {
  const { t, i18n } = useTranslation('schedule');

  const locale = i18n.language.startsWith('fr')
    ? 'fr-CA'
    : 'en-CA';

  const [details, setDetails] =
    useState<ReservationDetails | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError(false);
    setDetails(null);

    getReservationDetails(
      reservationId,
      controller.signal,
    )
      .then(data => {
        if (!controller.signal.aborted) {
          setDetails(data);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [reservationId]);

  return (
    <Modal
        show
        onHide={onClose}
        centered
        className="reservation-details-modal"
        aria-labelledby="reservation-details-title"
        >
      <Modal.Header
        closeButton
        closeLabel={t('reservationDetails.close')}
        >
        <div className="reservation-modal-heading">
            <span className="reservation-modal-eyebrow">
            SalonK
            </span>

            <Modal.Title id="reservation-details-title">
            {t('reservationDetails.title')}
            </Modal.Title>
        </div>
        </Modal.Header>

      <Modal.Body>
        {loading && (
          <div
            className="text-center py-4"
            role="status"
          >
            <Spinner
              animation="border"
              aria-hidden="true"
            />

            <p className="mt-2">
              {t('reservationDetails.loading')}
            </p>
          </div>
        )}

        {error && (
          <p className="text-danger" role="alert">
            {t('reservationDetails.error')}
          </p>
        )}
            {!loading && !error && details && (
            <div className="reservation-details-content">
                <dl>
                <div className="reservation-detail-item">
                    <dt>
                    {t('reservationDetails.reservationNumber')}
                    </dt>
                    <dd>#{details.reservationId}</dd>
                </div>

                <div className="reservation-detail-item">
                    <dt>
                    {t('reservationDetails.resource')}
                    </dt>
                    <dd>
                    {t(
                        `reservationDetails.resourceTypes.${details.resourceType}`
                    )}
                    {' #'}{details.resourceId}
                    </dd>
                </div>
                <div className="reservation-detail-item reservation-detail-item--full">
                  <dt>
                    {t('reservationDetails.artist')}
                  </dt>
                  <dd>
                    {details.artistName}
                  </dd>
                </div>

                <div className="reservation-detail-item">
                    <dt>
                    {t('reservationDetails.start')}
                    </dt>
                    <dd>
                    <span className="reservation-detail-date">
                        {formatDate(
                        localDate(new Date(details.startTime)),
                        locale,
                        )}
                    </span>

                    <span className="reservation-detail-time">
                        {formatTime(details.startTime, locale)}
                    </span>
                    </dd>
                </div>

                <div className="reservation-detail-item">
                    <dt>
                    {t('reservationDetails.end')}
                    </dt>
                    <dd>
                    <span className="reservation-detail-date">
                        {formatDate(
                        localDate(new Date(details.endTime)),
                        locale,
                        )}
                    </span>

                    <span className="reservation-detail-time">
                        {formatTime(details.endTime, locale)}
                    </span>
                    </dd>
                </div>

                <div className="reservation-detail-item reservation-detail-item--full">
                    <dt>
                    {t('reservationDetails.status')}
                    </dt>
                    <dd>
                    <span
                        className={`reservation-status reservation-status--${details.status.toLowerCase()}`}
                    >
                        {t(
                        `reservationDetails.statuses.${details.status}`
                        )}
                    </span>
                    </dd>
                </div>

                <div className="reservation-detail-item reservation-detail-item--full reservation-detail-notes">
                    <dt>
                    {t('reservationDetails.notes')}
                    </dt>
                    <dd>
                    {details.note?.trim() ||
                        t('reservationDetails.noNotes')}
                    </dd>
                </div>
                </dl>
            </div>

        )}
      </Modal.Body>

      <Modal.Footer>
        <Button
          variant="secondary"
          onClick={onClose}
        >
          {t('reservationDetails.close')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
