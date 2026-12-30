import { type Component, createUniqueId } from "solid-js";
import * as v from "valibot";
import { m } from "~/paraglide/messages.js";
import { taskTextsSchema } from "~/modules/tasks/contract";
import { FieldError } from "~/ui/field-error/field-error";
import { FieldsetLabel } from "~/ui/fieldset/fieldset";
import { Input } from "~/ui/input/input";
import { Textarea } from "~/ui/textarea/textarea";
import { type FormIssues, getInvalidProps } from "~/ui/utils/forms";

type BoardTitleInputProps = {
  issues?: FormIssues;
  initialValue?: string;
};

export const BoardTitleInput: Component<BoardTitleInputProps> = (props) => {
  const fieldId = createUniqueId();
  const errorId = `${fieldId}-error`;

  return (
    <>
      <FieldsetLabel for={fieldId}>{m.board_fields_title()}</FieldsetLabel>
      <Input
        id={fieldId}
        name="title"
        required
        width="full"
        defaultValue={props.initialValue ?? ""}
        {...getInvalidProps("title", props.issues, errorId)}
      />
      <FieldError id={errorId} message={props.issues?.errors?.title} />
    </>
  );
};

const lineBreakPattern = /\r\n|\r|\n/;

export const boardTasksTextareaSchema = v.pipe(
  v.string(() => m.validation_invalid()),
  v.transform((value) =>
    value
      .split(lineBreakPattern)
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0),
  ),
  taskTextsSchema,
);

type BoardTasksTextareaProps = {
  issues?: FormIssues;
};

export const BoardTasksTextarea: Component<BoardTasksTextareaProps> = (props) => {
  const fieldId = createUniqueId();
  const errorId = `${fieldId}-error`;

  return (
    <>
      <FieldsetLabel for={fieldId}>{m.board_fields_tasks()}</FieldsetLabel>
      <Textarea
        id={fieldId}
        name="tasks"
        required
        width="full"
        {...getInvalidProps("tasks", props.issues, errorId)}
      />
      <FieldError id={errorId} message={props.issues?.errors?.tasks} />
    </>
  );
};

type BoardUsernameInputProps = {
  issues?: FormIssues;
  initialValue?: string;
};

export const BoardUsernameInput: Component<BoardUsernameInputProps> = (props) => {
  const fieldId = createUniqueId();
  const errorId = `${fieldId}-error`;

  return (
    <>
      <FieldsetLabel for={fieldId}>{m.board_fields_username()}</FieldsetLabel>
      <Input
        id={fieldId}
        name="username"
        required
        width="full"
        defaultValue={props.initialValue ?? ""}
        {...getInvalidProps("username", props.issues, errorId)}
      />
      <FieldError id={errorId} message={props.issues?.errors?.username} />
    </>
  );
};
