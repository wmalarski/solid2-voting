import { Component, createUniqueId } from "solid-js";
import { useI18n } from "~/integrations/i18n";
import { DropdownMenu, DropdownTrigger } from "~/ui/dropdown/dropdown";
import { MenuItem } from "~/ui/menu/menu";
import { TaskModel } from "./contexts/board-models";

type TaskActionMenuProps = {
  task: TaskModel;
};

export const TaskActionMenu: Component<TaskActionMenuProps> = (props) => {
  const { t } = useI18n();

  const anchorName = createUniqueId();
  const popoverTarget = createUniqueId();

  return (
    <>
      <DropdownTrigger anchorName={anchorName} popovertarget={popoverTarget}>
        {t("common.open")}
      </DropdownTrigger>
      <DropdownMenu anchorName={anchorName} id={popoverTarget}>
        <MenuItem>{t("common.update")}</MenuItem>
        <MenuItem>{t("common.delete")}</MenuItem>
      </DropdownMenu>
    </>
  );
};
