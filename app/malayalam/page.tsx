import type { Metadata } from "next";
import HindiApp from "../../components/hindi/HindiApp";

export const metadata: Metadata = { title: "Malayalam Mela draft: learn Malayalam by playing" };
export default function Page() {
  return <HindiApp />;
}
