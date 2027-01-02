import { QuestionDialog } from "./QuestionDialog";
import { counted } from "./times-draft";

/**
 * Asked before a group is deleted (batch 10.3), in the place of the browser's
 * own question. The one about something typed is `DiscardQuestion`.
 */
export const DeleteGroupQuestion = ({
  name,
  lessons,
  onDelete,
  onClose,
}: {
  name: string;
  lessons: number;
  onDelete: () => void;
  onClose: () => void;
}) => (
  <QuestionDialog
    id="deleteGroupQuestion"
    title={`Delete “${name}”?`}
    answers={[
      { label: "Delete group", look: "danger-solid", onClick: onDelete },
      { label: "Keep the group", look: "plain", safe: true, onClick: onClose },
    ]}
    onClose={onClose}
  >
    <p>
      {lessons === 0
        ? "Its prices are deleted too."
        : `Its ${counted(lessons, "lesson", "lessons")} and its prices are deleted too.`}{" "}
      You cannot undo this.
    </p>
  </QuestionDialog>
);
