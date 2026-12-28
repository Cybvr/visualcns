import type { Article } from "@/lib/marketing-flow"

/** Only the server reads or writes these: the Library and Gaia both go through /api/marketing/articles. */
export const ARTICLES = "marketingArticles"

type Db = FirebaseFirestore.Firestore

/** A company's articles, newest first. */
export async function listArticles(db: Db, companyId: string): Promise<Article[]> {
  const snapshot = await db.collection(ARTICLES).where("companyId", "==", companyId).get()
  return snapshot.docs
    .map((doc): Article => {
      const data = doc.data()
      return {
        id: doc.id,
        title: String(data.title || ""),
        body: String(data.body || ""),
        ...(data.keyword ? { keyword: String(data.keyword) } : {}),
        ...(data.image ? { image: String(data.image) } : {}),
        status: data.status === "Published" ? "Published" : "Draft",
        createdAt: String(data.createdAt || ""),
        updatedAt: String(data.updatedAt || ""),
      }
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** Saves new drafts together and returns their ids. */
export async function addArticles(db: Db, companyId: string, articles: Pick<Article, "title" | "body" | "keyword">[]) {
  const now = new Date().toISOString()
  const batch = db.batch()
  const ids = articles.map((article) => {
    const ref = db.collection(ARTICLES).doc()
    batch.create(ref, { companyId, title: article.title, body: article.body, keyword: article.keyword || "", status: "Draft", createdAt: now, updatedAt: now })
    return ref.id
  })
  await batch.commit()
  return ids
}
