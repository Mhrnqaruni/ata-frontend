// Which chat the class page's floating window holds (Phase 1.63 R3, D13; SOT-4): the class's own, or, from a student's
// Track progress with AI, a chat about that student that keeps the class in its page context. Pure, so tested.
// Area: chat

/**
 * The window's `key` and props for its subject; `student` is null for the class's chat ("Analytics with AI"). A new
 * key remounts the window, so a fresh chat starts, and its own auto-send creates the session from these props.
 */
export function chatSubject(classData, student) {
  if (!student) {
    return {
      key: `class-${classData.id}`,
      props: { pageContext: 'class', entityType: 'class', entityId: classData.id, entityName: classData.name },
    };
  }
  return {
    key: `student-${student.id}`,
    props: {
      pageContext: `class:${classData.id}`,
      entityType: 'student',
      entityId: student.id,
      entityName: student.name,
    },
  };
}

// The tracker's question (D32): the overview in the words the empty chat uses for one item (ChatWelcome.jsx), with no
// word that points only to quizzes, and no "class", which in a student chat makes the server look the subject up
// again and could switch the answer to the class (SOT-4, intent.py).
export const trackerMessage = (student) => `Give me a comprehensive overview of ${student.name}.`;
