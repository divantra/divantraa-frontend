import type { Metadata } from "next";
import BatchDetailsClient from "./BatchDetailsClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ batchNumber: string }>;
}): Promise<Metadata> {
  const { batchNumber } = await params;
  return { title: `Batch ${batchNumber} — Certificate of Analysis | Divantraa` };
}

export default function BatchDetailsPage() {
  return <BatchDetailsClient />;
}
