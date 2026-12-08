import { useEffect, useState } from 'react';
import { Modal, Btn } from '../pages/admin/ui';

let enqueue = null;
let nextId = 0;

function ask(options) {
  return new Promise((resolve) => {
    if (!enqueue) {
      resolve(false);
      return;
    }
    enqueue({ id: ++nextId, ...options, resolve });
  });
}

export const confirmDialog = (options = {}) => ask({ kind: 'confirm', ...options });

export const alertDialog = (options = {}) => ask({ kind: 'alert', ...options });

export function ConfirmDialogHost() {
  const [queue, setQueue] = useState([]);
  const current = queue[0];

  useEffect(() => {
    enqueue = (req) => setQueue((q) => [...q, req]);
    return () => { enqueue = null; };
  }, []);

  const close = (value) => {
    current?.resolve(value);
    setQueue((q) => q.slice(1));
  };

  const isAlert = current?.kind === 'alert';

  return (
    <Modal open={!!current} onClose={() => close(isAlert ? undefined : false)} width="max-w-md">
      {current && (
        <div className="space-y-4 p-6">
          <h2 className="pr-10 font-sans text-lg font-black">
            {current.title || (isAlert ? 'Notice' : 'Are you sure?')}
          </h2>
          {current.message && <p className="text-xs leading-relaxed text-white/60">{current.message}</p>}
          <div className="flex justify-end gap-2">
            {!isAlert && (
              <Btn variant="soft" onClick={() => close(false)}>{current.cancelLabel || 'Cancel'}</Btn>
            )}
            <Btn onClick={() => close(isAlert ? undefined : true)}>{current.confirmLabel || (isAlert ? 'OK' : 'Confirm')}</Btn>
          </div>
        </div>
      )}
    </Modal>
  );
}
