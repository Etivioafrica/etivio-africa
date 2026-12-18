"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { removeHistory } from "@/lib/data/search";

export async function removeSearch(id: number) {
  const user = await getCurrentUser();
  await removeHistory(user.id, id);
  revalidatePath("/search");
}

export async function clearSearches() {
  const user = await getCurrentUser();
  await removeHistory(user.id);
  revalidatePath("/search");
}
