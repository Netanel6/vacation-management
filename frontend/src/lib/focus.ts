/**
 * For after an action removes the control that had focus, such as a cancelled request's row.
 * Without this a keyboard user starts again from the top of the document.
 */
export function rescueFocus() {
  setTimeout(() => {
    if (document.activeElement === document.body) document.getElementById("main")?.focus({ preventScroll: true });
  });
}
