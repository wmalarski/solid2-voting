import { type Component, createUniqueId } from "solid-js";
import * as v from "valibot";
import { m } from "~/paraglide/messages.js";
import { FieldError } from "~/ui/field-error/field-error";
import { FieldsetLabel } from "~/ui/fieldset/fieldset";
import { Input } from "~/ui/input/input";
import { Textarea } from "~/ui/textarea/textarea";
import { type FormIssues, getInvalidProps } from "~/ui/utils/forms";

export const boardTitleInputSchema = v.string();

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

export const boardTasksTextareaSchema = v.pipe(
  v.string(),
  v.transform((value) => value.split("\n").filter((entry) => entry.length > 0)),
  v.minLength(1),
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

export const boardUsernameInputSchema = v.string();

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
