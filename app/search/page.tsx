import { redirect } from "next/navigation";

/** Legacy route from the first prototype. */
export default async function SearchRedirect({ searchParams }: PageProps<"/search">) {
  const { name } = await searchParams;
  const q = Array.isArray(name) ? name[0] : name;
  redirect(q ? `/explore?q=${encodeURIComponent(q)}` : "/explore");
}
