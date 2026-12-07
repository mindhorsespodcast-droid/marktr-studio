import Link from "next/link";
import { btnSecondary } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <p className="mb-2 text-4xl font-extrabold uppercase">Not found</p>
      <p className="mb-6 text-muted">This page doesn&apos;t exist, or you don&apos;t have access to it.</p>
      <Link href="/" className={btnSecondary}>Go home</Link>
    </div>
  );
}
