import { useBoardIdOrThrow } from "./board-id-context";

const createBoardState = () => {
  const boardId = useBoardIdOrThrow();
};
