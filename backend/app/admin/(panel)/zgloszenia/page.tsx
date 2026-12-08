import type { Metadata } from "next";

import { FeedbackScreen } from "@/components/admin/FeedbackScreen";
import { requireAdminPage } from "@/features/admin/auth";
import { loadFeedback } from "@/features/admin/feedback";
import {
  FEEDBACK_PAGE_SIZE,
  feedbackOrder,
  feedbackScopeCounts,
  feedbackView,
  passesFeedbackQuery,
  readFeedbackQuery,
} from "@/lib/admin/feedbackRules";
import { pageOf } from "@/lib/admin/listParams";
import { stateTime } from "@/lib/admin/overviewRules";

export const metadata: Metadata = { title: "Zgłoszenia" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * "Zgłoszenia": bugs and ideas from the app's feedback form. Open ones by default; `?stan=`,
 * `?rodzaj=` and the account switch narrow the list, 20 a page.
 */
export default async function AdminFeedbackPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminPage();
  const query = readFeedbackQuery(await searchParams);
  const now = new Date();
  const rows = await loadFeedback();
  const shown = rows.filter((row) => passesFeedbackQuery(row, query)).sort(feedbackOrder);
  const page = pageOf(shown, query.page, FEEDBACK_PAGE_SIZE);

  return (
    <FeedbackScreen
      query={query}
      page={{ ...page, rows: page.rows.map((row) => feedbackView(row, now)) }}
      scopeCounts={feedbackScopeCounts(rows, query)}
      stateLine={stateTime(now)}
    />
  );
}
