import type { SVGProps } from "react";

/** Share (three connected nodes), drawn to match @gravity-ui/icons (16×16, currentColor). */
export function ShareNodes(props: SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={16} height={16} viewBox="0 0 16 16" fill="currentColor" aria-hidden {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M11.5 1.5a2.5 2.5 0 1 1-1.86 4.17L6.92 7.25a2.5 2.5 0 0 1 0 1.5l2.72 1.58a2.5 2.5 0 1 1-.67 1.33L6.25 10.1a2.5 2.5 0 1 1 0-4.2l2.72-1.57A2.5 2.5 0 0 1 11.5 1.5Zm0 1.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2ZM4.5 7a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm7 4a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"
      />
    </svg>
  );
}
