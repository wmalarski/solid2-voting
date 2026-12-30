import { type Component, type ParentProps, Show } from "solid-js";
import { useI18n } from "~/integrations/i18n";
import type { TaskInstance } from "~/integrations/jazz/app";
import { InfoRowContainer, InfoRowItem } from "~/ui/info-row/info-row";
import { List, ListRow } from "~/ui/list/list";

export const TaskList: Component<ParentProps> = (props) => {
  return <List>{props.children}</List>;
};

export const TaskListRow: Component<ParentProps> = (props) => {
  return <ListRow class="flex flex-col gap-4">{props.children}</ListRow>;
};

export const TaskRowTitle: Component = () => {
  const { t } = useI18n();

  return <h3 class="text-lg font-semibold">{t("tasks.tasks.task")}</h3>;
};

export const TaskRowHeader: Component<ParentProps> = (props) => {
  return <header class="flex w-full justify-between gap-4">{props.children}</header>;
};

export const TaskRowFooter: Component<ParentProps> = (props) => {
  return <footer class="flex gap-4">{props.children}</footer>;
};

type TaskRowInformationsProps = {
  task: TaskInstance;
};

export const TaskRowInformations: Component<TaskRowInformationsProps> = (props) => {
  const { t } = useI18n();

  return (
    <InfoRowContainer>
      <InfoRowItem name={t("tasks.fields.text")} value={props.task.text} />
      <Show when={props.task.estimate || props.task.estimate === 0 ? props.task.estimate : null}>
        {(estimate) => <InfoRowItem name={t("tasks.fields.estimate")} value={`${estimate()}`} />}
      </Show>
    </InfoRowContainer>
  );
};
