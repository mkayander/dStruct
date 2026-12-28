import { notFound } from "next/navigation";

import { generateLangStaticParams } from "#/app/locale-app/generateLangStaticParams";
import { resolveLangParam } from "#/app/locale-app/resolveLangParam";

export function generateStaticParams() {
  return generateLangStaticParams();
}
export default async function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  if (!(await resolveLangParam(params))) notFound();
  return children;
}
