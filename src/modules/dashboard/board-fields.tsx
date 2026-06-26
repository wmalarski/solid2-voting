import { type Component } from "solid-js";
import * as v from "valibot";
import { useI18n } from "~/integrations/i18n";
import { FieldError } from "~/ui/field-error/field-error";
import { FieldsetLabel } from "~/ui/fieldset/fieldset";
import { Input } from "~/ui/input/input";
import { getInvalidStateProps } from "~/ui/utils/forms";

import { FormIssues } from "~/ui/utils/forms";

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
        required={true}
        width="full"
        value={props.initialValue}
        {...getInvalidStateProps({
          errorMessageId: "title-error",
          isInvalid: Boolean(props.issues?.errors?.title),
        })}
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
      <Input
        id="tasks"
        name="tasks"
        required={true}
        width="full"
        {...getInvalidStateProps({
          errorMessageId: "tasks-error",
          isInvalid: Boolean(props.issues?.errors?.tasks),
        })}
      />
      <FieldError id="tasks-error" message={props.issues?.errors?.tasks} />
    </>
  );
};
