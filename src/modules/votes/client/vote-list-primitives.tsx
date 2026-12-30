import { type Component, Match, type ParentProps, Switch } from "solid-js";
import { m } from "~/paraglide/messages.js";
import type { Participant } from "~/modules/participants/contract";
import { TODO_TASK_STATUS, type Task } from "~/modules/tasks/contract";
import { CheckCircleIcon } from "~/ui/icons/check-circle-icon";
import { List, ListColumn, ListRow } from "~/ui/list/list";
import { LoadingSpinner } from "~/ui/loading/loading";
import type { Vote } from "../contract";

export const VoteList: Component<ParentProps> = (props) => {
  return <List>{props.children}</List>;
};

export const VoteListRow: Component<ParentProps> = (props) => {
  return <ListRow>{props.children}</ListRow>;
};

type VoteParticipantProps = {
  participant: Participant;
};

export const VoteParticipantColumn: Component<VoteParticipantProps> = (props) => {
  return (
    <ListColumn grow class="font-semibold">
      {props.participant.name}
    </ListColumn>
  );
};

type VoteValueColumnProps = {
  vote: Vote;
};

export const VoteValueColumn: Component<VoteValueColumnProps> = (props) => {
  return <pre>{JSON.stringify(props.vote.vote)}</pre>;
};

type VoteColumnProps = {
  vote?: Vote;
  task: Task;
};

export const VoteColumn: Component<VoteColumnProps> = (props) => {
  return (
    <Switch>
      <Match when={!props.vote}>
        <div>
          {m.tasks_voting_not_voted()} <LoadingSpinner />
        </div>
      </Match>
      <Match when={props.task.status === TODO_TASK_STATUS}>
        <CheckCircleIcon />
      </Match>
      <Match when={props.vote}>{(vote) => <VoteValueColumn vote={vote()} />}</Match>
    </Switch>
  );
};
