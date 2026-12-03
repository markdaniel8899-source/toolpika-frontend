import { permanentRedirect } from "next/navigation";

type LocalePageProps = { params: Promise<{ locale: string }> };

/** The old guides route is permanently moved to the blog. */
export default async function GuidesPage({ params }: LocalePageProps) {
  const { locale } = await params;
  permanentRedirect(`/${locale}/blog`);
}
