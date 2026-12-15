import { PublicShell } from "@/components/PublicShell";
import { SignOutPage } from "@/components/SignOutPage";

export const dynamic = "force-dynamic";
// Private: never indexed, on any host.
export const metadata = { title: "Signing out", robots: { index: false, follow: false } };

export default function SignOutRoute() {
  return (
    <PublicShell>
      <SignOutPage />
    </PublicShell>
  );
}
