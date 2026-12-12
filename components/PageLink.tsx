import type { ComponentPropsWithRef } from "react";

// Real document navigation works before hydration and does not hold clicks
// behind speculative route requests or an in-flight client transition.
export default function PageLink(props: ComponentPropsWithRef<"a">) {
  return <a {...props} />;
}
