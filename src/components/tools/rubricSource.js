// What a rubric is made for: typed, a file, or chapters of the library, one at a time, under the names that the server reads
// for every tool. Until Phase 1.72 this page had names of its own, so only a file reached it. No React, so tests read it.
// Area: ai_tools

const CHOICES = ['selected_level', 'selected_year', 'selected_subject', 'selected_book', 'selected_chapters'];
export const NOTHING = Object.fromEntries(CHOICES.map((each) => [each, each === 'selected_chapters' ? [] : null]));

/** The library's choices after one of them: whatever lies below it is open again. */
export const chosen = (library, field, value) => ({
  ...library,
  ...Object.fromEntries(CHOICES.slice(CHOICES.indexOf(field)).map((each) => [each, NOTHING[each]])),
  [field]: value,
});

/** The settings that say what's being graded. A file goes along by itself, and the server refuses two sources at once. */
export function sourceOf({ assignment_text, assignment_file, assignment_library }) {
  if (assignment_file) return {};
  const paths = assignment_library.selected_chapters.map((chapter) => chapter.path);
  return paths.length ? { selected_chapter_paths: paths } : { source_text: assignment_text };
}
