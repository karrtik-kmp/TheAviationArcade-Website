import {
  CommunitySignInRoute,
  type SignInSearchParams,
} from "@/components/SignInRoute";

export const dynamic = "force-dynamic";
// Private: never indexed, on any host.
export const metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default function SignInPage(props: { searchParams: SignInSearchParams }) {
  return <CommunitySignInRoute {...props} />;
}
