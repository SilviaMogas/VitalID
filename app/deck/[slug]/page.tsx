import { notFound } from "next/navigation";
import { PitchDeck } from "@/components/pitch/PitchDeck";
import { PITCH_DECK_SLUG } from "@/lib/pitch-deck";

export const dynamic = "force-dynamic";

export default async function PitchDeckPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (slug !== PITCH_DECK_SLUG) notFound();
  return <PitchDeck />;
}
