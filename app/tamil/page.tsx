import type { Metadata } from "next";
import HindiApp from "../../components/hindi/HindiApp";

export const metadata: Metadata = { title: "Tamil Mela draft: learn Tamil by playing" };
export default function Page() {
  return <HindiApp />;
}
