import type { Component } from "solid-js";
import * as v from "valibot";
import { useI18n } from "~/integrations/i18n";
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
  const { t } = useI18n();

  return (
    <>
      <FieldsetLabel for="title">{t("board.fields.title")}</FieldsetLabel>
      <Input
        id="title"
        name="title"
        required
        width="full"
        value={props.initialValue ?? ""}
        {...getInvalidProps("title", props.issues)}
      />
      <FieldError id="title-error" message={props.issues?.errors?.title} />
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
  const { t } = useI18n();

  return (
    <>
      <FieldsetLabel for="tasks">{t("board.fields.tasks")}</FieldsetLabel>
      <Textarea
        id="tasks"
        name="tasks"
        required
        width="full"
        {...getInvalidProps("tasks", props.issues)}
      />
      <FieldError id="tasks-error" message={props.issues?.errors?.tasks} />
    </>
  );
};

export const boardUsernameInputSchema = v.string();

type BoardUsernameInputProps = {
  issues?: FormIssues;
  initialValue?: string;
};

export const BoardUsernameInput: Component<BoardUsernameInputProps> = (props) => {
  const { t } = useI18n();

  return (
    <>
      <FieldsetLabel for="username">{t("board.fields.username")}</FieldsetLabel>
      <Input
        id="username"
        name="username"
        required
        width="full"
        value={props.initialValue ?? ""}
        {...getInvalidProps("username", props.issues)}
      />
      <FieldError id="username-error" message={props.issues?.errors?.username} />
    </>
  );
};
