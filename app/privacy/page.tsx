import type { Metadata } from "next";
import { LegalDocument } from "@/components/legal/LegalDocument";
import { legalTitle } from "@/lib/legal";

export const metadata: Metadata = {
  title: legalTitle("privacy"),
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return <LegalDocument kind="privacy" />;
}
