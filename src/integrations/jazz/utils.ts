export const mapTextArrayToTasks = (texts: string[]) => {
  return texts.map((text) => ({ text, votes: [], status: "todo" }) as const);
};
