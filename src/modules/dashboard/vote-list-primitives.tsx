import { type Component, Match, type ParentProps, Switch } from "solid-js";
import { TODO_TASK_STATUS } from "~/integrations/jazz/constants";
import type { ParticipantInstance, TaskInstance, VoteInstance } from "~/integrations/jazz/app";
import { CheckCircleIcon } from "~/ui/icons/check-circle-icon";
import { List, ListColumn, ListRow } from "~/ui/list/list";
import { LoadingSpinner } from "~/ui/loading/loading";

export const VoteList: Component<ParentProps> = (props) => {
  return <List>{props.children}</List>;
};

export const VoteListRow: Component<ParentProps> = (props) => {
  return <ListRow>{props.children}</ListRow>;
};

type VoteParticipantProps = {
  participant: ParticipantInstance;
};

export const VoteParticipantColumn: Component<VoteParticipantProps> = (props) => {
  return (
    <ListColumn grow class="font-semibold">
      {props.participant.name}
    </ListColumn>
  );
};

type VoteValueColumnProps = {
  vote: VoteInstance;
};

export const VoteValueColumn: Component<VoteValueColumnProps> = (props) => {
  return <pre>{JSON.stringify(props.vote.vote)}</pre>;
};

type VoteColumnProps = {
  vote?: VoteInstance;
  task: TaskInstance;
};

export const VoteColumn: Component<VoteColumnProps> = (props) => {
  return (
    <Switch>
      <Match when={!props.vote}>
        <div>
          Not voted <LoadingSpinner />
        </div>
      </Match>
      <Match when={props.task.status === TODO_TASK_STATUS}>
        <CheckCircleIcon />
      </Match>
      <Match when={props.vote}>{(vote) => <VoteValueColumn vote={vote()} />}</Match>
    </Switch>
  );
};
