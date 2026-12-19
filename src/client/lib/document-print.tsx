import { useEffect, useRef, useState } from "react";
import { apiErrorMessage, apiPost } from "./api";
import { Alert, Button, Dialog, LoadingBlock } from "./ui";

/**
 * Prévia e impressão de documento em PDF (Etapa A).
 *
 * Ao abrir, pede a geração ao servidor: o PDF nasce estruturado no backend,
 * é salvo como anexo do registro e volta como URL de anexo — a pré-visualização
 * usa o download protegido existente, sem rota nova de leitura.
 */
export interface GeneratedDocumentInfo {
  id: string;
  filename: string;
  url: string;
}

export function DocumentPrintDialog({
  title,
  endpoint,
  onClose,
  onGenerated,
}: {
  title: string;
  /** Ex.: `/api/documents/tickets/<id>` — POST gera e salva o PDF. */
  endpoint: string;
  onClose: () => void;
  /** Chamado após gerar (para a lista de anexos recarregar). */
  onGenerated?: () => void;
}) {
  const [doc, setDoc] = useState<GeneratedDocumentInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const frameRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const generated = await apiPost<GeneratedDocumentInfo>(endpoint, {});
        if (cancelled) return;
        setDoc(generated);
        onGenerated?.();
      } catch (cause) {
        if (!cancelled) setError(apiErrorMessage(cause));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const print = () => {
    const win = frameRef.current?.contentWindow;
    if (!win) return;
    win.focus();
    win.print();
  };

  return (
    <Dialog
      open
      wide
      title={title}
      description="Prévia do documento gerado. A cópia fica salva nos anexos do registro."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Fechar
          </Button>
          {doc ? (
            <>
              <a
                href={doc.url}
                download={doc.filename}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-surface px-3.5 text-sm font-medium text-slate-800 ring-1 ring-inset ring-slate-300 transition-colors hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-400"
              >
                Baixar PDF
              </a>
              <Button onClick={print}>Imprimir</Button>
            </>
          ) : null}
        </>
      }
    >
      {error ? (
        <Alert tone="red">{error}</Alert>
      ) : !doc ? (
        <LoadingBlock label="Gerando o documento..." />
      ) : (
        <iframe
          ref={frameRef}
          title={doc.filename}
          src={doc.url}
          className="h-[62vh] w-full rounded-lg border border-slate-200 bg-white"
        />
      )}
    </Dialog>
  );
}
