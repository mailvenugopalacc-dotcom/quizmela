import type { Metadata } from "next";
import HindiApp from "../../components/hindi/HindiApp";

export const metadata: Metadata = { title: "Hindi Mela: learn Hindi by playing" };
export default function Page() {
  return <HindiApp />;
}
