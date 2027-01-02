import type { Metadata } from "next";
import HindiApp from "../../components/hindi/HindiApp";

export const metadata: Metadata = { title: "Bengali Mela draft: learn Bengali by playing" };
export default function Page() {
  return <HindiApp />;
}
