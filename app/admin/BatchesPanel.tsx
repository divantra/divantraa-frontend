"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { QrCode, Upload, FileText, PlusCircle, Copy, Check, ExternalLink } from "lucide-react";
import { api } from "@/lib/api";
import { getAxiosErrorMessage } from "@/lib/errorUtils";
import type { Product } from "@/types/product";

type BatchStatus = "ACTIVE" | "RECALLED" | "EXPIRED";

interface Batch {
  id: string;
  batchNumber: string;
  productId: string;
  product: { title: string; slug: string };
  manufacturedAt: string;
  expiresAt: string | null;
  testedAt: string | null;
  testedBy: string | null;
  testReportUrl: string | null;
  status: BatchStatus;
  variants: { id: string; title: string; sku: string }[];
  publicUrl: string;
}

const STATUS_STYLE: Record<BatchStatus, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-700",
  RECALLED: "bg-red-100 text-red-700",
  EXPIRED: "bg-amber-100 text-amber-700",
};

/**
 * Batch / lot traceability: one row per production run of a product, each with its own Certificate of
 * Analysis PDF and a QR code (printed on the physical label) that takes a customer straight to it —
 * the standard GS1 batch/lot + QR-linked COA pattern. See src/services/batch.service.ts on the backend.
 */
export default function BatchesPanel({ isAdmin }: { isAdmin: boolean }) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: products } = useQuery<Product[]>({
    queryKey: ["admin-products"],
    queryFn: async () => (await api.get<{ data: Product[] }>("/products", { params: { limit: 100 } })).data.data,
  });

  const { data: batches, isLoading } = useQuery<Batch[]>({
    queryKey: ["admin-batches"],
    queryFn: async () => (await api.get("/admin/batches")).data.data,
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-batches"] });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: BatchStatus }) => api.patch(`/admin/batches/${id}`, { status }),
    onSuccess: refresh,
    onError: (e) => setError(getAxiosErrorMessage(e)),
  });

  const uploadReport = useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) => {
      const form = new FormData();
      form.append("file", file);
      return api.post(`/admin/batches/${id}/report`, form, { headers: { "Content-Type": "multipart/form-data" } });
    },
    onSuccess: refresh,
    onError: (e) => setError(getAxiosErrorMessage(e, "Failed to upload the test report")),
  });

  const assignVariants = useMutation({
    mutationFn: ({ id, variantIds }: { id: string; variantIds: string[] }) => api.post(`/admin/batches/${id}/variants`, { variantIds }),
    onSuccess: refresh,
    onError: (e) => setError(getAxiosErrorMessage(e, "Failed to assign variants")),
  });

  const copyLink = (url: string, id: string) => {
    // publicUrl from the backend is already a full absolute URL (built from CLIENT_URL) — nothing to resolve.
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-8">
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      {isAdmin && <CreateBatchForm products={products ?? []} onDone={refresh} onError={setError} />}

      <section>
        <h2 className="font-semibold text-ink mb-3">All Batches ({batches?.length ?? 0})</h2>
        {isLoading && <p className="py-8 text-center text-sm text-ink/40">Loading…</p>}
        {!isLoading && !batches?.length && (
          <p className="rounded-2xl border border-dashed border-ink/15 py-10 text-center text-sm text-ink/40">
            No batches yet — create one above once you have a production/testing lot ready.
          </p>
        )}
        <div className="space-y-3 mt-3">
          {batches?.map((b) => {
            const product = products?.find((p) => p.id === b.productId);
            const expanded = expandedId === b.id;
            return (
              <div key={b.id} className="rounded-2xl border border-ink/10 bg-white shadow-sm overflow-hidden">
                <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">{b.product.title}</p>
                    <p className="text-xs font-mono text-ink/50 mt-0.5">{b.batchNumber}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${STATUS_STYLE[b.status]}`}>{b.status}</span>
                    {isAdmin && (
                      <select
                        value={b.status}
                        onChange={(e) => updateStatus.mutate({ id: b.id, status: e.target.value as BatchStatus })}
                        className="text-xs border border-ink/15 rounded-lg px-2 py-1"
                      >
                        <option value="ACTIVE">Active</option>
                        <option value="RECALLED">Recalled</option>
                        <option value="EXPIRED">Expired</option>
                      </select>
                    )}
                    <button onClick={() => setExpandedId(expanded ? null : b.id)} className="text-xs font-medium text-leaf hover:underline">
                      {expanded ? "Collapse" : "Manage"}
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="border-t border-ink/8 p-4 bg-sand/10 space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <a href={`/api/v1/batches/${encodeURIComponent(b.batchNumber)}/qr`} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border border-ink/15 hover:bg-ink/5">
                        <QrCode size={13} /> View / Download QR
                      </a>
                      {b.testReportUrl ? (
                        <a href={b.testReportUrl} target="_blank" rel="noopener noreferrer"
                          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border border-ink/15 hover:bg-ink/5">
                          <FileText size={13} /> View Test Report
                        </a>
                      ) : (
                        <label className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-leaf text-white cursor-pointer hover:opacity-90">
                          <Upload size={13} /> {uploadReport.isPending ? "Uploading…" : "Upload Test Report (PDF)"}
                          <input type="file" accept="application/pdf" className="hidden" disabled={uploadReport.isPending}
                            onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadReport.mutate({ id: b.id, file: f }); e.target.value = ""; }} />
                        </label>
                      )}
                      <button onClick={() => copyLink(b.publicUrl, b.id)} className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border border-ink/15 hover:bg-ink/5">
                        {copiedId === b.id ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />} Copy Public Link
                      </button>
                      <a href={b.publicUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-xs text-ink/50 hover:text-ink">
                        <ExternalLink size={13} /> Preview
                      </a>
                    </div>

                    {b.testReportUrl && (
                      <label className="block text-xs text-ink/50">
                        Replace report:
                        <input type="file" accept="application/pdf" className="ml-2 text-xs" disabled={uploadReport.isPending}
                          onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadReport.mutate({ id: b.id, file: f }); e.target.value = ""; }} />
                      </label>
                    )}

                    <div>
                      <p className="text-xs font-semibold text-ink/60 mb-1.5">Currently packaged from this batch:</p>
                      {product ? (
                        <div className="flex flex-wrap gap-2">
                          {product.variants.map((v) => {
                            const active = b.variants.some((bv) => bv.id === v.id);
                            return (
                              <button
                                key={v.id}
                                disabled={!isAdmin || assignVariants.isPending}
                                onClick={() => {
                                  const ids = active ? b.variants.filter((bv) => bv.id !== v.id).map((bv) => bv.id) : [...b.variants.map((bv) => bv.id), v.id];
                                  assignVariants.mutate({ id: b.id, variantIds: ids });
                                }}
                                className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${active ? "bg-forest text-white border-forest" : "border-ink/15 text-ink/70 hover:bg-ink/5"}`}
                              >
                                {v.title}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-ink/40">Loading variants…</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function CreateBatchForm({ products, onDone, onError }: { products: Product[]; onDone: () => void; onError: (e: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const [productId, setProductId] = useState("");
  const [batchNumber, setBatchNumber] = useState("");
  const [manufacturedAt, setManufacturedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [expiresAt, setExpiresAt] = useState("");
  const [testedAt, setTestedAt] = useState("");
  const [testedBy, setTestedBy] = useState("");

  const create = useMutation({
    mutationFn: () =>
      api.post("/admin/batches", {
        productId,
        batchNumber: batchNumber.trim(),
        manufacturedAt,
        ...(expiresAt ? { expiresAt } : {}),
        ...(testedAt ? { testedAt } : {}),
        ...(testedBy.trim() ? { testedBy: testedBy.trim() } : {}),
      }),
    onSuccess: () => {
      setOpen(false);
      setProductId(""); setBatchNumber(""); setExpiresAt(""); setTestedAt(""); setTestedBy("");
      onError(null);
      onDone();
    },
    onError: (e) => onError(getAxiosErrorMessage(e, "Failed to create batch")),
  });

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="flex items-center gap-2 rounded-xl bg-leaf px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90">
        <PlusCircle size={16} /> New Batch
      </button>
    );
  }

  const valid = !!productId && batchNumber.trim().length > 0 && !!manufacturedAt;
  return (
    <div className="rounded-2xl border border-ink/10 bg-white p-5 space-y-3 shadow-sm">
      <h3 className="font-semibold text-ink text-sm">New Batch</h3>
      <div className="grid sm:grid-cols-2 gap-3">
        <select value={productId} onChange={(e) => setProductId(e.target.value)} className="border border-ink/15 rounded-lg px-3 py-2 text-sm">
          <option value="">Select product…</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
        <input value={batchNumber} onChange={(e) => setBatchNumber(e.target.value)} placeholder="Batch number, e.g. DIV-CO-261223-001"
          className="border border-ink/15 rounded-lg px-3 py-2 text-sm font-mono" />
        <div>
          <label className="block text-[11px] text-ink/50 mb-1">Manufactured on</label>
          <input type="date" value={manufacturedAt} onChange={(e) => setManufacturedAt(e.target.value)} className="w-full border border-ink/15 rounded-lg px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-[11px] text-ink/50 mb-1">Best before (optional)</label>
          <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="w-full border border-ink/15 rounded-lg px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-[11px] text-ink/50 mb-1">Tested on (optional)</label>
          <input type="date" value={testedAt} onChange={(e) => setTestedAt(e.target.value)} className="w-full border border-ink/15 rounded-lg px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-[11px] text-ink/50 mb-1">Tested by (lab name, optional)</label>
          <input value={testedBy} onChange={(e) => setTestedBy(e.target.value)} className="w-full border border-ink/15 rounded-lg px-3 py-2 text-sm" />
        </div>
      </div>
      <div className="flex gap-2 pt-1">
        <button disabled={!valid || create.isPending} onClick={() => create.mutate()}
          className="rounded-lg bg-leaf px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{create.isPending ? "Creating…" : "Create Batch"}</button>
        <button onClick={() => setOpen(false)} className="rounded-lg border border-ink/15 px-4 py-2 text-sm">Cancel</button>
      </div>
    </div>
  );
}
