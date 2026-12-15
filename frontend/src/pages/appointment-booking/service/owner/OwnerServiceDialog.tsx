import { useEffect, useRef, type ReactNode } from 'react';

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), ' +
  'textarea:not([disabled]), a[href], [tabindex="0"]';

interface OwnerServiceDialogProps {
  /** The id of the heading inside the dialog that names it. */
  titleId: string;
  /** The id of the text that describes it, if any. */
  describedBy?: string;
  /** False while something is being saved: Escape then does nothing. */
  closable: boolean;
  onClose: () => void;
  /** Focus the dialog itself when it opens (otherwise its content places focus). */
  focusDialog?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * OWN-SLK-75: the modal window of the Owner's Services page (Edit service,
 * Deactivate service). Focus stays inside it, Escape closes it, and the page
 * behind does not scroll. The page decides where focus goes once it closes.
 */
export default function OwnerServiceDialog({
  titleId,
  describedBy,
  closable,
  onClose,
  focusDialog = false,
  className,
  children,
}: OwnerServiceDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (focusDialog) dialogRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
    };
    // Only when the dialog opens.
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (closable) onClose();
        return;
      }

      if (event.key !== 'Tab') return;

      const dialog = dialogRef.current;
      const elements = dialog?.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (!dialog || !elements?.length) {
        event.preventDefault();
        return;
      }

      const first = elements[0];
      const last = elements[elements.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || active === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [closable, onClose]);

  return (
    <div className="owner-services-dialog-backdrop">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        tabIndex={-1}
        className={['owner-services-dialog', className].filter(Boolean).join(' ')}
      >
        {children}
      </div>
    </div>
  );
}
