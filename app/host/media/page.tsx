"use client";
import HostShell from "../../../components/HostShell";
import MediaLibrary from "../../../components/studio/MediaLibrary";

export default function Page() {
  return (
    <HostShell>
      <div className="grid gap-4">
        <h1 className="text-3xl font-extrabold">Media library</h1>
        <MediaLibrary />
      </div>
    </HostShell>
  );
}
