export const canInviteTeacherFromView = (view) => view === "users" || view === "teachers";

export const mergeAdminContentDetail = (response, sourceItem) => ({
  ...response,
  content: { ...response.content, owner: sourceItem?.owner || null },
});

export const placementRecordLabel = (count) => `${count} ${count === 1 ? "placement record" : "placement records"}`;

export const testimonialEmptyText = (filter) => filter === "all"
  ? "No testimonials have been submitted for moderation."
  : `No ${filter || "matching"} testimonials match this filter.`;
