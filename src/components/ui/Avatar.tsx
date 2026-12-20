/* eslint-disable @next/next/no-img-element */
export function Avatar({ src, name, size = 28 }: { src: string | null | undefined; name: string; size?: number }) {
  if (src) return <img className="avatar" src={src} alt={name} title={name} width={size} height={size} />;
  return (
    <span className="avatar avatar-fallback" title={name} style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
