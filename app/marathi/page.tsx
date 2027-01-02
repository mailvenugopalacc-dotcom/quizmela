import type { Metadata } from "next";
import HindiApp from "../../components/hindi/HindiApp";

export const metadata: Metadata = { title: "Marathi Mela draft: learn Marathi by playing" };
export default function Page() {
  return <HindiApp />;
}
