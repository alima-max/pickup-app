import { forwardRef } from "react";
import type { ComponentProps } from "react";

export type ImageProps = Omit<ComponentProps<"img">, "src" | "alt"> & {
  src: string;
  alt: string;
  fill?: boolean;
  priority?: boolean;
};

/** Matches the layout and loading props used by the former Next image component. */
const Image = forwardRef<HTMLImageElement, ImageProps>(function Image(
  { fill, priority, style, loading, ...props },
  ref,
) {
  return (
    <img
      {...props}
      ref={ref}
      loading={loading ?? (priority ? "eager" : "lazy")}
      fetchPriority={priority ? "high" : undefined}
      style={
        fill
          ? { position: "absolute", inset: 0, width: "100%", height: "100%", ...style }
          : style
      }
    />
  );
});

export default Image;
