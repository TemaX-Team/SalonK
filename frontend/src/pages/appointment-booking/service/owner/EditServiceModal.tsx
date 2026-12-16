import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { serviceName, updateService, type SalonService } from '../servicesApi';
import OwnerServiceDialog from './OwnerServiceDialog';
import OwnerServiceForm from './OwnerServiceForm';
import { fromService, toNewService, type ServiceFormValues } from './serviceForm';
import type { WaiverOptions } from './useWaiverOptions';

interface EditServiceModalProps {
  service: SalonService;
  waivers: WaiverOptions;
  onCancel: () => void;
  onSaved: (service: SalonService) => void;
}

const TITLE_ID = 'edit-service-title';

/**
 * OWN-SLK-75 Edit service: the Owner changes a service in a window, filled with
 * the service as it is, with the same fields and rules as Add Service. Editing
 * does not change whether the service is active.
 */
export default function EditServiceModal({ service, waivers, onCancel, onSaved }: EditServiceModalProps) {
  const { t, i18n } = useTranslation('owner');
  const [saving, setSaving] = useState(false);
  const [initialValues] = useState(() => fromService(service, i18n.language));

  async function save(values: ServiceFormValues) {
    const saved = await updateService(service.serviceId, toNewService(values));
    onSaved(saved);
  }

  return (
    <OwnerServiceDialog titleId={TITLE_ID} closable={!saving} onClose={onCancel}>
      <h2 id={TITLE_ID}>
        {t('serviceManagement.editTitle', { name: serviceName(service, i18n.language) })}
      </h2>
      <OwnerServiceForm
        idPrefix="edit-service"
        labelledBy={TITLE_ID}
        initialValues={initialValues}
        currentWaivers={service.waivers}
        waivers={waivers}
        submitLabel={t('serviceManagement.saveChanges')}
        errorMessage={t('serviceManagement.updateError')}
        onSubmit={save}
        onCancel={onCancel}
        onSavingChange={setSaving}
        focusFirstField
      />
    </OwnerServiceDialog>
  );
}
