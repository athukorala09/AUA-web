import { useEffect, useRef, useState } from "react";

function OptimizedImage({
  src,
  alt = "",
  className = "",
  imageClassName = "",
  eager = false,
  ...imageProps
}) {
  const wrapperRef = useRef(null);
  const [visible, setVisible] = useState(
    () => eager || typeof IntersectionObserver === "undefined"
  );
  const [loadedSrc, setLoadedSrc] = useState("");
  const loaded = Boolean(src) && loadedSrc === src;

  useEffect(() => {
    if (visible || !wrapperRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "250px 0px" }
    );

    observer.observe(wrapperRef.current);

    return () => observer.disconnect();
  }, [visible]);

  return (
    <span ref={wrapperRef} className={`optimized-image ${className}`.trim()}>
      <span
        className={`optimized-image-placeholder${loaded ? " is-hidden" : ""}`}
        aria-hidden="true"
      />

      {visible && src && (
        <img
          {...imageProps}
          src={src}
          alt={alt}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          className={`optimized-image-main ${imageClassName} ${
            loaded ? "is-loaded" : ""
          }`.trim()}
          onLoad={() => setLoadedSrc(src)}
          onError={() => setLoadedSrc(src)}
        />
      )}
    </span>
  );
}

export default OptimizedImage;
