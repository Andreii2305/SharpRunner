export const getLessonAttachmentCapabilities = (lesson = {}) => {
  const reusable = Boolean(lesson.isLibraryLesson);
  const reusableLesson = reusable && lesson.contentType === "lesson";
  return {
    upload: !reusable || reusableLesson,
    retrieve: true,
    rename: !reusable,
    replace: !reusable,
    reorder: !reusable,
    remove: !reusable || reusableLesson,
  };
};
