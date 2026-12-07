import Image from "next/image";

// Marktr logo (with the mirrored R) + tagline, from logo.png.
export function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  const w = size === "lg" ? 233 : 155;
  return (
    <Image
      src="/logo.png"
      alt="Marktr - The Future of Marketing"
      width={w}
      height={Math.round((w * 42) / 194)}
      priority
      unoptimized
    />
  );
}
