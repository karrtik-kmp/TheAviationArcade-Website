import { AccountPage } from "@/components/AccountPage";
import { PublicShell } from "@/components/PublicShell";
import { currentPrincipal } from "@/lib/access";
import { accountView, accountSections, type AccountView } from "@/lib/account-view";
import { setting } from "@/lib/settings";
import { backendAs } from "@/lib/request/worker";

export const dynamic = "force-dynamic";
// Private: never indexed, on any host.
export const metadata = { title: "My account", robots: { index: false, follow: false } };

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** The Pass and forum standing come with the page (one verification); null when sign-in can't be checked right now. */
async function view(): Promise<AccountView | null> {
  try {
    return await accountView(await currentPrincipal(), accountSections, (member) =>
      setting("GAME_API_BASE_URL") ? backendAs(member.bearer) : null,
    );
  } catch {
    return null;
  }
}

export default async function AccountRoute({ searchParams }: PageProps) {
  const params = await searchParams;
  const first = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value;
  return (
    <PublicShell>
      <AccountPage
        view={await view()}
        signedOutReturn={first(params.signed_out) === "1"}
        verificationNotice={first(params.verify_email) === "1"}
        verificationSendFailed={first(params.verification_error) === "1"}
        returnTo={first(params.return_to)}
      />
    </PublicShell>
  );
}
