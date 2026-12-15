import { supabase } from "@/lib/supabase";
import type { DrawnCard } from "@tarot-saju/shared";

export interface SharedReading {
  id: string;
  theme_id: string;
  theme_title: string;
  cards: DrawnCard[];
  interpretation: string;
  summary: string;
}

/** Save a reading result for sharing. Returns the share ID. */
export async function saveSharedReading(data: {
  themeId: string;
  themeTitle: string;
  cards: DrawnCard[];
  interpretation: string;
  summary: string;
}): Promise<string> {
  // The id is made here because the public key can insert but not read the table.
  const id = crypto.randomUUID();
  const { error } = await supabase
    .from("shared_readings")
    .insert({
      id,
      theme_id: data.themeId,
      theme_title: data.themeTitle,
      cards: data.cards,
      interpretation: data.interpretation,
      summary: data.summary,
    });

  if (error) throw new Error(`Failed to save shared reading: ${error.message}`);
  return id;
}

/** Fetch a shared reading by ID. Returns null if not found or expired. */
export async function getSharedReading(
  shareId: string,
): Promise<SharedReading | null> {
  const { data, error } = await supabase.rpc("get_shared_reading", { share_id: shareId });

  // Temporary: the web app deploys before migration 20261215000000 is applied. Remove once it is live.
  if (error?.code === "PGRST202") {
    const old = await supabase
      .from("shared_readings")
      .select("id, theme_id, theme_title, cards, interpretation, summary")
      .eq("id", shareId)
      .gt("expires_at", new Date().toISOString())
      .single();
    return old.data as SharedReading | null;
  }
  if (error) return null;
  return (data as SharedReading[])[0] ?? null;
}
