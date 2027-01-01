import type { Metadata } from "next";
import { LegalDocument } from "@/components/legal/LegalDocument";
import { legalTitle } from "@/lib/legal";

export const metadata: Metadata = {
  title: legalTitle("terms"),
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return <LegalDocument kind="terms" />;
}
