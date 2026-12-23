"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { ShieldCheck, FileText, Calendar, FlaskConical, AlertTriangle } from "lucide-react";
import { api } from "@/lib/api";
import { getAxiosErrorStatus } from "@/lib/errorUtils";
import { getImageUrl } from "@/lib/image.utils";

interface PublicBatch {
  batchNumber: string;
  status: "ACTIVE" | "RECALLED" | "EXPIRED";
  product: { title: string; slug: string; images: string[]; brand: string | null };
  manufacturedAt: string;
  expiresAt: string | null;
  testedAt: string | null;
  testedBy: string | null;
  hasReport: boolean;
  reportUrl: string | null;
}

const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

/**
 * The page a customer lands on after scanning the QR code printed on a product's label (no login
 * required — see src/controllers/batch.controller.ts on the backend). Shows the product, when it was
 * made and tested, and a link to the lab's Certificate of Analysis for this exact batch.
 */
export default function BatchDetailsClient() {
  const { batchNumber } = useParams<{ batchNumber: string }>();

  const { data, isLoading, error } = useQuery<PublicBatch>({
    queryKey: ["batch", batchNumber],
    queryFn: async () => (await api.get(`/batches/${encodeURIComponent(batchNumber)}`)).data.data,
    retry: false,
  });

  if (isLoading) {
    return <main className="mx-auto max-w-2xl px-6 py-20 text-center text-sm text-ink/50">Loading batch details…</main>;
  }

  if (error || !data) {
    const notFound = getAxiosErrorStatus(error) === 404;
    return (
      <main className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center px-6 text-center">
        <AlertTriangle size={40} className="mb-4 text-ink/30" />
        <h1 className="font-display text-2xl text-ink">{notFound ? "Batch not found" : "Something went wrong"}</h1>
        <p className="mt-2 text-sm text-ink/60">
          {notFound
            ? "We couldn't find a batch with that number. If you scanned this from a product label, please contact us."
            : "Please try again in a moment."}
        </p>
        <Link href="/" className="mt-6 rounded-xl bg-forest px-5 py-3 text-sm font-semibold text-white">Continue shopping</Link>
      </main>
    );
  }

  const image = data.product.images?.[0] ? getImageUrl(data.product.images[0]) : null;

  return (
    <main className="mx-auto max-w-2xl px-4 sm:px-6 py-10 sm:py-16">
      <div className="flex items-center gap-2 text-forest">
        <ShieldCheck size={20} />
        <span className="text-xs font-semibold uppercase tracking-wider">Certificate of Analysis</span>
      </div>

      <div className="mt-4 flex items-center gap-4">
        {image && (
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-ink/10 bg-sand/30">
            <Image src={image} alt={data.product.title} fill className="object-cover" />
          </div>
        )}
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-ink">{data.product.title}</h1>
          <p className="mt-1 font-mono text-xs text-ink/50">Batch {data.batchNumber}</p>
        </div>
      </div>

      {data.status !== "ACTIVE" && (
        <div className="mt-5 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <p>
            {data.status === "RECALLED"
              ? "This batch has been recalled. If you have this product, please contact us before using it."
              : "This batch is past its tested shelf life."}
          </p>
        </div>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-ink/10 bg-white p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink/40"><Calendar size={13} /> Manufactured</p>
          <p className="mt-1.5 text-sm font-medium text-ink">{fmtDate(data.manufacturedAt)}</p>
        </div>
        {data.expiresAt && (
          <div className="rounded-2xl border border-ink/10 bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink/40"><Calendar size={13} /> Best Before</p>
            <p className="mt-1.5 text-sm font-medium text-ink">{fmtDate(data.expiresAt)}</p>
          </div>
        )}
        {data.testedAt && (
          <div className="rounded-2xl border border-ink/10 bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink/40"><FlaskConical size={13} /> Lab Tested</p>
            <p className="mt-1.5 text-sm font-medium text-ink">{fmtDate(data.testedAt)}</p>
          </div>
        )}
        {data.testedBy && (
          <div className="rounded-2xl border border-ink/10 bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink/40"><ShieldCheck size={13} /> Tested By</p>
            <p className="mt-1.5 text-sm font-medium text-ink">{data.testedBy}</p>
          </div>
        )}
      </div>

      <div className="mt-6">
        {data.hasReport ? (
          <a
            href={data.reportUrl ?? "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl bg-forest px-5 py-3.5 text-sm font-semibold text-white hover:opacity-90"
          >
            <FileText size={16} /> View Full Test Report (PDF)
          </a>
        ) : (
          <p className="rounded-2xl border border-dashed border-ink/15 py-6 text-center text-sm text-ink/40">
            The test report for this batch hasn&apos;t been uploaded yet.
          </p>
        )}
      </div>

      <div className="mt-8 text-center">
        <Link href={`/products/${data.product.slug}`} className="text-sm font-medium text-forest hover:underline">
          View this product →
        </Link>
      </div>
    </main>
  );
}
