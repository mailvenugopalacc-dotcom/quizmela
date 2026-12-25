// Stands in for next/dynamic.
import { lazy, Suspense, type ComponentType, type ReactNode } from "react";

export default function dynamic<P extends object>(load: () => Promise<{ default: ComponentType<P> }>, opts: { loading?: () => ReactNode } = {}) {
  const Inner = lazy(load);
  return (props: P) => (
    <Suspense fallback={opts.loading?.()}>
      <Inner {...(props as any)} />
    </Suspense>
  );
}
