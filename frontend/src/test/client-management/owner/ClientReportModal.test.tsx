import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ClientReportModal from '@/pages/client-management/owner/modals/ClientReportModal';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

describe('ClientReportModal', () => {
  const onClose = vi.fn();
  const onSubmit = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();

    HTMLDialogElement.prototype.showModal = vi.fn(function (
      this: HTMLDialogElement
    ) {
      this.setAttribute('open', '');
    });

    HTMLDialogElement.prototype.close = vi.fn(function (
      this: HTMLDialogElement
    ) {
      this.removeAttribute('open');
    });

    onSubmit.mockResolvedValue(undefined);
  });

  function setup() {
    return render(
      <ClientReportModal
        clientName="Maria Garcia"
        onClose={onClose}
        onSubmit={onSubmit}
      />
    );
  }

  it('opens the report dialog', () => {
    setup();

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('modalTitle')).toBeInTheDocument();
  });

  it('disables submission until a reason is selected', () => {
    setup();

    expect(screen.getByRole('button', { name: 'submit' })).toBeDisabled();
  });

  it('displays all three report reasons', () => {
    setup();

    expect(
      screen.getByRole('option', { name: 'reasons.NoShow' })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('option', {
        name: 'reasons.RequestedModification',
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('option', {
        name: 'reasons.DifficultClient',
      })
    ).toBeInTheDocument();
  });

  it.each([1, 2, 3])('submits reason %s without notes', async reason => {
    setup();

    fireEvent.change(screen.getByLabelText('reason'), {
      target: { value: String(reason) },
    });

    fireEvent.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        reason,
        notes: null,
      });

      expect(onClose).toHaveBeenCalled();
    });
  });

  it('submits trimmed notes', async () => {
    setup();

    fireEvent.change(screen.getByLabelText('reason'), {
      target: { value: '1' },
    });

    fireEvent.change(screen.getByLabelText('notes'), {
      target: { value: '  Missed appointment  ' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        reason: 1,
        notes: 'Missed appointment',
      });
    });
  });

  it('treats whitespace notes as null', async () => {
    setup();

    fireEvent.change(screen.getByLabelText('reason'), {
      target: { value: '1' },
    });

    fireEvent.change(screen.getByLabelText('notes'), {
      target: { value: '   ' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        reason: 1,
        notes: null,
      });
    });
  });

  it('updates the character counter', () => {
    setup();

    const notes = screen.getByLabelText('notes');

    expect(notes).toHaveAttribute('maxlength', '2000');

    fireEvent.change(notes, {
      target: { value: 'Hello' },
    });

    expect(screen.getByText('5/2000')).toBeInTheDocument();
  });

  it('cancels without submitting', () => {
    setup();

    fireEvent.click(screen.getByRole('button', { name: 'cancel' }));

    expect(onClose).toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('closes using the close button', () => {
    setup();

    fireEvent.click(screen.getByRole('button', { name: 'close' }));

    expect(onClose).toHaveBeenCalled();
  });

  it('closes using Escape', () => {
    setup();

    fireEvent(
      screen.getByRole('dialog'),
      new Event('cancel', { cancelable: true })
    );

    expect(onClose).toHaveBeenCalled();
  });

  it('displays submission errors without closing', async () => {
    onSubmit.mockRejectedValueOnce(new Error('API error'));

    setup();

    fireEvent.change(screen.getByLabelText('reason'), {
      target: { value: '1' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'submit' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('submitError');

    expect(onClose).not.toHaveBeenCalled();

    expect(screen.getByRole('button', { name: 'submit' })).toBeEnabled();
  });

  it('prevents duplicate submissions while saving', async () => {
    let resolve: () => void = () => {};

    onSubmit.mockImplementation(
      () =>
        new Promise<void>(done => {
          resolve = done;
        })
    );

    setup();

    fireEvent.change(screen.getByLabelText('reason'), {
      target: { value: '1' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'submit' }));

    expect(screen.getByRole('button', { name: 'submitting' })).toBeDisabled();

    expect(screen.getByRole('button', { name: 'cancel' })).toBeDisabled();

    fireEvent(
      screen.getByRole('dialog'),
      new Event('cancel', { cancelable: true })
    );

    expect(onClose).not.toHaveBeenCalled();
    expect(onSubmit).toHaveBeenCalledTimes(1);

    resolve();

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('closes the native dialog on unmount', () => {
    const { unmount } = setup();

    unmount();

    expect(HTMLDialogElement.prototype.close).toHaveBeenCalled();
  });
});
