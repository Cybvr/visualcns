import { redirect } from "next/navigation"

/** New product lives beside the products list: /ecommerce/products/new. */
export default async function NewProductRedirect({ params }: { params: Promise<{ clientSlug: string }> }) {
  const { clientSlug } = await params
  redirect(`/dashboard/${encodeURIComponent(clientSlug)}/ecommerce/products/new`)
}
