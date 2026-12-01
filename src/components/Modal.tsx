import { ReactNode, useEffect, useRef } from 'react';

/** Elementos que entram na ordem de Tab dentro do modal. */
const FOCUSABLE = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

interface Props {
  title: string;
  icon?: string;
  size?: 'normal' | 'wide';
  onClose: () => void;
  children: ReactNode;
}

export default function Modal({ title, icon, size = 'normal', onClose, children }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  // O onClose muda a cada render do pai; guardar em ref mantém o efeito estável
  // e evita devolver o foco a cada atualização de estado do jogo.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    const focusables = () => Array.from(
      dialog?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [],
    ).filter((element) => element.offsetParent !== null);

    // O foco entra no diálogo: o leitor de tela anuncia o título e o Tab fica preso aqui.
    dialog?.focus();

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const items = focusables();
      if (items.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!dialog.contains(active)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      if (previous && previous.isConnected) previous.focus();
    };
  }, []);

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        // Sem preventDefault o navegador foca o body no mousedown, depois do
        // desmonte, e o foco nunca volta ao botão que abriu o modal.
        event.preventDefault();
        onClose();
      }}
    >
      <div
        ref={dialogRef}
        className={`modal${size === 'wide' ? ' modal-wide' : ''}`}
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <header className="modal-head">
          <h2>
            {icon ? <img src={icon} alt="" className="game-icon" /> : null}
            {title}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">✕</button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
