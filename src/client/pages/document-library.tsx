import { useState } from "react";
import { Link } from "react-router-dom";
import { PERMISSIONS } from "@shared/permissions";
import { apiGet } from "../lib/api";
import { formatBytes, formatDateTime } from "../lib/format";
import { useAsync, useDebounced } from "../lib/hooks";
import { useActiveUsers } from "../lib/lookups";
import { useSession } from "../lib/session";
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorBlock,
  Field,
  Input,
  LoadingBlock,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Stat,
  Table,
  type Column,
  type Tone,
} from "../lib/ui";

/**
 * Central de Documentos — consulta (Etapa C).
 *
 * Catálogo somente-leitura sobre os anexos que já existem nos módulos:
 * nenhum arquivo é copiado ou movido. A visibilidade de cada linha é
 * decidida no servidor (permissão do módulo de origem + escopo); aqui a
 * interface apenas apresenta e pede prévia/download.
 */

interface LibraryItem {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  storage: string;
  entityType: string;
  entityId: string;
  originCode: string | null;
  originTitle: string | null;
  originLinkId: string | null;
  uploadedBy: string | null;
  uploadedByName: string | null;
  createdAt: string;
  generated: boolean;
}

interface LibraryStats {
  total: number;
  generatedCount: number;
  uploadedCount: number;
  totalBytes: number;
  byType: { entityType: string; count: number }[];
}

interface LibraryList {
  items: LibraryItem[];
  total: number;
  page: number;
  pageSize: number;
}

const ENTITY_LABEL: Record<string, string> = {
  ticket: "Chamado",
  work_order: "Ordem de serviço",
  work_order_checklist_item: "Foto do checklist",
  purchase_request: "Compra",
  purchase_receipt: "Recebimento",
  inventory: "Inventário",
  consumption_record: "Consumo",
  product: "Produto",
  location: "Local",
  asset: "Patrimônio",
  support_message: "Suporte",
};

function kindOf(mimeType: string): { label: string; tone: Tone } {
  if (mimeType.startsWith("image/")) return { label: "Imagem", tone: "blue" };
  if (mimeType === "application/pdf") return { label: "PDF", tone: "violet" };
  return { label: "Documento", tone: "slate" };
}

function originHref(item: LibraryItem): string | null {
  if (!item.originLinkId) return null;
  switch (item.entityType) {
    case "ticket":
      return `/chamados/${item.originLinkId}`;
    case "work_order":
    case "work_order_checklist_item":
      return `/ordens/${item.originLinkId}`;
    case "purchase_request":
    case "purchase_receipt":
      return `/compras/${item.originLinkId}`;
    case "asset":
      return `/patrimonio/${item.originLinkId}`;
    default:
      return null;
  }
}

export function DocumentLibraryPage() {
  const { can } = useSession();
  const users = useActiveUsers();
  const [search, setSearch] = useState("");
  const debounced = useDebounced(search);
  const [entityType, setEntityType] = useState("");
  const [kind, setKind] = useState("");
  const [uploadedBy, setUploadedBy] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [preview, setPreview] = useState<LibraryItem | null>(null);

  const canDownload = can(PERMISSIONS.DOCUMENTS_DOWNLOAD);

  const stats = useAsync(() => apiGet<LibraryStats>("/api/document-library/stats"), []);

  const list = useAsync(
    () =>
      apiGet<LibraryList>("/api/document-library", {
        search: debounced || undefined,
        entityType: entityType || undefined,
        kind: kind && kind !== "generated" ? kind : undefined,
        generated: kind === "generated" ? "true" : undefined,
        uploadedBy: uploadedBy || undefined,
        from: from || undefined,
        to: to || undefined,
        page,
        pageSize: 25,
      }),
    [debounced, entityType, kind, uploadedBy, from, to, page],
  );

  const applyFilter = (fn: () => void) => () => {
    fn();
    setPage(1);
  };

  const columns: Column<LibraryItem>[] = [
    {
      key: "file",
      header: "Arquivo",
      cell: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-slate-800">{row.filename}</p>
          <p className="truncate text-xs text-slate-500">
            {row.mimeType}
            {row.generated ? " · gerado pelo sistema" : ""}
          </p>
        </div>
      ),
    },
    {
      key: "kind",
      header: "Tipo",
      hideOnMobile: true,
      cell: (row) => {
        const kindInfo = kindOf(row.mimeType);
        return <Badge tone={kindInfo.tone}>{kindInfo.label}</Badge>;
      },
    },
    {
      key: "size",
      header: "Tamanho",
      hideOnMobile: true,
      align: "right",
      cell: (row) => <span className="tabular-nums text-slate-600">{formatBytes(row.sizeBytes)}</span>,
    },
    {
      key: "origin",
      header: "Origem",
      cell: (row) => {
        const href = originHref(row);
        const label = `${ENTITY_LABEL[row.entityType] ?? row.entityType}${row.originCode ? ` ${row.originCode}` : ""}`;
        return href ? (
          <Link
            to={href}
            onClick={(event) => event.stopPropagation()}
            className="font-medium text-brand-700 hover:underline"
          >
            {label}
          </Link>
        ) : (
          <span className="text-slate-600">{label}</span>
        );
      },
    },
    {
      key: "meta",
      header: "Enviado em / por",
      hideOnMobile: true,
      cell: (row) => (
        <div className="text-xs text-slate-600">
          <p>{formatDateTime(row.createdAt)}</p>
          <p className="text-slate-500">{row.uploadedByName ?? "—"}</p>
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (row) => {
        const previewable =
          row.mimeType.startsWith("image/") ||
          row.mimeType === "application/pdf" ||
          row.mimeType.startsWith("text/");
        return (
          <div className="flex items-center justify-end gap-1.5">
            {previewable ? (
              <Button variant="ghost" size="sm" onClick={() => setPreview(row)}>
                Visualizar
              </Button>
            ) : null}
            {canDownload ? (
              <a
                href={`/api/document-library/${row.id}?download=1`}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-surface px-2.5 text-xs font-medium text-slate-800 ring-1 ring-inset ring-slate-300 transition-colors hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-400"
              >
                Baixar
              </a>
            ) : null}
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Central de Documentos"
        description="Todos os arquivos do sistema em um só catálogo — consulta sobre os volumes originais, sem cópias."
        backTo="/configuracoes"
        backLabel="Voltar às configurações"
      />

      {stats.data ? (
        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Arquivos visíveis" value={stats.data.total} hint="respeitando suas permissões" />
          <Stat label="PDFs gerados" value={stats.data.generatedCount} hint="documentos do sistema" />
          <Stat label="Enviados por usuários" value={stats.data.uploadedCount} hint="anexos e uploads" />
          <Stat
            label="Espaço utilizado"
            value={formatBytes(stats.data.totalBytes)}
            hint={`${Object.keys(ENTITY_LABEL).length} módulos catalogados`}
          />
        </div>
      ) : null}

      <Card padded={false}>
        <div className="flex flex-wrap items-end gap-2 border-b border-slate-100 p-4">
          <SearchInput
            value={search}
            onChange={(value) => applyFilter(() => setSearch(value))()}
            placeholder="Buscar pelo nome do arquivo..."
            className="w-full sm:w-64"
            aria-label="Buscar arquivo pelo nome"
          />
          <Field label="Módulo" htmlFor="libEntityType">
            <Select
              id="libEntityType"
              value={entityType}
              onChange={(event) => applyFilter(() => setEntityType(event.target.value))()}
              className="w-full sm:w-48"
            >
              <option value="">Todos os módulos</option>
              {Object.entries(ENTITY_LABEL).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tipo" htmlFor="libKind">
            <Select
              id="libKind"
              value={kind}
              onChange={(event) => applyFilter(() => setKind(event.target.value))()}
              className="w-full sm:w-44"
            >
              <option value="">Todos os tipos</option>
              <option value="image">Imagens</option>
              <option value="pdf">PDFs</option>
              <option value="doc">Documentos</option>
              <option value="generated">Gerados pelo sistema</option>
            </Select>
          </Field>
          <Field label="Responsável" htmlFor="libUploadedBy">
            <Select
              id="libUploadedBy"
              value={uploadedBy}
              onChange={(event) => applyFilter(() => setUploadedBy(event.target.value))()}
              className="w-full sm:w-48"
            >
              <option value="">Todos</option>
              {(users.data ?? []).map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="De" htmlFor="libFrom">
            <Input
              id="libFrom"
              type="date"
              value={from}
              onChange={(event) => applyFilter(() => setFrom(event.target.value))()}
            />
          </Field>
          <Field label="Até" htmlFor="libTo">
            <Input
              id="libTo"
              type="date"
              value={to}
              onChange={(event) => applyFilter(() => setTo(event.target.value))()}
            />
          </Field>
        </div>

        <div className="p-4">
          {list.loading && !list.data ? (
            <LoadingBlock label="Carregando documentos..." />
          ) : list.error ? (
            <ErrorBlock message={list.error} onRetry={list.reload} />
          ) : (
            <>
              <Table
                columns={columns}
                rows={list.data?.items ?? []}
                keyOf={(row) => row.id}
                empty={
                  <EmptyState
                    title="Nenhum documento"
                    description="Nada encontrado com os filtros atuais na sua área de acesso."
                  />
                }
              />
              <div className="mt-3">
                <Pagination
                  page={list.data?.page ?? 1}
                  pageSize={list.data?.pageSize ?? 25}
                  total={list.data?.total ?? 0}
                  onPage={setPage}
                />
              </div>
            </>
          )}
        </div>
      </Card>

      {preview ? (
        <Dialog
          open
          wide
          title={preview.filename}
          description={`${ENTITY_LABEL[preview.entityType] ?? preview.entityType}${preview.originCode ? ` · ${preview.originCode}` : ""} · ${formatDateTime(preview.createdAt)}`}
          onClose={() => setPreview(null)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setPreview(null)}>
                Fechar
              </Button>
              {canDownload ? (
                <a
                  href={`/api/document-library/${preview.id}?download=1`}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-brand-700 px-3.5 text-sm font-medium text-white transition-colors hover:bg-brand-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-700"
                >
                  Baixar arquivo
                </a>
              ) : null}
            </>
          }
        >
          {preview.mimeType.startsWith("image/") ? (
            <img
              src={`/api/document-library/${preview.id}`}
              alt={preview.filename}
              className="max-h-[62vh] w-full rounded-lg border border-slate-200 bg-white object-contain"
            />
          ) : preview.mimeType === "application/pdf" || preview.mimeType.startsWith("text/") ? (
            <iframe
              title={preview.filename}
              src={`/api/document-library/${preview.id}`}
              className="h-[62vh] w-full rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <p className="text-sm text-slate-600">
              Pré-visualização não disponível para este tipo — baixe o arquivo para abrir.
            </p>
          )}
        </Dialog>
      ) : null}
    </div>
  );
}
