import { type Component } from "solid-js";
import { useJazzAccount } from "~/integrations/jazz/provider";

import { BoardsList } from "./boards-list";

export const Dashboard: Component = () => {
  const account = useJazzAccount();

  return (
    <div>
      <pre>{JSON.stringify(account().toJSON(), null, 2)}</pre>
      <BoardsList />
    </div>
  );
};
