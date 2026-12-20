import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./deck.css";

export const metadata: Metadata = {
  title: "Briefing",
  description: "Private briefing.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    noarchive: true,
    nosnippet: true,
    googleBot: {
      index: false,
      follow: false,
      noarchive: true,
      nosnippet: true,
      noimageindex: true,
    },
  },
  referrer: "no-referrer",
};

export default function DeckLayout({ children }: { children: ReactNode }) {
  return children;
}
