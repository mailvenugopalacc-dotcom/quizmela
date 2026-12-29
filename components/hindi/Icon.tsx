// An emoji shown as its Fluent 3D picture (public/icons, MIT). It is as big as the text around it.
export function Icon({ e }: { e: string }) {
  const code = [...e].map((c) => c.codePointAt(0)!.toString(16).padStart(4, "0")).filter((c) => c !== "fe0f").join("-");
  return <img src={`/icons/${code}.webp`} alt={e} draggable={false} className="inline-block h-[1.3em] w-[1.3em] shrink-0 align-[-0.25em]" />;
}
